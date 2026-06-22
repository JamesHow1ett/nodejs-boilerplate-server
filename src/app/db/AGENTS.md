<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-06-22 | Updated: 2026-06-22 -->

# db

## Purpose
Drizzle ORM data layer. Defines the PostgreSQL schema as TypeScript table objects, exports inferred types, manages the postgres.js connection, and owns all migration files. Nothing else in the codebase touches SQL directly.

## Key Files

| File | Description |
|------|-------------|
| `index.ts` | `createDbClient()` factory — creates a pooled postgres.js client and wraps it with `drizzle({ schema })`. Exports the `db` singleton and the `Db` type. |
| `schema/index.ts` | Barrel re-export of all table definitions. |
| `README.md` | Migration workflow: generate, apply, rollback conventions, recovery procedure. |

## Schema

All tables use `uuid` PKs generated with `gen_random_uuid()`. Timestamps are `timestamp with time zone` (Drizzle: `timestamp('col', { withTimezone: true })`). All foreign keys carry `ON DELETE CASCADE`.

| Table | PK | Notable columns / constraints |
|---|---|---|
| `users` | `id uuid` | `cognito_sub text NOT NULL UNIQUE`, `deleted_at` (soft-delete) |
| `hydration_profile` | `user_id uuid` (FK → users) | `min_daily_target_ml NOT NULL`, `wake_time`/`sleep_time` time defaults |
| `drink_logs` | `id uuid` | CHECK `amount_ml > 0`; index on `(user_id, logged_at)` |
| `hydration_plan` | `id uuid` | `plan_version`, `active boolean` |
| `plan_intervals` | `id uuid` | FK → hydration_plan; `time_of_day time NOT NULL` |
| `reminders` | `id uuid` | FK → users + plan_intervals; index on `(enabled, next_due_at)` |
| `devices` | `id uuid` | `platform text NOT NULL`; UNIQUE `(user_id, device_token)`; `push_subscription jsonb` |
| `notifications_sent` | composite `(reminder_id, fired_window)` | FK → reminders ON DELETE CASCADE |

## Subdirectories

| Directory | Purpose |
|-----------|---------|
| `schema/` | One file per table + `index.ts` barrel. Each file exports `$inferSelect` and `$inferInsert` types. |
| `migrations/` | drizzle-kit output — SQL files, snapshot JSON. Checked into version control. |

## For AI Agents

### Working In This Directory
- Import the `db` singleton from `@app/db` (resolves to `src/app/db/index.ts`).
- Do **not** wire DI here. The Unit-of-Work layer (`src/app/uow/`) handles scoped Awilix registration of `db` per request.
- `createDbClient()` is exported for the UoW factory to call with its own lifecycle; `db` is the module-level singleton for scripts and one-off use.
- drizzle-kit reads `DATABASE_URL` directly from env — it does not use `@app/config`. Pass it on the CLI: `DATABASE_URL=... npx drizzle-kit generate`.
- Migrations are **forward-only**. Author a paired `*_down.sql` manually for every migration. Apply in a transaction; never on boot.
- When adding a column or table: edit `schema/*.ts`, run `npx drizzle-kit generate`, commit both the schema change and the generated migration together.
- `timestamp` columns must use `{ withTimezone: true }` — drizzle-orm v0.45 does not export a `timestamptz` shorthand.
- The `check` helper from `drizzle-orm/pg-core` (not `drizzle-orm`) is used for CHECK constraints; use the `sql` tagged template from `drizzle-orm` for raw SQL expressions inside checks.

### Common Patterns
- Table definitions live in `schema/<table-name>.ts` and re-export via `schema/index.ts`.
- Inferred types follow the pattern: `export type Foo = typeof foos.$inferSelect; export type NewFoo = typeof foos.$inferInsert;`.
- Indexes and CHECK constraints are declared in the table's third argument (array of extras).
- Composite primary keys use `primaryKey({ columns: [...] })` from `drizzle-orm/pg-core`.

## Dependencies

### Internal
- `@app/config/app.config` — provides `config.DATABASE_URL` for the connection string.

### External
- `drizzle-orm` — table builders, query client, `sql` tag.
- `postgres` — postgres.js driver (pooled by default).
- `drizzle-kit` (dev) — migration generation and apply CLI.
