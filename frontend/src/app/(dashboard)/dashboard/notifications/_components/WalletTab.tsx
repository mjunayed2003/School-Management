'use client';

import React, { useRef, useState } from 'react';
import { Can } from '@/components/auth/can';
import { Modal } from '@/components/ui/modal';
import { apiClient } from '@/lib/api-client';
import { compressFileForUpload } from '@/lib/image-compress';
import {
  CARD_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  PRIMARY_BTN_CLASS,
  type SmsTopupPaymentMethod,
  type SmsTopupProofUrlResponse,
  type SmsTopupRequestItem,
  type WalletLedgerEntry,
} from './types';

export interface TopupRequestPayload {
  amountBDT: number;
  paymentMethod: SmsTopupPaymentMethod;
  transactionId: string;
  senderNumber?: string;
  paymentProofBase64?: string;
  note?: string;
}

interface WalletTabProps {
  walletBalancePoisha: number;
  ledgerHistory: WalletLedgerEntry[];
  topupRequests: SmsTopupRequestItem[];
  isTopupLoading: boolean;
  numberLocale: string;
  bi: (en: string, bn: string) => string;
  onSubmitTopupRequest: (payload: TopupRequestPayload) => Promise<boolean>;
}

const QUICK_AMOUNTS_BDT = [500, 1000, 2000, 5000] as const;
const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const METHOD_LABELS: Record<SmsTopupPaymentMethod, { en: string; bn: string }> = {
  BKASH: { en: 'bKash', bn: 'বিকাশ (bKash)' },
  NAGAD: { en: 'Nagad', bn: 'নগদ (Nagad)' },
  ROCKET: { en: 'Rocket', bn: 'রকেট (Rocket)' },
  BANK: { en: 'Bank Transfer', bn: 'ব্যাংক ট্রান্সফার' },
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function WalletTab({
  walletBalancePoisha,
  ledgerHistory,
  topupRequests,
  isTopupLoading,
  numberLocale,
  bi,
  onSubmitTopupRequest,
}: WalletTabProps) {
  const [topupAmountBDT, setTopupAmountBDT] = useState('1000');
  const [paymentMethod, setPaymentMethod] = useState<SmsTopupPaymentMethod>('BKASH');
  const [transactionId, setTransactionId] = useState('');
  const [senderNumber, setSenderNumber] = useState('');
  const [note, setNote] = useState('');

  // Compressed screenshot upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [proofBase64, setProofBase64] = useState<string | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [proofMeta, setProofMeta] = useState<{
    fileName: string;
    originalSize: number;
    compressedSize: number;
  } | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);

  // Proof viewer modal state
  const [viewerTitle, setViewerTitle] = useState<string | null>(null);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [viewerLoading, setViewerLoading] = useState(false);
  const [viewerError, setViewerError] = useState<string | null>(null);

  const parsedAmount = Number.parseFloat(topupAmountBDT);
  const estimatedNewSms =
    Number.isFinite(parsedAmount) && parsedAmount > 0 ? Math.floor((parsedAmount * 100) / 35) : 0;
  const pendingRequests = topupRequests.filter((r) => r.status === 'PENDING');

  const clearScreenshot = () => {
    setProofBase64(null);
    setProofPreviewUrl(null);
    setProofMeta(null);
    setProofError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setProofError(null);
    if (!file) {
      clearScreenshot();
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setProofError(
        bi(
          'Only PNG, JPG, or WebP screenshots are allowed.',
          'শুধুমাত্র PNG, JPG বা WebP স্ক্রিনশট আপলোড করা যাবে।',
        ),
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_SCREENSHOT_BYTES) {
      setProofError(
        bi('Image file is too large (maximum 5 MB).', 'ছবির সাইজ ৫ এমবি-র বেশি হতে পারবে না।'),
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setIsCompressing(true);
    try {
      const compressed = await compressFileForUpload(file, {
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 0.78,
      });
      setProofBase64(compressed.base64);
      setProofPreviewUrl(compressed.dataUrl);
      setProofMeta({
        fileName: compressed.fileName,
        originalSize: compressed.originalSize,
        compressedSize: compressed.compressedSize,
      });
    } catch {
      setProofError(bi('Failed to compress screenshot image.', 'স্ক্রিনশট কম্প্রেস করতে ব্যর্থ হয়েছে।'));
    } finally {
      setIsCompressing(false);
    }
  };

  const handleOpenProofViewer = async (req: SmsTopupRequestItem) => {
    setViewerTitle(`${req.paymentMethod} — ${req.transactionId}`);
    setViewerUrl(null);
    setViewerError(null);
    setViewerLoading(true);
    try {
      const res = await apiClient.get<SmsTopupProofUrlResponse>(
        `/api/v1/notifications/wallet/topup-requests/${req.id}/proof`,
      );
      setViewerUrl(res.url);
    } catch {
      setViewerError(
        bi(
          'Unable to load payment screenshot. Please try again.',
          'পেমেন্ট স্ক্রিনশট লোড করা যায়নি। আবার চেষ্টা করুন।',
        ),
      );
    } finally {
      setViewerLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onSubmitTopupRequest({
      amountBDT: parsedAmount,
      paymentMethod,
      transactionId: transactionId.trim(),
      ...(senderNumber.trim() ? { senderNumber: senderNumber.trim() } : {}),
      ...(proofBase64 ? { paymentProofBase64: proofBase64 } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
    });
    if (ok) {
      setTransactionId('');
      setSenderNumber('');
      setNote('');
      clearScreenshot();
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Wallet Balance Card */}
      <div className="p-6 bg-[#2E7D32] text-white border border-[#256628] rounded-none space-y-4">
        <span className="text-xs uppercase tracking-wider text-emerald-100 font-semibold block">
          {bi('Institution Prepaid Balance', 'প্রতিষ্ঠান প্রিপেইড ব্যালেন্স')}
        </span>
        <p className="text-3xl font-mono font-bold text-white" data-testid="wallet-balance-value">
          ৳{' '}
          {(walletBalancePoisha / 100).toLocaleString(numberLocale, {
            minimumFractionDigits: 2,
          })}
        </p>
        <div className="pt-3 border-t border-white/20 text-xs text-emerald-50 space-y-1.5">
          <p>
            {bi('Estimated SMS capacity:', 'আনুমানিক এসএমএস পাঠানো সম্ভব:')}{' '}
            <span className="font-bold text-white font-mono">
              ~{Math.floor(walletBalancePoisha / 35)} {bi('msgs', 'টি')}
            </span>{' '}
            {bi('(0.35 BDT/msg)', '(৩৫ পয়সা/বার্তা)')}
          </p>
          {pendingRequests.length > 0 ? (
            <p className="text-[11px] bg-white/15 px-2.5 py-1.5 font-medium text-white">
              {bi(
                `${pendingRequests.length} recharge request(s) awaiting Super Admin approval`,
                `${pendingRequests.length.toLocaleString('bn-BD')}টি রিচার্জ অনুরোধ সুপার অ্যাডমিন অনুমোদনের অপেক্ষায়`,
              )}
            </p>
          ) : null}
          <p className="text-[10px] text-emerald-100/80">
            {bi(
              'Wallet transactions are protected by an immutable ledger',
              'ওয়ালেট লেনদেন অপরিবর্তনীয় লেজার দ্বারা সুরক্ষিত',
            )}
          </p>
        </div>
      </div>

      {/* Manual Recharge Request Form */}
      <div className={`${CARD_CLASS} lg:col-span-2 p-5 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Request SMS Wallet Top-up', 'এসএমএস ওয়ালেট রিচার্জ অনুরোধ (Manual Top-up)')}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {bi(
                'Send payment via bKash, Nagad, Rocket, or Bank and submit the Amount, TrxID, and screenshot below. Super Admin will verify and credit your wallet.',
                'প্ল্যাটফর্মের নির্ধারিত bKash, Nagad, Rocket বা ব্যাংক একাউন্টে টাকা পাঠিয়ে নিচে পরিমাণ, TrxID এবং পেমেন্ট স্ক্রিনশট সাবমিট করুন। সুপার অ্যাডমিন যাচাই করে অনুমোদন করলেই ব্যালেন্স যুক্ত হবে।',
              )}
            </p>
          </div>
        </div>

        <Can
          permission="wallet.manage"
          fallback={
            <p className="text-xs text-slate-500">
              {bi('You do not have permission to request top-ups.', 'রিচার্জ অনুরোধ করার অনুমতি নেই।')}
            </p>
          }
        >
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            {/* Quick amount presets */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500">
                {bi('Quick select:', 'দ্রুত নির্বাচন:')}
              </span>
              {QUICK_AMOUNTS_BDT.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setTopupAmountBDT(String(amt))}
                  className={`px-2.5 py-1 text-[11px] font-mono font-semibold border transition-colors ${
                    Number(topupAmountBDT) === amt
                      ? 'bg-[#EDF7EE] border-[#2E7D32] text-[#2E7D32]'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  ৳ {amt.toLocaleString(numberLocale)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="topupAmountBDT" className={LABEL_CLASS}>
                  {bi('Amount Sent (BDT) *', 'পাঠানো টাকার পরিমাণ (BDT) *')}
                </label>
                <input
                  id="topupAmountBDT"
                  type="number"
                  min="10"
                  max="500000"
                  step="1"
                  required
                  value={topupAmountBDT}
                  onChange={(e) => setTopupAmountBDT(e.target.value)}
                  className={`${INPUT_CLASS} font-mono`}
                />
                {estimatedNewSms > 0 ? (
                  <p className="text-[10px] text-[#2E7D32] mt-1 font-mono">
                    {bi(
                      `≈ ${estimatedNewSms.toLocaleString(numberLocale)} SMS credits`,
                      `≈ ${estimatedNewSms.toLocaleString(numberLocale)} টি এসএমএস`,
                    )}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="topupMethod" className={LABEL_CLASS}>
                  {bi('Payment Method *', 'পেমেন্ট মাধ্যম *')}
                </label>
                <select
                  id="topupMethod"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as SmsTopupPaymentMethod)}
                  className={INPUT_CLASS}
                >
                  <option value="BKASH">{bi('bKash', 'বিকাশ (bKash)')}</option>
                  <option value="NAGAD">{bi('Nagad', 'নগদ (Nagad)')}</option>
                  <option value="ROCKET">{bi('Rocket', 'রকেট (Rocket)')}</option>
                  <option value="BANK">{bi('Bank Transfer', 'ব্যাংক ফান্ড ট্রান্সফার')}</option>
                </select>
              </div>

              <div>
                <label htmlFor="topupRef" className={LABEL_CLASS}>
                  {bi('Transaction ID (TrxID) *', 'ট্রানজেকশন আইডি (TrxID) *')}
                </label>
                <input
                  id="topupRef"
                  required
                  minLength={4}
                  maxLength={100}
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="BKS9A8X2KP"
                  className={`${INPUT_CLASS} font-mono uppercase`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="topupSenderNumber" className={LABEL_CLASS}>
                  {bi(
                    'Sender Number / Account (Optional)',
                    'যে নম্বর/একাউন্ট থেকে পাঠিয়েছেন (ঐচ্ছিক)',
                  )}
                </label>
                <input
                  id="topupSenderNumber"
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="topupNote" className={LABEL_CLASS}>
                  {bi('Note (Optional)', 'মন্তব্য (ঐচ্ছিক)')}
                </label>
                <input
                  id="topupNote"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={bi('e.g. Monthly SMS recharge', 'যেমন: মাসিক এসএমএস রিচার্জ')}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {/* Payment Screenshot Upload (Auto-Compressed -> Cloudflare R2) */}
            <div className="p-3 bg-slate-50 border border-dashed border-slate-300 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <label htmlFor="topupProofFile" className={LABEL_CLASS}>
                    {bi(
                      'Payment Screenshot (Optional — Auto-compressed to WebP)',
                      'পেমেন্ট স্ক্রিনশট (ঐচ্ছিক — স্বয়ংক্রিয়ভাবে কম্প্রেস হয়ে আপলোড হবে)',
                    )}
                  </label>
                  <p className="text-[10px] text-slate-500">
                    {bi(
                      'PNG, JPG, or WebP up to 5 MB. Automatically compressed before saving securely to Cloudflare R2.',
                      'PNG, JPG বা WebP (সর্বোচ্চ ৫ এমবি)। স্বয়ংক্রিয়ভাবে কম্প্রেস হয়ে নিরাপদে Cloudflare R2-তে সংরক্ষিত হবে।',
                    )}
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  id="topupProofFile"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleFileChange(e)}
                  data-testid="topup-proof-input"
                  className="text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:border file:border-slate-300 file:text-xs file:font-semibold file:bg-white file:text-slate-700 hover:file:bg-slate-100"
                />
              </div>

              {isCompressing ? (
                <p className="text-[11px] text-[#2E7D32] font-medium">
                  {bi('Compressing screenshot...', 'স্ক্রিনশট কম্প্রেস করা হচ্ছে...')}
                </p>
              ) : null}

              {proofError ? (
                <p className="text-[11px] text-red-600 font-semibold">{proofError}</p>
              ) : null}

              {proofPreviewUrl && proofMeta ? (
                <div
                  className="flex items-center justify-between gap-3 p-2 bg-white border border-slate-200"
                  data-testid="topup-proof-preview"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={proofPreviewUrl}
                      alt="Payment proof preview"
                      className="w-12 h-12 object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {proofMeta.fileName}
                      </p>
                      <p className="text-[10px] font-mono text-[#2E7D32]">
                        {formatFileSize(proofMeta.originalSize)} →{' '}
                        {formatFileSize(proofMeta.compressedSize)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearScreenshot}
                    className="px-2.5 py-1 text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 shrink-0"
                  >
                    {bi('Remove', 'মুছুন')}
                  </button>
                </div>
              ) : null}
            </div>

            <div className="flex items-center justify-between pt-1 gap-3">
              <p className="text-[11px] text-slate-500">
                {bi(
                  'Balance updates automatically as soon as Super Admin approves.',
                  'সুপার অ্যাডমিন অনুমোদন করার সাথে সাথে ব্যালেন্স যুক্ত হয়ে যাবে।',
                )}
              </p>
              <button
                type="submit"
                disabled={isTopupLoading || isCompressing}
                className={PRIMARY_BTN_CLASS}
                data-testid="wallet-topup-submit-btn"
              >
                {isTopupLoading
                  ? bi('Submitting...', 'পাঠানো হচ্ছে...')
                  : bi('Submit Recharge Request', 'রিচার্জ অনুরোধ পাঠান')}
              </button>
            </div>
          </form>
        </Can>
      </div>

      {/* Top-up Request Status History */}
      <div className={`${CARD_CLASS} lg:col-span-3 overflow-hidden`}>
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Recharge Requests & Approval Status', 'রিচার্জ অনুরোধ ও অনুমোদনের অবস্থা')}
          </h2>
          <span className="text-xs font-mono text-slate-500">
            {bi(`Total ${topupRequests.length}`, `মোট ${topupRequests.length}টি`)}
          </span>
        </div>
        <div className="overflow-x-auto">
          {topupRequests.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              {bi(
                'No manual recharge requests submitted yet.',
                'এখনো কোনো ম্যানুয়াল রিচার্জ অনুরোধ পাঠানো হয়নি।',
              )}
            </p>
          ) : (
            <table className="w-full text-xs text-left" data-testid="topup-requests-table">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">{bi('Submitted', 'তারিখ')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Method', 'মাধ্যম')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('TrxID', 'ট্রানজেকশন আইডি')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Sender', 'প্রেরক')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Amount', 'পরিমাণ')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Proof', 'স্ক্রিনশট')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Status', 'অবস্থা')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Review Note', 'মন্তব্য')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topupRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                      {new Date(req.createdAt).toLocaleString(numberLocale, {
                        timeZone: 'Asia/Dhaka',
                      })}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-800">
                      {bi(
                        METHOD_LABELS[req.paymentMethod]?.en ?? req.paymentMethod,
                        METHOD_LABELS[req.paymentMethod]?.bn ?? req.paymentMethod,
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-900">
                      {req.transactionId}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-500">
                      {req.senderNumberMasked || '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                      ৳{' '}
                      {(req.amountPoisha / 100).toLocaleString(numberLocale, {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                    <td className="py-2.5 px-4">
                      {req.hasPaymentProof ? (
                        <button
                          type="button"
                          onClick={() => void handleOpenProofViewer(req)}
                          data-testid={`tenant-view-proof-${req.id}`}
                          className="text-[11px] font-semibold text-[#2E7D32] hover:underline"
                        >
                          {bi('View', 'দেখুন')}
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 border ${
                          req.status === 'APPROVED'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                            : req.status === 'REJECTED'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {req.status === 'APPROVED'
                          ? bi('APPROVED', 'অনুমোদিত')
                          : req.status === 'REJECTED'
                            ? bi('REJECTED', 'প্রত্যাখ্যাত')
                            : bi('PENDING', 'অপেক্ষমাণ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {req.reviewNote || req.note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Wallet Ledger History */}
      <div className={`${CARD_CLASS} lg:col-span-3 overflow-hidden`}>
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Recent Wallet Ledger Entries', 'সাম্প্রতিক ওয়ালেট লেজার রেকর্ডসমূহ')}
          </h2>
          <span className="text-xs font-mono text-slate-500">
            {bi(`Total ${ledgerHistory.length}`, `মোট ${ledgerHistory.length}টি`)}
          </span>
        </div>
        <div className="overflow-x-auto">
          {ledgerHistory.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              {bi('No wallet transactions recorded yet.', 'এখনো কোনো ওয়ালেট লেনদেন রেকর্ড নেই।')}
            </p>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">{bi('Date', 'তারিখ')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Type', 'ধরন')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Amount', 'পরিমাণ')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Description', 'বিবরণ')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Reference', 'রেফারেন্স')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledgerHistory.map((t) => (
                  <tr key={t.id} className="hover:bg-[#EDF7EE]/50">
                    <td className="py-2.5 px-4 font-mono text-slate-600">
                      {new Date(t.createdAt).toLocaleString(numberLocale, {
                        timeZone: 'Asia/Dhaka',
                      })}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 border ${
                          t.type === 'TOPUP' || t.type === 'CREDIT' || t.type === 'REFUND'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {t.type}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-900">
                      ৳{' '}
                      {(t.amountPoisha / 100).toLocaleString(numberLocale, {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{t.description}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-500">{t.referenceId || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Proof Viewer Modal */}
      <Modal
        isOpen={Boolean(viewerTitle)}
        onClose={() => {
          setViewerTitle(null);
          setViewerUrl(null);
          setViewerError(null);
        }}
        title={
          viewerTitle
            ? `${bi('Payment Screenshot', 'পেমেন্ট স্ক্রিনশট')} (${viewerTitle})`
            : bi('Payment Screenshot', 'পেমেন্ট স্ক্রিনশট')
        }
        size="lg"
      >
        <div className="space-y-3">
          {viewerLoading ? (
            <p className="py-10 text-center text-xs text-slate-500">
              {bi('Loading screenshot...', 'স্ক্রিনশট লোড হচ্ছে...')}
            </p>
          ) : viewerError ? (
            <p className="py-6 text-center text-xs text-red-600 font-semibold">{viewerError}</p>
          ) : viewerUrl ? (
            <div className="space-y-2">
              <div className="border border-slate-200 bg-slate-50 p-2 flex justify-center">
                <img
                  src={viewerUrl}
                  alt="Payment screenshot"
                  className="max-h-[65vh] w-auto object-contain"
                />
              </div>
              <div className="flex justify-end">
                <a
                  href={viewerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[#2E7D32] hover:underline"
                >
                  {bi('Open full image in new tab ↗', 'নতুন ট্যাবে সম্পূর্ণ ছবি দেখুন ↗')}
                </a>
              </div>
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
