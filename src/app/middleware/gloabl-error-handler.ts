import { logger } from '../logger';
import { HTTP_CODES } from '@app/constants/http-codes';

import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import type { TErrorSchema } from '../schemas/error.response.schema';

export function globalErrorHandler(
  error: FastifyError,
  _: FastifyRequest,
  reply: FastifyReply,
): void {
  // Log the error (useful for debugging, we might want to log to a file or monitoring service)
  logger.error(error, 'Unhandled error occurred');

  let statusCode: number = HTTP_CODES.INTERNAL_SERVER_ERROR;
  let message = 'Internal Server Error';

  if (error.statusCode) {
    statusCode = error.statusCode;
    message = error.message;
  } else if (error.validation) {
    statusCode = HTTP_CODES.BAD_REQUEST;
    message = 'Validation Error';
  }

  const errorResponse: TErrorSchema = {
    statusCode,
    error: { ...error, message },
  };

  reply.code(statusCode).send(errorResponse);
}
