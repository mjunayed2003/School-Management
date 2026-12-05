import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { ESLint } from 'eslint';
import fs from 'node:fs';
import path from 'node:path';

describe('ESLint Security Rule: dangerouslySetInnerHTML Ban', () => {
  const rootDir = path.resolve(__dirname, '../../../');
  const fixtureDir = path.join(rootDir, 'frontend/src/tests/_xss_fixtures');
  const xssViolationFile = path.join(fixtureDir, 'xss-violation.tsx');
  const safeComponentFile = path.join(fixtureDir, 'safe-component.tsx');

  const eslint = new ESLint({
    cwd: rootDir,
  });

  beforeAll(() => {
    fs.mkdirSync(fixtureDir, { recursive: true });

    // Plant dangerouslySetInnerHTML violation
    fs.writeFileSync(
      xssViolationFile,
      `import React from 'react';
export function XssComponent() {
  return <div dangerouslySetInnerHTML={{ __html: '<b>Attack</b>' }} />;
}
`,
    );

    // Plant safe component
    fs.writeFileSync(
      safeComponentFile,
      `import React from 'react';
export function SafeComponent() {
  return <div className="text-sm">Safe Content</div>;
}
`,
    );
  });

  afterAll(() => {
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  });

  it('fails and reports error when dangerouslySetInnerHTML is used in JSX', async () => {
    const results = await eslint.lintFiles([xssViolationFile]);

    expect(results.length).toBeGreaterThan(0);
    const errors = results[0]?.messages || [];
    const xssError = errors.find((m) =>
      m.message.includes('dangerouslySetInnerHTML is strictly banned'),
    );

    expect(xssError).toBeDefined();
    expect(xssError?.ruleId).toBe('no-restricted-syntax');
  }, 30_000);

  it('passes cleanly when standard safe JSX is used', async () => {
    const results = await eslint.lintFiles([safeComponentFile]);

    const errors = results[0]?.messages.filter((m) => m.severity === 2) || [];
    expect(errors.length).toBe(0);
  }, 30_000);
});
