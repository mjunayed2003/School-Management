import * as fs from 'fs';
import * as path from 'path';

export interface LocalAuditEntry {
  level: 'INFO' | 'WARN' | 'ERROR';
  action: string;
  message: string;
  details?: Record<string, unknown>;
}

export class LocalAuditLogger {
  private readonly logPath: string;

  constructor(logDir: string) {
    const resolved = path.resolve(logDir);
    if (!fs.existsSync(resolved)) {
      fs.mkdirSync(resolved, { recursive: true, mode: 0o700 });
    }
    this.logPath = path.join(resolved, 'bridge-audit.log');
  }

  log(entry: LocalAuditEntry): void {
    const line = JSON.stringify({
      timestamp: new Date().toISOString(),
      ...entry,
    });
    fs.appendFileSync(this.logPath, `${line}\n`, { encoding: 'utf8', mode: 0o600 });
  }

  getLogPath(): string {
    return this.logPath;
  }
}
