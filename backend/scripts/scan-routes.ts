import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

export interface RouteEntry {
  file: string;
  controllerName: string;
  controllerPath: string;
  methodName: string;
  httpMethod: string;
  routeSubPath: string;
  fullPath: string;
  hasIdParam: boolean;
  isPublic: boolean;
  publicJustification?: string;
  guardsAndDecorators: string[];
}

export function scanAllControllers(): {
  allRoutes: RouteEntry[];
  publicRoutes: RouteEntry[];
  protectedRoutes: RouteEntry[];
  idRoutes: RouteEntry[];
  unprotectedRoutes: RouteEntry[];
} {
  const root = path.resolve(process.cwd(), 'src');
  const controllerFiles: string[] = [];

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name.endsWith('.controller.ts')) {
        controllerFiles.push(full);
      }
    }
  }

  walk(root);

  const allRoutes: RouteEntry[] = [];

  for (const filePath of controllerFiles) {
    const relFile = path.relative(process.cwd(), filePath);
    const content = fs.readFileSync(filePath, 'utf8');

    const sourceFile = ts.createSourceFile(
      filePath,
      content,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    );

    ts.forEachChild(sourceFile, (node) => {
      if (ts.isClassDeclaration(node)) {
        const className = node.name?.text ?? 'AnonymousController';
        let controllerPath = '';
        const classGuards: string[] = [];

        // Check class decorators
        const classDecorators = ts.getDecorators(node) ?? [];
        for (const dec of classDecorators) {
          const decText = dec.getText(sourceFile);
          if (decText.startsWith('@Controller')) {
            const match =
              /@Controller\(\s*(?:\[\s*['"`](.*?)['"`]|['"`](.*?)['"`]|{\s*path:\s*['"`](.*?)['"`])?/.exec(
                decText,
              );
            if (match) {
              controllerPath = match[1] || match[2] || match[3] || '';
            }
          } else if (decText.startsWith('@UseGuards')) {
            classGuards.push(decText);
          }
        }

        // Iterate class members
        for (const member of node.members) {
          if (ts.isMethodDeclaration(member)) {
            const methodName = member.name.getText(sourceFile);
            const memberDecorators = ts.getDecorators(member) ?? [];

            let httpMethod: string | null = null;
            let routeSubPath = '';
            const methodGuards: string[] = [];

            for (const dec of memberDecorators) {
              const decText = dec.getText(sourceFile);

              const httpMatch =
                /@(Get|Post|Put|Patch|Delete|Options|Head)\(\s*(?:['"`](.*?)['"`])?\s*\)/.exec(
                  decText,
                );
              if (httpMatch) {
                httpMethod = httpMatch[1]!.toUpperCase();
                routeSubPath = httpMatch[2] ?? '';
              } else if (
                decText.startsWith('@UseGuards') ||
                decText.startsWith('@Require') ||
                decText.startsWith('@Permissions')
              ) {
                methodGuards.push(decText);
              }
            }

            if (httpMethod) {
              const fullPath = (
                '/' + [controllerPath, routeSubPath].filter(Boolean).join('/')
              ).replace(/\/+/g, '/');
              const hasIdParam = /:[a-zA-Z0-9_]+/.test(fullPath);

              const allGuards = [...classGuards, ...methodGuards];

              // Check if known public route
              let isPublic = false;
              let publicJustification: string | undefined;

              if (fullPath === '/health/live' || fullPath === '/health/ready') {
                isPublic = true;
                publicJustification = 'Kubernetes container liveness & readiness health probes';
              } else if (
                fullPath === '/auth/login' ||
                fullPath === '/auth/demo-login' ||
                fullPath === '/auth/logout' ||
                fullPath === '/auth/2fa/verify' ||
                fullPath === '/auth/refresh' ||
                fullPath === '/auth/password-reset/request' ||
                fullPath === '/auth/password-reset/verify-otp' ||
                fullPath === '/auth/password-reset/confirm' ||
                /^\/auth\/invitations\/[^/]+\/accept$/.test(fullPath) ||
                fullPath === '/auth/invitations/accept' ||
                fullPath === '/auth/session/status'
              ) {
                isPublic = true;
                publicJustification =
                  'Public authentication, logout cookie revocation, MFA challenge completion, token refresh, and invite acceptance';
              } else if (
                className.includes('TenantApplicationsPublic') ||
                fullPath === '/public/v1/tenant-applications' ||
                fullPath === '/public/v1/plans'
              ) {
                isPublic = true;
                publicJustification =
                  'Public prospective institution onboarding application submission and pricing catalog (rate-limited)';
              } else if (fullPath === '/hr/documents/:docId/download') {
                isPublic = true;
                publicJustification =
                  'Signed HR document download authenticated via single-use cryptographic token';
              } else if (fullPath.startsWith('/cms/public') || className.includes('CmsPublic')) {
                isPublic = true;
                publicJustification = 'Public institutional website content and published notices';
              } else if (
                fullPath.startsWith('/recruitment/public') ||
                className.includes('RecruitmentPublic')
              ) {
                isPublic = true;
                publicJustification =
                  'Public job board postings and career application submissions';
              } else if (
                fullPath.startsWith('/admissions/apply') ||
                fullPath.startsWith('/admissions/public') ||
                fullPath === '/admissions/status'
              ) {
                isPublic = true;
                publicJustification = 'Public student admissions application portal';
              } else if (
                fullPath.startsWith('/certificates/public/verify') ||
                fullPath.startsWith('/id-cards/public/verify') ||
                fullPath.startsWith('/exams/results/public/verify')
              ) {
                isPublic = true;
                publicJustification =
                  'Public cryptographic QR-code verification for issued student credentials';
              } else if (
                fullPath.startsWith('/branding/public') ||
                fullPath.startsWith('/branding/assets')
              ) {
                isPublic = true;
                publicJustification =
                  'Public institutional branding (logo, favicon, theme) for tenant login portal';
              } else if (fullPath.startsWith('/complaints/public')) {
                isPublic = true;
                publicJustification =
                  'Public citizen/guardian complaint submission and anonymous tracking';
              } else if (fullPath.startsWith('/notices/public')) {
                isPublic = true;
                publicJustification =
                  'Publicly published academic announcements and institutional notices';
              } else if (fullPath.startsWith('/events/ical/') && httpMethod === 'GET') {
                isPublic = true;
                publicJustification =
                  'Public iCal calendar subscription feed protected by secret calendar token';
              } else if (fullPath.startsWith('/notifications/callback')) {
                isPublic = true;
                publicJustification =
                  'External provider webhook callback ingress verified by HMAC signature';
              } else if (fullPath === '/transport/trackers/ingest') {
                isPublic = true;
                publicJustification =
                  'IoT GPS tracker ingestion endpoint authenticated via device HMAC token in TransportTrackerAuthGuard';
              } else if (fullPath.startsWith('/devices/events')) {
                isPublic = true;
                publicJustification =
                  'Biometric attendance device push ingress authenticated via device token in DeviceAuthGuard';
              } else if (fullPath.startsWith('/form-fillup/admit-cards/verify/')) {
                isPublic = true;
                publicJustification =
                  'Public cryptographic QR-code verification of issued student admit cards';
              } else if (
                fullPath === '/admissions/documents/view' ||
                fullPath === '/api/v1/hr/documents/:docId/download' ||
                fullPath.startsWith('/messaging/attachments/') ||
                fullPath.startsWith('/notices/attachments/')
              ) {
                isPublic = true;
                publicJustification =
                  'Secure file retrieval authenticated via short-lived HMAC signed URL/token';
              } else if (fullPath.startsWith('/tenants/by-subdomain/')) {
                isPublic = true;
                publicJustification =
                  'Public tenant subdomain lookup returning sanitized branding metadata for login portal';
              } else if (relFile === 'src/app.controller.ts') {
                isPublic = true;
                publicJustification =
                  'Development / test suite diagnostic echo and error filter verification endpoints';
              }

              allRoutes.push({
                file: relFile,
                controllerName: className,
                controllerPath,
                methodName,
                httpMethod,
                routeSubPath,
                fullPath,
                hasIdParam,
                isPublic,
                publicJustification,
                guardsAndDecorators: allGuards,
              });
            }
          }
        }
      }
    });
  }

  const publicRoutes = allRoutes.filter((r) => r.isPublic);
  const protectedRoutes = allRoutes.filter((r) => !r.isPublic && r.guardsAndDecorators.length > 0);
  const unprotectedRoutes = allRoutes.filter(
    (r) => !r.isPublic && r.guardsAndDecorators.length === 0,
  );
  const idRoutes = allRoutes.filter((r) => r.hasIdParam);

  return {
    allRoutes,
    publicRoutes,
    protectedRoutes,
    idRoutes,
    unprotectedRoutes,
  };
}

if (process.argv[1]?.includes('scan-routes')) {
  const res = scanAllControllers();
  console.log(`[ROUTE-AUDIT] Total Discovered Endpoints: ${res.allRoutes.length}`);
  console.log(
    `[ROUTE-AUDIT] Protected Endpoints (with Guard/Permission): ${res.protectedRoutes.length}`,
  );
  console.log(`[ROUTE-AUDIT] Public Endpoints: ${res.publicRoutes.length}`);
  console.log(`[ROUTE-AUDIT] Parameterized :id Endpoints: ${res.idRoutes.length}`);
  console.log(`[ROUTE-AUDIT] Unprotected Endpoints (Violations): ${res.unprotectedRoutes.length}`);

  if (res.unprotectedRoutes.length > 0) {
    console.error('\n[FATAL] Found routes without authentication guard or public designation:');
    for (const r of res.unprotectedRoutes) {
      console.error(`  - ${r.httpMethod} ${r.fullPath} (${r.file} -> ${r.methodName})`);
    }
    process.exit(1);
  } else {
    console.log(
      '\n[PASS] 100% of routes have verified protection or documented public authorization.',
    );
  }

  console.log('\n--- PUBLIC ENDPOINTS CATALOG & JUSTIFICATIONS ---');
  for (const r of res.publicRoutes) {
    console.log(
      `[PUBLIC] ${r.httpMethod.padEnd(6)} ${r.fullPath.padEnd(42)} | Justification: ${r.publicJustification}`,
    );
  }
}
