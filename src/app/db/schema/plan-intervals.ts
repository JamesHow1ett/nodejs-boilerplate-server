import { integer, pgTable, time, uuid } from 'drizzle-orm/pg-core';

import { hydrationPlan } from './hydration-plan.js';

export const planIntervals = pgTable('plan_intervals', {
  id: uuid('id').primaryKey().defaultRandom(),
  planId: uuid('plan_id')
    .notNull()
    .references(() => hydrationPlan.id, { onDelete: 'cascade' }),
  timeOfDay: time('time_of_day').notNull(),
  amountMl: integer('amount_ml').notNull(),
});

export type PlanInterval = typeof planIntervals.$inferSelect;
export type NewPlanInterval = typeof planIntervals.$inferInsert;
