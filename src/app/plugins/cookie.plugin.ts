import fp from 'fastify-plugin';
import fastifyCookie from '@fastify/cookie';

import { config } from '@app/config/app.config.js';

import type { FastifyInstance } from 'fastify';

export default fp(async function cookiePlugin(fastify: FastifyInstance): Promise<void> {
  // COOKIE_SECRET is optional in local dev (min 32 chars when set).
  // Passing `secret` enables signed-cookie support; omitting it leaves cookies
  // unsigned, which is safe locally but must be set in production.
  await fastify.register(fastifyCookie, config.COOKIE_SECRET ? { secret: config.COOKIE_SECRET } : {});
});
