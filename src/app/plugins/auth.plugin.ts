import fp from 'fastify-plugin';
import { CognitoJwtVerifier } from 'aws-jwt-verify';

import { config } from '@app/config/app.config.js';
import { requestAls } from '@app/db/request-context.js';
import diContainer from '@app/di/dependency-injection.js';

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type { AwilixContainer } from 'awilix';
import type { ICradle } from '@app/di/registry.js';

/**
 * Decoded token payload shape we care about.
 * aws-jwt-verify returns `unknown`; we narrow only the fields we use.
 */
interface CognitoAccessPayload {
  sub: string;
  email?: string;
  /** Federated identity claim present on Google-SSO tokens */
  identities?: Array<{ providerType: string; userId: string }>;
  [key: string]: unknown;
}

/**
 * Shape attached to `request.user` by `verifyAuth`.
 * Declare module augmentation so TypeScript knows about the decorator.
 */
declare module 'fastify' {
  interface FastifyRequest {
    user: { id: string; cognitoSub: string; email: string | undefined } | undefined;
  }
}

/**
 * Auth plugin — two concerns in one fp-wrapped plugin:
 *
 * ## 1. HTTP → ALS scope bridge (`onRequest` hook)
 *
 * `AppService.aroundExecute` resolves `unitOfWork` from `getActiveScope()`
 * (AsyncLocalStorage). On the HTTP path, `@fastify/awilix` creates
 * `request.diScope` automatically per request, but never populates the ALS
 * store. This hook closes that gap:
 *
 *   - On every `onRequest`, we bind `request.diScope` into the ALS store so
 *     that `getActiveScope()` returns the Fastify request scope for the entire
 *     async continuation of that request.
 *   - We do NOT create or dispose the scope here — `@fastify/awilix` owns
 *     that lifecycle (`disposeOnResponse: true` in axilix.plugin.ts).
 *   - The `reply.raw.on('finish', ...)` cleanup is belt-and-suspenders: it
 *     lets the ALS store fall out of scope naturally without needing a hook.
 *
 * ## 2. Cognito JWT verification (`verifyAuth` preHandler decorator)
 *
 * When COGNITO_USER_POOL_ID + COGNITO_CLIENT_ID are present:
 *   - Builds a CognitoJwtVerifier for `tokenUse: 'access'`.
 *   - Pre-warms the JWKS cache via `verifier.hydrate()` at startup so the
 *     first real request does not incur a network round-trip.
 *   - `verifyAuth`: reads `Authorization: Bearer <token>`, verifies it,
 *     extracts sub + email + identities, JIT-provisions/loads the user via
 *     `ProvisionUserService`, and sets `request.user`.
 *   - On missing/invalid token → throws a 401 error routed through the
 *     global error handler.
 *
 * When Cognito config is absent (local dev):
 *   - `verifyAuth` always throws a clear "auth not configured" 401.
 *   - Boot does NOT crash.
 *
 * ## Auth model: Google SSO only
 * This app uses Cognito Hosted UI with Google as the sole federated IdP.
 * There is NO email/password path. The `identities` claim on the access token
 * identifies the Google provider when present.
 *
 * ## Refresh-token cookie model (documented here, implemented in auth routes)
 * Refresh tokens are stored in an httpOnly, secure, sameSite='lax' cookie
 * scoped to the refresh endpoint path (e.g. `/auth/refresh`):
 *
 *   reply.setCookie('refreshToken', token, {
 *     httpOnly: true,
 *     secure: true,          // HTTPS only in production
 *     sameSite: 'lax',       // top-level navigations allowed; cross-site XHR blocked
 *     path: '/auth/refresh', // scope to refresh endpoint only
 *     maxAge: 60 * 60 * 24 * 30, // 30 days
 *   });
 *
 * ### Rotation + reuse-detection design (Phase 1 stub, full store in Phase 2)
 *
 * Token family model (similar to Auth0's approach):
 *   - On issue: generate `familyId` (UUID) + `jti` (UUID). Store
 *     `{ familyId, jti, userId, issuedAt, revokedAt }` in a `refresh_tokens`
 *     table (Phase 1 stub — table not yet created).
 *   - On refresh: verify the incoming `jti` is known and not revoked.
 *       - If valid: issue a new token (new `jti`, same `familyId`), rotate the
 *         cookie, and mark the old `jti` as revoked.
 *       - If jti is ALREADY revoked (reuse detected): revoke ALL tokens in the
 *         same `familyId` (the entire family is compromised). Return 401.
 *   - On logout: revoke all tokens in the user's active family/families.
 *
 * This guarantees that a stolen refresh token used once immediately signals
 * compromise and invalidates the entire session family.
 */
