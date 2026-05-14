import awilixPlugin from './axilix.plugin';
import corsPlugin from './cors.plugin';
import cookiesPlugin from './cookie.plugin';

import type { FastifyInstance } from 'fastify';

export async function registerPlugins(fastify: FastifyInstance): Promise<void> {
  await fastify.register(awilixPlugin);
  await fastify.register(corsPlugin);
  await fastify.register(cookiesPlugin);
}
