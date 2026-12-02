'use client';

import React, { useRef, useEffect } from 'react';
import { Modal } from './modal';
import { Button } from './button';
import { useDashboardI18n } from '../../lib/i18n/dashboard-i18n';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel,
  isDestructive = true,
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { bi } = useDashboardI18n();
  const resolvedConfirmLabel = confirmLabel ?? bi('Confirm', 'নিশ্চিত করুন');
  const resolvedCancelLabel = cancelLabel ?? bi('Cancel', 'বাতিল');
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  // Focus cancel button by default when opened to prevent accidental destruction
  useEffect(() => {
    if (!isOpen) return () => {};
    const timer = setTimeout(() => {
      cancelBtnRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [isOpen]);

  return (
    <Modal isOpen={isOpen} onClose={onCancel} title={title} size="sm">
      <div className="space-y-4">
        <div className="flex items-start space-x-3 rtl:space-x-reverse">
          {isDestructive && (
            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center text-rose-600">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>
          )}
          <p className="text-sm text-slate-600 leading-relaxed pt-1">{message}</p>
        </div>

        <div className="flex items-center justify-end space-x-3 rtl:space-x-reverse pt-2">
          <Button
            ref={cancelBtnRef}
            variant="outline"
            size="md"
            onClick={onCancel}
            disabled={isLoading}
          >
            {resolvedCancelLabel}
          </Button>
          <Button
            variant={isDestructive ? 'danger' : 'primary'}
            size="md"
            onClick={onConfirm}
            isLoading={isLoading}
          >
            {resolvedConfirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
