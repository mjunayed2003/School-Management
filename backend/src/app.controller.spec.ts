import { Test, type TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController Unit Test', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  it('returns root api status', () => {
    const result = appController.getRoot();
    expect(result.status).toBe('online');
    expect(result.version).toBe('v1');
  });

  it('returns application info status "ok"', () => {
    const result = appController.getInfo();
    expect(result.status).toBe('ok');
    expect(result.timestamp).toBeDefined();
  });

  it('echoes valid message payload', () => {
    const result = appController.echoPayload({ message: 'Hello Smart Campus' });
    expect(result.message).toBe('Hello Smart Campus');
  });
});
