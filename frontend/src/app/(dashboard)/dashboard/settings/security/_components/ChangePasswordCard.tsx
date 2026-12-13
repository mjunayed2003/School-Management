'use client';

import React, { useState } from 'react';
import {
  PasswordStrengthMeter,
  evaluatePasswordStrength,
} from '@/components/auth/password-strength-meter';
import { AlertTriangleIcon, CheckCircleIcon, InfoIcon } from '@/components/ui/icons';
import { apiClient, clearApiCache } from '@/lib/api-client';
import {
  CARD_CLASS,
  CHANGE_PASSWORD_ENDPOINT,
  INPUT_CLASS,
  LABEL_CLASS,
  PRIMARY_BTN_CLASS,
  SESSIONS_ENDPOINT,
  extractErrorMessage,
} from './types';

interface ChangePasswordCardProps {
  bi: (en: string, bn: string) => string;
  onPasswordChanged?: () => void;
}

export function ChangePasswordCard({ bi, onPasswordChanged }: ChangePasswordCardProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!currentPassword) {
      setErrorMessage(bi('Please enter your current password.', 'বর্তমান পাসওয়ার্ড প্রদান করুন।'));
      return;
    }

    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.isValid) {
      setErrorMessage(
        bi(
          'Your new password must meet all security requirements.',
          'নতুন পাসওয়ার্ডটি অবশ্যই সকল নিরাপত্তা শর্ত পূরণ করতে হবে।',
        ),
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage(
        bi('Both new passwords must match exactly.', 'উভয় নতুন পাসওয়ার্ড হুবহু এক হতে হবে।'),
      );
      return;
    }

    setIsLoading(true);
    try {
      await apiClient.post(CHANGE_PASSWORD_ENDPOINT, {
        currentPassword,
        newPassword,
      });

      clearApiCache(SESSIONS_ENDPOINT);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMessage(
        bi(
          'Password changed successfully. Other active sessions have been revoked.',
          'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে। অন্যান্য সেশন বাতিল করা হয়েছে।',
        ),
      );
      onPasswordChanged?.();
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(
          err,
          bi(
            'Failed to change password. Please verify your current password.',
            'পাসওয়ার্ড পরিবর্তন ব্যর্থ হয়েছে। বর্তমান পাসওয়ার্ড সঠিক কিনা পরীক্ষা করুন।',
          ),
        ),
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={`${CARD_CLASS} p-5 space-y-4`}>
      <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-3">
        {bi('Change Password', 'পাসওয়ার্ড পরিবর্তন করুন')}
      </h2>

      {errorMessage ? (
        <div
          role="alert"
          className="p-3 bg-red-50 border border-red-200 text-xs font-medium text-red-800 flex items-center gap-2"
        >
          <AlertTriangleIcon className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {successMessage ? (
        <div className="p-3 bg-[#EDF7EE] border border-[#2E7D32]/30 text-xs font-medium text-[#2E7D32] flex items-center gap-2">
          <CheckCircleIcon className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="currentPassword" className={LABEL_CLASS}>
            {bi('Current Password', 'বর্তমান পাসওয়ার্ড')}
          </label>
          <input
            id="currentPassword"
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="••••••••••••"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="newPassword" className={LABEL_CLASS}>
            {bi('New Password', 'নতুন পাসওয়ার্ড')}
          </label>
          <input
            id="newPassword"
            type="password"
            required
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="••••••••••••"
            className={INPUT_CLASS}
          />
          <PasswordStrengthMeter password={newPassword} />
        </div>

        <div>
          <label htmlFor="confirmPassword" className={LABEL_CLASS}>
            {bi('Confirm New Password', 'নতুন পাসওয়ার্ড নিশ্চিত করুন')}
          </label>
          <input
            id="confirmPassword"
            type="password"
            required
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••••••"
            className={INPUT_CLASS}
          />
          {confirmPassword && newPassword !== confirmPassword ? (
            <p className="text-[11px] text-red-600 mt-1">
              {bi('Passwords do not match', 'পাসওয়ার্ড দুটি মিলছে না')}
            </p>
          ) : null}
        </div>

        <div className="p-3 bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
          <InfoIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            {bi(
              'For your security, all active sessions on other devices will be automatically signed out after changing your password.',
              'সুরক্ষার স্বার্থে পাসওয়ার্ড পরিবর্তনের পর অন্যান্য ডিভাইসের সকল সক্রিয় সেশন স্বয়ংক্রিয়ভাবে বন্ধ হয়ে যাবে।',
            )}
          </span>
        </div>

        <div className="pt-1">
          <button
            type="submit"
            disabled={isLoading}
            className={PRIMARY_BTN_CLASS}
            data-testid="update-password-btn"
          >
            {isLoading
              ? bi('Updating...', 'আপডেট হচ্ছে...')
              : bi('Update Password', 'পাসওয়ার্ড আপডেট করুন')}
          </button>
        </div>
      </form>
    </div>
  );
}
