import { Injectable } from '@nestjs/common';
import { AppConfig, validateEnvironment } from './env.schema.js';

@Injectable()
export class ConfigService {
  private readonly config: AppConfig;

  constructor(env: NodeJS.ProcessEnv = process.env) {
    this.config = validateEnvironment(env);
  }

  get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    return this.config[key];
  }

  get all(): Readonly<AppConfig> {
    return this.config;
  }
}
