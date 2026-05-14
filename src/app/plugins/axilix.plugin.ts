import fp from 'fastify-plugin';
import { fastifyAwilixPlugin } from '@fastify/awilix';
import diContainer from '@app/di/dependency-injection';

import type { FastifyInstance } from 'fastify';

export default fp(async function awilixPlugin(fastify: FastifyInstance): Promise<void> {
  await fastify.register(fastifyAwilixPlugin, {
    disposeOnClose: true,
    disposeOnResponse: true,
  });
  diContainer.initialize(fastify);
});
