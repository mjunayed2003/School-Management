import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiClient, clearApiCache } from '../lib/api-client';

function makeJsonResponse(payload: unknown) {
  return {
    ok: true,
    status: 200,
    headers: new Headers({
      'content-type': 'application/json',
      'x-request-id': 'req-cache-test',
    }),
    json: async () => payload,
  } as unknown as Response;
}

describe('Client In-Memory API Cache & Security Isolation', () => {
  beforeEach(() => {
    clearApiCache();
  });

  afterEach(() => {
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('caches GET responses across page switches with zero duplicate network calls', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse({ data: [{ id: 'vis-1' }] }))
      .mockResolvedValueOnce(makeJsonResponse({ data: [{ id: 'cms-1' }] }));

    global.fetch = fetchMock;

    // 1. User opens Visitors -> fetches once
    const v1 = await apiClient.get<{ data: Array<{ id: string }> }>('/api/v1/visitors?limit=20');
    expect(v1.data[0]?.id).toBe('vis-1');

    // 2. User navigates to CMS -> fetches once
    const c1 = await apiClient.get<{ data: Array<{ id: string }> }>('/api/v1/cms/pages');
    expect(c1.data[0]?.id).toBe('cms-1');

    // 3. User returns back to Visitors & CMS -> zero new fetch calls
    const v2 = await apiClient.get<{ data: Array<{ id: string }> }>('/api/v1/visitors?limit=20');
    const c2 = await apiClient.get<{ data: Array<{ id: string }> }>('/api/v1/cms/pages');

    expect(v2.data[0]?.id).toBe('vis-1');
    expect(c2.data[0]?.id).toBe('cms-1');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('deduplicates concurrent identical GET calls into a single network request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeJsonResponse({ data: [{ id: 'ast-1' }] }));
    global.fetch = fetchMock;

    const [a, b] = await Promise.all([
      apiClient.get<{ data: Array<{ id: string }> }>('/api/v1/assets?limit=20'),
      apiClient.get<{ data: Array<{ id: string }> }>('/api/v1/assets?limit=20'),
    ]);

    expect(a.data[0]?.id).toBe('ast-1');
    expect(b.data[0]?.id).toBe('ast-1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('invalidates only the mutated module + dependent modules while preserving unrelated caches', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse({ data: [{ id: 'v1' }] })) // GET visitors
      .mockResolvedValueOnce(makeJsonResponse({ data: [{ id: 'c1' }] })) // GET complaints
      .mockResolvedValueOnce(makeJsonResponse({ id: 'v2' })) // POST visitors
      .mockResolvedValueOnce(makeJsonResponse({ data: [{ id: 'v1' }, { id: 'v2' }] })); // GET visitors after mutation

    global.fetch = fetchMock;

    await apiClient.get('/api/v1/visitors');
    await apiClient.get('/api/v1/complaints');
    await apiClient.post('/api/v1/visitors', { visitorName: 'Rahim' });

    // Complaints stayed cached; Visitors re-fetches
    await apiClient.get('/api/v1/complaints');
    const visitorsAfter = await apiClient.get<{ data: Array<{ id: string }> }>('/api/v1/visitors');

    expect(visitorsAfter.data).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('invalidates dependent fee-structure cache when academic-structure is mutated', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse([{ id: 'fee-1' }]))
      .mockResolvedValueOnce(makeJsonResponse({ id: 'lvl-new' }))
      .mockResolvedValueOnce(makeJsonResponse([{ id: 'fee-1' }, { id: 'fee-2' }]));
    global.fetch = fetchMock;

    await apiClient.get('/api/v1/fee-structure/plans');
    await apiClient.post('/api/v1/academic-structure/levels', { name: 'Class 7', code: 'CLS-07' });
    const refreshedPlans = await apiClient.get<Array<{ id: string }>>(
      '/api/v1/fee-structure/plans',
    );

    expect(refreshedPlans).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('supports manual Refresh via clearApiCache(prefix) and bypassCache', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse([{ id: 'm1' }]))
      .mockResolvedValueOnce(makeJsonResponse([{ id: 'm1' }, { id: 'm2' }]));
    global.fetch = fetchMock;

    await apiClient.get('/api/v1/messaging/moderation/queue');
    clearApiCache('/api/v1/messaging');
    const refreshed = await apiClient.get<Array<{ id: string }>>(
      '/api/v1/messaging/moderation/queue',
    );

    expect(refreshed).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('wipes all cached data on branch switch or session expiry and never caches sensitive routes', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/auth/me')) return makeJsonResponse({ user: { id: 'u1' } });
      if (url.includes('/audit')) return makeJsonResponse({ logs: [] });
      if (url.includes('/pii/reveal')) return makeJsonResponse({ phone: '01700000000' });
      return makeJsonResponse({ ok: true });
    });
    global.fetch = fetchMock;

    // Sensitive routes must NEVER be served from cache
    await apiClient.get('/api/v1/auth/me');
    await apiClient.get('/api/v1/auth/me');
    await apiClient.get('/api/v1/audit');
    await apiClient.get('/api/v1/audit');
    await apiClient.get('/api/v1/students/stu-1/pii/reveal');
    await apiClient.get('/api/v1/students/stu-1/pii/reveal');
    expect(fetchMock).toHaveBeenCalledTimes(6);

    // Populate normal cache, then switch branch -> must wipe entire cache
    await apiClient.get('/api/v1/certificates');
    await apiClient.post('/api/v1/branches/switch', { targetBranchId: 'br-2' });
    await apiClient.get('/api/v1/certificates');
    expect(fetchMock).toHaveBeenCalledTimes(9);
  });
});
