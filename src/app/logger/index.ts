import pino from 'pino';
import pretty from 'pino-pretty';
import { config } from '../config/app.config';
import type { DestinationStream, LoggerOptions } from 'pino';

const isDev = ['dev', 'local'].includes(config.NODE_ENV);
const fallbackLogLevel = isDev ? 'debug' : 'info';

const baseLoggerOptions: LoggerOptions = {
  level: config.API_LOG_LEVEL || fallbackLogLevel,
  formatters: {
    level: (label) => ({ level: label }),
  },
  redact: !isDev
    ? [
        'req.headers.authorization',
        'headers.*',
        '*.headers',
        'headers',
        '*.password',
        'password',
        '*.token',
        'token',
        '*.secret',
        'secret',
        '*.creditCard',
        'creditCard',
        '*.cvv',
        'cvv',
        '*.email',
        'email',
        '*.mobile',
        'mobile',
        '*.accessToken',
        'accessToken',
        '*.idToken',
        'idToken',
        '*.refreshToken',
        'refreshToken',
        '*.sessionId',
        'sessionId',
      ]
    : [],
};

/**
 * Determines the appropriate log stream based on environment and test context.
 * Uses pretty-printed output for development, standard output otherwise.
 * @param testStream Optional stream to use for testing
 * @returns The configured log destination stream
 */
const getLogStream = (testStream?: DestinationStream): DestinationStream => {
  if (testStream) return testStream;
  if (isDev) {
    return pretty({
      colorize: true,
      translateTime: 'HH:MM:ss Z',
      ignore: 'pid,hostname',
      singleLine: false,
    });
  }
  return pino.destination(1);
};

/** The main logger instance configured with base options and appropriate stream */
export const logger = pino(baseLoggerOptions, getLogStream());

/**
 * Creates logger options with the specified test stream.
 * Merges base options with the configured destination stream.
 * @param testStream Optional stream to use for testing
 * @returns Logger options with base configuration and stream
 */
export const getLoggerOptions = (
  testStream?: DestinationStream,
): LoggerOptions & { stream: DestinationStream } => {
  return {
    ...baseLoggerOptions,
    stream: getLogStream(testStream),
  };
};
