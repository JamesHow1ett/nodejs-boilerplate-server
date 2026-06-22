import { z as zod } from 'zod';

const configSchema = zod.object({
  /**
   * Graceful shutdown timeout in milliseconds.
   * This is the maximum time the server will wait for ongoing requests to complete before forcefully shutting down. Default is 10000ms (10 seconds).
   */
  SHUTDOWN_TIMEOUT_MS: zod.coerce.number().default(10000), // 10 seconds
  /**
   * Global handler timeout in milliseconds.
   * Maps to Fastify's `handlerTimeout` server option: the maximum time a route
   * handler may run before Fastify aborts it. Set to 0 to disable. Default 30000ms (30 seconds).
   */
  HANDLER_TIMEOUT_MS: zod.coerce.number().default(30000), // 30 seconds
  NODE_ENV: zod.enum(['local', 'dev', 'production']).default('dev'),
  API_PORT: zod.coerce.number().default(3000),
  API_HOST: zod.string().default('0.0.0.0'),
  API_PROTOCOL: zod.string().default('http'),
  API_LOG_LEVEL: zod
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),

  // Database
  // DATABASE_URL: zod.string(),
  // DB_HOST: zod.string().default('localhost'),
  // DB_PORT: zod.coerce.number().default(5432),
  // DB_NAME: zod.string(),
  // DB_USER: zod.string(),
  // DB_PASS: zod.string(),
});

export const config = configSchema.parse(process.env);

export type Config = zod.infer<typeof configSchema>;
