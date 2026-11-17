import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { ESLint } from 'eslint';
import fs from 'node:fs';
import path from 'node:path';

describe('Route Group Boundary Enforcement', () => {
  const rootDir = path.resolve(__dirname, '../../../');
  const dashFixtureDir = path.join(rootDir, 'frontend/src/app/(dashboard)/_boundary_fixtures');
  const portalFixtureDir = path.join(rootDir, 'frontend/src/app/(portal)/_boundary_fixtures');
  const platformFixtureDir = path.join(rootDir, 'frontend/src/app/(platform)/_boundary_fixtures');

  const dashViolationFile = path.join(dashFixtureDir, 'planted-portal-import.tsx');
  const dashSafeFile = path.join(dashFixtureDir, 'safe-import.tsx');
  const portalViolationFile = path.join(portalFixtureDir, 'planted-dashboard-import.tsx');
  const platformViolationFile = path.join(platformFixtureDir, 'planted-dashboard-import.tsx');

  const eslint = new ESLint({
    cwd: rootDir,
  });

  beforeAll(() => {
    fs.mkdirSync(dashFixtureDir, { recursive: true });
    fs.mkdirSync(portalFixtureDir, { recursive: true });
    fs.mkdirSync(platformFixtureDir, { recursive: true });

    // Plant (dashboard) importing from (portal)
    fs.writeFileSync(
      dashViolationFile,
      `import React from 'react';
import PortalHomePage from '../../(portal)/page.js';

export function TestDashboard() {
  return <PortalHomePage />;
}
`,
    );

    // Plant (dashboard) importing safe shared UI component
    fs.writeFileSync(
      dashSafeFile,
      `import React from 'react';
import { Button } from '../../../components/ui/button.js';

export function SafeDashboard() {
  return <Button>Safe</Button>;
}
`,
    );

    // Plant (portal) importing from (dashboard)
    fs.writeFileSync(
      portalViolationFile,
      `import React from 'react';
import DashboardHomePage from '../../(dashboard)/page.js';

export function TestPortal() {
  return <DashboardHomePage />;
}
`,
    );

    // Plant (platform) importing from (dashboard)
    fs.writeFileSync(
      platformViolationFile,
      `import React from 'react';
import DashboardHomePage from '../../(dashboard)/page.js';

export function TestPlatform() {
  return <DashboardHomePage />;
}
`,
    );
  });

  afterAll(() => {
    fs.rmSync(dashFixtureDir, { recursive: true, force: true });
    fs.rmSync(portalFixtureDir, { recursive: true, force: true });
    fs.rmSync(platformFixtureDir, { recursive: true, force: true });
  });

  it('fails with boundary violation when (dashboard) imports from (portal)', async () => {
    const results = await eslint.lintFiles([dashViolationFile]);

    const errors = results[0]?.messages || [];
    const boundaryError = errors.find((m) =>
      m.message.includes(
        'Boundary violation: (dashboard) cannot import from (portal) or (platform)',
      ),
    );

    expect(boundaryError).toBeDefined();
  });

  it('fails with boundary violation when (portal) imports from (dashboard)', async () => {
    const results = await eslint.lintFiles([portalViolationFile]);

    const errors = results[0]?.messages || [];
    const boundaryError = errors.find((m) =>
      m.message.includes(
        'Boundary violation: (portal) cannot import from (dashboard) or (platform)',
      ),
    );

    expect(boundaryError).toBeDefined();
  });

  it('fails with boundary violation when (platform) imports from (dashboard)', async () => {
    const results = await eslint.lintFiles([platformViolationFile]);

    const errors = results[0]?.messages || [];
    const boundaryError = errors.find((m) =>
      m.message.includes(
        'Boundary violation: (platform) cannot import from (dashboard) or (portal)',
      ),
    );

    expect(boundaryError).toBeDefined();
  });

  it('allows (dashboard) to import safe shared libraries and components', async () => {
    const results = await eslint.lintFiles([dashSafeFile]);

    const errors = results[0]?.messages.filter((m) => m.severity === 2) || [];
    expect(errors.length).toBe(0);
  });
});
