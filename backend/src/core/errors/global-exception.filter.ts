import {
  type ArgumentsHost,
  type ExceptionFilter,
  Catch,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { appLogger } from '../logging/pino.logger.js';
import { ErrorCode, type ErrorCodeType } from './error-codes.js';

interface ErrorResponseBody {
  statusCode: number;
  errorCode: ErrorCodeType;
  message: string;
  errors?: unknown[];
  requestId: string;
  timestamp: string;
}

@Catch()
export class GlobalExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const requestId =
      (request.id as string | undefined) ??
      (request.headers['x-request-id'] as string | undefined) ??
      'unknown-req-id';

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorCode: ErrorCodeType = ErrorCode.INTERNAL_SERVER_ERROR;
    let clientMessage = 'An internal server error occurred. Please contact support.';
    let validationErrors: unknown[] | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const res = exception.getResponse();

      switch (statusCode) {
        case HttpStatus.BAD_REQUEST:
          errorCode = ErrorCode.BAD_REQUEST;
          clientMessage = 'Bad request';
          if (typeof res === 'object' && res !== null) {
            const resObj = res as Record<string, unknown>;
            if (Array.isArray(resObj['message'])) {
              errorCode = ErrorCode.VALIDATION_ERROR;
              clientMessage = 'Validation failed';
              validationErrors = resObj['message'];
            } else if (typeof resObj['message'] === 'string') {
              clientMessage = resObj['message'];
            }
          }
          break;

        case HttpStatus.UNAUTHORIZED:
          errorCode = ErrorCode.UNAUTHORIZED;
          clientMessage = 'Unauthorized';
          break;

        case HttpStatus.FORBIDDEN:
          errorCode = ErrorCode.FORBIDDEN;
          clientMessage = 'Forbidden resource';
          break;

        case HttpStatus.NOT_FOUND:
          errorCode = ErrorCode.NOT_FOUND;
          clientMessage = 'Resource not found';
          break;

        case HttpStatus.CONFLICT:
          errorCode = ErrorCode.CONFLICT;
          clientMessage = 'Resource conflict';
          break;

        case HttpStatus.PAYLOAD_TOO_LARGE:
          errorCode = ErrorCode.PAYLOAD_TOO_LARGE;
          clientMessage = 'Payload too large';
          break;

        case HttpStatus.TOO_MANY_REQUESTS:
          errorCode = ErrorCode.TOO_MANY_REQUESTS;
          clientMessage = 'Too many requests. Please try again later.';
          break;

        case HttpStatus.SERVICE_UNAVAILABLE:
          errorCode = ErrorCode.SERVICE_UNAVAILABLE;
          clientMessage = 'Service unavailable';
          break;

        default:
          errorCode = ErrorCode.INTERNAL_SERVER_ERROR;
          clientMessage = 'An internal server error occurred.';
      }
    } else if (
      (typeof exception === 'object' &&
        exception !== null &&
        (exception as { name?: string }).name === 'ZodError') ||
      (exception instanceof Error && exception.name === 'ZodError')
    ) {
      statusCode = HttpStatus.BAD_REQUEST;
      errorCode = ErrorCode.VALIDATION_ERROR;
      clientMessage = 'Validation failed';
      const zodErr = exception as {
        issues?: Array<{ path?: unknown[]; message?: string }>;
        errors?: Array<{ path?: unknown[]; message?: string }>;
      };
      const rawIssues = Array.isArray(zodErr.issues)
        ? zodErr.issues
        : Array.isArray(zodErr.errors)
          ? zodErr.errors
          : null;
      validationErrors =
        rawIssues && rawIssues.length > 0
          ? rawIssues.map((issue) => ({
              field:
                Array.isArray(issue.path) && issue.path.length > 0
                  ? issue.path.map(String).join('.')
                  : 'body',
              message: typeof issue.message === 'string' ? issue.message : 'Invalid value',
            }))
          : [{ field: 'body', message: 'Validation failed' }];
    } else if (
      typeof exception === 'object' &&
      exception !== null &&
      'type' in exception &&
      (exception as { type?: unknown }).type === 'entity.too.large'
    ) {
      // Body-parser payload too large
      statusCode = HttpStatus.PAYLOAD_TOO_LARGE;
      errorCode = ErrorCode.PAYLOAD_TOO_LARGE;
      clientMessage = 'Payload too large';
    }

    // Log the full technical error internally with stack trace and request ID (never send to client)
    // Strip query parameters from URL to avoid recording sensitive query data in log streams
    const sanitizedUrl = (request.originalUrl || request.url || '').split('?')[0];

    const errorPayload = {
      requestId,
      statusCode,
      errorCode,
      url: sanitizedUrl,
      method: request.method,
      clientIp: request.ip,
      error:
        exception instanceof Error
          ? {
              name: exception.name,
              message: exception.message,
              ...(statusCode >= 500 ? { stack: exception.stack } : {}),
            }
          : exception,
    };

    const logMsg = `<-- ${request.method} ${sanitizedUrl} ${statusCode} ${errorCode} - ${clientMessage}`;
    if (statusCode >= 500) {
      appLogger.error(errorPayload, logMsg);
    } else {
      appLogger.warn(errorPayload, logMsg);
    }

    const body: ErrorResponseBody = {
      statusCode,
      errorCode,
      message: clientMessage,
      ...(validationErrors ? { errors: validationErrors } : {}),
      requestId,
      timestamp: new Date().toISOString(),
    };

    response.status(statusCode).json(body);
  }
}
