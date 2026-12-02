import React from 'react';
import clsx from 'clsx';
import { Button } from './button';
import { useDashboardI18n } from '../../lib/i18n/dashboard-i18n';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  requestId?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title,
  message,
  requestId,
  onRetry,
  className,
}: ErrorStateProps) {
  const { bi } = useDashboardI18n();
  const resolvedTitle = title ?? bi('An error occurred', 'একটি সমস্যা হয়েছে');
  const resolvedMessage =
    message ?? bi('Unable to load data. Please try again.', 'তথ্য লোড করতে সমস্যা হচ্ছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।');

  return (
    <div
      role="alert"
      className={clsx(
        'flex flex-col items-center justify-center p-8 text-center bg-rose-50/40 rounded-xl border border-rose-200',
        className,
      )}
    >
      <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 mb-3">
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
          />
        </svg>
      </div>
      <h3 className="text-sm font-semibold text-rose-900">{resolvedTitle}</h3>
      <p className="mt-1 text-xs text-rose-700 max-w-sm">{resolvedMessage}</p>

      {requestId && (
        <div className="mt-3 px-2.5 py-1 bg-rose-100/70 rounded text-[11px] font-mono text-rose-800">
          Request ID: {requestId}
        </div>
      )}

      {onRetry && (
        <div className="mt-4">
          <Button variant="outline" size="sm" onClick={onRetry}>
            {bi('Try Again', 'আবার চেষ্টা করুন')}
          </Button>
        </div>
      )}
    </div>
  );
}
