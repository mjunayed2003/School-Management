'use client';

import React, { useState } from 'react';
import { CheckIcon } from '@/components/ui/icons';
import { CARD_CLASS, PRIMARY_BTN_CLASS, type UserListItem } from './types';

interface UsersTableTabProps {
  users: UserListItem[];
  isLoading: boolean;
  bi: (en: string, bn: string) => string;
  onOpenInvite: () => void;
  onViewProfile: (userId: string) => void;
  onToggleTwoFactor: (user: UserListItem) => void;
}

export function UsersTableTab({
  users,
  isLoading,
  bi,
  onOpenInvite,
  onViewProfile,
  onToggleTwoFactor,
}: UsersTableTabProps) {
  const [userSearch, setUserSearch] = useState('');

  const filtered = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return [u.name, u.email, u.role, u.status].join(' ').toLowerCase().includes(q);
  });

  return (
    <div className={`${CARD_CLASS} overflow-hidden`}>
      <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-slate-900">
          {bi('Registered & Invited Users', 'নিবন্ধিত ও আমন্ত্রিত ব্যবহারকারী তালিকা')}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder={bi('Search by name, email or role...', 'নাম, ইমেইল বা রোল খুঁজুন...')}
            className="px-3 py-1.5 text-xs border border-slate-300 bg-white text-slate-900 rounded-none w-56 focus:outline-none focus:border-[#2E7D32]"
          />
          <button
            type="button"
            onClick={onOpenInvite}
            className={PRIMARY_BTN_CLASS}
            data-testid="open-invite-user-btn"
          >
            {bi('+ Invite User', '+ ব্যবহারকারী আমন্ত্রণ জানান')}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        {isLoading ? (
          <p className="py-8 text-center text-xs text-slate-500">
            {bi('Loading users...', 'ব্যবহারকারী লোড হচ্ছে...')}
          </p>
        ) : filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            {bi('No staff accounts found.', 'কোনো স্টাফ অ্যাকাউন্ট পাওয়া যায়নি।')}
          </p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">{bi('Name & Email', 'নাম ও ইমেইল')}</th>
                <th className="py-2.5 px-4 font-semibold">{bi('Assigned Role', 'বরাদ্দকৃত রোল')}</th>
                <th className="py-2.5 px-4 font-semibold text-center">
                  {bi('2-Step Verification (2FA)', '২-স্টেপ ভেরিফিকেশন (2FA)')}
                </th>
                <th className="py-2.5 px-4 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                <th className="py-2.5 px-4 font-semibold text-right">{bi('Actions', 'অ্যাকশন')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-[#EDF7EE]/50">
                  <td className="py-2.5 px-4">
                    {u.isInvitation ? (
                      <p className="font-semibold text-slate-900">{u.name}</p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onViewProfile(u.id)}
                        className="font-semibold text-slate-900 hover:text-[#2E7D32] hover:underline text-left cursor-pointer"
                      >
                        {u.name}
                      </button>
                    )}
                    <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="font-mono font-semibold text-[#2E7D32] bg-[#EDF7EE] border border-[#2E7D32]/30 px-2 py-0.5 text-[11px]">
                      {u.role}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 border ${
                        u.twoFactorEnrolled
                          ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {u.twoFactorEnrolled ? (
                        <span className="inline-flex items-center gap-1">
                          <CheckIcon className="w-3 h-3" />
                          {bi('Active (On)', 'সক্রিয় (অন)')}
                        </span>
                      ) : (
                        bi('Inactive (Off)', 'নিষ্ক্রিয় (অফ)')
                      )}
                    </span>
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 border ${
                        u.status === 'ACTIVE'
                          ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    {u.isInvitation ? (
                      <span className="text-[11px] text-slate-400">
                        {bi('Awaiting signup', 'নিবন্ধনের অপেক্ষায়')}
                      </span>
                    ) : (
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewProfile(u.id)}
                          data-testid={`view-profile-${u.id}`}
                          className="text-[11px] px-2.5 py-1 font-semibold border border-[#2E7D32] text-[#2E7D32] bg-white hover:bg-[#2E7D32] hover:text-white transition-colors"
                        >
                          {bi('View Profile', 'প্রোফাইল দেখুন')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleTwoFactor(u)}
                          data-testid={`toggle-2fa-${u.id}`}
                          className={`text-[11px] px-2.5 py-1 font-semibold border transition-colors ${
                            u.twoFactorEnrolled
                              ? 'border-red-200 text-red-700 bg-red-50 hover:bg-red-100'
                              : 'border-[#2E7D32]/40 text-[#2E7D32] bg-[#EDF7EE] hover:bg-[#2E7D32] hover:text-white'
                          }`}
                        >
                          {u.twoFactorEnrolled
                            ? bi('Disable 2FA', '২FA বন্ধ করুন')
                            : bi('Enable 2FA', '২FA চালু করুন')}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
