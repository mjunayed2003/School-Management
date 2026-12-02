'use client';

import React, { useState } from 'react';
import { Input, Button } from '@/components/ui/index';
import {
  PasswordStrengthMeter,
  evaluatePasswordStrength,
} from '@/components/auth/password-strength-meter';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useToast } from '@/components/ui/toast';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export default function SecuritySettingsPage() {
  const toast = useToast();
  const { bi } = useDashboardI18n();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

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
      setErrorMessage(bi('Both new passwords must match exactly.', 'উভয় নতুন পাসওয়ার্ড হুবহু এক হতে হবে।'));
      return;
    }

    setIsLoading(true);
    try {
      await apiClient.post('/api/auth/change-password', {
        currentPassword,
        newPassword,
      });

      toast.success(
        bi(
          'Password changed successfully. Other active sessions have been revoked.',
          'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে। অন্যান্য সেশন বাতিল করা হয়েছে।',
        ),
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(
          bi(
            'Failed to change password. Please verify your current password.',
            'পাসওয়ার্ড পরিবর্তন ব্যর্থ হয়েছে। বর্তমান পাসওয়ার্ড সঠিক কিনা পরীক্ষা করুন।',
          ),
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-bold text-slate-900">
          {bi('Account Security & Password', 'অ্যাকাউন্ট নিরাপত্তা ও পাসওয়ার্ড')}
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          {bi(
            'Use a strong password regularly to keep your account secure',
            'আপনার অ্যাকাউন্টের নিরাপত্তা রক্ষা করতে নিয়মিত শক্তিশালী পাসওয়ার্ড ব্যবহার করুন',
          )}
        </p>
      </div>

      {/* Change Password Card */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-5">
        <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
          {bi('Change Password', 'পাসওয়ার্ড পরিবর্তন করুন')}
        </h3>

        {errorMessage && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 flex items-center space-x-2 rtl:space-x-reverse"
          >
            <svg
              className="w-5 h-5 text-rose-600 flex-shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-4" noValidate>
          <Input
            label={bi('Current Password', 'বর্তমান পাসওয়ার্ড')}
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="••••••••••••"
            required
            autoComplete="current-password"
          />

          <div>
            <Input
              label={bi('New Password', 'নতুন পাসওয়ার্ড')}
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••••••"
              required
              autoComplete="new-password"
            />
            <PasswordStrengthMeter password={newPassword} />
          </div>

          <Input
            label={bi('Confirm New Password', 'নতুন পাসওয়ার্ড নিশ্চিত করুন')}
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••••••"
            required
            autoComplete="new-password"
            error={
              confirmPassword && newPassword !== confirmPassword
                ? bi('Passwords do not match', 'পাসওয়ার্ড দুটি মিলছে না')
                : undefined
            }
          />

          <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800">
            {bi(
              'ℹ️ For your security, all active sessions on other devices will be automatically signed out after changing your password.',
              'ℹ️ সুরক্ষার স্বার্থে পাসওয়ার্ড পরিবর্তনের পর অন্যান্য ডিভাইসের সকল সক্রিয় সেশন স্বয়ংক্রিয়ভাবে বন্ধ হয়ে যাবে।',
            )}
          </div>

          <div className="pt-2">
            <Button type="submit" variant="primary" size="md" isLoading={isLoading}>
              {bi('Update Password', 'পাসওয়ার্ড আপডেট করুন')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
