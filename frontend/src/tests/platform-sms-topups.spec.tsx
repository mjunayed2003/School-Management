import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PlatformSmsTopupsClient } from '../app/(platform)/platform/sms-topups/_components/sms-topups-client';
import { apiClient, clearApiCache } from '../lib/api-client';

const SAMPLE_PENDING_REQUEST = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  tenantId: '11111111-1111-1111-1111-111111111111',
  requestedBy: '33333333-3333-4333-8333-333333333333',
  amountPoisha: 100000,
  paymentMethod: 'BKASH' as const,
  transactionId: 'BKS9A8X2KP',
  senderNumber: '01711223344',
  senderNumberMasked: '017****3344',
  hasPaymentProof: true,
  proofMimeType: 'image/webp',
  proofSizeBytes: 42000,
  note: 'Monthly SMS recharge',
  status: 'PENDING' as const,
  reviewedBy: null,
  reviewedAt: null,
  reviewNote: null,
  createdAt: '2026-12-14T00:00:00Z',
  updatedAt: '2026-12-14T00:00:00Z',
  tenant: {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Al-Noor Madrasa',
    nameBn: 'আল-নূর মাদ্রাসা',
    subdomain: 'al-noor',
  },
};

describe('Platform Super Admin SMS Top-up Approval Page (/platform/sms-topups)', () => {
  afterEach(() => {
    cleanup();
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('loads pending SMS top-up requests, displays R2 screenshot proof, and approves to credit wallet', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path.endsWith('/proof')) {
        return {
          url: 'https://r2.example.cloudflarestorage.com/signed-proof.webp',
          expiresInSeconds: 300,
          mimeType: 'image/webp',
          sizeBytes: 42000,
          provider: 'r2',
        };
      }
      return {
        items: [SAMPLE_PENDING_REQUEST],
        summary: {
          pendingCount: 1,
          approvedCount: 4,
          rejectedCount: 1,
          pendingAmountPoisha: 100000,
        },
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      };
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      request: { ...SAMPLE_PENDING_REQUEST, status: 'APPROVED' },
      wallet: {
        walletId: 'w-1',
        tenantId: SAMPLE_PENDING_REQUEST.tenantId,
        balancePoisha: 150000,
      },
    });

    render(<PlatformSmsTopupsClient />);

    await waitFor(() => {
      expect(screen.getByTestId('platform-sms-topups-table').textContent).toContain('BKS9A8X2KP');
      expect(screen.getByTestId('platform-sms-topups-table').textContent).toContain(
        'আল-নূর মাদ্রাসা',
      );
      expect(screen.getByTestId('platform-sms-topups-table').textContent).toContain('01711223344');
      expect(screen.getByTestId(`view-proof-${SAMPLE_PENDING_REQUEST.id}`)).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId(`approve-topup-${SAMPLE_PENDING_REQUEST.id}`));
    await waitFor(() => {
      const img = screen.getByTestId('approve-modal-proof-img') as HTMLImageElement;
      expect(img.src).toContain('r2.example.cloudflarestorage.com');
    });
    fireEvent.change(screen.getByLabelText(/অ্যাডমিন নোট/i), {
      target: { value: 'bKash verified' },
    });
    fireEvent.click(screen.getByTestId('confirm-approve-topup-btn'));

    await waitFor(() =>
      expect(postSpy).toHaveBeenCalledWith(
        `/api/v1/platform/sms-topup-requests/${SAMPLE_PENDING_REQUEST.id}/approve`,
        { reviewNote: 'bKash verified' },
        { skipAuthRefresh: true },
      ),
    );
  });

  it('requires a rejection reason before calling reject endpoint', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      items: [SAMPLE_PENDING_REQUEST],
      summary: {
        pendingCount: 1,
        approvedCount: 0,
        rejectedCount: 0,
        pendingAmountPoisha: 100000,
      },
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      ...SAMPLE_PENDING_REQUEST,
      status: 'REJECTED',
    });

    render(<PlatformSmsTopupsClient />);

    await waitFor(() =>
      expect(screen.getByTestId(`reject-topup-${SAMPLE_PENDING_REQUEST.id}`)).toBeTruthy(),
    );

    fireEvent.click(screen.getByTestId(`reject-topup-${SAMPLE_PENDING_REQUEST.id}`));
    // Attempt reject with empty reason -> should fail client validation and not call API
    fireEvent.click(screen.getByTestId('confirm-reject-topup-btn'));
    expect(postSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/প্রত্যাখ্যানের কারণ/i), {
      target: { value: 'TrxID not matched' },
    });
    fireEvent.click(screen.getByTestId('confirm-reject-topup-btn'));

    await waitFor(() =>
      expect(postSpy).toHaveBeenCalledWith(
        `/api/v1/platform/sms-topup-requests/${SAMPLE_PENDING_REQUEST.id}/reject`,
        { reviewNote: 'TrxID not matched' },
        { skipAuthRefresh: true },
      ),
    );
  });

  it('hydrates from SSR initialData with zero client GET calls until filters change', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      items: [],
      summary: {
        pendingCount: 0,
        approvedCount: 5,
        rejectedCount: 1,
        pendingAmountPoisha: 0,
      },
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });

    render(
      <PlatformSmsTopupsClient
        initialData={{
          hydratedFromServer: true,
          items: [SAMPLE_PENDING_REQUEST],
          summary: {
            pendingCount: 1,
            approvedCount: 4,
            rejectedCount: 1,
            pendingAmountPoisha: 100000,
          },
          page: 1,
          totalPages: 1,
          totalCount: 1,
        }}
      />,
    );

    expect(screen.getByTestId('platform-sms-topups-table').textContent).toContain('BKS9A8X2KP');
    expect(getSpy).not.toHaveBeenCalled();

    // Only fetches when user explicitly changes filter
    fireEvent.click(screen.getByRole('button', { name: /অনুমোদিত/i }));
    await waitFor(() => expect(getSpy).toHaveBeenCalledTimes(1));
  });
});
