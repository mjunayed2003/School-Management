const BASE_HOST =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export interface ApiResponse<T = any> {
  data?: T;
  error?: string;
  status: number;
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  // Smart endpoint normalization supporting both prefixed and non-prefixed controllers
  let path = cleanEndpoint;
  if (
    !path.startsWith('/api/') &&
    !path.startsWith('/attendance') &&
    !path.startsWith('/exam') &&
    !path.startsWith('/finance') &&
    !path.startsWith('/operations') &&
    !path.startsWith('/lms') &&
    !path.startsWith('/ai') &&
    !path.startsWith('/webhooks')
  ) {
    path = `/api/v1${cleanEndpoint}`;
  }

  const url = `${BASE_HOST}${path}`;

  const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
  const subdomain =
    typeof window !== 'undefined' ? localStorage.getItem('school_subdomain') : null;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (subdomain) {
    headers['x-school-subdomain'] = subdomain;
  }

  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      return {
        error: data?.message || data?.error || `HTTP ${res.status} Error`,
        status: res.status,
      };
    }

    return {
      data,
      status: res.status,
    };
  } catch (err: any) {
    return {
      error: err.message || 'Network request failed',
      status: 500,
    };
  }
}
