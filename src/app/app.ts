import type { FastifyInstance } from 'fastify';

// Plugins
import { registerPlugins } from './plugins/register';

// Routes
import { registerRoutes } from './routes/register';

// Middleware
import { globalErrorHandler } from './middleware/gloabl-error-handler';

export async function app(fastify: FastifyInstance): Promise<void> {
  // Core plugins
  await registerPlugins(fastify);

  // Global error handler
  fastify.setErrorHandler(globalErrorHandler);

  // Routes
  await registerRoutes(fastify);
}
