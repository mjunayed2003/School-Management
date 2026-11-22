'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

export interface PortalFormFillupPageProps {
  initialAttendance?: number;
  initialHasDues?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function PortalFormFillupPage(props?: any) {
  const initialAttendance: number = props?.initialAttendance ?? 82.5;
  const initialHasDues: boolean = props?.initialHasDues ?? false;
  const { user } = useAuth();

  // Student eligibility state
  const [attendancePercentage, setAttendancePercentage] = useState(initialAttendance);
  const [hasDues, setHasDues] = useState(initialHasDues);
  const [regularFee] = useState(2500);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('ineligible') === 'true' || params.get('dues') === 'true') {
        setHasDues(true);
      }
      if (params.get('low_attendance') === 'true') {
        setAttendancePercentage(65.0);
      }
    }
  }, []);

  // Subject choices
  const [selectedMainElective, setSelectedMainElective] = useState('MAT-101');
  const [selectedFourthSubject, setSelectedFourthSubject] = useState('BIO-101');

  // Submission & Payment state
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  const [admitIssued, setAdmitIssued] = useState(false);
  const [admitCardNumber, setAdmitCardNumber] = useState<string | null>(null);

  const isEligible = attendancePercentage >= 75.0 && !hasDues;

  const handleSubmitForm = () => {
    if (!isEligible) {
      alert('যোগ্যতার শর্ত পূরণ না হওয়ায় ফরম ফিলাপ সম্ভব নয়।');
      return;
    }
    setFormSubmitted(true);
  };

  const handleOnlinePayment = () => {
    setIsPaid(true);
    // Simulate admit card generation once paid
    setTimeout(() => {
      setAdmitIssued(true);
      setAdmitCardNumber('ADM-2026-000108');
    }, 800);
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Title */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">
            বোর্ড ও চূড়ান্ত পরীক্ষা ফরম ফিলাপ (Exam Form Fill-Up)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            শিক্ষার্থী: <span className="font-semibold">{user?.name}</span> | পরীক্ষা:{' '}
            <span className="font-semibold">এইচএসসি পরীক্ষা ২০২৬</span>
          </p>
        </div>
      </div>

      {/* Eligibility Banner */}
      <div
        className={`p-4 rounded-xl border ${isEligible ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}
      >
        <div className="flex items-center gap-2 font-bold text-sm">
          <span>{isEligible ? '✓' : '⚠️'}</span>
          <span>
            {isEligible
              ? 'ফরম ফিলাপের যোগ্যতা যাচাই সম্পন্ন (Eligible)'
              : 'ফরম ফিলাপের অযোগ্যতা নোটিশ (Not Eligible)'}
          </span>
        </div>
        <div className="mt-2 text-xs space-y-1">
          <p>
            • ক্লাসে উপস্থিতি: <span className="font-bold">{attendancePercentage}%</span>{' '}
            {attendancePercentage >= 75 ? (
              <span className="text-emerald-700">(শর্ত পূরণ হয়েছে - ন্যূনতম ৭৫%)</span>
            ) : (
              <span className="text-rose-700 font-bold">(শর্ত অপূর্ণ - ন্যূনতম ৭৫% উপস্থিতি আবশ্যক)</span>
            )}
          </p>
          <p>
            • প্রাতিষ্ঠানিক ফি ও বকেয়া স্ট্যাটাস:{' '}
            {!hasDues ? (
              <span className="text-emerald-700 font-semibold">কোনো বকেয়া নেই (Cleared)</span>
            ) : (
              <span className="text-rose-700 font-bold">
                বকেয়া রয়েছে (ফি পরিশোধ সাপেক্ষে ফরম ফিলাপ উন্মুক্ত হবে)
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Main Form Fillup Card */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-5">
        <h2 className="text-sm font-bold text-slate-800 border-b pb-2">
          বিষয় নির্বাচন ও ৪র্থ বিষয় নির্ধারণ (Subject Selection)
        </h2>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              আবশ্যিক বিষয়সমূহ (Compulsory Subjects)
            </label>
            <div className="p-3 bg-slate-50 border rounded-lg text-xs text-slate-600 space-y-1">
              <p>১. বাংলা (১০১, ১০২) | ২. ইংরেজি (১০৭, ১০৮) | ৩. তথ্য ও যোগাযোগ প্রযুক্তি (২৭৫)</p>
              <p>৪. পদার্থবিজ্ঞান (১৭৪, ১৭৫) | ৫. রসায়ন (১৭৬, ১৭৭)</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                প্রধান নৈর্বাচনিক বিষয় (Main Elective) *
              </label>
              <select
                disabled={formSubmitted}
                value={selectedMainElective}
                onChange={(e) => setSelectedMainElective(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500"
              >
                <option value="MAT-101">উচ্চতর গণিত (Higher Mathematics)</option>
                <option value="BIO-101">জীববিজ্ঞান (Biology)</option>
                <option value="STA-101">পরিসংখ্যান (Statistics)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ৪র্থ (ঐচ্ছিক) বিষয় (4th Optional Subject) *
              </label>
              <select
                disabled={formSubmitted}
                value={selectedFourthSubject}
                onChange={(e) => setSelectedFourthSubject(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500"
              >
                <option value="BIO-101">জীববিজ্ঞান (Biology)</option>
                <option value="MAT-101">উচ্চতর গণিত (Higher Mathematics)</option>
                <option value="AGR-101">কৃষিশিক্ষা (Agriculture Studies)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Fee & Payment Section */}
        <div className="border-t pt-4 space-y-3">
          <div className="flex justify-between items-center text-sm font-semibold">
            <span>নির্ধারিত বোর্ড ও কেন্দ্র ফি:</span>
            <span className="text-base font-bold text-slate-800">
              ৳{regularFee.toLocaleString('bn-BD')}
            </span>
          </div>

          {!formSubmitted ? (
            <button
              onClick={handleSubmitForm}
              disabled={!isEligible}
              className={`w-full py-2.5 rounded-lg text-xs font-bold transition-all shadow-sm ${
                isEligible
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              {isEligible ? 'ফরম ফিলাপ আবেদন জমা দিন' : 'শর্ত অপূর্ণ থাকায় ফরম ফিলাপ বন্ধ'}
            </button>
          ) : !isPaid ? (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
              <div className="text-xs text-amber-900 font-bold">
                ✓ আপনার আবেদন জমা হয়েছে। ফি পরিশোধের মাধ্যমে নিশ্চিত করুন।
              </div>
              <button
                onClick={handleOnlinePayment}
                className="w-full py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 shadow-sm"
              >
                অনলাইনে ফি পরিশোধ করুন (Pay ৳২,৫০০ Online)
              </button>
            </div>
          ) : (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs font-semibold flex items-center justify-between">
              <span>✓ ফি সফলভাবে পরিশোধিত হয়েছে</span>
              <span className="text-[11px] bg-emerald-100 px-2 py-0.5 rounded">
                TrxID: TXN-892144
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Admit Card Download Section */}
      {admitIssued && admitCardNumber && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3 animate-fade-in">
          <div className="flex items-center justify-between border-b pb-2">
            <div>
              <h2 className="text-sm font-bold text-slate-800">
                প্রবেশপত্র প্রস্তুত হয়েছে (Admit Card Ready)
              </h2>
              <p className="text-xs text-slate-500">
                প্রবেশপত্র নং:{' '}
                <span className="font-mono font-bold text-emerald-700">{admitCardNumber}</span>
              </p>
            </div>
            <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-1 rounded">
              ইস্যুকৃত
            </span>
          </div>

          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <p className="font-semibold text-slate-700">
                পরীক্ষা কেন্দ্র: গভঃ ল্যাবরেটরি হাই স্কুল সেন্টার
              </p>
              <p className="text-slate-500">কেন্দ্র কোড: ১০১ | রোল: ১২৮৯০১</p>
              <p className="text-[11px] text-slate-400">
                * পরীক্ষার হলে মূল রঙিন প্রবেশপত্র সঙ্গে আনা বাধ্যতামূলক।
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  alert('অফিসিয়াল পিডিএফ ডাউনলোড শুরু হয়েছে (Digital Signature Verified)')
                }
                className="px-4 py-2 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 shadow-sm whitespace-nowrap"
              >
                📥 প্রবেশপত্র ডাউনলোড (PDF)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
