'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { DANGER_BTN_CLASS, INPUT_CLASS, type BlacklistItem } from './types';

interface VisitorsBlacklistTabProps {
  blacklist: BlacklistItem[];
  submitting: boolean;
  onAddBlacklist: (payload: {
    visitorName: string;
    phone?: string;
    idNumber?: string;
    reason: string;
  }) => Promise<boolean>;
  onRemoveBlacklist: (id: string) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

export function VisitorsBlacklistTab({
  blacklist,
  submitting,
  onAddBlacklist,
  onRemoveBlacklist,
  bi,
}: VisitorsBlacklistTabProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [reason, setReason] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !reason.trim()) return;
    const ok = await onAddBlacklist({
      visitorName: name.trim(),
      ...(phone.trim() ? { phone: phone.trim() } : {}),
      ...(idNumber.trim() ? { idNumber: idNumber.trim() } : {}),
      reason: reason.trim(),
    });
    if (ok) {
      setName('');
      setPhone('');
      setIdNumber('');
      setReason('');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Can anyPermissions={['visitor.manage']}>
        <form
          onSubmit={handleSubmit}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Add to Security Blacklist', 'নিরাপত্তা কালোতালিকায় যুক্ত করুন')}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {bi(
                'Matched automatically by phone, name, or encrypted NID blind index.',
                'ফোন, নাম বা এনআইডি দিয়ে স্বয়ংক্রিয়ভাবে গেটে প্রবেশ রোধ করে।',
              )}
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="bl-name"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {bi('Visitor Name *', 'নাম *')}
              </label>
              <input
                id="bl-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="bl-phone"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {bi('Phone Number (Optional)', 'ফোন নম্বর (ঐচ্ছিক)')}
              </label>
              <input
                id="bl-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="bl-nid"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {bi('NID / ID Number (Optional)', 'এনআইডি / আইডি নম্বর (ঐচ্ছিক)')}
              </label>
              <input
                id="bl-nid"
                type="text"
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="bl-reason"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {bi('Reason for Blacklisting *', 'কালোতালিকাভুক্তির কারণ *')}
              </label>
              <textarea
                id="bl-reason"
                rows={2}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className={`w-full ${DANGER_BTN_CLASS} py-2`}>
            {bi('Add to Blacklist', 'কালোতালিকায় যুক্ত করুন')}
          </button>
        </form>
      </Can>

      <div className="lg:col-span-2 bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="border-b border-slate-100 pb-2">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Active Security Blacklist (${blacklist.length})`,
              `সক্রিয় নিরাপত্তা কালোতালিকা (${blacklist.length})`,
            )}
          </h2>
        </div>

        {blacklist.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200">
            {bi('Blacklist is currently empty.', 'বর্তমানে কালোতালিকা খালি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-rose-50 text-rose-900 border-b border-rose-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Name', 'নাম')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Phone', 'ফোন')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Reason', 'কারণ')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{bi('Action', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {blacklist.map((b) => (
                  <tr key={b.id} className="hover:bg-rose-50/40">
                    <td className="py-2.5 px-3 font-bold text-rose-900">{b.visitorName}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">{b.phone || '-'}</td>
                    <td className="py-2.5 px-3 text-rose-800">{b.reason}</td>
                    <td className="py-2.5 px-3 text-right">
                      <Can anyPermissions={['visitor.manage']}>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void onRemoveBlacklist(b.id)}
                          className="px-2.5 py-1 rounded-none border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {bi('Remove', 'অপসারণ')}
                        </button>
                      </Can>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
