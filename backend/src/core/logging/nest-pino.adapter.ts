import { Injectable, type LoggerService } from '@nestjs/common';
import { appLogger } from './pino.logger.js';

@Injectable()
export class NestPinoLogger implements LoggerService {
  private static readonly IGNORED_CONTEXTS = new Set([
    'RouterExplorer',
    'RoutesResolver',
    'InstanceLoader',
  ]);

  log(message: unknown, ...optionalParams: unknown[]): void {
    const context = optionalParams[0] as string | undefined;
    if (context && NestPinoLogger.IGNORED_CONTEXTS.has(context)) {
      return;
    }
    appLogger.info({ context }, typeof message === 'string' ? message : JSON.stringify(message));
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    appLogger.error(
      { context: optionalParams[0], trace: optionalParams[1] },
      typeof message === 'string' ? message : JSON.stringify(message),
    );
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    appLogger.warn(
      { context: optionalParams[0] },
      typeof message === 'string' ? message : JSON.stringify(message),
    );
  }

  debug?(message: unknown, ...optionalParams: unknown[]): void {
    const context = optionalParams[0] as string | undefined;
    if (context && NestPinoLogger.IGNORED_CONTEXTS.has(context)) {
      return;
    }
    appLogger.debug({ context }, typeof message === 'string' ? message : JSON.stringify(message));
  }

  verbose?(message: unknown, ...optionalParams: unknown[]): void {
    const context = optionalParams[0] as string | undefined;
    if (context && NestPinoLogger.IGNORED_CONTEXTS.has(context)) {
      return;
    }
    appLogger.trace({ context }, typeof message === 'string' ? message : JSON.stringify(message));
  }
}
