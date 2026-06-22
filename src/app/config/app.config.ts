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

  // Database — required; supply via DATABASE_URL=postgres://... in .env
  DATABASE_URL: zod.string().url(),

  // AWS / Cognito — optional in local dev (no Cognito pool needed to boot)
  AWS_REGION: zod.string().default('us-east-1'),
  COGNITO_USER_POOL_ID: zod.string().optional(),
  COGNITO_CLIENT_ID: zod.string().optional(),
  /** Hosted-UI base URL, e.g. https://my-pool.auth.us-east-1.amazoncognito.com */
  COGNITO_HOSTED_UI_DOMAIN: zod.string().url().optional(),

  // Google OAuth — optional in local dev
  GOOGLE_CLIENT_ID: zod.string().optional(),
  GOOGLE_CLIENT_SECRET: zod.string().optional(),

  // Web Push (VAPID) — optional in local dev (push notifications won't fire)
  VAPID_PUBLIC_KEY: zod.string().optional(),
  VAPID_PRIVATE_KEY: zod.string().optional(),
  /** VAPID subject, e.g. mailto:admin@example.com */
  VAPID_SUBJECT: zod.string().optional(),

  // Cookie signing — optional in local dev; must be ≥32 chars in production
  COOKIE_SECRET: zod.string().min(32).optional(),

  // CORS — single same-origin host; optional in local dev (defaults to no restriction)
  CORS_ORIGIN: zod.string().optional(),

  // Business logic thresholds
  /** Minutes after which a logged intake is considered stale. Default 30. */
  MAX_STALENESS_MINUTES: zod.coerce.number().default(30),
  /** Maximum safe daily intake in mL. Default 4000. */
  DAILY_SAFE_MAX_ML: zod.coerce.number().default(4000),
  /** Maximum intake per single interval in mL. Default 750. */
  PER_INTERVAL_MAX_ML: zod.coerce.number().default(750),
});

export const config = configSchema.parse(process.env);

export type Config = zod.infer<typeof configSchema>;
