import { logger } from '../logger';

export type ResponseParseStrategy<TResponse = unknown> = {
  matches: (contentType: string) => boolean;
  parse: (response: Response) => Promise<TResponse>;
};

export type TransformStrategy = 'json' | 'text' | 'buffer' | 'auto';

/**
 * Options for customizing response parsing behavior in `typeSafeFetch`.
 */
export type TypeSafeFetchOptions = {
  /**
   * Selects how the response body should be parsed.
   * - `auto`: infer based on the response `content-type`.
   * - `json`: parse with `response.json()`.
   * - `text`: parse with `response.text()`.
   * - `buffer`: parse with `response.arrayBuffer()`.
   */
  transformStrategy?: TransformStrategy;
};

interface HttpErrorOptions extends ErrorOptions {
  statusCode: number;
  statusText: string;
}

export class HttpError extends Error {
  public statusCode: number;
  public statusText: string;

  constructor(message: string, options: HttpErrorOptions) {
    super(message ?? `HTTP Error: ${options.statusCode} ${options.statusText}`, options);
    this.statusCode = options.statusCode;
    this.statusText = options.statusText;
    this.name = 'HttpError';
  }
}

const getResponseParseStrategies = <TResponse>(
  strategy?: TransformStrategy,
): ResponseParseStrategy<TResponse> => {
  const strategies: Record<TransformStrategy, ResponseParseStrategy<TResponse>> = {
    auto: {
      matches: (value) => value.length > 0,
      parse: async (response) => {
        const contentType = response.headers.get('content-type') ?? '';
        const normalizedContentType = contentType.toLowerCase();

        if (normalizedContentType.includes('application/json')) {
          return (await response.json()) as Promise<TResponse>;
        }

        if (normalizedContentType.startsWith('text/') || normalizedContentType.includes('text/')) {
          return (await response.text()) as unknown as Promise<TResponse>;
        }

        return (await response.arrayBuffer()) as unknown as Promise<TResponse>;
      },
    },
    json: {
      matches: () => true,
      parse: async (response) => (await response.json()) as Promise<TResponse>,
    },
    text: {
      matches: () => true,
      parse: async (response) => (await response.text()) as unknown as Promise<TResponse>,
    },
    buffer: {
      matches: () => true,
      parse: async (response) => (await response.arrayBuffer()) as unknown as Promise<TResponse>,
    },
  };

  return strategies[strategy ?? 'auto'];
};

/**
 * Type-safe wrapper around the native `fetch` API.
 *
 * @example
 * ```typescript
 * const data = await typeSafeFetch<IData>('/api/data');
 * ```
 *
 * @param input Request URL or Request object.
 * @param init Fetch options (method, headers, body, etc.).
 * @param options Response parsing options. Default `transformStrategy` is set to `auto`
 * @returns Parsed response body typed as `TResponse`.
 * @throws HttpError when the response is not ok (non-2xx).
 */
export async function typeSafeFetch<TResponse = unknown>(
  input: RequestInfo | URL,
  init?: RequestInit,
  options: TypeSafeFetchOptions = { transformStrategy: 'auto' },
): Promise<TResponse> {
  const response = await fetch(input, init);

  if (!response.ok) {
    logger.debug(response);

    let errorMessage: string;
    let cause: Error | null = null;

    try {
      const bodyText = await response.text();
      errorMessage = `Fetch failed (${response.status} ${response.statusText}): ${bodyText}`;
    } catch (error) {
      errorMessage = `Fetch failed (${response.status} ${response.statusText})`;
      cause = error as Error;
    }

    throw new HttpError(errorMessage, {
      statusCode: response.status,
      statusText: response.statusText,
      cause,
    });
  }

  const strategy = getResponseParseStrategies<TResponse>(options.transformStrategy);

  if (!strategy) {
    const childLogger = logger.child({ utils: 'type-safe-fetch' });
    childLogger.debug(
      `[UTILS TypeSafeFetch] Unknown transform strategy: ${String(options.transformStrategy)}`,
    );
    childLogger.debug('[UTILS TypeSafeFetch] Using default "auto" strategy');

    const defaultTransformStrategy = getResponseParseStrategies<TResponse>('auto');

    return defaultTransformStrategy.parse(response);
  }

  return strategy.parse(response);
}
