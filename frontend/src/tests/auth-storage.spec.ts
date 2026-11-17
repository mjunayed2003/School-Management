import { describe, it, expect, beforeEach, vi } from 'vitest';
import { apiClient } from '../lib/api-client.js';

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
}

describe('Authentication Storage Security', () => {
  let localStorageMock: MemoryStorage;
  let sessionStorageMock: MemoryStorage;

  beforeEach(() => {
    localStorageMock = new MemoryStorage();
    sessionStorageMock = new MemoryStorage();

    Object.defineProperty(window, 'localStorage', {
      value: localStorageMock,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, 'sessionStorage', {
      value: sessionStorageMock,
      configurable: true,
      writable: true,
    });

    vi.restoreAllMocks();
  });

  it('never stores auth tokens, jwt, or credentials in localStorage or sessionStorage', async () => {
    // Mock successful login response from backend
    const mockUser = {
      id: 'usr-1',
      name: 'Teacher One',
      role: 'TEACHER',
      permissions: ['attendance.read'],
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({
        'content-type': 'application/json',
        'x-request-id': 'req-test-123',
      }),
      json: async () => ({ user: mockUser }),
    });

    const res = await apiClient.post<{ user: typeof mockUser }>('/api/auth/login', {
      identifier: 'teacher@school.edu.bd',
      password: 'SafePassword123!',
    });

    expect(res.user.id).toBe('usr-1');

    // Verify localStorage contains ZERO tokens or secrets
    expect(window.localStorage.getItem('token')).toBeNull();
    expect(window.localStorage.getItem('accessToken')).toBeNull();
    expect(window.localStorage.getItem('refreshToken')).toBeNull();
    expect(window.localStorage.getItem('jwt')).toBeNull();
    expect(window.localStorage.getItem('sessionId')).toBeNull();
    expect(window.localStorage.length).toBe(0);

    // Verify sessionStorage contains ZERO tokens or secrets
    expect(window.sessionStorage.getItem('token')).toBeNull();
    expect(window.sessionStorage.getItem('accessToken')).toBeNull();
    expect(window.sessionStorage.getItem('refreshToken')).toBeNull();
    expect(window.sessionStorage.getItem('jwt')).toBeNull();
    expect(window.sessionStorage.getItem('sessionId')).toBeNull();
    expect(window.sessionStorage.length).toBe(0);

    // Verify fetch was called with credentials: 'include' (cookies only)
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        credentials: 'include',
      }),
    );
  });
});
