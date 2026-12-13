'use client';

import React, { useState } from 'react';
import { AlertTriangleIcon, CheckCircleIcon, ShieldCheckIcon } from '@/components/ui/icons';
import { apiClient } from '@/lib/api-client';
import {
  CARD_CLASS,
  DANGER_BTN_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  TWO_FA_CONFIRM_ENDPOINT,
  TWO_FA_DISABLE_ENDPOINT,
  TWO_FA_ENROLL_ENDPOINT,
  extractErrorMessage,
  type TwoFactorEnrollmentResponse,
} from './types';

interface TwoFactorCardProps {
  twoFactorEnabled: boolean;
  bi: (en: string, bn: string) => string;
  onStatusChanged: (enabled: boolean) => void;
}

export function TwoFactorCard({ twoFactorEnabled, bi, onStatusChanged }: TwoFactorCardProps) {
  const [enrollment, setEnrollment] = useState<TwoFactorEnrollmentResponse | null>(null);
  const [confirmCode, setConfirmCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [showDisableForm, setShowDisableForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleStartEnroll = async () => {
    setBusy(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await apiClient.post<TwoFactorEnrollmentResponse>(TWO_FA_ENROLL_ENDPOINT, {});
      setEnrollment(res);
      setConfirmCode('');
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(
          err,
          bi('Failed to start 2FA enrollment.', '২-ফ্যাক্টর এনরোলমেন্ট শুরু করতে ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(confirmCode.trim())) {
      setErrorMessage(bi('Enter a valid 6-digit TOTP code.', 'সঠিক ৬-সংখ্যার TOTP কোড লিখুন।'));
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    try {
      await apiClient.post(TWO_FA_CONFIRM_ENDPOINT, { code: confirmCode.trim() });
      // Explicitly wipe plaintext TOTP secret and recovery codes from memory
      setEnrollment(null);
      setConfirmCode('');
      setSuccessMessage(
        bi(
          'Two-Factor Authentication enabled successfully.',
          '২-ফ্যাক্টর অথেন্টিকেশন সফলভাবে চালু হয়েছে।',
        ),
      );
      onStatusChanged(true);
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(
          err,
          bi('Invalid 6-digit verification code.', 'যাচাইকরণ কোডটি সঠিক নয়।'),
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDisableTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disablePassword || disableCode.trim().length < 6) {
      setErrorMessage(
        bi(
          'Current password and 6-digit code or recovery code are required.',
          'বর্তমান পাসওয়ার্ড এবং ৬-সংখ্যার কোড বা রিকভারি কোড আবশ্যক।',
        ),
      );
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    try {
      await apiClient.post(TWO_FA_DISABLE_ENDPOINT, {
        currentPassword: disablePassword,
        code: disableCode.trim(),
      });
      setDisablePassword('');
      setDisableCode('');
      setShowDisableForm(false);
      setSuccessMessage(
        bi('Two-Factor Authentication has been disabled.', '২-ফ্যাক্টর অথেন্টিকেশন বন্ধ করা হয়েছে।'),
      );
      onStatusChanged(false);
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(
          err,
          bi('Failed to disable 2FA. Check your credentials.', '২FA বন্ধ করতে ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`${CARD_CLASS} p-5 space-y-4`}>
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheckIcon className="w-4 h-4 text-[#2E7D32]" />
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Two-Factor Authentication (2FA)', '২-ফ্যাক্টর অথেন্টিকেশন (2FA)')}
          </h2>
        </div>
        <span
          data-testid="twofa-status-badge"
          className={`px-2 py-0.5 text-[10px] font-bold border ${
            twoFactorEnabled
              ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
              : 'bg-slate-100 text-slate-600 border-slate-200'
          }`}
        >
          {twoFactorEnabled ? bi('Enabled', 'চালু আছে') : bi('Disabled', 'বন্ধ আছে')}
        </span>
      </div>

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

      {!twoFactorEnabled && !enrollment ? (
        <div className="space-y-3 text-xs text-slate-600">
          <p>
            {bi(
              'Protect your account with an authenticator app (Google Authenticator, Authy). Mandatory for Administrators, Accountants, and Super Admins.',
              'অথেন্টিকেটর অ্যাপ (Google Authenticator, Authy) দিয়ে আপনার অ্যাকাউন্ট সুরক্ষিত করুন। অ্যাডমিন ও হিসাবরক্ষকদের জন্য বাধ্যতামূলক।',
            )}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleStartEnroll()}
            className={PRIMARY_BTN_CLASS}
            data-testid="start-2fa-enroll-btn"
          >
            {busy ? bi('Starting...', 'শুরু হচ্ছে...') : bi('Set Up 2FA', '২FA সেটআপ করুন')}
          </button>
        </div>
      ) : null}

      {enrollment ? (
        <form onSubmit={(e) => void handleConfirmEnroll(e)} className="space-y-4 text-xs">
          <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
            {bi(
              'Scan this QR code in your authenticator app and save your recovery codes below. They will be cleared once confirmed.',
              'আপনার অথেন্টিকেটর অ্যাপে QR কোডটি স্ক্যান করুন এবং নিচের রিকভারি কোডগুলো সংরক্ষণ করুন। নিশ্চিত করার পর এগুলো মুছে যাবে।',
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-start gap-4">
            {enrollment.qrCodeDataUrl ? (
              <img
                src={enrollment.qrCodeDataUrl}
                alt="2FA QR Code"
                className="w-36 h-36 border border-slate-200 bg-white p-1"
              />
            ) : null}
            <div className="space-y-2 flex-1">
              <div>
                <span className="font-semibold text-slate-700 block">
                  {bi('Manual Setup Key:', 'ম্যানুয়াল সেটআপ কী:')}
                </span>
                <code
                  data-testid="twofa-secret-value"
                  className="block mt-1 p-2 bg-slate-900 text-emerald-400 font-mono text-[11px] break-all"
                >
                  {enrollment.secret}
                </code>
              </div>
              {enrollment.recoveryCodes?.length > 0 ? (
                <div>
                  <span className="font-semibold text-slate-700 block">
                    {bi('One-Time Recovery Codes:', 'এককালীন রিকভারি কোডসমূহ:')}
                  </span>
                  <div className="grid grid-cols-2 gap-1 mt-1 p-2 bg-slate-50 border border-slate-200 font-mono text-[11px]">
                    {enrollment.recoveryCodes.map((rc) => (
                      <span key={rc}>{rc}</span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="max-w-xs">
            <label htmlFor="twoFaConfirmCode" className={LABEL_CLASS}>
              {bi('6-Digit Authenticator Code', '৬-সংখ্যার অথেন্টিকেটর কোড')}
            </label>
            <input
              id="twoFaConfirmCode"
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={confirmCode}
              onChange={(e) => setConfirmCode(e.target.value)}
              placeholder="123456"
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className={PRIMARY_BTN_CLASS}
              data-testid="confirm-2fa-btn"
            >
              {busy
                ? bi('Verifying...', 'যাচাই হচ্ছে...')
                : bi('Confirm & Enable 2FA', 'নিশ্চিত ও চালু করুন')}
            </button>
            <button
              type="button"
              onClick={() => {
                setEnrollment(null);
                setConfirmCode('');
              }}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Cancel', 'বাতিল')}
            </button>
          </div>
        </form>
      ) : null}

      {twoFactorEnabled && !showDisableForm ? (
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            {bi(
              'Your account is protected with TOTP Two-Factor Authentication.',
              'আপনার অ্যাকাউন্ট TOTP ২-ফ্যাক্টর অথেন্টিকেশন দ্বারা সুরক্ষিত।',
            )}
          </span>
          <button
            type="button"
            onClick={() => setShowDisableForm(true)}
            className={OUTLINE_BTN_CLASS}
            data-testid="open-disable-2fa-btn"
          >
            {bi('Disable 2FA', '২FA বন্ধ করুন')}
          </button>
        </div>
      ) : null}

      {twoFactorEnabled && showDisableForm ? (
        <form onSubmit={(e) => void handleDisableTwoFactor(e)} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="disable2faPass" className={LABEL_CLASS}>
                {bi('Current Password', 'বর্তমান পাসওয়ার্ড')}
              </label>
              <input
                id="disable2faPass"
                type="password"
                required
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="disable2faCode" className={LABEL_CLASS}>
                {bi('TOTP or Recovery Code', 'TOTP বা রিকভারি কোড')}
              </label>
              <input
                id="disable2faCode"
                type="text"
                required
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className={DANGER_BTN_CLASS}
              data-testid="confirm-disable-2fa-btn"
            >
              {busy
                ? bi('Disabling...', 'বন্ধ হচ্ছে...')
                : bi('Confirm Disable 2FA', 'নিশ্চিত বন্ধ করুন')}
            </button>
            <button
              type="button"
              onClick={() => setShowDisableForm(false)}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Cancel', 'বাতিল')}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
