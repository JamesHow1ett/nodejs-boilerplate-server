import { boolean, integer, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';

import { users } from './users.js';

export const hydrationPlan = pgTable('hydration_plan', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  planVersion: integer('plan_version').notNull(),
  dailyTargetMl: integer('daily_target_ml').notNull(),
  generatedAt: timestamp('generated_at', { withTimezone: true }).defaultNow(),
  active: boolean('active').default(true),
});

export type HydrationPlan = typeof hydrationPlan.$inferSelect;
export type NewHydrationPlan = typeof hydrationPlan.$inferInsert;
