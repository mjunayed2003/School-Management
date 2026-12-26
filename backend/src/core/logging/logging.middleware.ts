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
    const expressReq = req as Request;
    const host = (expressReq.headers['x-forwarded-host'] ||
      expressReq.headers.host ||
      '') as string;
    const hostSuffix = host ? ` (Host: ${host})` : '';
    return `--> ${req.method} ${getSafePath(expressReq)}${hostSuffix}`;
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
  // Single structured HTTP log stream (pinoHttp + createDevStream in dev); avoids duplicate dev log lines.
  rawHttpLogger(req, res, next);
}

export function requestIdHeaderMiddleware(req: Request, res: Response, next: NextFunction): void {
  const rawHeader = req.headers['x-request-id'];
  const safeId = validateOrGenerateRequestId(Array.isArray(rawHeader) ? rawHeader[0] : rawHeader);
  req.id = safeId;
  res.setHeader('X-Request-Id', safeId);
  next();
}
