import type { NextFunction, Request, Response } from 'express';
import { pinoHttp } from 'pino-http';
import { appLogger, validateOrGenerateRequestId } from './pino.logger.js';

function getSafePath(req: Request): string {
  const url = req.originalUrl || req.url || '';
  return url.split('?')[0] ?? '';
}

const rawHttpLogger = pinoHttp({
  logger: appLogger,
  genReqId: (req: Request) => {
    const rawHeader = req.headers['x-request-id'];
    const safeId = validateOrGenerateRequestId(Array.isArray(rawHeader) ? rawHeader[0] : rawHeader);
    req.id = safeId;
    return safeId;
  },
  customLogLevel: (_req, res, err) => {
    if (res.statusCode >= 500 || err) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  customReceivedMessage: (req) => {
    return `--> ${req.method} ${getSafePath(req as Request)}`;
  },
  customSuccessMessage: (req, res, responseTime) => {
    return `<-- ${req.method} ${getSafePath(req as Request)} ${res.statusCode} (${responseTime}ms)`;
  },
  customErrorMessage: (req, res, error) => {
    return `<-- ${req.method} ${getSafePath(req as Request)} ${res.statusCode} - ${error.message}`;
  },
  serializers: {
    req: (req: Request) => ({
      id: req.id,
      method: req.method,
      url: getSafePath(req),
      query: req.query,
      params: req.params,
      headers: {
        host: req.headers.host,
        'user-agent': req.headers['user-agent'],
        'x-request-id': req.headers['x-request-id'],
      },
      remoteAddress: req.ip,
    }),
    res: (res: Response) => ({
      statusCode: res.statusCode,
    }),
  },
});

export function httpLoggerMiddleware(req: Request, res: Response, next: NextFunction): void {
  const isDev = process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test';
  const start = Date.now();
  const safePath = getSafePath(req);
  const method = req.method;

  if (isDev && safePath !== '/favicon.ico') {
    const time = new Date().toLocaleTimeString();
    const host = (req.headers['x-forwarded-host'] || req.headers.host || 'unknown') as string;
    process.stdout.write(
      `\x1b[32m[Nest]\x1b[39m ${process.pid}  - ${time} \x1b[32m    LOG\x1b[39m \x1b[33m[HTTP]\x1b[39m \x1b[36m-->\x1b[39m \x1b[32m${method}\x1b[39m ${safePath} \x1b[90m(Host: ${host})\x1b[39m\n`,
    );

    res.on('finish', () => {
      const duration = Date.now() - start;
      const status = res.statusCode;
      const statusColor = status >= 500 ? '\x1b[31m' : status >= 400 ? '\x1b[33m' : '\x1b[32m';
      const finishTime = new Date().toLocaleTimeString();
      process.stdout.write(
        `\x1b[32m[Nest]\x1b[39m ${process.pid}  - ${finishTime} \x1b[32m    LOG\x1b[39m \x1b[33m[HTTP]\x1b[39m \x1b[35m<--\x1b[39m \x1b[32m${method}\x1b[39m ${safePath} ${statusColor}${status}\x1b[39m \x1b[90m(${duration}ms)\x1b[39m\n`,
      );
    });
  }

  rawHttpLogger(req, res, next);
}

export function requestIdHeaderMiddleware(req: Request, res: Response, next: NextFunction): void {
  const rawHeader = req.headers['x-request-id'];
  const safeId = validateOrGenerateRequestId(Array.isArray(rawHeader) ? rawHeader[0] : rawHeader);
  req.id = safeId;
  res.setHeader('X-Request-Id', safeId);
  next();
}
