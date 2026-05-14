import fp from 'fastify-plugin';
import cors from '@fastify/cors';

import type { FastifyInstance } from 'fastify';

export default fp(async function corsPlugin(fastify: FastifyInstance): Promise<void> {
  await fastify.register(cors, {
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT'],
    allowedHeaders: ['Authorization', 'Content-Type'],
  });
});
