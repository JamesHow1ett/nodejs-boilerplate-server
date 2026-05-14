import type { FastifyInstance } from 'fastify';

import { healthResponseSchema } from '@app/schemas/health.route.schema';
import diContainer from '@app/di/dependency-injection';

export function healthRoutes(fastify: FastifyInstance): void {
  const controller = diContainer.get('healthController');

  fastify.get('/', healthResponseSchema, (request, reply) => controller.ok(request, reply));

  fastify.get('/ping', healthResponseSchema, (request, reply) => controller.ping(request, reply));
}
