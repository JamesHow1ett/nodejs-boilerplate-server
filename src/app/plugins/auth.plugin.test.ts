/**
 * ALS seam regression test.
 *
 * Asserts that the HTTP → ALS scope bridge wired by auth.plugin's `onRequest`
 * hook correctly propagates the Awilix request scope into AsyncLocalStorage so
 * that `getActiveScope()` (and therefore `unitOfWork`) is resolvable from
 * inside any route handler or preHandler — without opening a real network port
 * or touching Postgres.
 *
 * ## Why this matters
 * Plugin order is load-bearing. If `auth.plugin` is ever moved before
 * `axilix.plugin`, `request.diScope` won't exist when the `onRequest` hook
 * fires, and `getActiveScope()` will silently return `undefined` in every
 * handler. This test locks that seam so any regression is caught immediately.
 *
 * ## What is mocked
 * - `@app/db/index.js` — replaced with a no-op stub so no live Postgres
 *   connection is opened. `UnitOfWork` is still the real class; the point is
 *   the ALS→scope→UoW resolution chain, not real SQL.
 * - `aws-jwt-verify` — the auth plugin conditionally calls `verifier.hydrate()`
 *   at startup when Cognito env vars are set. We leave them unset so that code
 *   path is skipped entirely; no mock needed.
 *
 * ## DATABASE_URL
 * `app.config.ts` validates `process.env` at import time and requires
 * DATABASE_URL to be a valid URL. We set a dummy value before any module that
 * transitively imports config is loaded.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify from 'fastify';
import { fastifyAwilixPlugin } from '@fastify/awilix';
import { asClass, Lifetime } from 'awilix';

// Mock app.config before anything imports it — config is parsed at module load
// time, so we must provide a stub that satisfies all downstream consumers.
vi.mock('@app/config/app.config.js', () => ({
  config: {
    NODE_ENV: 'dev',
    DATABASE_URL: 'postgres://test:test@localhost:5432/test',
    API_PORT: 3000,
    API_HOST: '0.0.0.0',
    API_PROTOCOL: 'http',
    API_LOG_LEVEL: 'silent',
    HANDLER_TIMEOUT_MS: 30000,
    SHUTDOWN_TIMEOUT_MS: 10000,
    AWS_REGION: 'us-east-1',
    COGNITO_USER_POOL_ID: undefined,
    COGNITO_CLIENT_ID: undefined,
    COGNITO_HOSTED_UI_DOMAIN: undefined,
    GOOGLE_CLIENT_ID: undefined,
    GOOGLE_CLIENT_SECRET: undefined,
    VAPID_PUBLIC_KEY: undefined,
    VAPID_PRIVATE_KEY: undefined,
    VAPID_SUBJECT: undefined,
    COOKIE_SECRET: undefined,
    CORS_ORIGIN: undefined,
    MAX_STALENESS_MINUTES: 30,
    DAILY_SAFE_MAX_ML: 4000,
    PER_INTERVAL_MAX_ML: 750,
  },
}));

// Mock the db module so no real Postgres client is created.
// UnitOfWork imports `db` from this module; the stub satisfies that import.
vi.mock('@app/db/index.js', () => ({
  db: {
    transaction: vi.fn(),
    query: {},
  },
  createDbClient: vi.fn(() => ({
    transaction: vi.fn(),
    query: {},
  })),
}));

// Now import the modules under test — they will receive the mocked db.
import { getActiveScope } from '@app/db/request-context.js';
import { UnitOfWork } from '@app/db/unit-of-work.js';
import authPlugin from '@app/plugins/auth.plugin.js';

import type { FastifyInstance } from 'fastify';
import type { AwilixContainer } from 'awilix';
import type { ICradle } from '@app/di/registry.js';

// ---------------------------------------------------------------------------
// Helper: build a minimal Fastify app that replicates the load-bearing seam:
//   @fastify/awilix → auth.plugin (ALS bridge)
//
// We deliberately do NOT use createServer() / diContainer singleton to avoid
// double-initialisation errors when tests share the same process.
// ---------------------------------------------------------------------------
async function buildTestApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });

  // Register @fastify/awilix — this creates request.diScope per request
  // (same as axilix.plugin does in production).
  await app.register(fastifyAwilixPlugin, {
    disposeOnClose: true,
    disposeOnResponse: true,
  });

  // Register UnitOfWork as SCOPED — mirrors integration.registry.ts.
  app.diContainer.register({
    unitOfWork: asClass(UnitOfWork, { lifetime: Lifetime.SCOPED }),
  });

  // Register auth plugin — this owns the onRequest ALS bridge hook.
  await app.register(authPlugin);

  return app;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('ALS seam: getActiveScope() inside HTTP request chain', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildTestApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it('getActiveScope() returns a live Awilix scope inside a route handler', async () => {
    let capturedScope: AwilixContainer<ICradle> | undefined;

    app.get('/test-als', async (_request, reply) => {
      capturedScope = getActiveScope();
      return reply.status(200).send({ ok: true });
    });

    await app.ready();
    const res = await app.inject({ method: 'GET', url: '/test-als' });

    expect(res.statusCode).toBe(200);
    expect(capturedScope).toBeDefined();
  });

  it('getActiveScope() returns a scope from which unitOfWork resolves', async () => {
    let resolvedUow: UnitOfWork | undefined;

    app.get('/test-uow', async (_request, reply) => {
      const scope = getActiveScope();
      if (scope) {
        resolvedUow = scope.resolve('unitOfWork');
      }
      return reply.status(200).send({ ok: true });
    });

    await app.ready();
    const res = await app.inject({ method: 'GET', url: '/test-uow' });

    expect(res.statusCode).toBe(200);
    expect(resolvedUow).toBeInstanceOf(UnitOfWork);
  });

  it('getActiveScope() is accessible inside a preHandler', async () => {
    let scopeInPreHandler: AwilixContainer<ICradle> | undefined;

    app.get(
      '/test-prehandler',
      {
        preHandler: async () => {
          scopeInPreHandler = getActiveScope();
        },
      },
      async (_request, reply) => {
        return reply.status(200).send({ ok: true });
      },
    );

    await app.ready();
    const res = await app.inject({ method: 'GET', url: '/test-prehandler' });

    expect(res.statusCode).toBe(200);
    expect(scopeInPreHandler).toBeDefined();
  });

  it('unitOfWork resolved from scope inside preHandler is a UnitOfWork instance', async () => {
    let preHandlerUow: UnitOfWork | undefined;

    app.get(
      '/test-prehandler-uow',
      {
        preHandler: async (request) => {
          const scope = getActiveScope() ?? (request.diScope as AwilixContainer<ICradle>);
          preHandlerUow = scope.resolve('unitOfWork');
        },
      },
      async (_request, reply) => {
        return reply.status(200).send({ ok: true });
      },
    );

    await app.ready();
    const res = await app.inject({ method: 'GET', url: '/test-prehandler-uow' });

    expect(res.statusCode).toBe(200);
    expect(preHandlerUow).toBeInstanceOf(UnitOfWork);
  });

  it('getActiveScope() returns undefined outside a request context', () => {
    // Baseline: ALS store is empty when called outside a Fastify request.
    const scope = getActiveScope();
    expect(scope).toBeUndefined();
  });

  it('each request gets its own isolated scope (different instances)', async () => {
    const scopes: Array<AwilixContainer<ICradle> | undefined> = [];

    app.get('/test-isolation', async (_request, reply) => {
      scopes.push(getActiveScope());
      return reply.status(200).send({ ok: true });
    });

    await app.ready();

    await app.inject({ method: 'GET', url: '/test-isolation' });
    await app.inject({ method: 'GET', url: '/test-isolation' });

    expect(scopes).toHaveLength(2);
    expect(scopes[0]).toBeDefined();
    expect(scopes[1]).toBeDefined();
    // Each request gets a distinct scope container instance.
    expect(scopes[0]).not.toBe(scopes[1]);
  });
});
