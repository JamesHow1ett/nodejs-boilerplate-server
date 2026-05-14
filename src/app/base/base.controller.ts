import { logger } from '@app/logger';

import type { FastifyBaseLogger } from 'fastify';

/**
 * Base controller logic can be added here, such as common response formatting,
 * error handling utilities, or shared methods for all controllers.
 */
export class BaseController {
  private readonly loggerInstance: FastifyBaseLogger;

  constructor() {
    this.loggerInstance = logger.child({ context: this.constructor.name });
  }

  get logger(): FastifyBaseLogger {
    return this.loggerInstance;
  }
}
