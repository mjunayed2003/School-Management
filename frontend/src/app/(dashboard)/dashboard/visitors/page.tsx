'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Modal } from '@/components/ui/modal';

interface VisitorRecord {
  id: string;
  name: string;
  phone: string;
  nidOrPassport?: string | undefined;
  purpose: string;
  hostName: string;
  hostDepartment: string;
  expectedDate: string;
  expectedTime: string;
  checkInTime?: string | undefined;
  checkOutTime?: string | undefined;
  badgeNumber?: string | undefined;
  status: 'PRE_REGISTERED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'BLOCKED';
  photoConsentGiven: boolean;
  notes?: string | undefined;
}

const BLACKLIST_PHONES = ['01711999999', '01911000000', '01888000111'];

export default function VisitorGatePage() {
  const [visitors, setVisitors] = useState<VisitorRecord[]>([
    {
      id: 'vis-1',
      name: 'মো. রফিকুল ইসলাম',
      phone: '01712345678',
      nidOrPassport: '19852691234567890',
      purpose: 'বিজ্ঞান ল্যাব সরঞ্জাম পরিদর্শন ও সরবরাহ',
      hostName: 'প্রকৌশলী আনিসুর রহমান',
      hostDepartment: 'বিজ্ঞান অনুষদ',
      expectedDate: '২০২৬-১১-১৮',
      expectedTime: '১০:০০ AM',
      checkInTime: '১০:০৫ AM',
      badgeNumber: 'VIS-101',
      status: 'CHECKED_IN',
      photoConsentGiven: true,
      notes: 'গাড়ি নম্বর: ঢাকা মেট্রো-গ ১২-৩৪৫৬',
    },
    {
      id: 'vis-2',
      name: 'ফারহানা আহমেদ',
      phone: '01819876543',
      nidOrPassport: '19922699876543210',
      purpose: 'শিক্ষার্থী তানভীর আহমেদের ছাড়পত্র ও টিসি আলোচনা',
      hostName: 'অধ্যক্ষ মহোদয়',
      hostDepartment: 'প্রশাসন',
      expectedDate: '২০২৬-১১-১৮',
      expectedTime: '১১:৩০ AM',
      status: 'PRE_REGISTERED',
      photoConsentGiven: false,
    },
    {
      id: 'vis-3',
      name: 'আব্দুল করিম',
      phone: '01911000000', // Blacklisted
      nidOrPassport: '19752691122334455',
      purpose: 'ক্যাম্পাসে অযাচিত প্রবেশ চেষ্টা',
      hostName: 'নির্ধারিত নয়',
      hostDepartment: 'নিরাপত্তা সেল',
      expectedDate: '২০২৬-১১-১৮',
      expectedTime: '০৯:১৫ AM',
      status: 'BLOCKED',
      photoConsentGiven: false,
      notes: 'শৃঙ্খলা পরিপন্থী পূর্ব রেকর্ডের জন্য কালোতালিকাভুক্ত',
    },
  ]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modal states
  const [checkInModalVisitor, setCheckInModalVisitor] = useState<VisitorRecord | null>(null);
  const [badgeNumberInput, setBadgeNumberInput] = useState('');
  const [photoConsent, setPhotoConsent] = useState(false);

  const [printBadgeVisitor, setPrintBadgeVisitor] = useState<VisitorRecord | null>(null);
  const [blacklistAlert, setBlacklistAlert] = useState<{ name: string; phone: string } | null>(
    null,
  );

  // New Walk-in Visitor Modal
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInNid, setWalkInNid] = useState('');
  const [walkInPurpose, setWalkInPurpose] = useState('');
  const [walkInHost, setWalkInHost] = useState('');

  const filteredVisitors = visitors.filter((v) => {
    const matchesQuery =
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.phone.includes(searchQuery) ||
      (v.badgeNumber && v.badgeNumber.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = statusFilter === 'ALL' || v.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  const handleOpenCheckIn = (visitor: VisitorRecord) => {
    if (BLACKLIST_PHONES.includes(visitor.phone)) {
      setBlacklistAlert({ name: visitor.name, phone: visitor.phone });
      return;
    }
    setCheckInModalVisitor(visitor);
    setBadgeNumberInput(`VIS-${Math.floor(100 + Math.random() * 900)}`);
    setPhotoConsent(visitor.photoConsentGiven);
  };

  const handleConfirmCheckIn = () => {
    if (!checkInModalVisitor || !badgeNumberInput) return;

    setVisitors((prev) =>
      prev.map((v) =>
        v.id === checkInModalVisitor.id
          ? {
              ...v,
              status: 'CHECKED_IN',
              checkInTime: new Date().toLocaleTimeString('bn-BD', {
                hour: '2-digit',
                minute: '2-digit',
              }),
              badgeNumber: badgeNumberInput,
              photoConsentGiven: photoConsent,
            }
          : v,
      ),
    );
    setCheckInModalVisitor(null);
  };

  const handleCheckOut = (id: string) => {
    setVisitors((prev) =>
      prev.map((v) =>
        v.id === id
          ? {
              ...v,
              status: 'CHECKED_OUT',
              checkOutTime: new Date().toLocaleTimeString('bn-BD', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            }
          : v,
      ),
    );
  };

  const handleAddWalkIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (BLACKLIST_PHONES.includes(walkInPhone.trim())) {
      setBlacklistAlert({ name: walkInName, phone: walkInPhone });
      return;
    }

    const newRecord: VisitorRecord = {
      id: `vis-${Date.now()}`,
      name: walkInName,
      phone: walkInPhone,
      nidOrPassport: walkInNid || undefined,
      purpose: walkInPurpose,
      hostName: walkInHost,
      hostDepartment: 'সাধারণ',
      expectedDate: new Date().toISOString().split('T')[0] ?? '',
      expectedTime: new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
      status: 'PRE_REGISTERED',
      photoConsentGiven: false,
    };

    setVisitors((prev) => [newRecord, ...prev]);
    setShowWalkInModal(false);
    setWalkInName('');
    setWalkInPhone('');
    setWalkInNid('');
    setWalkInPurpose('');
    setWalkInHost('');
  };

  return (
    <Can
      permission="visitor.log"
      fallback={
        <div className="p-8 text-center text-slate-500 font-medium">
          আপনার দর্শনার্থী গেট পাস রেজিস্টার দেখার অনুমতি নেই।
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              দর্শনার্থী ও গেট পাস ব্যবস্থাপনা
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              মূল ফটকে দর্শনার্থী যাচাই, ডিজিটাল ব্যাজ ইস্যু ও প্রবেশ-প্রস্থান লগ
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowWalkInModal(true)}
            className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-brand-primary text-white hover:bg-brand-primary/90 transition-all shadow-sm"
          >
            + নতুন ওয়াক-ইন দর্শনার্থী
          </button>
        </div>

        {/* Blacklist Banner Alert if triggered */}
        {blacklistAlert && (
          <div
            role="alert"
            className="p-4 bg-red-50 border-2 border-red-500 rounded-2xl flex items-start justify-between gap-3 text-red-900"
          >
            <div>
              <h2 className="font-bold flex items-center gap-1.5 text-base">
                <span>🚨</span> নিরাপত্তা সতর্কতা: দর্শনার্থী কালোতালিকাভুক্ত (Blacklisted)!
              </h2>
              <p className="text-xs mt-1">
                নাম: <strong className="font-semibold">{blacklistAlert.name}</strong>, ফোন:{' '}
                <strong className="font-semibold">{blacklistAlert.phone}</strong>। এই ব্যক্তির
                ক্যাম্পাসে প্রবেশ সম্পূর্ণরূপে নিষিদ্ধ। অনতিবিলম্বে নিরাপত্তা সেল বা প্রশাসনের সাথে যোগাযোগ
                করুন।
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBlacklistAlert(null)}
              className="text-red-700 hover:text-red-900 text-sm font-bold px-2 py-1"
            >
              ✕ বন্ধ করুন
            </button>
          </div>
        )}

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500">মোট প্রি-রেজিস্টার্ড</span>
            <p className="text-xl font-bold text-slate-800 mt-1">
              {visitors.filter((v) => v.status === 'PRE_REGISTERED').length} জন
            </p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-emerald-200 bg-emerald-50/20">
            <span className="text-xs text-emerald-700">বর্তমানে ক্যাম্পাসে অবস্থানরত</span>
            <p className="text-xl font-bold text-emerald-800 mt-1">
              {visitors.filter((v) => v.status === 'CHECKED_IN').length} জন
            </p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500">আজ প্রস্থান করেছেন</span>
            <p className="text-xl font-bold text-slate-800 mt-1">
              {visitors.filter((v) => v.status === 'CHECKED_OUT').length} জন
            </p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-red-200 bg-red-50/20">
            <span className="text-xs text-red-700">কালোতালিকাভুক্ত / ব্লকড</span>
            <p className="text-xl font-bold text-red-800 mt-1">
              {visitors.filter((v) => v.status === 'BLOCKED').length} জন
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="নাম, ফোন বা ব্যাজ নম্বর দিয়ে খুঁজুন..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 px-4 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
          />
          <div className="flex items-center space-x-2 rtl:space-x-reverse overflow-x-auto">
            {[
              { id: 'ALL', label: 'সকল' },
              { id: 'PRE_REGISTERED', label: 'প্রি-রেজিস্টার্ড' },
              { id: 'CHECKED_IN', label: 'প্রবেশ করেছেন' },
              { id: 'CHECKED_OUT', label: 'প্রস্থানকৃত' },
              { id: 'BLOCKED', label: 'ব্লকড' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  statusFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Visitor Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="p-4">দর্শনার্থীর তথ্য</th>
                  <th className="p-4">উদ্দেশ্য ও হোস্ট</th>
                  <th className="p-4">সময় ও স্ট্যাটাস</th>
                  <th className="p-4">ব্যাজ আইডি</th>
                  <th className="p-4 text-right">পদক্ষেপ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVisitors.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      কোনো দর্শনার্থীর রেকর্ড পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  filteredVisitors.map((vis) => {
                    const isBlacklisted = BLACKLIST_PHONES.includes(vis.phone);
                    return (
                      <tr
                        key={vis.id}
                        className={`hover:bg-slate-50/60 transition-colors ${
                          isBlacklisted ? 'bg-red-50/40' : ''
                        }`}
                      >
                        <td className="p-4">
                          <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                            {vis.name}
                            {isBlacklisted && (
                              <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-bold">
                                🚫 কালোতালিকা
                              </span>
                            )}
                          </div>
                          <div className="text-slate-500 text-xs font-mono">{vis.phone}</div>
                          {vis.nidOrPassport && (
                            <div className="text-[10px] text-slate-400">
                              NID: {vis.nidOrPassport}
                            </div>
                          )}
                        </td>
                        <td className="p-4">
                          <div className="font-medium text-slate-800">{vis.purpose}</div>
                          <div className="text-xs text-slate-500">
                            হোস্ট: {vis.hostName} ({vis.hostDepartment})
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            {vis.status === 'PRE_REGISTERED' && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                                অপেক্ষমাণ ({vis.expectedTime})
                              </span>
                            )}
                            {vis.status === 'CHECKED_IN' && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                                ভেতরে ({vis.checkInTime})
                              </span>
                            )}
                            {vis.status === 'CHECKED_OUT' && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600">
                                বের হয়েছেন ({vis.checkOutTime})
                              </span>
                            )}
                            {vis.status === 'BLOCKED' && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800">
                                নিষিদ্ধ / ব্লকড
                              </span>
                            )}
                          </div>
                          {vis.notes && (
                            <div className="text-[10px] text-slate-500 mt-1 italic">
                              নোট: {vis.notes}
                            </div>
                          )}
                        </td>
                        <td className="p-4">
                          {vis.badgeNumber ? (
                            <span className="font-mono font-bold bg-slate-100 px-2 py-1 rounded text-slate-800">
                              {vis.badgeNumber}
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs">ইস্যু হয়নি</span>
                          )}
                        </td>
                        <td className="p-4 text-right space-x-2 rtl:space-x-reverse">
                          {vis.status === 'PRE_REGISTERED' && (
                            <button
                              type="button"
                              onClick={() => handleOpenCheckIn(vis)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-medium text-xs hover:bg-emerald-700"
                            >
                              প্রবেশ করান
                            </button>
                          )}
                          {vis.status === 'CHECKED_IN' && (
                            <>
                              <button
                                type="button"
                                onClick={() => setPrintBadgeVisitor(vis)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs hover:bg-slate-100"
                              >
                                ব্যাজ প্রিন্ট
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCheckOut(vis.id)}
                                className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-medium text-xs hover:bg-amber-700"
                              >
                                প্রস্থান
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Check-In Modal */}
        <Modal
          isOpen={!!checkInModalVisitor}
          onClose={() => setCheckInModalVisitor(null)}
          title="গেটে দর্শনার্থী প্রবেশ ও ব্যাজ বরাদ্দ"
        >
          {checkInModalVisitor && (
            <div className="space-y-4">
              <div className="bg-slate-50 p-3 rounded-xl text-xs space-y-1">
                <p>
                  <strong>নাম:</strong> {checkInModalVisitor.name}
                </p>
                <p>
                  <strong>ফোন:</strong> {checkInModalVisitor.phone}
                </p>
                <p>
                  <strong>উদ্দেশ্য:</strong> {checkInModalVisitor.purpose}
                </p>
                <p>
                  <strong>হোস্ট:</strong> {checkInModalVisitor.hostName}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  বরাদ্দকৃত ব্যাজ নম্বর (বাধ্যতামূলক)
                </label>
                <input
                  type="text"
                  value={badgeNumberInput}
                  onChange={(e) => setBadgeNumberInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-brand-primary"
                  required
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="photoConsentCheck"
                  checked={photoConsent}
                  onChange={(e) => setPhotoConsent(e.target.checked)}
                  className="h-4 w-4 text-brand-primary rounded"
                />
                <label htmlFor="photoConsentCheck" className="text-xs text-slate-700">
                  দর্শনার্থীর ছবি ধারণ ও সিসিটিভি সম্মতি নিশ্চিত করা হয়েছে
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCheckInModalVisitor(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCheckIn}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700"
                >
                  প্রবেশ নিশ্চিত করুন
                </button>
              </div>
            </div>
          )}
        </Modal>

        {/* Printable Badge Preview Modal */}
        <Modal
          isOpen={!!printBadgeVisitor}
          onClose={() => setPrintBadgeVisitor(null)}
          title="দর্শনার্থী ডিজিটাল ব্যাজ প্রিন্ট"
        >
          {printBadgeVisitor && (
            <div className="space-y-4">
              <div
                id="visitor-badge-print-area"
                className="border-2 border-dashed border-slate-300 p-6 rounded-2xl bg-white text-center space-y-3"
              >
                <div className="inline-block bg-brand-primary text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest">
                  SMART CAMPUS VISITOR
                </div>
                <div className="text-2xl font-mono font-black text-slate-900 tracking-wider">
                  {printBadgeVisitor.badgeNumber}
                </div>
                <div className="border-t border-b border-slate-100 py-3 my-2 space-y-1">
                  <h3 className="font-bold text-base text-slate-900">{printBadgeVisitor.name}</h3>
                  <p className="text-xs text-slate-600">ফোন: {printBadgeVisitor.phone}</p>
                  <p className="text-xs text-slate-600">হোস্ট: {printBadgeVisitor.hostName}</p>
                </div>
                <div className="text-[11px] text-slate-500">
                  তারিখ: {printBadgeVisitor.expectedDate} | প্রবেশ: {printBadgeVisitor.checkInTime}
                </div>
                <div className="p-2 bg-slate-100 rounded text-[10px] text-slate-500 font-mono">
                  TOKEN: SHA256-V-
                  {printBadgeVisitor.id.toUpperCase()}-EXP-TODAY
                </div>
                <p className="text-[9px] text-slate-400 italic">
                  ক্যাম্পাস ত্যাগ করার পূর্বে অবশ্যই মূল গেটে এই ব্যাজটি জমা দিন।
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPrintBadgeVisitor(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600"
                >
                  বন্ধ করুন
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.print();
                  }}
                  className="px-4 py-2 bg-brand-primary text-white rounded-lg text-xs font-semibold"
                >
                  🖨️ প্রিন্ট করুন
                </button>
              </div>
            </div>
          )}
        </Modal>

        {/* Walk-in Visitor Modal */}
        <Modal
          isOpen={showWalkInModal}
          onClose={() => setShowWalkInModal(false)}
          title="নতুন ওয়াক-ইন দর্শনার্থী নিবন্ধন"
        >
          <form onSubmit={handleAddWalkIn} className="space-y-3">
            <div>
              <label
                htmlFor="walkInName"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                দর্শনার্থীর নাম *
              </label>
              <input
                id="walkInName"
                type="text"
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <div>
              <label
                htmlFor="walkInPhone"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                মোবাইল নম্বর (১১ ডিজিট) *
              </label>
              <input
                id="walkInPhone"
                type="text"
                value={walkInPhone}
                onChange={(e) => setWalkInPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label
                htmlFor="walkInNid"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                জাতীয় পরিচয়পত্র / পাসপোর্ট নম্বর
              </label>
              <input
                id="walkInNid"
                type="text"
                value={walkInNid}
                onChange={(e) => setWalkInNid(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label
                htmlFor="walkInPurpose"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                সাক্ষাতের উদ্দেশ্য *
              </label>
              <input
                id="walkInPurpose"
                type="text"
                value={walkInPurpose}
                onChange={(e) => setWalkInPurpose(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <div>
              <label
                htmlFor="walkInHost"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                যার সাথে সাক্ষাৎ করবেন (হোস্ট) *
              </label>
              <input
                id="walkInHost"
                type="text"
                value={walkInHost}
                onChange={(e) => setWalkInHost(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowWalkInModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-brand-primary text-white rounded-lg text-xs font-semibold"
              >
                নিবন্ধন সম্পন্ন করুন
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </Can>
  );
}
