import pino, { type Logger } from 'pino'

/**
 * Centralised structured logger.
 *
 * - In development we use pino-pretty for readable colored output.
 * - In production we emit one JSON object per line (the pino default),
 *   which any log aggregator (Datadog, Loki, ELK, etc.) can ingest.
 * - In test we silence logs to keep CI output clean — set LOG_LEVEL=debug
 *   to override locally.
 *
 * The exported `logger` is the root instance. For per-request loggers
 * with a `requestId` field bound, use `logger.child({ requestId })` (the
 * requestLogger middleware does this for you).
 */

const env = process.env.NODE_ENV ?? 'development'
const isProd = env === 'production'
const isTest = env === 'test'

const level = process.env.LOG_LEVEL
  ?? (isTest ? 'silent' : isProd ? 'info' : 'debug')

export const logger: Logger = pino({
  level,
  // In dev: pretty-printed, colored, readable. In prod: standard JSON lines.
  // pino-pretty is required at runtime only in dev — fine because it ships
  // as a dependency, but in prod we skip the transport entirely (faster +
  // structured JSON is what aggregators want).
  ...(isProd || isTest
    ? {}
    : {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:HH:MM:ss.l',
            ignore: 'pid,hostname',
          },
        },
      }),
  // Redact common credential-bearing fields so we never accidentally log them.
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["set-cookie"]',
      'res.headers["set-cookie"]',
      'password',
      'newPassword',
      'token',
      'tokenForDev',
      '*.password',
      '*.token',
    ],
    censor: '[redacted]',
  },
  base: {
    // Drop pid + hostname from base context — they're noise in dev and
    // adds zero signal in container-deployed prod.
    pid: undefined,
    hostname: undefined,
  },
})
