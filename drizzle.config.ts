import { defineConfig } from 'drizzle-kit';

if (!process.env['DATABASE_URL']) {
  throw new Error('DATABASE_URL must be set to run drizzle-kit');
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/app/db/schema/index.ts',
  out: './src/app/db/migrations',
  dbCredentials: {
    url: process.env['DATABASE_URL'],
  },
});
