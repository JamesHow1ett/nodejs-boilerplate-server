import { check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

import { users } from './users.js';

export const drinkLogs = pgTable(
  'drink_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    amountMl: integer('amount_ml').notNull(),
    loggedAt: timestamp('logged_at', { withTimezone: true }).defaultNow(),
    source: text('source').default('manual'),
  },
  (t) => [
    index('drink_logs_user_id_logged_at_idx').on(t.userId, t.loggedAt),
    check('drink_logs_amount_ml_positive', sql`${t.amountMl} > 0`),
  ],
);

export type DrinkLog = typeof drinkLogs.$inferSelect;
export type NewDrinkLog = typeof drinkLogs.$inferInsert;
