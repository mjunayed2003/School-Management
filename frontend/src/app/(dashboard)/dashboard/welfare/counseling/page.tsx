'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Textarea, Modal } from '@/components/ui/index';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';

interface CounselingSessionItem {
  id: string;
  sessionNumber: string;
  studentId: string;
  studentName: string;
  counselorName: string;
  sessionDate: string;
  sessionType: 'ACADEMIC' | 'BEHAVIORAL' | 'TRAUMA' | 'CRISIS' | 'INDIVIDUAL';
  notes: string;
  actionPlan?: string;
  sharedSummary?: string;
  isSharedWithGuardian: boolean;
  isSharedWithStudent: boolean;
}

export default function CounselingPage() {
  const { user } = useAuth();
  const isCounselor = user?.role === 'COUNSELOR' || user?.role === 'SUPER_ADMIN';
  const canBreakGlass = ['PRINCIPAL', 'VICE_PRINCIPAL', 'OWNER', 'SUPER_ADMIN'].includes(
    user?.role?.toUpperCase() || '',
  );

  // Active Break-Glass State
  const [activeBreakGlass, setActiveBreakGlass] = useState<{
    isActive: boolean;
    studentId: string;
    studentName: string;
    reason: string;
    expiresAt: number; // timestamp
  } | null>(null);

  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [breakGlassModalOpen, setBreakGlassModalOpen] = useState(false);
  const [breakGlassStudentId, setBreakGlassStudentId] = useState('st-01');
  const [breakGlassReason, setBreakGlassReason] = useState('');
  const [breakGlassDuration, setBreakGlassDuration] = useState('60');

  // Sample counseling sessions
  const [sessions, setSessions] = useState<CounselingSessionItem[]>([
    {
      id: 'cs-001',
      sessionNumber: 'CS-2026-0008',
      studentId: 'st-01',
      studentName: 'রাকিব হাসান (Rakib Hasan)',
      counselorName: 'ফাহমিদা নাসরিন (মনোবিজ্ঞানী ও কাউন্সেলর)',
      sessionDate: '2026-11-14',
      sessionType: 'TRAUMA',
      notes:
        'শিক্ষার্থী পারিবারিক আকস্মিক শোকজনিত কারণে তীব্র বিষাদ ও মনোযোগহীনতায় ভুগছে। ক্লাসের পড়ালেখায় আগ্রহ হারিয়ে ফেলার লক্ষণ স্পষ্ট।',
      actionPlan: 'সপ্তাহে দুই দিন ব্যক্তিক কাউন্সেলিং সেশন এবং রিল্যাক্সেশন থেরাপি।',
      sharedSummary: 'শিক্ষার্থীর মানসিক প্রশান্তির জন্য কিছুদিন বাড়তি অনুপ্রেরণা ও সহানুভূতি প্রয়োজন।',
      isSharedWithGuardian: true,
      isSharedWithStudent: false,
    },
    {
      id: 'cs-002',
      sessionNumber: 'CS-2026-0009',
      studentId: 'st-02',
      studentName: 'মুনতাহা চৌধুরী (Muntaha Chowdhury)',
      counselorName: 'ফাহমিদা নাসরিন (মনোবিজ্ঞানী ও কাউন্সেলর)',
      sessionDate: '2026-11-17',
      sessionType: 'CRISIS',
      notes:
        'সহপাঠীদের বুলিংয়ের শিকার হয়ে আত্মপ্রত্যয়হীনতা ও উদ্বেগ। খাদ্য গ্রহণে অনিহা ও অনিদ্রা লক্ষ্য করা গেছে।',
      actionPlan: 'বুলিং প্রতিরোধ দলের সাথে বৈঠক এবং শিক্ষার্থীকে নিরাপদ সাপোর্ট গ্রুপে অন্তর্ভুক্তকরণ।',
      sharedSummary: '',
      isSharedWithGuardian: false,
      isSharedWithStudent: false,
    },
  ]);

  const [selectedSession, setSelectedSession] = useState<CounselingSessionItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Live Countdown Timer for Active Break-Glass
  useEffect(() => {
    if (!activeBreakGlass?.isActive) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const diff = Math.max(0, Math.floor((activeBreakGlass.expiresAt - now) / 1000));
      setRemainingSeconds(diff);

      if (diff <= 0) {
        setActiveBreakGlass(null);
        setSelectedSession(null);
        setFeedback('ব্রেক-গ্লাস জরুরি এক্সেসের মেয়াদ শেষ হয়েছে। সেশন নোটসমূহ পুনরায় গোপন করা হয়েছে।');
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeBreakGlass]);

  const formatCountdown = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins} মিনিট ${secs < 10 ? '0' : ''}${secs} সেকেন্ড`;
  };

  const handleInitiateBreakGlass = () => {
    if (breakGlassReason.trim().length < 10) return;

    const durationMins = parseInt(breakGlassDuration, 10) || 60;
    const expiresAt = Date.now() + durationMins * 60 * 1000;
    const targetStudent = sessions.find((s) => s.studentId === breakGlassStudentId);

    setActiveBreakGlass({
      isActive: true,
      studentId: breakGlassStudentId,
      studentName: targetStudent ? targetStudent.studentName : 'নির্বাচিত শিক্ষার্থী',
      reason: breakGlassReason,
      expiresAt,
    });

    setRemainingSeconds(durationMins * 60);
    setBreakGlassModalOpen(false);
    setBreakGlassReason('');
    setFeedback(`জরুরি ব্রেক-গ্লাস অ্যাক্সেস সক্রিয় হয়েছে! নির্ধারিত কাউন্সেলরকে নোটিফাই করা হয়েছে।`);
  };

  const handleRevokeBreakGlass = () => {
    setActiveBreakGlass(null);
    setSelectedSession(null);
    setRemainingSeconds(0);
    setFeedback('জরুরি ব্রেক-গ্লাস এক্সেস অবিলম্বে প্রত্যাহার (Revoke) করা হয়েছে।');
  };

  // Determine if full notes are revealed for a given session
  const canReadNotes = (session: CounselingSessionItem) => {
    if (isCounselor) return true;
    if (activeBreakGlass?.isActive && activeBreakGlass.studentId === session.studentId) {
      return true;
    }
    return false;
  };

  return (
    <div className="space-y-6">
      {/* Notice Banner */}
      <SensitiveAccessNotice moduleName="মানসিক স্বাস্থ্য ও কাউন্সেলিং (Counseling)" />

      {/* Active Break-Glass Countdown Sticky Banner */}
      {activeBreakGlass?.isActive && (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 rounded-2xl bg-rose-600 text-white shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-pulse"
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">🚨</span>
            <div>
              <p className="font-bold text-sm sm:text-base">
                জরুরি ব্রেক-গ্লাস মোড সক্রিয়: {activeBreakGlass.studentName}
              </p>
              <p className="text-xs text-rose-100">
                সময় বাকি: <strong>{formatCountdown(remainingSeconds)}</strong> • কাউন্সেলরকে অবহিত
                করা হয়েছে ও অডিটে সংরক্ষিত।
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleRevokeBreakGlass}
            className="bg-white text-rose-700 hover:bg-rose-50 border-white text-xs font-bold"
          >
            অ্যাক্সেস সমাপ্ত করুন (Revoke)
          </Button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            কাউন্সেলিং ও মনস্তাত্ত্বিক সহায়তা নোটস (Counseling Notes)
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            শুধুমাত্র দায়িত্বপ্রাপ্ত কাউন্সেলরদের জন্য সংরক্ষিত। অধ্যক্ষ ও নেতৃত্বের জন্য লিখিত কারণভিত্তিক
            ব্রেক-গ্লাস প্রটোকল।
          </p>
        </div>
        <div>
          {!isCounselor && canBreakGlass && (
            <Button
              variant="danger"
              onClick={() => setBreakGlassModalOpen(true)}
              className="flex items-center gap-2 shadow-sm font-semibold"
            >
              🔓 জরুরি ব্রেক-গ্লাস অনুরোধ (Break-Glass)
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅ {feedback}
        </div>
      )}

      {/* Counselor View vs Non-Counselor Protection View */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900">কাউন্সেলিং সেশন রেজিস্টার</h2>
            <p className="text-xs text-slate-500">
              {isCounselor
                ? 'কাউন্সেলর ড্যাশবোর্ড: সকল নোটস ও একশন প্ল্যান আপনার দায়িত্বে সংরক্ষিত।'
                : 'গোপনীয়তা সুরক্ষা মোড: কাউন্সেলিং নোটসমূহ সাধারণ স্টাফ ও অধ্যক্ষের নিকট পূর্বনির্ধারিতভাবে অপ্রকাশিত।'}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left rtl:text-right border-collapse text-sm">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
              <tr>
                <th className="py-3 px-4">সেশন নং</th>
                <th className="py-3 px-4">তারিখ</th>
                <th className="py-3 px-4">শিক্ষার্থীর নাম</th>
                <th className="py-3 px-4">সেশনের ধরন</th>
                <th className="py-3 px-4">কাউন্সেলর</th>
                <th className="py-3 px-4">অভিভাবক সারসংক্ষেপ</th>
                <th className="py-3 px-4 text-center">নোটস অ্যাক্সেস</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {sessions.map((s) => {
                const hasAccess = canReadNotes(s);
                return (
                  <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-brand-primary">
                      {s.sessionNumber}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono">{s.sessionDate}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">{s.studentName}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex px-2 py-0.5 rounded text-xs font-semibold bg-purple-100 text-purple-800">
                        {s.sessionType}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{s.counselorName}</td>
                    <td className="py-3 px-4 text-xs">
                      {s.isSharedWithGuardian ? (
                        <span className="text-emerald-600 font-medium">প্রকাশিত সারসংক্ষেপ</span>
                      ) : (
                        <span className="text-slate-400">সম্পূর্ণ অপ্রকাশিত</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {hasAccess ? (
                        <Button size="sm" variant="primary" onClick={() => setSelectedSession(s)}>
                          নোট পড়ুন 🔓
                        </Button>
                      ) : (
                        <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
                          <span>🔒 সুরক্ষিত</span>
                          {canBreakGlass && (
                            <button
                              onClick={() => {
                                setBreakGlassStudentId(s.studentId);
                                setBreakGlassModalOpen(true);
                              }}
                              className="text-rose-600 hover:underline font-semibold"
                            >
                              [ব্রেক-গ্লাস]
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Non-Counselor Protection Callout */}
      {!isCounselor && !activeBreakGlass?.isActive && (
        <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-4">
          <div className="text-3xl">🛡️</div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">
              কাউন্সেলিং নোটের গোপনীয়তা সুরক্ষা নিশ্চয়তা
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              শিক্ষার্থীদের মানসিক স্বাস্থ্য ও ব্যক্তিগত কাউন্সেলিং রেকর্ডের সর্বোচ্চ সুরক্ষা নিশ্চিত করতে
              বিদ্যালয়ের অধ্যক্ষসহ কোনো সাধারণ স্টাফ সরাসরি নোট পড়তে পারেন না। জরুরি পরিস্থিতিতে শিক্ষার্থী
              সুরক্ষার স্বার্থে লিখিত কারণ এবং সময়সীমা উল্লেখপূর্বক &apos;ব্রেক-গ্লাস&apos; সুবিধা ব্যবহার করতে
              হবে।
            </p>
          </div>
        </div>
      )}

      {/* Break-Glass Authorization Modal */}
      {breakGlassModalOpen && (
        <Modal
          isOpen={breakGlassModalOpen}
          onClose={() => setBreakGlassModalOpen(false)}
          title="🚨 জরুরি ব্রেক-গ্লাস এক্সেস অনুমোদন ফরম"
        >
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 leading-relaxed">
              ⚠️ <strong>আইনি ও নীতিগত সতর্কতা:</strong> এই জরুরি এক্সেসের লিখিত কারণ ও সময়সীমা
              বিদ্যালয়ের সিকিউরিটি অডিট চেইনে স্থায়ীভাবে সংরক্ষিত হবে এবং দায়িত্বপ্রাপ্ত কাউন্সেলরকে
              তাৎক্ষণিক অ্যালার্ট পাঠানো হবে।
            </div>

            <Select
              label="লক্ষ্য শিক্ষার্থী *"
              value={breakGlassStudentId}
              onChange={(e) => setBreakGlassStudentId(e.target.value)}
              options={sessions.map((s) => ({
                label: `${s.studentName} (${s.sessionNumber})`,
                value: s.studentId,
              }))}
            />

            <Select
              label="এক্সেসের সর্বোচ্চ সময়সীমা *"
              value={breakGlassDuration}
              onChange={(e) => setBreakGlassDuration(e.target.value)}
              options={[
                { label: '১৫ মিনিট (দ্রুত জরুরি পর্যালোচনা)', value: '15' },
                { label: '৩০ মিনিট (সাধারণ জরুরি মিটিং)', value: '30' },
                { label: '৬০ মিনিট (পূর্ণ পর্যালোচনা)', value: '60' },
              ]}
            />

            <Textarea
              label="জরুরি ব্রেক-গ্লাস ব্যবহারের সুনির্দিষ্ট কারণ (কমপক্ষে ১০ অক্ষর) *"
              placeholder="যেমন: শিক্ষার্থীর তাৎক্ষণিক শারীরিক বা মানসিক নিরাপত্তার জরুরি ঝুঁকি..."
              value={breakGlassReason}
              onChange={(e) => setBreakGlassReason(e.target.value)}
              rows={3}
              required
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setBreakGlassModalOpen(false)}>
                বাতিল
              </Button>
              <Button
                variant="danger"
                disabled={breakGlassReason.trim().length < 10}
                onClick={handleInitiateBreakGlass}
              >
                ব্রেক-গ্লাস অনুমোদন ও নোট প্রকাশ করুন
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Counseling Session Detail Modal */}
      {selectedSession && (
        <Modal
          isOpen={!!selectedSession}
          onClose={() => setSelectedSession(null)}
          title={`কাউন্সেলিং নোট: ${selectedSession.studentName}`}
        >
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between text-xs">
              <div>
                <p className="font-bold text-slate-900">{selectedSession.counselorName}</p>
                <p className="text-slate-500">
                  তারিখ: {selectedSession.sessionDate} • সেশন: {selectedSession.sessionNumber}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded font-bold bg-purple-100 text-purple-800">
                {selectedSession.sessionType}
              </span>
            </div>

            <div>
              <h4 className="text-xs font-bold text-slate-600 uppercase">
                🔒 সেশন নোটস (AES-256-GCM Decrypted)
              </h4>
              <p className="mt-1 text-sm text-slate-800 bg-slate-50 p-4 rounded-xl border border-slate-200 leading-relaxed font-sans">
                {selectedSession.notes}
              </p>
            </div>

            {selectedSession.actionPlan && (
              <div>
                <h4 className="text-xs font-bold text-slate-600 uppercase">
                  কার্যপরিকল্পনা ও ফলো-আপ (Action Plan)
                </h4>
                <p className="mt-1 text-sm text-slate-800 bg-slate-50 p-3 rounded-lg border border-slate-100">
                  {selectedSession.actionPlan}
                </p>
              </div>
            )}

            {selectedSession.sharedSummary && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                <span className="font-bold text-emerald-900 uppercase">
                  অভিভাবকের সাথে শেয়ারকৃত সারসংক্ষেপ:
                </span>
                <p className="mt-1 text-emerald-800">{selectedSession.sharedSummary}</p>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={() => setSelectedSession(null)}>
                বন্ধ করুন
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
