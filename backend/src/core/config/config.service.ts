import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Injectable } from '@nestjs/common';
import { AppConfig, validateEnvironment } from './env.schema.js';

function ensureEnvLoaded(): void {
  if (process.env.NODE_ENV !== 'test' && !process.env.JWT_ACCESS_SECRET) {
    const candidates = [resolve(process.cwd(), '.env'), resolve(process.cwd(), 'backend', '.env')];
    for (const p of candidates) {
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      if (existsSync(p) && typeof process.loadEnvFile === 'function') {
        try {
          process.loadEnvFile(p);
          break;
        } catch {
          // Ignore read errors
        }
      }
    }
  }
}

@Injectable()
export class ConfigService {
  private readonly config: AppConfig;

  constructor(env: NodeJS.ProcessEnv = process.env) {
    ensureEnvLoaded();
    this.config = validateEnvironment(env);
  }

  get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    return this.config[key];
  }

  get all(): Readonly<AppConfig> {
    return this.config;
  }
}
