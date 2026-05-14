import fp from 'fastify-plugin';
import fastifyCookie from '@fastify/cookie';

import type { FastifyInstance } from 'fastify';

export default fp(async function cookiePlugin(fastify: FastifyInstance): Promise<void> {
  await fastify.register(fastifyCookie);
});
