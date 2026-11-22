import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { GlobalExceptionsFilter } from '../src/core/errors/global-exception.filter.js';
import { requestIdHeaderMiddleware } from '../src/core/logging/logging.middleware.js';
import { createGlobalValidationPipe } from '../src/core/validation/validation.pipe.js';

describe('Runtime Foundation E2E Tests (Supertest)', () => {
  let app: INestApplication;
  let server: Server;

  beforeAll(async () => {
    // Provide safe test environment defaults
    process.env.NODE_ENV = 'test';
    process.env.PORT = '4001';
    process.env.DATABASE_URL = 'postgresql://test_user:test_pass@127.0.0.1:5432/test_db';
    process.env.ALLOWED_DEV_DB_HOST = '127.0.0.1,localhost';
    process.env.REDIS_URL = 'redis://127.0.0.1:6379';
    process.env.JWT_ACCESS_SECRET = 'a_very_long_test_secret_for_access_token_min_32';
    process.env.JWT_REFRESH_SECRET = 'a_very_long_test_secret_for_refresh_token_min_32';
    process.env.ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication({
      bodyParser: false,
    });

    app.use(requestIdHeaderMiddleware);
    // Set 10kb limit in test to verify 413 rejection reliably
    app.use(express.json({ limit: '10kb' }));
    app.use(express.urlencoded({ extended: true, limit: '10kb' }));
    app.useGlobalPipes(createGlobalValidationPipe());
    app.useGlobalFilters(new GlobalExceptionsFilter());
    app.setGlobalPrefix('api/v1');

    await app.init();
    server = app.getHttpServer() as Server;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  }, 25000);

  it('GET /api/v1/health/live returns HTTP 200 { status: "ok" }', async () => {
    const response = await request(server).get('/api/v1/health/live');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers['x-request-id']).toBeDefined();
  });

  it('GET /api/v1/health/ready returns status without leaking DB/Redis internal details', async () => {
    const response = await request(server).get('/api/v1/health/ready');
    // May be 200 if local DB/Redis running or 503 if disconnected, but NEVER leaks details
    expect([200, 503]).toContain(response.status);
    expect(response.body).toHaveProperty('status');
    expect(['ok', 'degraded']).toContain(response.body.status);

    const bodyString = JSON.stringify(response.body);
    expect(bodyString).not.toContain('postgresql://');
    expect(bodyString).not.toContain('redis://');
    expect(bodyString).not.toContain('test_pass');
  });

  it('POST /api/v1/test/echo rejects unknown fields with 400 Bad Request', async () => {
    const response = await request(server).post('/api/v1/test/echo').send({
      message: 'Valid message',
      forbiddenUnknownField: 'injected_attacker_data',
    });

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('errorCode', 'VALIDATION_ERROR');
    expect(response.body).toHaveProperty('requestId');
    expect(response.body).toHaveProperty('errors');
    expect(response.body.errors[0]).toContain('property forbiddenUnknownField should not exist');
  });

  it('POST /api/v1/test/echo rejects oversized body with 413 Payload Too Large', async () => {
    // Generate payload larger than 10kb
    const oversizedString = 'x'.repeat(15 * 1024);
    const response = await request(server)
      .post('/api/v1/test/echo')
      .send({ message: oversizedString });

    expect(response.status).toBe(413);
    expect(response.body).toHaveProperty('errorCode', 'PAYLOAD_TOO_LARGE');
    expect(response.body.message).toBe('Payload too large');
    expect(response.body).toHaveProperty('requestId');
    expect(response.body.stack).toBeUndefined();
  });

  it('GET /api/v1/test/error sanitizes unexpected exceptions with 500 and no SQL or stack traces', async () => {
    const response = await request(server).get('/api/v1/test/error');

    expect(response.status).toBe(500);
    expect(response.body).toHaveProperty('errorCode', 'INTERNAL_SERVER_ERROR');
    expect(response.body.message).toBe(
      'An internal server error occurred. Please contact support.',
    );
    expect(response.body).toHaveProperty('requestId');

    // CRITICAL: Ensure neither SQL queries nor stack traces leak to client
    const bodyStr = JSON.stringify(response.body);
    expect(bodyStr).not.toContain('SELECT * FROM');
    expect(bodyStr).not.toContain('sensitive_students_table');
    expect(bodyStr).not.toContain('.ts:');
    expect(response.body.stack).toBeUndefined();
  });

  it('preserves client-provided safe X-Request-Id across lifecycle', async () => {
    const safeClientId = 'client-custom-req-id-12345';
    const response = await request(server)
      .get('/api/v1/health/live')
      .set('X-Request-Id', safeClientId);

    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toBe(safeClientId);
  });
});
