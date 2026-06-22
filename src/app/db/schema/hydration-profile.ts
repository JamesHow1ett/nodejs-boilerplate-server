import { integer, numeric, pgTable, text, time, timestamp, uuid } from 'drizzle-orm/pg-core';

import { users } from './users.js';

export const hydrationProfile = pgTable('hydration_profile', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  weightKg: numeric('weight_kg'),
  activityLevel: text('activity_level'),
  climate: text('climate'),
  minDailyTargetMl: integer('min_daily_target_ml').notNull(),
  wakeTime: time('wake_time').default('07:00'),
  sleepTime: time('sleep_time').default('23:00'),
  timezone: text('timezone').default('UTC'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

export type HydrationProfile = typeof hydrationProfile.$inferSelect;
export type NewHydrationProfile = typeof hydrationProfile.$inferInsert;
