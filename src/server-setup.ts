import { startServer } from './app/server';
import { logger } from './app/logger';
import { config } from './app/config/app.config';

import type { FastifyInstance } from 'fastify';

let serverInstance: FastifyInstance | null = null;
let isShuttingDown = false;

const GRACEFUL_SHUTDOWN_TIMEOUT = config.SHUTDOWN_TIMEOUT_MS ? config.SHUTDOWN_TIMEOUT_MS : 10000; // 10 seconds

export async function bootstrap(): Promise<void> {
  serverInstance = await startServer();
}

export async function gracefulShutdown(signal: string, err?: unknown): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info({ signal, error: err }, `${signal} received, starting graceful shutdown`);

  const forceExit = setTimeout(() => {
    logger.error({ signal }, 'Graceful shutdown timed out, forcing exit(1)');
    process.exit(1);
  }, GRACEFUL_SHUTDOWN_TIMEOUT);

  try {
    if (serverInstance) {
      await serverInstance.close();
      logger.info('Fastify closed successfully');
    }

    clearTimeout(forceExit);
    logger.info('Shutdown complete, exiting');
    process.exit(0);
  } catch (closeErr) {
    logger.error({ error: closeErr }, 'Error during shutdown');
    clearTimeout(forceExit);
    process.exit(1);
  }
}

export function registerProcessHandlers(): void {
  process.on('SIGTERM', () => {
    void gracefulShutdown('SIGTERM');
  });

  process.on('SIGINT', () => {
    void gracefulShutdown('SIGINT');
  });

  process.on('uncaughtException', (error) => {
    logger.error({ error }, 'Uncaught Exception occurred, attempting graceful shutdown');
    void gracefulShutdown('uncaughtException', error);
  });

  process.on('unhandledRejection', (reason, promise) => {
    logger.error({ reason, promise }, 'Unhandled Rejection occurred, attempting graceful shutdown');
    void gracefulShutdown('unhandledRejection', reason);
  });
}

export function startApplication(): void {
  registerProcessHandlers();

  bootstrap().catch((error) => {
    logger.fatal({ error }, 'Error during bootstrap:');
    process.exit(1);
  });
}
