import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';

import { app } from './app';
import { config } from './config/app.config';
import { logger, getLoggerOptions } from './logger';

import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import type { FastifyInstance } from 'fastify';
import type { DestinationStream } from 'pino';

// Allow injecting a stream for testing
export async function createServer(testStream?: DestinationStream): Promise<FastifyInstance> {
  const loggerConfig = getLoggerOptions(testStream);

  const server = Fastify({
    logger: loggerConfig,
    trustProxy: true,
    handlerTimeout: config.HANDLER_TIMEOUT_MS,
  });

  // Add schema validator and serializer
  server.setValidatorCompiler(validatorCompiler);
  server.setSerializerCompiler(serializerCompiler);
  server.withTypeProvider<ZodTypeProvider>();

  await server.register(app);

  return server;
}

export async function startServer(): Promise<FastifyInstance> {
  try {
    // No stream passed here -> uses default (prod/dev) behavior
    const server = await createServer();

    await server.listen({
      port: config.API_PORT,
      host: config.API_HOST,
    });

    logger.info(
      `Server listening on ${config.API_PROTOCOL}://${config.API_HOST}:${config.API_PORT}`,
    );

    return server;
  } catch (err) {
    logger.fatal({ error: err }, 'Error starting server:');
    process.exit(1);
  }
}
