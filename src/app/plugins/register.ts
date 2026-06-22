import awilixPlugin from './axilix.plugin';
import corsPlugin from './cors.plugin';
import cookiesPlugin from './cookie.plugin';
import authPlugin from './auth.plugin';

import type { FastifyInstance } from 'fastify';

/**
 * Plugin registration order is load-bearing:
 *
 * 1. axilix (Awilix DI) — must run first; initialises the DI container and
 *    registers @fastify/awilix (which creates request.diScope per request).
 * 2. cors — no DI dependency; runs early so preflight OPTIONS requests are
 *    handled before any auth check.
 * 3. cookie — no DI dependency; makes signed cookies available.
 * 4. auth — must run AFTER axilix so request.diScope exists when the
 *    onRequest hook fires. Adds the HTTP→ALS scope bridge (binds
 *    request.diScope into AsyncLocalStorage so AppService can find the
 *    scoped UnitOfWork) and registers the `verifyAuth` preHandler decorator.
 */
export async function registerPlugins(fastify: FastifyInstance): Promise<void> {
  await fastify.register(awilixPlugin);
  await fastify.register(corsPlugin);
  await fastify.register(cookiesPlugin);
  await fastify.register(authPlugin);
}
