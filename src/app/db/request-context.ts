import { AsyncLocalStorage } from 'node:async_hooks';

import diContainer from '@app/di/dependency-injection.js';

import type { AwilixContainer } from 'awilix';
import type { ICradle } from '@app/di/registry.js';

/**
 * The ALS store: a single-entry record holding the active Awilix scope.
 * Keeping it as a typed record (rather than the container directly) makes it
 * easy to add more per-job context in future without changing `runInScope`.
 */
interface RequestStore {
  scope: AwilixContainer<ICradle>;
}

/**
 * AsyncLocalStorage instance for non-HTTP entry points (cron, SQS, etc.).
 *
 * HTTP requests get a scope from `@fastify/awilix` via `request.diScope`.
 * Jobs/cron use this ALS so the SAME AppService-derived services work in both
 * contexts without any code change in the service layer.
 *
 * Exported so that `UnitOfWork` (or any other scoped component) can read the
 * active scope when there is no Fastify request in scope.
 */
export const requestAls = new AsyncLocalStorage<RequestStore>();

/**
 * Retrieve the active Awilix scope from the ALS store.
 *
 * Returns `undefined` when called outside both a Fastify request and a
 * `runInScope` call. Callers that *require* a scope should throw if this
 * returns undefined.
 */
export function getActiveScope(): AwilixContainer<ICradle> | undefined {
  return requestAls.getStore()?.scope;
}

/**
 * Run `fn` inside a fresh Awilix request scope, wired to ALS.
 *
 * Use this for any non-HTTP entry point (cron jobs, SQS consumers, CLI
 * commands) that needs to resolve scoped dependencies such as `UnitOfWork`.
 *
 * ## What it does
 * 1. Creates a child scope from the root DI container (inherits all singletons,
 *    gives each invocation its own SCOPED instances like `UnitOfWork`).
 * 2. Stores the scope in the ALS store and runs `fn` inside `als.run(...)`.
 * 3. Disposes the scope in `finally` — this calls `UnitOfWork.dispose()` and
 *    cleans up any other SCOPED registrations, ensuring no connection/resource
 *    leaks even when `fn` throws.
 *
 * ## Connection release guarantee (ALS path)
 * `UnitOfWork.transaction()` commits or rolls back before returning, so the
 * postgres.js connection is already back in the pool by the time `dispose()`
 * runs. The `finally` disposal is the belt-and-suspenders guarantee that the
 * Awilix scope itself is always torn down.
 *
 * ## Example
 * ```ts
 * // In a cron handler or SQS consumer:
 * await runInScope(async () => {
 *   const scope = getActiveScope()!;
 *   const myService = scope.resolve('myService');
 *   await myService.run(payload);
 * });
 * ```
 *
 * @param fn - Async callback to run inside the scope.
 * @returns Whatever `fn` returns.
 */
export async function runInScope<T>(fn: () => Promise<T>): Promise<T> {
  // createScope() inherits registrations from the root container (singletons
  // stay singletons; SCOPED names get a fresh instance per scope).
  const scope = diContainer.createScope<ICradle>();
  const store: RequestStore = { scope };

  return requestAls.run(store, async () => {
    try {
      return await fn();
    } finally {
      // Always dispose: releases SCOPED instances and calls their disposers.
      await scope.dispose();
    }
  });
}
