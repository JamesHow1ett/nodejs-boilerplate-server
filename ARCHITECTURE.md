# Architecture

## Entry Point Architecture

The startup path is intentionally layered for separation of concerns:

```mermaid
flowchart TD
    A[dist/main.js<br/>esbuild bundle] --> B[src/main.ts<br/>minimal entry]
    B --> C[src/server-setup.ts<br/>process-level concerns]
    C --> D[src/app/server.ts<br/>Fastify instance setup]
    D --> E[src/app/app.ts<br/>composition root]
    E --> F[Plugins]
    E --> G[Error Handler]
    E --> H[Routes]

    C -.->|SIGTERM/SIGINT| I[gracefulShutdown]
    C -.->|uncaughtException| I
    C -.->|unhandledRejection| I
    I -.->|timeout| J[Force exit]

    style A fill:#1e3a5f,color:#fff
    style C fill:#5f1e3a,color:#fff
    style E fill:#3a5f1e,color:#fff
```

**Why layers matter:**

- **main.ts**: Compiled by esbuild; only invokes `startApplication()`
- **server-setup.ts**: Handles process signals (SIGTERM/SIGINT), uncaught exceptions, and graceful shutdown with timeout
- **server.ts**: Fastify-specific: type provider setup, logger configuration, listen
- **app.ts**: Plugin registration and route setup (order-dependent)

## Plugin Load Order

Plugins are registered in a specific order — **do not reorder without testing all routes**:

```mermaid
flowchart LR
    A[Fastify Instance] --> B[axilix.plugin.ts<br/>Awilix DI]
    B --> C[cors.plugin.ts<br/>CORS]
    C --> D[cookie.plugin.ts<br/>Cookies]
    D --> E[Global Error Handler]
    E --> F[Routes]

    B -.->|diContainer.initialize| G[(DI Container)]
    F -.->|diContainer.get| G

    style B fill:#5f1e3a,color:#fff
    style G fill:#1e3a5f,color:#fff
```

1. **axilix.plugin.ts** (Awilix DI) — Must run first; routes resolve dependencies at registration time
2. **cors.plugin.ts** — CORS configuration
3. **cookie.plugin.ts** — Cookie parsing

## Dependency Injection

The `diContainer` singleton wraps Awilix and exposes:

- `initialize(fastify)` — Initialize DI on server startup
- `get(name)` — Resolve dependencies (singletons by default)
- `getScoped(name)` — Resolve scoped instances

```mermaid
flowchart TD
    A[ICradle] --> B[IControllersCradle]
    A --> C[IServicesCradle]
    A --> D[IIntegrationsCradle]

    B --> B1[UserController]
    B --> B2[HealthController]
    B --> B3[...]

    C --> C1[CreateUserService]
    C --> C2[GetUserService]
    C --> C3[...]

    D --> D1[PaymentGateway]
    D --> D2[EmailClient]
    D --> D3[...]

    E[Route Handler] -.->|diContainer.get| A

    style A fill:#1e3a5f,color:#fff
    style B fill:#3a5f1e,color:#fff
    style C fill:#5f3a1e,color:#fff
    style D fill:#5f1e3a,color:#fff
```

**Resolvable names** are defined in `ICradle`, composed from three registries:

- `IControllersCradle` — Controllers (singletons)
- `IServicesCradle` — Business logic services
- `IIntegrationsCradle` — External integrations

When adding a new injectable, update both the interface entry and the registration pair in the same registry file.

## Service Layer Pipeline

