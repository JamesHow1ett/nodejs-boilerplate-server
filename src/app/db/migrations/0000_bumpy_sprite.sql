CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cognito_sub" text NOT NULL,
	"email" text,
	"created_at" timestamp with time zone DEFAULT now(),
	"deleted_at" timestamp with time zone,
	CONSTRAINT "users_cognito_sub_unique" UNIQUE("cognito_sub")
);
--> statement-breakpoint
CREATE TABLE "hydration_profile" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"weight_kg" numeric,
	"activity_level" text,
	"climate" text,
	"min_daily_target_ml" integer NOT NULL,
	"wake_time" time DEFAULT '07:00',
	"sleep_time" time DEFAULT '23:00',
	"timezone" text DEFAULT 'UTC',
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "drink_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"amount_ml" integer NOT NULL,
	"logged_at" timestamp with time zone DEFAULT now(),
	"source" text DEFAULT 'manual',
	CONSTRAINT "drink_logs_amount_ml_positive" CHECK ("drink_logs"."amount_ml" > 0)
);
--> statement-breakpoint
CREATE TABLE "hydration_plan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"plan_version" integer NOT NULL,
	"daily_target_ml" integer NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now(),
	"active" boolean DEFAULT true
);
--> statement-breakpoint
CREATE TABLE "plan_intervals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"time_of_day" time NOT NULL,
	"amount_ml" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reminders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"plan_interval_id" uuid NOT NULL,
	"cadence_seconds" integer NOT NULL,
	"next_due_at" timestamp with time zone NOT NULL,
	"last_fired_at" timestamp with time zone,
	"enabled" boolean DEFAULT true
);
--> statement-breakpoint
CREATE TABLE "devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"push_subscription" jsonb,
	"device_token" text,
	"last_seen_at" timestamp with time zone,
	"dead_at" timestamp with time zone,
	CONSTRAINT "devices_user_id_device_token_unique" UNIQUE("user_id","device_token")
);
--> statement-breakpoint
CREATE TABLE "notifications_sent" (
	"reminder_id" uuid NOT NULL,
	"fired_window" timestamp with time zone NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "notifications_sent_reminder_id_fired_window_pk" PRIMARY KEY("reminder_id","fired_window")
);
--> statement-breakpoint
ALTER TABLE "hydration_profile" ADD CONSTRAINT "hydration_profile_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drink_logs" ADD CONSTRAINT "drink_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hydration_plan" ADD CONSTRAINT "hydration_plan_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_intervals" ADD CONSTRAINT "plan_intervals_plan_id_hydration_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."hydration_plan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_plan_interval_id_plan_intervals_id_fk" FOREIGN KEY ("plan_interval_id") REFERENCES "public"."plan_intervals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications_sent" ADD CONSTRAINT "notifications_sent_reminder_id_reminders_id_fk" FOREIGN KEY ("reminder_id") REFERENCES "public"."reminders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "drink_logs_user_id_logged_at_idx" ON "drink_logs" USING btree ("user_id","logged_at");--> statement-breakpoint
CREATE INDEX "reminders_enabled_next_due_at_idx" ON "reminders" USING btree ("enabled","next_due_at");