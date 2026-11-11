import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const url = request.nextUrl;
  const hostname = request.headers.get('host') || 'localhost:3000';

  // Strip port if present
  const currentHost = hostname.split(':')[0];

  // Base platform domains
  const rootDomains = ['localhost', 'yoursaas.com', 'app.yoursaas.com', 'admin.yoursaas.com'];

  // Determine if this is a subdomain tenant
  let subdomain: string | null = null;
  const isLocalhost = currentHost.endsWith('localhost');

  if (isLocalhost) {
    const parts = currentHost.split('.');
    if (parts.length > 1 && parts[0] !== 'localhost' && parts[0] !== 'www') {
      subdomain = parts[0];
    }
  } else if (!rootDomains.includes(currentHost)) {
    const parts = currentHost.split('.');
    if (parts.length > 2 && parts[0] !== 'www' && parts[0] !== 'app') {
      subdomain = parts[0];
    }
  }

  // Clone headers and inject tenant subdomain if present
  const requestHeaders = new Headers(request.headers);
  if (subdomain) {
    requestHeaders.set('x-school-subdomain', subdomain);
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};

