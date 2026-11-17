import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { InactivityTracker } from '../components/auth/inactivity-tracker.js';
import { apiClient } from '../lib/api-client.js';

describe('Inactivity Auto-Logout', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('displays warning dialog before expiration and triggers logout on timeout', async () => {
    const onLogoutMock = vi.fn();
    vi.spyOn(apiClient, 'post').mockResolvedValue({});

    render(
      <InactivityTracker
        idleTimeoutMs={3000} // 3 seconds idle
        warningWindowMs={1000} // warning starts at 2s, expires at 3s
        onLogout={onLogoutMock}
        enabled={true}
      />,
    );

    // Initially modal is NOT in the document
    expect(screen.queryByText('নিষ্ক্রিয়তার সতর্কতা')).toBeNull();
    expect(onLogoutMock).not.toHaveBeenCalled();

    // Advance 2 seconds to reach warning threshold (3000 - 1000 = 2000ms)
    act(() => {
      vi.advanceTimersByTime(2050);
    });

    // Warning dialog should now be visible
    expect(screen.getByText('নিষ্ক্রিয়তার সতর্কতা')).toBeDefined();
    expect(screen.getByText('লগইন রাখুন')).toBeDefined();
    expect(screen.getByText('এখনই লগআউট')).toBeDefined();

    // Advance remaining 1 second to trigger auto logout
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });

    // Logout callback should have been invoked
    expect(onLogoutMock).toHaveBeenCalledTimes(1);
    expect(apiClient.post).toHaveBeenCalledWith('/api/auth/logout', {}, { skipAuthRefresh: true });
  });

  it('resets timer and keeps session active when "Stay Logged In" is clicked', async () => {
    const onLogoutMock = vi.fn();
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({});

    render(
      <InactivityTracker
        idleTimeoutMs={3000}
        warningWindowMs={1000}
        onLogout={onLogoutMock}
        enabled={true}
      />,
    );

    // Advance to warning threshold
    act(() => {
      vi.advanceTimersByTime(2050);
    });

    const stayLoggedInBtn = screen.getByText('লগইন রাখুন');
    expect(stayLoggedInBtn).toBeDefined();

    // Click "Stay Logged In"
    await act(async () => {
      stayLoggedInBtn.click();
    });

    // Refresh endpoint should have been pinged
    expect(postSpy).toHaveBeenCalledWith('/api/auth/refresh', {}, { skipAuthRefresh: true });

    // Warning modal should now be dismissed
    expect(screen.queryByText('নিষ্ক্রিয়তার সতর্কতা')).toBeNull();

    // Advancing past previous expiration time should NOT log out
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(onLogoutMock).not.toHaveBeenCalled();
  });
});
