# Node.js Fastify Boilerplate Server

A production-ready boilerplate for building REST APIs with Node.js, Fastify, TypeScript, and modern development practices.

## Features

- **Fastify Framework** — High-performance web framework with excellent plugin ecosystem
- **TypeScript** — Strict type safety with ES2022 compilation
- **Dependency Injection** — Awilix DI container for clean, testable architecture
- **Zod Validation** — Type-safe schema validation for requests, responses, and configuration
- **Structured Logging** — Pino logger with production-ready redaction and dev-mode pretty-printing
- **Error Handling** — Centralized error pipeline with structured response shapes
- **Request/Response Typing** — Type-safe HTTP with `fastify-type-provider-zod`
- **CORS & Cookies** — Pre-configured plugins for common HTTP needs
- **Code Quality** — ESLint, Prettier, and strict TypeScript configuration

## Best Usage

- REST API backends
- Microservices
- Backend-for-Frontend (BFF) layers
- Integration & webhook services
- Internal admin / operations APIs
- CRUD-heavy domain APIs
- Authentication & authorization services

### Not Recommended For

- Real-time apps dominated by WebSockets
- Server-side rendered web apps
- CPU-intensive workloads
- Simple prototypes / hackathons

## Quick Start

### Prerequisites

- Node.js 18+
- npm 9+

### Installation

```bash
git clone <repository-url>
cd nodejs-boilerplate-server
npm install
```

### Development

Start the development server with hot-reload:

```bash
npm run dev
```

The server listens on `http://0.0.0.0:3000` by default.

### Verify Setup

Test the health endpoint:

```bash
curl http://localhost:3000/health
curl http://localhost:3000/health/ping
```

## Development Commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start dev server with hot-reload (nodemon + tsx) |
| `npm run typecheck` | Type-check only (no emit) |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Run ESLint with autofix |
| `npm run format` | Format with Prettier |
| `npm run format:check` | Check Prettier formatting |
| `npm run build` | Bundle for production (esbuild → `dist/main.js`) |
| `npm run start` | Run production bundle |

## Configuration

Environment variables are validated via Zod at startup. Create a `.env` file:

```env
NODE_ENV=dev
API_PORT=3000
API_HOST=0.0.0.0
API_PROTOCOL=http
API_LOG_LEVEL=info
SHUTDOWN_TIMEOUT_MS=10000
```

**Defaults** (see `src/app/config/app.config.ts`):

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | `dev` | Environment: `local`, `dev`, or `production` |
| `API_PORT` | `3000` | Server port |
| `API_HOST` | `0.0.0.0` | Server host |
| `API_PROTOCOL` | `http` | Protocol prefix for logs |
| `API_LOG_LEVEL` | `info` | Pino log level |
| `SHUTDOWN_TIMEOUT_MS` | `10000` | Graceful shutdown timeout (ms) |

## Project Structure

```
src/
├── main.ts                          # Minimal entry point
├── server-setup.ts                  # Process-level concerns & graceful shutdown
└── app/
    ├── server.ts                    # Fastify instance setup
    ├── app.ts                       # Composition root
    ├── base/
    │   ├── service.base.ts          # Abstract service pipeline
    │   ├── service.error.ts         # ServiceError definition
    │   ├── base.controller.ts       # Thin controller base with logger
    │   └── type-safe-fetch.ts       # HTTP client with error handling
    ├── config/
    │   └── app.config.ts            # Zod-validated environment config
    ├── constants/
    │   └── http-codes.ts            # HTTP status code constants
    ├── controllers/                 # Request handlers (thin layer)
    ├── services/                    # Business logic (ServiceBase subclasses)
    ├── integrations/                # External API integrations
    ├── di/
    │   ├── dependency-injection.ts  # DI container facade
    │   └── registry/
    │       ├── controllers.registry.ts
    │       ├── services.registry.ts
    │       └── integration.registry.ts
    ├── middleware/
    │   └── global-error-handler.ts  # Centralized error handling
    ├── plugins/
    │   ├── register.ts              # Plugin registration (order-dependent)
    │   ├── axilix.plugin.ts         # Awilix DI (must run first)
    │   ├── cors.plugin.ts           # CORS configuration
    │   └── cookie.plugin.ts         # Cookie parsing
    ├── routes/                      # Route definitions
    ├── schemas/                     # Zod schemas for validation
    ├── validator/                   # Validator utility
    └── logger/                      # Logging configuration
```

## Documentation

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — Deep dive into system design, entry points, plugins, DI, services, error handling, and logging
- **[CONTRIBUTING.md](./CONTRIBUTING.md)** — Development conventions, contribution guidelines, code quality checks, and step-by-step endpoint creation
- **[CLAUDE.md](./CLAUDE.md)** — Detailed project context and design decisions

## Next Steps

1. Read [ARCHITECTURE.md](./ARCHITECTURE.md) to understand how the system is structured
2. Follow [CONTRIBUTING.md](./CONTRIBUTING.md) to start developing
3. Check `AGENTS.md` files in each `src/app/` subdirectory for local conventions
