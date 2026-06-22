import fp from 'fastify-plugin';
import cors from '@fastify/cors';

import { config } from '@app/config/app.config.js';

import type { FastifyInstance } from 'fastify';

/**
 * CORS plugin — same-origin + credentials model.
 *
 * ## Same-origin model
 * The app uses a single frontend origin (CORS_ORIGIN env var). The browser
 * sends credentialed requests (cookies) only when the response includes
 * `Access-Control-Allow-Credentials: true` AND the `Access-Control-Allow-Origin`
 * header matches the request's origin exactly — wildcards (`*`) are rejected by
 * the browser for credentialed requests. We therefore always echo back a specific
 * origin, never `*`.
 *
 * ## sameSite='lax' cookie model
 * Refresh-token cookies are set with `sameSite: 'lax'` (top-level navigations
 * allowed, cross-site subresource requests blocked). Combined with `httpOnly:
 * true` and `secure: true` (production), this provides CSRF protection without
 * requiring a CSRF token on same-origin requests.
 *
 * ## Local dev
 * When CORS_ORIGIN is not set, `origin: true` reflects the request origin back,
 * allowing any local origin while still enabling `credentials: true`. This is
 * intentionally permissive for local development only.
 */
export default fp(async function corsPlugin(fastify: FastifyInstance): Promise<void> {
  // Drive origin from CORS_ORIGIN (single same-origin host) when set.
  // Fallback: reflect the request origin (`true`) for local dev — never use `*`
  // with credentials:true because browsers reject that combination.
  const origin: string | true = config.CORS_ORIGIN ?? true;

  await fastify.register(cors, {
    origin,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
  });
});
