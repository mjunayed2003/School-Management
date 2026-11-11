const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

export interface ApiResponse<T = any> {
  data?: T;
  error?: string;
  status: number;
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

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

