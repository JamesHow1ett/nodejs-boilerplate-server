export const HTTP_CODES = {
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  REDIRECT: 302,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  INTERNAL_SERVER_ERROR: 500,
  NOT_IMPLEMENTED: 501,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504,
} as const;

export const HTTP_CODES_WILDCARDS = {
  /**
   * Wildcard for all 4xx business errors
   */
  SERVICE_ERROR_WILDCARD: '4xx',
  /**
   * Wildcard for all 5xx server errors
   */
  SERVER_ERROR_WILDCARD: '5xx',
};

export type HttpCode = keyof typeof HTTP_CODES;
export type HttpCodeWildcard = keyof typeof HTTP_CODES_WILDCARDS;
