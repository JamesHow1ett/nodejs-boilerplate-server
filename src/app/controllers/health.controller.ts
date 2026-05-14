import { BaseController } from '@app/base/base.controller';

import type { FastifyReply, FastifyRequest } from 'fastify';

export class HealthController extends BaseController {
  constructor() {
    super();
  }

  async ok(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    this.logger.info({ host: request.hostname }, 'Received health check request');
    reply.send({
      status: 'ok',
      timestamp: new Date().toISOString(),
      message: 'Server is healthy!',
    });
  }

  async ping(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    this.logger.info({ host: request.hostname }, 'Received ping request');
    reply.send({ status: 'ok', timestamp: new Date().toISOString(), message: 'Pong!' });
  }
}
