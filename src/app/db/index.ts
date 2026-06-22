import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';

import { config } from '@app/config/app.config';
import * as schema from './schema/index.js';

export function createDbClient() {
  const client = postgres(config.DATABASE_URL);
  return drizzle(client, { schema });
}

export const db = createDbClient();

export type Db = ReturnType<typeof createDbClient>;
