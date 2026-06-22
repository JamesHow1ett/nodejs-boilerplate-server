import { pgTable, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core';

import { reminders } from './reminders.js';

export const notificationsSent = pgTable(
  'notifications_sent',
  {
    reminderId: uuid('reminder_id')
      .notNull()
      .references(() => reminders.id, { onDelete: 'cascade' }),
    firedWindow: timestamp('fired_window', { withTimezone: true }).notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.reminderId, t.firedWindow] })],
);

export type NotificationSent = typeof notificationsSent.$inferSelect;
export type NewNotificationSent = typeof notificationsSent.$inferInsert;
