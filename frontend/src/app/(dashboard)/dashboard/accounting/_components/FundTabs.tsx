'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import {
  FeedbackBanner,
  formatBdtFromMinor,
  type AccountingTab,
  type DonationReceiptRecord,
  type DonorRecord,
  type FeedbackMessage,
  type FundBalanceRecord,
  type ScholarshipApplicationRecord,
  type ScholarshipSchemeRecord,
} from './shared';

interface FundTabsProps {
  activeTab: AccountingTab;
  funds: FundBalanceRecord[];
  donors: DonorRecord[];
  receipts: DonationReceiptRecord[];
  schemes: ScholarshipSchemeRecord[];
  applications: ScholarshipApplicationRecord[];
  numberLocale: string;
  todayIso: string;
  bi: (en: string, bn: string) => string;
  onRefresh: () => Promise<void>;
}

export function FundTabs({
  activeTab,
  funds,
  donors,
  receipts,
  schemes,
  applications,
  numberLocale,
  todayIso,
  bi,
  onRefresh,
}: FundTabsProps) {
  const errMsg = (err: unknown, fallback: string) =>
    err instanceof ApiClientError ? err.userMessage : fallback;

  // Fund form
  const [fundCode, setFundCode] = useState('');
  const [fundName, setFundName] = useState('');
  const [fundType, setFundType] = useState('ZAKAT');
  const [fundRestricted, setFundRestricted] = useState(true);
  const [fundPurpose, setFundPurpose] = useState('');
  const [fundFeedback, setFundFeedback] = useState<FeedbackMessage>(null);
  const [isSavingFund, setIsSavingFund] = useState(false);

  // Donation form
  const [selectedFundId, setSelectedFundId] = useState('');
  const [selectedDonorId, setSelectedDonorId] = useState('');
  const [newDonorName, setNewDonorName] = useState('');
  const [newDonorPhone, setNewDonorPhone] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [donationAmountBdt, setDonationAmountBdt] = useState('');
  const [donationMethod, setDonationMethod] = useState('CASH');
  const [lastReceipt, setLastReceipt] = useState<DonationReceiptRecord | null>(null);
  const [donationFeedback, setDonationFeedback] = useState<FeedbackMessage>(null);
  const [isSavingDonation, setIsSavingDonation] = useState(false);

  // Scholarship form
  const [schemeCode, setSchemeCode] = useState('');
  const [schemeName, setSchemeName] = useState('');
  const [schemeDiscountType, setSchemeDiscountType] = useState<'PERCENTAGE' | 'FIXED_AMOUNT'>(
    'FIXED_AMOUNT',
  );
  const [schemeDiscountVal, setSchemeDiscountVal] = useState('');
  const [scholarshipFeedback, setScholarshipFeedback] = useState<FeedbackMessage>(null);
  const [isSavingScheme, setIsSavingScheme] = useState(false);

  const effectiveFundId = selectedFundId || funds[0]?.fundId || '';
  const effectiveDonorId = selectedDonorId || donors[0]?.id || '';

  const handleCreateFund = async (e: React.FormEvent) => {
    e.preventDefault();
    setFundFeedback(null);
    setIsSavingFund(true);
    try {
      await apiClient.post('/api/v1/donations/funds', {
        code: fundCode.trim(),
        name: fundName.trim(),
        fundType,
        isRestricted: fundRestricted,
        allowedPurpose: fundPurpose.trim(),
      });
      setFundCode('');
      setFundName('');
      setFundPurpose('');
      setFundFeedback({
        type: 'success',
        message: bi('Donation fund created.', 'নতুন তহবিল তৈরি হয়েছে।'),
      });
      await onRefresh();
    } catch (err) {
      setFundFeedback({
        type: 'error',
        message: errMsg(err, bi('Failed to create fund.', 'তহবিল তৈরি ব্যর্থ হয়েছে।')),
      });
    } finally {
      setIsSavingFund(false);
    }
  };

  const handleCreateDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    setDonationFeedback(null);
    const amountMinor = Math.round(Number(donationAmountBdt) * 100);
    if (!effectiveFundId || !Number.isFinite(amountMinor) || amountMinor <= 0) {
      setDonationFeedback({
        type: 'error',
        message: bi('Select fund and valid amount.', 'সঠিক তহবিল ও টাকা দিন।'),
      });
      return;
    }
    setIsSavingDonation(true);
    try {
      let donorId = effectiveDonorId;
      if (!selectedDonorId && newDonorName.trim() && newDonorPhone.trim()) {
        const createdDonor = await apiClient.post<DonorRecord>('/api/v1/donations/donors', {
          name: newDonorName.trim(),
          phone: newDonorPhone.trim(),
          isAnonymous,
        });
        donorId = createdDonor.id;
      }
      if (!donorId) {
        setDonationFeedback({
          type: 'error',
          message: bi(
            'Select an existing donor or enter new donor details.',
            'দাতা নির্বাচন করুন অথবা নতুন দাতার তথ্য দিন।',
          ),
        });
        setIsSavingDonation(false);
        return;
      }
      const receipt = await apiClient.post<DonationReceiptRecord>('/api/v1/donations/receipts', {
        fundId: effectiveFundId,
        donorId,
        amountMinorUnits: String(amountMinor),
        donationDate: todayIso,
        paymentMethod: donationMethod,
        isAnonymous,
      });
      setLastReceipt(receipt);
      setDonationAmountBdt('');
      setNewDonorName('');
      setNewDonorPhone('');
      setDonationFeedback({
        type: 'success',
        message: bi(
          `Donation receipt ${receipt.receiptNumber} issued.`,
          `রসিদ ${receipt.receiptNumber} তৈরি হয়েছে।`,
        ),
      });
      await onRefresh();
    } catch (err) {
      setDonationFeedback({
        type: 'error',
        message: errMsg(err, bi('Failed to record donation.', 'দান সংরক্ষণ ব্যর্থ হয়েছে।')),
      });
    } finally {
      setIsSavingDonation(false);
    }
  };

  const handleCreateScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    setScholarshipFeedback(null);
    setIsSavingScheme(true);
    try {
      const value =
        schemeDiscountType === 'FIXED_AMOUNT'
          ? String(Math.round(Number(schemeDiscountVal) * 100))
          : String(Math.round(Number(schemeDiscountVal)));
      await apiClient.post('/api/v1/scholarships/schemes', {
        code: schemeCode.trim(),
        name: schemeName.trim(),
        discountType: schemeDiscountType,
        discountValue: value,
        ...(effectiveFundId ? { fundId: effectiveFundId } : {}),
      });
      setSchemeCode('');
      setSchemeName('');
      setSchemeDiscountVal('');
      setScholarshipFeedback({
        type: 'success',
        message: bi('Scholarship scheme created.', 'বৃত্তি স্কিম তৈরি হয়েছে।'),
      });
      await onRefresh();
    } catch (err) {
      setScholarshipFeedback({
        type: 'error',
        message: errMsg(err, bi('Failed to create scheme.', 'স্কিম তৈরি ব্যর্থ হয়েছে।')),
      });
    } finally {
      setIsSavingScheme(false);
    }
  };

  const handleReviewApplication = async (appId: string, status: 'APPROVED' | 'REJECTED') => {
    setScholarshipFeedback(null);
    try {
      await apiClient.post(`/api/v1/scholarships/applications/${appId}/review`, { status });
      setScholarshipFeedback({
        type: 'success',
        message: bi(`Application ${status}.`, `আবেদনটি ${status} হয়েছে।`),
      });
      await onRefresh();
    } catch (err) {
      setScholarshipFeedback({
        type: 'error',
        message: errMsg(err, bi('Review failed.', 'পর্যালোচনা ব্যর্থ হয়েছে।')),
      });
    }
  };

  return (
    <>
      {activeTab === 'funds' && (
        <Can permission="accounting.fund.manage">
          <div className="bg-white rounded-none border border-slate-200 p-6 space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {bi('Fund Management', 'তহবিল ব্যবস্থাপনা')}
              </h3>
            </div>
            <FeedbackBanner feedback={fundFeedback} />
            <form
              onSubmit={handleCreateFund}
              className="p-4 bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
            >
              <input
                type="text"
                required
                placeholder={bi('Code *', 'কোড *')}
                value={fundCode}
                onChange={(e) => setFundCode(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
              />
              <input
                type="text"
                required
                placeholder={bi('Fund Name *', 'তহবিলের নাম *')}
                value={fundName}
                onChange={(e) => setFundName(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
              />
              <select
                value={fundType}
                onChange={(e) => setFundType(e.target.value)}
                className="px-2.5 py-2 border border-slate-300 rounded-none text-xs bg-white"
              >
                <option value="ZAKAT">ZAKAT</option>
                <option value="SADAQAH">SADAQAH</option>
                <option value="BUILDING">BUILDING</option>
                <option value="SCHOLARSHIP">SCHOLARSHIP</option>
                <option value="GENERAL">GENERAL</option>
              </select>
              <input
                type="text"
                required
                minLength={5}
                placeholder={bi('Allowed Purpose *', 'ব্যয়ের উদ্দেশ্য *')}
                value={fundPurpose}
                onChange={(e) => setFundPurpose(e.target.value)}
                className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
              />
              <div className="flex flex-col gap-1.5">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700">
                  <input
                    type="checkbox"
                    checked={fundRestricted}
                    onChange={(e) => setFundRestricted(e.target.checked)}
                  />
                  {bi('Restricted', 'সীমাবদ্ধ')}
                </label>
                <button
                  type="submit"
                  disabled={isSavingFund}
                  className="px-3 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  {isSavingFund
                    ? bi('Saving...', 'সেভ হচ্ছে...')
                    : bi('+ Create Fund', '+ তহবিল যোগ')}
                </button>
              </div>
            </form>

            {funds.length === 0 ? (
              <div className="p-8 border border-dashed border-slate-300 text-center text-xs text-slate-500 rounded-none">
                {bi('No donation funds configured yet.', 'কোনো তহবিল তৈরি হয়নি।')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {funds.map((f) => (
                  <div
                    key={f.fundId}
                    className="p-5 rounded-none border border-slate-200 bg-slate-50/60 space-y-2"
                  >
                    <div className="flex justify-between">
                      <h4 className="font-bold text-slate-900 text-sm">
                        {f.code} - {f.name}
                      </h4>
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30">
                        {f.fundType}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{f.allowedPurpose}</p>
                    <div className="pt-2 border-t border-slate-200 flex justify-between text-xs">
                      <span>
                        {bi('Receipts:', 'মোট জমা:')}{' '}
                        {formatBdtFromMinor(f.totalReceiptsMinorUnits, numberLocale)}
                      </span>
                      <span className="font-mono font-bold text-[#2E7D32]">
                        BDT {formatBdtFromMinor(f.currentBalanceMinorUnits, numberLocale)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Can>
      )}

      {activeTab === 'donations' && (
        <Can permission="donation.manage">
          <div className="bg-white rounded-none border border-slate-200 p-6 space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {bi('Donation Collection & Official Receipts', 'দান গ্রহণ ও রসিদ ইস্যু')}
              </h3>
            </div>
            <FeedbackBanner feedback={donationFeedback} />
            {lastReceipt && (
              <div className="p-4 bg-[#EDF7EE] border border-[#2E7D32]/30 text-[#2E7D32] text-xs space-y-1">
                <p className="font-bold">
                  {lastReceipt.receiptNumber} — BDT{' '}
                  {formatBdtFromMinor(lastReceipt.amountMinorUnits, numberLocale)}
                </p>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1 bg-[#2E7D32] text-white font-semibold rounded-none cursor-pointer"
                >
                  {bi('Print Receipt', 'রসিদ প্রিন্ট')}
                </button>
              </div>
            )}
            <form onSubmit={handleCreateDonation} className="space-y-4 max-w-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={effectiveFundId}
                  onChange={(e) => setSelectedFundId(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                >
                  {funds.length === 0 ? (
                    <option value="">{bi('Create a fund first', 'আগে তহবিল তৈরি করুন')}</option>
                  ) : (
                    funds.map((f) => (
                      <option key={f.fundId} value={f.fundId}>
                        {f.code} - {f.name}
                      </option>
                    ))
                  )}
                </select>
                <select
                  value={selectedDonorId}
                  onChange={(e) => setSelectedDonorId(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                >
                  <option value="">{bi('+ New Donor Below', '+ নিচে নতুন দাতা দিন')}</option>
                  {donors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} {d.phone ? `(${d.phone})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {!selectedDonorId && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200">
                  <input
                    type="text"
                    placeholder={bi('Donor Name *', 'দাতার নাম *')}
                    value={newDonorName}
                    onChange={(e) => setNewDonorName(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                  />
                  <input
                    type="text"
                    placeholder={bi('Phone *', 'মোবাইল নম্বর *')}
                    value={newDonorPhone}
                    onChange={(e) => setNewDonorPhone(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <input
                  type="number"
                  min="1"
                  required
                  placeholder={bi('Amount (BDT) *', 'টাকা *')}
                  value={donationAmountBdt}
                  onChange={(e) => setDonationAmountBdt(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-none text-xs font-mono text-right bg-white"
                />
                <select
                  value={donationMethod}
                  onChange={(e) => setDonationMethod(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                >
                  <option value="CASH">CASH</option>
                  <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                  <option value="BKASH">BKASH</option>
                  <option value="NAGAD">NAGAD</option>
                  <option value="CHEQUE">CHEQUE</option>
                </select>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                  />
                  {bi('Anonymous', 'অজ্ঞাত দাতা')}
                </label>
              </div>
              <button
                type="submit"
                disabled={isSavingDonation}
                className="px-5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-bold rounded-none cursor-pointer disabled:opacity-50"
              >
                {isSavingDonation
                  ? bi('Issuing...', 'তৈরি হচ্ছে...')
                  : bi('Issue Receipt', 'রসিদ তৈরি করুন')}
              </button>
            </form>

            {receipts.length > 0 && (
              <div className="overflow-x-auto border border-slate-200">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">{bi('Receipt No.', 'রসিদ নম্বর')}</th>
                      <th className="py-2.5 px-3">{bi('Date', 'তারিখ')}</th>
                      <th className="py-2.5 px-3">{bi('Donor', 'দাতা')}</th>
                      <th className="py-2.5 px-3 text-right">{bi('Amount', 'টাকা')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {receipts.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                          {r.receiptNumber}
                        </td>
                        <td className="py-2.5 px-3">{r.donationDate}</td>
                        <td className="py-2.5 px-3">
                          {r.isAnonymous ? bi('Anonymous', 'অজ্ঞাত') : r.donorName || '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold">
                          {formatBdtFromMinor(r.amountMinorUnits, numberLocale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Can>
      )}

      {activeTab === 'scholarships' && (
        <Can permission="scholarship.manage">
          <div className="bg-white rounded-none border border-slate-200 p-6 space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {bi('Scholarship Schemes & Applications', 'বৃত্তি স্কিম ও আবেদন')}
              </h3>
            </div>
            <FeedbackBanner feedback={scholarshipFeedback} />
            <form
              onSubmit={handleCreateScheme}
              className="p-4 bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <input
                type="text"
                required
                placeholder={bi('Code *', 'কোড *')}
                value={schemeCode}
                onChange={(e) => setSchemeCode(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
              />
              <input
                type="text"
                required
                placeholder={bi('Scheme Name *', 'স্কিমের নাম *')}
                value={schemeName}
                onChange={(e) => setSchemeName(e.target.value)}
                className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
              />
              <div className="flex gap-1">
                <select
                  value={schemeDiscountType}
                  onChange={(e) =>
                    setSchemeDiscountType(e.target.value as 'PERCENTAGE' | 'FIXED_AMOUNT')
                  }
                  className="px-2 py-2 border border-slate-300 rounded-none text-xs bg-white"
                >
                  <option value="FIXED_AMOUNT">BDT</option>
                  <option value="PERCENTAGE">%</option>
                </select>
                <input
                  type="number"
                  min="1"
                  required
                  value={schemeDiscountVal}
                  onChange={(e) => setSchemeDiscountVal(e.target.value)}
                  className="w-full px-2 py-2 border border-slate-300 rounded-none text-xs bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={isSavingScheme}
                className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
              >
                {isSavingScheme ? bi('Saving...', 'সেভ হচ্ছে...') : bi('+ Add Scheme', '+ স্কিম যোগ')}
              </button>
            </form>

            {schemes.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {schemes.map((s) => (
                  <div
                    key={s.id}
                    className="p-4 border border-slate-200 bg-slate-50/60 text-xs space-y-1"
                  >
                    <p className="font-bold text-slate-900">
                      {s.code} - {s.name}
                    </p>
                    <p className="text-slate-600">
                      {s.discountType === 'PERCENTAGE'
                        ? `${s.discountValue}%`
                        : `BDT ${formatBdtFromMinor(s.discountValue, numberLocale)}`}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {applications.length === 0 ? (
              <div className="p-8 border border-dashed border-slate-300 text-center text-xs text-slate-500 rounded-none">
                {bi('No scholarship applications submitted yet.', 'কোনো আবেদন জমা পড়েনি।')}
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">{bi('Scheme', 'স্কিম')}</th>
                      <th className="py-2.5 px-3">{bi('Date', 'তারিখ')}</th>
                      <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                      <th className="py-2.5 px-3 text-right">{bi('Review', 'সিদ্ধান্ত')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {applications.map((app) => (
                      <tr key={app.id}>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {app.schemeName || app.id.slice(0, 8)}
                        </td>
                        <td className="py-2.5 px-3">{app.applicationDate}</td>
                        <td className="py-2.5 px-3 font-semibold">{app.status}</td>
                        <td className="py-2.5 px-3 text-right space-x-2">
                          {app.status === 'APPLIED' || app.status === 'UNDER_REVIEW' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleReviewApplication(app.id, 'APPROVED')}
                                className="px-2.5 py-1 bg-[#2E7D32] text-white rounded-none font-semibold cursor-pointer"
                              >
                                {bi('Approve', 'অনুমোদন')}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleReviewApplication(app.id, 'REJECTED')}
                                className="px-2.5 py-1 border border-rose-300 text-rose-700 rounded-none font-semibold cursor-pointer"
                              >
                                {bi('Reject', 'বাতিল')}
                              </button>
                            </>
                          ) : (
                            <span>{app.status}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Can>
      )}
    </>
  );
}
