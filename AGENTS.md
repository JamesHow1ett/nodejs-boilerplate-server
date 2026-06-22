<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# nodejs-boilerplate-server

## Purpose
NodeJS + Fastify boilerplate server application written in TypeScript. Provides a production-ready starting point with structured logging (pino), dependency injection (awilix), Zod-based request/response validation, graceful shutdown handling, and a layered service/controller pattern.

## Key Files

| File | Description |
|------|-------------|
| `package.json` | Project manifest — dependencies, scripts (`dev`, `build`, `start`, `lint`, `lint:fix`, `format`, `typecheck`) |
| `tsconfig.json` | TypeScript compiler configuration — strict mode, ES2022 target, ESM module, `@app/*` path alias to `src/app/*` |
| `eslint.config.mjs` | Flat ESLint configuration using `defineConfig`, with `typescript-eslint` recommended rules and Prettier integration |
| `nodemon.json` | Dev watcher — runs `tsx src/main.ts`, watches `src/`, ext `ts` |
| `.prettierrc` | Prettier config — single quotes, semicolons, trailing commas, 100 col, 2-space tab |
| `.prettierignore` | Excludes `node_modules/` and `dist/` from formatting |
| `.gitignore` | Excludes `node_modules/` and `dist/` from git |
| `.tool-versions` | asdf/mise tool version pinning |

## Subdirectories

| Directory | Purpose |
|-----------|---------|
| `src/` | Application TypeScript source (see `src/AGENTS.md`) |
| `.vscode/` | Editor settings — pins workspace TypeScript SDK to `node_modules/typescript/lib` |
| `dist/` | Build output produced by `npm run build` (gitignored) |
| `node_modules/` | Installed dependencies (gitignored) |
| `.omc/` | oh-my-claudecode state directory (session caches, plans, logs) |

## For AI Agents

### Working In This Directory
- This is an ESM project (`"type": "module"` in package.json, esbuild `format: 'esm'`, tsx ESM dev) — keep that in mind when adding new modules or thinking about CJS-only deps.
- Builds use `esbuild` to bundle `src/main.ts` to `dist/main.js`, with all `node_modules` left as externals (`--packages=external`).
- Always use the `@app/*` path alias when importing from inside `src/app/*` — it is defined in `tsconfig.json`.
- TypeScript is `strict: true`; no `any` shortcuts.
- Use `npm run dev` for hot reload via `nodemon` + `tsx`.

### Testing Requirements
- No test framework is configured yet; verify changes by running `npm run typecheck`, `npm run lint`, and `npm run build`.
- Manual smoke test: `npm run dev`, then `curl http://localhost:3000/health` and `curl http://localhost:3000/health/ping`.

### Common Patterns
- Fastify plugins are wrapped with `fastify-plugin` (`fp`) for decorator scoping.
- All HTTP routes use Zod schemas via `fastify-type-provider-zod`.
- Dependency wiring goes through the Awilix-backed `diContainer` facade in `src/app/di/`.
- Errors are funneled through the global error handler middleware.

## Dependencies

### External (runtime)
- `fastify` (~5.8) — HTTP framework
- `@fastify/awilix`, `awilix` — dependency injection
- `@fastify/cookie`, `@fastify/cors` — Fastify ecosystem plugins
- `fastify-plugin` (~5.1) — plugin encapsulation helper
- `fastify-type-provider-zod` — Zod-based schema validation/serialization
- `zod` (^4) — schema validation
- `pino`, `pino-pretty` — structured logging

### External (dev)
- `typescript`, `@types/node`, `tsx` — TS toolchain
- `esbuild` — production bundler
- `eslint`, `typescript-eslint`, `@eslint/js`, `eslint-config-prettier` — linting
- `prettier` — formatter
- `nodemon` — dev watcher

<!-- MANUAL: Add custom project notes below this line; they are preserved on regeneration. -->
