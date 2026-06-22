import { boolean, index, integer, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';

import { users } from './users.js';
import { planIntervals } from './plan-intervals.js';

export const reminders = pgTable(
  'reminders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    planIntervalId: uuid('plan_interval_id')
      .notNull()
      .references(() => planIntervals.id, { onDelete: 'cascade' }),
    cadenceSeconds: integer('cadence_seconds').notNull(),
    nextDueAt: timestamp('next_due_at', { withTimezone: true }).notNull(),
    lastFiredAt: timestamp('last_fired_at', { withTimezone: true }),
    enabled: boolean('enabled').default(true),
  },
  (t) => [index('reminders_enabled_next_due_at_idx').on(t.enabled, t.nextDueAt)],
);

export type Reminder = typeof reminders.$inferSelect;
export type NewReminder = typeof reminders.$inferInsert;
