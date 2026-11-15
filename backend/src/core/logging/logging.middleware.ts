import type { NextFunction, Request, Response } from 'express';
import { pinoHttp } from 'pino-http';
import { appLogger, validateOrGenerateRequestId } from './pino.logger.js';

function getSafePath(url?: string): string {
  if (!url) return '';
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
  serializers: {
    req: (req: Request) => ({
      id: req.id,
      method: req.method,
      url: getSafePath(req.url),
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
  customSuccessMessage: (req: Request, res: Response) => {
    return `${req.method} ${getSafePath(req.url)} ${res.statusCode}`;
  },
  customErrorMessage: (req: Request, res: Response, error: Error) => {
    return `${req.method} ${getSafePath(req.url)} ${res.statusCode} - ${error.message}`;
  },
});

export function httpLoggerMiddleware(req: Request, res: Response, next: NextFunction): void {
  rawHttpLogger(req, res, next);
}

export function requestIdHeaderMiddleware(req: Request, res: Response, next: NextFunction): void {
  const rawHeader = req.headers['x-request-id'];
  const safeId = validateOrGenerateRequestId(Array.isArray(rawHeader) ? rawHeader[0] : rawHeader);
  req.id = safeId;
  res.setHeader('X-Request-Id', safeId);
  next();
}