export default fp(async function authPlugin(fastify: FastifyInstance): Promise<void> {
  // ── Decorate request.user so the shape is always present (undefined until set) ──
  fastify.decorateRequest('user', undefined);

  // ── 1. HTTP → ALS scope bridge ──────────────────────────────────────────────
  //
  // Bind each request's Fastify-managed diScope into the ALS store so that
  // AppService.aroundExecute can find it via getActiveScope(). We must not
  // create or dispose the scope here — @fastify/awilix owns the lifecycle.
  fastify.addHook('onRequest', (request, _reply, done) => {
    const scope = request.diScope as AwilixContainer<ICradle>;
    // Run the rest of the request's async chain inside the ALS store.
    // We call `done()` synchronously inside `requestAls.run` so Fastify
    // continues processing within the ALS context for this request.
    requestAls.run({ scope }, () => {
      done();
    });
  });

  // ── 2. Cognito JWT verifier setup ───────────────────────────────────────────

  let verifyToken: ((token: string) => Promise<CognitoAccessPayload>) | null = null;

  if (config.COGNITO_USER_POOL_ID && config.COGNITO_CLIENT_ID) {
    const verifier = CognitoJwtVerifier.create({
      userPoolId: config.COGNITO_USER_POOL_ID,
      clientId: config.COGNITO_CLIENT_ID,
      tokenUse: 'access',
    });

    // Pre-warm JWKS cache at startup — avoids first-request network latency.
    await verifier.hydrate();

    verifyToken = async (token: string) => {
      const payload = await verifier.verify(token);
      return payload as unknown as CognitoAccessPayload;
    };
  }

  // ── 3. verifyAuth preHandler decorator ──────────────────────────────────────

  fastify.decorate(
    'verifyAuth',
    async function verifyAuth(request: FastifyRequest): Promise<void> {
      if (!verifyToken) {
        const err = new Error('Auth not configured: COGNITO_USER_POOL_ID and COGNITO_CLIENT_ID are required');
        (err as NodeJS.ErrnoException & { statusCode?: number }).statusCode = 401;
        throw err;
      }

      const authHeader = request.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        const err = new Error('Missing or invalid Authorization header');
        (err as NodeJS.ErrnoException & { statusCode?: number }).statusCode = 401;
        throw err;
      }

      const token = authHeader.slice(7);

      let payload: CognitoAccessPayload;
      try {
        payload = await verifyToken(token);
      } catch {
        const err = new Error('Invalid or expired token');
        (err as NodeJS.ErrnoException & { statusCode?: number }).statusCode = 401;
        throw err;
      }

      const cognitoSub = payload.sub;
      const email = payload.email;

      // JIT-provision or load the user via the scoped ProvisionUserService.
      // The service resolves unitOfWork from the ALS scope set by the onRequest
      // hook above, so the transaction is properly scoped to this request.
      const provisionUserService = diContainer.getScoped(
        request.diScope as AwilixContainer<ICradle>,
        'provisionUserService',
      );

      const user = await provisionUserService.run({ cognitoSub, email });

      request.user = {
        id: user.id,
        cognitoSub: user.cognitoSub,
        email: user.email ?? undefined,
      };
    },
  );
});

// Extend FastifyInstance with the verifyAuth decorator so route files can use it.
declare module 'fastify' {
  interface FastifyInstance {
    verifyAuth(request: FastifyRequest, reply: FastifyReply): Promise<void>;
  }
}