`ServiceBase`, `ServiceError`, and `Validator` are provided by the external **[`@oskorokhod/usecase`](https://www.npmjs.com/package/@oskorokhod/usecase)** package (extracted from this repo, published on the public npm registry — see `CLAUDE.md` → "Consuming @oskorokhod/usecase"). Import them from `'@oskorokhod/usecase'`.

All business logic inherits `ServiceBase<TValidParams, TServiceResult>` and follows this pipeline:

```mermaid
flowchart TD
    A[run inputData] --> B[validate]
    B -->|invalid| Z1[throw ServiceError<br/>VALIDATION_ERROR]
    B -->|valid| C[checkPermissions]
    C -->|denied| Z2[throw ServiceError<br/>UNAUTHORIZED]
    C -->|granted| D[aroundExecute]
    D --> E[execute]
    E -->|success| F[onSuccess]
    E -->|error| G[onError]
    F --> H[Return Result]
    G --> Z3[Propagate Error]

    style B fill:#1e3a5f,color:#fff
    style C fill:#5f3a1e,color:#fff
    style D fill:#3a5f1e,color:#fff
    style E fill:#5f1e3a,color:#fff
    style Z1 fill:#7a1e1e,color:#fff
    style Z2 fill:#7a1e1e,color:#fff
    style Z3 fill:#7a1e1e,color:#fff
```

- **Validation**: Static Zod schema cached per subclass; use `validateWithRules<T>()` for ad-hoc validation
- **Permissions**: Override `checkPermissions()` to enforce access control
- **Execution**: Override `execute()` for business logic
- **Wrapping**: Override `aroundExecute()` for cross-cutting concerns (transactions, retries)
- **Handlers**: Override `onSuccess()` / `onError()` for post-execution logic

Validation failures throw `ServiceError` with structured `fields` (auto-converted from ZodError) and a `code`.

## Error Handling

The global error handler maps errors to HTTP responses:

```mermaid
flowchart TD
    A[Thrown Error] --> B{Has statusCode?}
    B -->|yes| C[Use error.statusCode]
    B -->|no| D{Has validation field?}
    D -->|yes| E[400 Bad Request<br/>Validation Error]
    D -->|no| F[500 Internal Server Error]

    C --> G[Format Response<br/>TErrorSchema]
    E --> G
    F --> G

    G --> H1[Structured:<br/>fields + code]
    G --> H2[Generic Record]
    G --> H3[Plain String]

    style E fill:#7a5f1e,color:#fff
    style F fill:#7a1e1e,color:#fff
    style G fill:#1e3a5f,color:#fff
```

- Errors with `statusCode` → that status code
- Errors with `validation` field → 400 Bad Request
- All others → 500 Internal Server Error

Response shape (`TErrorSchema`) accepts:
- Structured: `{ fields, code }`
- Generic record: `{ [key: string]: unknown }`
- Plain string: `"Error message"`

## Validation & Type Safety

**Configuration**: Parsed at import time via Zod in `src/app/config/app.config.ts`

```typescript
import { config } from '@app/config/app.config';
// Access config values directly, never process.env
```

**Requests/Responses**: Use `fastify-type-provider-zod`; schemas live in `src/app/schemas/*.schema.ts`

```typescript
const route = async (request, reply) => {
  // Request and reply are type-safe
};
```

**HTTP Status Codes**: Use `HTTP_CODES.*` constants instead of literals

```typescript
reply.code(HTTP_CODES.OK).send(data);
```

## Logging

Pino logger with environment-aware configuration:

```mermaid
flowchart LR
    A[Root Logger] -->|NODE_ENV=dev| B[pino-pretty<br/>Redaction OFF]
    A -->|NODE_ENV=production| C[JSON Output<br/>Redaction ON]

    A --> D[Child Logger:<br/>Controller A]
    A --> E[Child Logger:<br/>Controller B]
    A --> F[Child Logger:<br/>Service X]

    D -.->|context tag| G[Structured Output]
    E -.->|context tag| G
    F -.->|context tag| G

    style B fill:#3a5f1e,color:#fff
    style C fill:#5f1e3a,color:#fff
```

- **Dev mode** (`NODE_ENV === 'dev'`): Pretty-printing enabled, redaction disabled
- **Production**: Redaction list active (extend when adding sensitive fields)

Each controller receives a child logger tagged with context:

```typescript
this.logger.info('message', { context: 'ControllerName' });
```

## End-to-End Request Flow

How a request travels through the system:

```mermaid
sequenceDiagram
    participant Client
    participant Fastify
    participant Route
    participant Controller
    participant Service
    participant Integration
    participant ErrorHandler

    Client->>Fastify: HTTP Request
    Fastify->>Fastify: Zod Schema Validation
    Fastify->>Route: Route Handler
    Route->>Controller: diContainer.get('controller')
    Controller->>Service: service.run(input)

    activate Service
    Service->>Service: validate()
    Service->>Service: checkPermissions()
    Service->>Service: aroundExecute()
    Service->>Integration: external API call
    Integration-->>Service: response
    Service->>Service: onSuccess()
    deactivate Service

    alt Success
        Service-->>Controller: result
        Controller-->>Route: response data
        Route-->>Fastify: reply.send()
        Fastify-->>Client: 2xx Response
    else Error thrown
        Service--xErrorHandler: ServiceError
        ErrorHandler->>ErrorHandler: Map to HTTP status
        ErrorHandler-->>Fastify: TErrorSchema
        Fastify-->>Client: 4xx/5xx Response
    end
```
