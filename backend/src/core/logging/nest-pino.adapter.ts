import { Injectable, type LoggerService } from '@nestjs/common';
import { appLogger } from './pino.logger.js';

@Injectable()
export class NestPinoLogger implements LoggerService {
  log(message: unknown, ...optionalParams: unknown[]): void {
    appLogger.info(
      { context: optionalParams[0] },
      typeof message === 'string' ? message : JSON.stringify(message),
    );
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
    appLogger.debug(
      { context: optionalParams[0] },
      typeof message === 'string' ? message : JSON.stringify(message),
    );
  }

  verbose?(message: unknown, ...optionalParams: unknown[]): void {
    appLogger.trace(
      { context: optionalParams[0] },
      typeof message === 'string' ? message : JSON.stringify(message),
    );
  }
}
