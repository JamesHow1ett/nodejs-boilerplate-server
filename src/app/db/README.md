# db — Data Layer

## Overview

Drizzle ORM with the postgres.js driver (`postgres@3`). Schema lives in `schema/`, migrations in `migrations/`.

## Generating migrations

```bash
DATABASE_URL=postgres://... npx drizzle-kit generate
```

drizzle-kit is **forward-only** — it never auto-generates rollbacks. For every new migration you must also author a paired rollback SQL file by hand (e.g. `0001_foo_down.sql` alongside `0001_foo_up.sql`).

## Applying migrations

```bash
DATABASE_URL=postgres://... npx drizzle-kit migrate
```

**Never run migrations on application boot.** Migrations are a one-shot deploy step, run once by the deployment pipeline before the new app version starts receiving traffic.

Wrap each migration in an explicit transaction where possible so the DB rolls back automatically on failure:

```sql
BEGIN;
-- migration statements
COMMIT;
```

### Recovery on partial failure

If a migration fails mid-way and cannot be rolled back automatically:

1. Stop deploying the new app version.
2. Restore from the pre-migration snapshot / point-in-time backup.
3. Replay any WAL / logical replication that accumulated during the window.
4. Fix the migration SQL and redeploy.

Keep pre-migration snapshots for every production deploy.
