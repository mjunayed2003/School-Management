import { validateEnvironment } from './env.schema.js';

export interface ValidatedConfig {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  directUrl?: string;
  redisUrl?: string;
  allowedDevDbHosts: string[];
}

export function extractHostnameFromDbUrl(connStr: string): string {
  try {
    const u = new URL(connStr);
    return u.hostname.toLowerCase();
  } catch {
    const match = /@([^:/]+)/.exec(connStr);
    return match?.[1]?.toLowerCase() ?? '';
  }
}

export function validateStartupConfig(env: NodeJS.ProcessEnv = process.env): ValidatedConfig {
  const config = validateEnvironment(env);
  return {
    nodeEnv: config.nodeEnv,
    port: config.port,
    databaseUrl: config.databaseUrl.unwrap(),
    ...(config.directUrl ? { directUrl: config.directUrl.unwrap() } : {}),
    ...(config.redisUrl ? { redisUrl: config.redisUrl.unwrap() } : {}),
    allowedDevDbHosts: config.allowedDevDbHosts,
  };
}
