import { type ArgumentsHost, HttpStatus } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ErrorCode } from './error-codes.js';
import { GlobalExceptionsFilter } from './global-exception.filter.js';

interface ErrorResponsePayload {
  statusCode: number;
  errorCode: string;
  message: string;
  requestId: string;
  stack?: string;
  trace?: string;
}

describe('Core Foundation - GlobalExceptionsFilter', () => {
  it('never exposes stack traces or SQL in error response', () => {
    const filter = new GlobalExceptionsFilter();

    const responseRef: { body: ErrorResponsePayload | null; status: number } = {
      body: null,
      status: 0,
    };

    const mockResponse = {
      status: vi.fn((code: number) => {
        responseRef.status = code;
        return {
          json: vi.fn((payload: ErrorResponsePayload) => {
            responseRef.body = payload;
          }),
        };
      }),
    };

    const mockRequest = {
      id: 'req-trace-test-uuid',
      url: '/api/v1/students/search',
      method: 'GET',
      headers: { 'x-request-id': 'req-trace-test-uuid' },
      ip: '127.0.0.1',
    };

    const mockHost: ArgumentsHost = {
      switchToHttp: () => ({
        getResponse: () => mockResponse,
        getRequest: () => mockRequest,
        getNext: () => vi.fn(),
      }),
    } as unknown as ArgumentsHost;

    // Simulate an unexpected internal database error with SQL and file paths in stack
    const technicalDbError = new Error(
      'syntax error at or near "SELECT * FROM students WHERE id = 123" at line 42 in /var/app/db.ts',
    );
    technicalDbError.stack =
      'Error: syntax error at or near SELECT * FROM students\n    at query (/var/app/backend/node_modules/pg/client.js:100:15)';

    filter.catch(technicalDbError, mockHost);

    expect(responseRef.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(responseRef.body).not.toBeNull();
    const body = responseRef.body!;
    expect(body.statusCode).toBe(500);
    expect(body.errorCode).toBe(ErrorCode.INTERNAL_SERVER_ERROR);
    expect(body.requestId).toBe('req-trace-test-uuid');

    // CRITICAL: The client must NEVER receive stack, SQL, or internal error text
    expect(body.message).toBe('An internal server error occurred. Please contact support.');
    expect(body.stack).toBeUndefined();
    expect(body.trace).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain('SELECT * FROM students');
    expect(JSON.stringify(body)).not.toContain('/var/app/backend');
  });
});
