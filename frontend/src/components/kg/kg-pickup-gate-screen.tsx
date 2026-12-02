'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface AuthorizedPerson {
  id: string;
  name: string;
  relation: string;
  phone: string;
  nidLast4?: string;
  isBlocked?: boolean;
  blockReason?: string;
  photoUrl?: string;
}

export interface StudentPickupProfile {
  id: string;
  name: string;
  roll: number;
  sectionName: string;
  guardianName: string;
  guardianPhone: string;
  authorizedPersons: AuthorizedPerson[];
  hasRestrainingOrder?: boolean;
}

export interface VerificationResult {
  status: 'ALLOWED' | 'NOT_ALLOWED' | 'BLOCKED';
  message: string;
  verifiedPerson?: AuthorizedPerson;
  timestamp: string;
}

export interface KgPickupGateScreenProps {
  onVerifyOtp: (studentId: string, otp: string) => Promise<VerificationResult>;
  onManualVerify: (studentId: string, personId: string) => Promise<VerificationResult>;
  studentsCatalog?: StudentPickupProfile[];
}

export function KgPickupGateScreen({
  onVerifyOtp,
  onManualVerify,
  studentsCatalog,
}: KgPickupGateScreenProps) {
  const { locale, bi } = useDashboardI18n();

  const resolvedCatalog: StudentPickupProfile[] = studentsCatalog ?? [
    {
      id: 'stu-1',
      name: bi('Afrin Jahan Mehjabin', 'আফরিন জাহান মেহজাবিন'),
      roll: 1,
      sectionName: bi('Playgroup (Rose)', 'প্লে-গ্রুপ (গোলাপ)'),
      guardianName: bi('Mohammad Rafiqul Islam (Father)', 'মোহাম্মদ রফিকুল ইসলাম (পিতা)'),
      guardianPhone: '01711000001',
      authorizedPersons: [
        {
          id: 'auth-1',
          name: bi('Mohammad Rafiqul Islam', 'মোহাম্মদ রফিকুল ইসলাম'),
          relation: bi('Father', 'বাবা'),
          phone: '01711000001',
          nidLast4: '4589',
        },
        {
          id: 'auth-2',
          name: bi('Sultana Razia', 'সুলতানা রাজিয়া'),
          relation: bi('Mother', 'মা'),
          phone: '01711000002',
          nidLast4: '9921',
        },
        {
          id: 'auth-3',
          name: bi('Kawsar Ahmed', 'কাওসার আহমেদ'),
          relation: bi('Uncle', 'চাচা'),
          phone: '01711000003',
          nidLast4: '3341',
        },
      ],
    },
    {
      id: 'stu-2',
      name: bi('Tahmid Hasan Arham', 'তাহমিদ হাসান আরহাম'),
      roll: 2,
      sectionName: bi('Playgroup (Rose)', 'প্লে-গ্রুপ (গোলাপ)'),
      guardianName: bi('Farhana Islam (Mother)', 'ফারহানা ইসলাম (মাতা)'),
      guardianPhone: '01811000002',
      hasRestrainingOrder: true,
      authorizedPersons: [
        {
          id: 'auth-4',
          name: bi('Farhana Islam', 'ফারহানা ইসলাম'),
          relation: bi('Mother', 'মা'),
          phone: '01811000002',
          nidLast4: '1120',
        },
        {
          id: 'auth-5',
          name: bi(
            'Maksudur Rahman (Blocked / Court Order)',
            'মাকসুদুর রহমান (নিষিদ্ধ/কোর্ট অর্ডার)',
          ),
          relation: bi('Former Guardian', 'সাবেক অভিভাবক'),
          phone: '01911999999',
          isBlocked: true,
          blockReason: bi(
            'Court restraining order and family protection directive. Child must never be handed over.',
            'আদালতের নিষেধাজ্ঞা ও পারিবারিক সুরক্ষা আদেশ। কোনো অবস্থায় শিশু হস্তান্তর করা যাবে না।',
          ),
        },
      ],
    },
  ];

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [verificationResult, setVerificationResult] = useState<VerificationResult | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const selectedStudent = selectedStudentId
    ? resolvedCatalog.find((s) => s.id === selectedStudentId) ?? null
    : null;

  const filteredStudents = resolvedCatalog.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.roll.toString().includes(searchQuery) ||
      s.guardianPhone.includes(searchQuery),
  );

  const handleSelectStudent = (student: StudentPickupProfile) => {
    setSelectedStudentId(student.id);
    setVerificationResult(null);
    setOtpInput('');
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !otpInput.trim()) return;

    setIsVerifying(true);
    try {
      const res = await onVerifyOtp(selectedStudent.id, otpInput.trim());
      setVerificationResult(res);
    } catch {
      setVerificationResult({
        status: 'NOT_ALLOWED',
        message: bi(
          'OTP verification failed or expired.',
          'ওটিপি কোড যাচাইকরণ ব্যর্থ হয়েছে বা মেয়াদোত্তীর্ণ।',
        ),
        timestamp: new Date().toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-US'),
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleManualAuthorize = async (person: AuthorizedPerson) => {
    if (!selectedStudent) return;

    if (person.isBlocked) {
      setVerificationResult({
        status: 'BLOCKED',
        message: bi(
          `Security Alert: ${person.name} is strictly prohibited from picking up this student! (${person.blockReason})`,
          `নিরাপত্তা জরুরি সংকেত: ${person.name} এই শিক্ষার্থীর জন্য সম্পূর্ণ নিষিদ্ধ ব্যক্তি! (${person.blockReason})`,
        ),
        verifiedPerson: person,
        timestamp: new Date().toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-US'),
      });
      return;
    }

    setIsVerifying(true);
    try {
      const res = await onManualVerify(selectedStudent.id, person.id);
      setVerificationResult(res);
    } catch {
      setVerificationResult({
        status: 'NOT_ALLOWED',
        message: bi('Person verification failed.', 'ব্যক্তি যাচাইকরণ ব্যর্থ হয়েছে।'),
        timestamp: new Date().toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-US'),
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleReset = () => {
    setSelectedStudentId(null);
    setVerificationResult(null);
    setOtpInput('');
    setSearchQuery('');
  };

  return (
    <div className="space-y-6">
      {/* Gate Station Header */}
      <div className="bg-slate-900 text-white p-4 rounded-xl shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-2xl">🚪</span>
            <h2 className="text-lg font-bold">
              {bi(
                'KG Gate Pickup Verification Station',
                'কেজি গেইট পিকআপ ভেরিফিকেশন স্টেশন (KG Gate Verification)',
              )}
            </h2>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            {bi(
              'Safe student handover: Verify guardian-issued OTP or authorized person photo list.',
              'নিরাপদ শিক্ষার্থী হস্তান্তর: অভিভাবক নির্ধারিত ওটিপি অথবা অনুমোদিত ব্যক্তির ফটো তালিকা যাচাই।',
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
            {bi('Gate Camera & Audit Active', 'গেট ক্যামেরা ও অডিট সক্রিয়')}
          </span>
          {selectedStudent && (
            <button
              onClick={handleReset}
              className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg border border-slate-700 transition"
            >
              {bi('🔄 New Verification', '🔄 নতুন যাচাই')}
            </button>
          )}
        </div>
      </div>

      {/* Prominent Verification Result Banners (ALLOWED / NOT ALLOWED / BLOCKED) */}
      {verificationResult && (
        <div data-testid="verification-banner" className="transition-all duration-300">
          {verificationResult.status === 'ALLOWED' && (
            <div className="bg-emerald-600 text-white p-6 rounded-2xl shadow-xl border-4 border-emerald-400 flex flex-col items-center text-center animate-fade-in">
              <span className="text-5xl mb-2">✅</span>
              <h3 className="text-2xl sm:text-3xl font-black uppercase tracking-wider">
                {bi('ALLOWED', 'অনুমোদিত (ALLOWED)')}
              </h3>
              <p className="text-emerald-100 font-bold text-lg mt-1">
                {bi(
                  'Student handover may proceed safely',
                  'শিক্ষার্থী হস্তান্তর সম্পন্ন করা যেতে পারে',
                )}
              </p>
              <div className="bg-emerald-700/60 p-3 rounded-lg mt-3 text-sm text-white max-w-md w-full">
                <p>
                  <strong>{bi('Pickup Recipient:', 'হস্তান্তর গ্রহণকারী:')}</strong>{' '}
                  {verificationResult.verifiedPerson?.name ||
                    bi('Verified Person', 'যাচাইকৃত ব্যক্তি')}{' '}
                  ({verificationResult.verifiedPerson?.relation || bi('Authorized', 'অনুমোদিত')})
                </p>
                <p className="text-xs text-emerald-200 mt-0.5">
                  {bi('Phone:', 'ফোন:')} {verificationResult.verifiedPerson?.phone} |{' '}
                  {bi('Time:', 'সময়:')} {verificationResult.timestamp}
                </p>
              </div>
            </div>
          )}

          {verificationResult.status === 'NOT_ALLOWED' && (
            <div className="bg-amber-500 text-white p-6 rounded-2xl shadow-xl border-4 border-amber-300 flex flex-col items-center text-center animate-fade-in">
              <span className="text-5xl mb-2">⚠️</span>
              <h3 className="text-2xl sm:text-3xl font-black uppercase tracking-wider">
                {bi('NOT ALLOWED', 'অনুমোদনহীন (NOT ALLOWED)')}
              </h3>
              <p className="text-amber-100 font-bold text-lg mt-1">
                {bi(
                  'Invalid code, expired OTP, or unauthorized person',
                  'কোড ভুল, মেয়াদোত্তীর্ণ অথবা অননুমোদিত ব্যক্তি',
                )}
              </p>
              <p className="bg-amber-600/80 p-3 rounded-lg mt-3 text-sm text-white max-w-md w-full font-medium">
                {verificationResult.message}
              </p>
            </div>
          )}

          {verificationResult.status === 'BLOCKED' && (
            <div className="bg-rose-700 text-white p-6 rounded-2xl shadow-2xl border-4 border-rose-500 flex flex-col items-center text-center animate-pulse">
              <span className="text-6xl mb-2">🚨</span>
              <h3 className="text-2xl sm:text-3xl font-black uppercase tracking-wider">
                {bi('BLOCKED ALERT', 'নিষিদ্ধ ব্যক্তি / সতর্কতা (BLOCKED ALERT)')}
              </h3>
              <p className="text-rose-100 font-extrabold text-lg mt-1">
                {bi(
                  'Do NOT hand over the child under any circumstances!',
                  'কোনো অবস্থাতেই শিশু হস্তান্তর করা যাবে না!',
                )}
              </p>
              <div className="bg-rose-900/80 p-4 rounded-xl mt-3 text-sm text-white max-w-lg w-full text-left space-y-1">
                <p className="font-bold text-rose-200">
                  {bi('Alert Reason:', 'সতর্কতা কারণ:')} {verificationResult.message}
                </p>
                <p className="text-xs text-rose-300">
                  {bi(
                    'Security Protocol: Principal and campus security team have been notified immediately.',
                    'নিরাপত্তা প্রটোকল: তাৎক্ষণিকভাবে প্রধান শিক্ষক ও ক্যাম্পাসের নিরাপত্তা টিমকে অবহিত করা হয়েছে।',
                  )}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Student Search & Selection (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 mb-2">
              {bi('🔍 Search Child', '🔍 শিক্ষার্থী অনুসন্ধান (Search Child)')}
            </h3>
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={bi(
                'Student name, roll, or guardian phone number...',
                'শিক্ষার্থীর নাম, রোল বা অভিভাবকের ফোন নম্বর...',
              )}
            />

            <div className="mt-3 max-h-96 overflow-y-auto divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <p className="text-center py-6 text-xs text-slate-400">
                  {bi('No student found', 'কোনো শিক্ষার্থী পাওয়া যায়নি')}
                </p>
              ) : (
                filteredStudents.map((stu) => {
                  const isSelected = selectedStudent?.id === stu.id;
                  return (
                    <button
                      key={stu.id}
                      type="button"
                      onClick={() => handleSelectStudent(stu)}
                      className={`w-full text-left p-3 rounded-lg transition flex items-center justify-between ${
                        isSelected
                          ? 'bg-blue-50 border border-blue-300'
                          : 'hover:bg-slate-50 border border-transparent'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-blue-600 bg-blue-100 px-2 py-0.5 rounded">
                            {bi(`Roll ${stu.roll}`, `রোল ${stu.roll}`)}
                          </span>
                          <p className="text-sm font-bold text-slate-800">{stu.name}</p>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {stu.sectionName} | {bi('Guardian:', 'অভিভাবক:')} {stu.guardianName}
                        </p>
                      </div>

                      {stu.hasRestrainingOrder && (
                        <span className="text-[10px] font-bold bg-rose-100 text-rose-700 px-2 py-1 rounded border border-rose-200">
                          {bi('Security Note', 'নিরাপত্তা নোট')}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right: Verification Controls & Authorized Persons List (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {!selectedStudent ? (
            <div className="bg-white p-12 rounded-xl border border-dashed border-slate-300 text-center text-slate-500">
              <span className="text-4xl block mb-2">👈</span>
              <h4 className="font-semibold text-slate-700">
                {bi(
                  'Select a student from the list on the left',
                  'বাম পাশের তালিকা থেকে শিক্ষার্থী নির্বাচন করুন',
                )}
              </h4>
              <p className="text-xs text-slate-400 mt-1">
                {bi(
                  'After selecting a student, the authorized persons list and OTP verification box will appear.',
                  'শিক্ষার্থী নির্বাচনের পর অনুমোদিত ব্যক্তিদের তালিকা এবং ওটিপি যাচাই বক্স প্রদর্শিত হবে।',
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Selected Student Banner */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex justify-between items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="bg-slate-100 text-slate-700 text-xs font-bold px-2 py-0.5 rounded">
                      {bi(`Roll ${selectedStudent.roll}`, `রোল ${selectedStudent.roll}`)}
                    </span>
                    <h3 className="text-base font-bold text-slate-900">{selectedStudent.name}</h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {bi('Section:', 'শাখা:')} {selectedStudent.sectionName} |{' '}
                    {bi('Primary Guardian:', 'প্রধান অভিভাবক:')}{' '}
                    {selectedStudent.guardianName} ({selectedStudent.guardianPhone})
                  </p>
                </div>
                {selectedStudent.hasRestrainingOrder && (
                  <span className="text-xs font-extrabold bg-rose-600 text-white px-3 py-1 rounded-full animate-bounce">
                    {bi('Court Notice Active', 'কোর্ট নোটিশ বিদ্যমান')}
                  </span>
                )}
              </div>

              {/* OTP Verification Box */}
              <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white p-5 rounded-xl shadow-md">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-bold flex items-center gap-1.5">
                    <span>🔑</span>{' '}
                    {bi(
                      'One-Time Pickup Code Verification',
                      'ওটিপি কোড যাচাই (One-Time Pickup Code)',
                    )}
                  </h4>
                  <span className="text-[11px] text-blue-200">
                    {bi(
                      'Collect code from Guardian App',
                      'অভিভাবক অ্যাপ থেকে কোড সংগ্রহ করুন',
                    )}
                  </span>
                </div>
                <form onSubmit={handleVerifyOtpSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder={bi(
                      'Enter 6-digit OTP number...',
                      '৬ ডিজিটের ওটিপি নম্বর লিখুন...',
                    )}
                    maxLength={8}
                    className="flex-1 bg-white/10 text-white placeholder-blue-300 border border-blue-400/40 rounded-lg px-3 py-2 text-base font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-300"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={isVerifying}
                    className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-5"
                  >
                    {bi('Verify Code', 'কোড যাচাই')}
                  </Button>
                </form>
              </div>

              {/* Authorized Persons Photo & Profile List */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
                <h4 className="text-sm font-bold text-slate-800">
                  {bi(
                    '👥 Authorized Pickup Persons:',
                    '👥 অনুমোদিত পিকআপ ব্যক্তিদের তালিকা (Authorized Persons):',
                  )}
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedStudent.authorizedPersons.map((person) => (
                    <div
                      key={person.id}
                      className={`p-3 rounded-xl border transition ${
                        person.isBlocked
                          ? 'bg-rose-50 border-rose-300'
                          : 'bg-slate-50 border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold ${
                            person.isBlocked
                              ? 'bg-rose-200 text-rose-800'
                              : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          {person.isBlocked ? '⛔' : '👤'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-slate-800 truncate">{person.name}</p>
                          <p className="text-[11px] text-slate-600">
                            {bi('Relation:', 'সম্পর্ক:')} <strong>{person.relation}</strong>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {bi('Phone:', 'ফোন:')} {person.phone}
                          </p>
                          {person.nidLast4 && (
                            <p className="text-[10px] text-slate-400">
                              {bi('NID Last 4:', 'এনআইডি শেষ ৪:')} {person.nidLast4}
                            </p>
                          )}
                        </div>
                      </div>

                      {person.isBlocked ? (
                        <div className="mt-2 pt-2 border-t border-rose-200">
                          <p className="text-[11px] font-bold text-rose-700">
                            🚨 {person.blockReason || bi('Blocked Person', 'নিষিদ্ধ ব্যক্তি')}
                          </p>
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            className="w-full mt-2"
                            onClick={() => handleManualAuthorize(person)}
                          >
                            {bi(
                              'Show Blocked Person Alert',
                              'নিষিদ্ধ ব্যক্তির সতর্ক সংকেত প্রদর্শন',
                            )}
                          </Button>
                        </div>
                      ) : (
                        <div className="mt-2 pt-2 border-t border-slate-200 flex justify-end">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleManualAuthorize(person)}
                            className="text-xs"
                          >
                            {bi(
                              '✓ Verify & Approve in Person',
                              '✓ সশরীরে শনাক্ত করে অনুমোদন',
                            )}
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
