'use client';

import React, { useState } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { Button, Input, Select, Textarea, Modal } from '@/components/ui/index';

type WelfareTab = 'health' | 'certificates' | 'discipline';

export default function GuardianWelfarePage() {
  const { activeChild, isGuardian } = usePortalChild();
  const [activeTab, setActiveTab] = useState<WelfareTab>('health');

  // Certificate Request Form State
  const [certType, setCertType] = useState('TESTIMONIAL');
  const [certPurpose, setCertPurpose] = useState('');
  const [certModalOpen, setCertModalOpen] = useState(false);

  // Health Update Request Form State
  const [healthModalOpen, setHealthModalOpen] = useState(false);
  const [proposedAllergies, setProposedAllergies] = useState('');
  const [healthReason, setHealthReason] = useState('');

  const [feedback, setFeedback] = useState<string | null>(null);

  // Sample data scoped strictly to activeChild
  const [certificateRequests, setCertificateRequests] = useState([
    {
      id: 'cr-01',
      type: 'প্রশংসাপত্র (Testimonial)',
      date: '2026-11-10',
      purpose: 'কলেজে ভর্তির আবেদন',
      status: 'ISSUED',
      certificateNumber: 'TEST-2026-00109',
    },
    {
      id: 'cr-02',
      type: 'অধ্যয়ন প্রত্যয়নপত্র (Bonafide Certificate)',
      date: '2026-11-16',
      purpose: 'ব্যাংক হিসাব খোলার জন্য প্রত্যয়ন',
      status: 'PENDING',
    },
  ]);

  const [healthRecord] = useState({
    bloodGroup: 'B+',
    allergies: 'চিনাবাদাম ও পেনিসিলিন এলার্জি (Severe Peanut Allergy)',
    emergencyContact: 'মোঃ রফিকুল ইসলাম (পিতা) - 01711-223344',
  });

  const [healthRequests, setHealthRequests] = useState([
    {
      id: 'hr-01',
      date: '2026-11-16',
      proposedChanges: 'নতুন সংযোজন: চিংড়ি মাছে তীব্র এলার্জি রয়েছে।',
      reason: 'সম্প্রতি রক্তের পরীক্ষায় চিংড়ির এলার্জি ধরা পড়েছে।',
      status: 'PENDING',
    },
  ]);

  // Discipline notices shared with guardian (strictly notifyGuardian === true; NO internal notes)
  const [sharedDisciplineNotices] = useState([
    {
      id: 'dn-01',
      referenceNumber: 'DISC-2026-0012',
      date: '2026-11-15',
      title: 'বিরতির সময় শ্রেণিকক্ষে মারামারি ও নিয়মভঙ্গ',
      actionTaken: 'অভিভাবককে তলব এবং ৩ দিনের জন্য লাইব্রেরি সুবিধা স্থগিত।',
      followUp: 'অভিভাবক উপস্থিত হয়ে অঙ্গীকারনামা প্রদান করেছেন।',
      // Note: internal staff notes are omitted completely at server and client level
    },
  ]);

  const handleRequestCertificate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!certPurpose.trim()) return;

    const newReq = {
      id: `cr-${Date.now()}`,
      type:
        certType === 'TRANSFER_CERTIFICATE'
          ? 'ছাড়পত্র (Transfer Certificate)'
          : certType === 'TESTIMONIAL'
            ? 'প্রশংসাপত্র (Testimonial)'
            : certType === 'CHARACTER'
              ? 'চারিত্রিক সনদ (Character Certificate)'
              : 'অধ্যয়ন প্রত্যয়নপত্র (Bonafide)',
      date: new Date().toISOString().split('T')[0]!,
      purpose: certPurpose,
      status: 'PENDING',
    };

    setCertificateRequests([newReq, ...certificateRequests]);
    setCertModalOpen(false);
    setCertPurpose('');
    setFeedback('সনদপত্রের আবেদন সফলভাবে জমা হয়েছে। প্রশাসন অনুমোদন করলে অবহিত করা হবে।');
  };

  const handleRequestHealthUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposedAllergies.trim() || !healthReason.trim()) return;

    const newReq = {
      id: `hr-${Date.now()}`,
      date: new Date().toISOString().split('T')[0]!,
      proposedChanges: proposedAllergies,
      reason: healthReason,
      status: 'PENDING',
    };

    setHealthRequests([newReq, ...healthRequests]);
    setHealthModalOpen(false);
    setProposedAllergies('');
    setHealthReason('');
    setFeedback('স্বাস্থ্য তথ্য সংশোধনের আবেদন জমা হয়েছে। স্কুল স্বাস্থ্য কর্মকর্তা যাচাইপূর্বক আপডেট করবেন।');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            স্বাস্থ্য, সনদ ও আচরণিক বিজ্ঞপ্তি (Welfare & Certificates)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            সন্তান: <strong>{activeChild?.nameBn || activeChild?.nameEn || 'নির্বাচন করুন'}</strong>
          </p>
        </div>
      </div>

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-medium">
          ✅ {feedback}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          onClick={() => setActiveTab('health')}
          className={`py-2.5 px-4 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'health'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          🏥 স্বাস্থ্য কার্ড ও আপডেট
        </button>
        <button
          onClick={() => setActiveTab('certificates')}
          className={`py-2.5 px-4 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'certificates'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          🎓 সনদপত্র আবেদন
        </button>
        <button
          onClick={() => setActiveTab('discipline')}
          className={`py-2.5 px-4 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'discipline'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          📋 আচরণিক নোটিশ ({sharedDisciplineNotices.length})
        </button>
      </div>

      {/* Tab 1: Health Record & Update Request */}
      {activeTab === 'health' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">সন্তানের বর্তমান স্বাস্থ্য প্রোফাইল</h2>
              <Button size="sm" variant="outline" onClick={() => setHealthModalOpen(true)}>
                ✏️ তথ্য সংশোধনের আবেদন
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-500 font-medium">রক্তের গ্রুপ:</span>
                <p className="text-base font-bold text-rose-600 mt-0.5">
                  🩸 {healthRecord.bloodGroup}
                </p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-500 font-medium">জরুরি অভিভাবক যোগাযোগ:</span>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {healthRecord.emergencyContact}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-950">
              <span className="font-bold block text-amber-900">⚠️ জ্ঞাত এলার্জি সংক্রান্ত তথ্য:</span>
              <p className="mt-1 font-semibold">{healthRecord.allergies}</p>
            </div>
          </div>

          {/* Pending Health Update Requests */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900">স্বাস্থ্য তথ্য সংশোধনের আবেদনের তালিকা</h3>
            {healthRequests.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {healthRequests.map((req) => (
                  <div key={req.id} className="py-3 text-xs sm:text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-900">{req.proposedChanges}</span>
                      <span className="inline-flex px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
                        {req.status === 'PENDING' ? 'যাচাই চলছে (Pending)' : 'অনুমোদিত'}
                      </span>
                    </div>
                    <p className="text-slate-500 text-xs">
                      কারণ: {req.reason} • আবেদন: {req.date}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">কোনো অপেক্ষমাণ আবেদন নেই।</p>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Certificate Request */}
      {activeTab === 'certificates' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex justify-between items-center">
            <div>
              <h2 className="text-base font-bold text-slate-900">সনদপত্র ও প্রত্যয়ন আবেদন</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                সন্তানের জন্য প্রশংসাপত্র বা ছাড়পত্রের জন্য সরাসরি আবেদন করুন।
              </p>
            </div>
            <Button variant="primary" onClick={() => setCertModalOpen(true)}>
              + নতুন সনদ আবেদন
            </Button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-6 border-b border-slate-100 font-semibold text-sm text-slate-900">
              আবেদনসমূহের ইতিহাস
            </div>
            <div className="divide-y divide-slate-100">
              {certificateRequests.map((c) => (
                <div
                  key={c.id}
                  className="p-4 sm:p-6 flex justify-between items-center text-xs sm:text-sm"
                >
                  <div>
                    <p className="font-bold text-slate-900">{c.type}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      উদ্দেশ্য: {c.purpose} • তারিখ: {c.date}
                    </p>
                    {c.certificateNumber && (
                      <p className="text-xs font-mono font-bold text-brand-primary mt-1">
                        সনদ নং: {c.certificateNumber}
                      </p>
                    )}
                  </div>
                  <div>
                    {c.status === 'ISSUED' ? (
                      <span className="inline-flex px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                        ইস্যুকৃত (Issued)
                      </span>
                    ) : (
                      <span className="inline-flex px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                        প্রক্রিয়াধীন (Pending)
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Shared Discipline Notices */}
      {activeTab === 'discipline' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            ℹ️ শুধুমাত্র বিদ্যালয় কর্তৃপক্ষ কর্তৃক আপনার সাথে শেয়ারকৃত প্রাতিষ্ঠানিক আচরণিক নোটিশসমূহ এখানে
            প্রদর্শিত হচ্ছে। অভ্যন্তরীণ স্টাফ নোট কখনোই প্রকাশিত হয় না।
          </div>

          {sharedDisciplineNotices.map((n) => (
            <div
              key={n.id}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3"
            >
              <div className="flex justify-between items-start">
                <div>
                  <span className="font-mono text-xs text-brand-primary font-bold">
                    {n.referenceNumber}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">{n.title}</h3>
                  <span className="text-xs text-slate-400">তারিখ: {n.date}</span>
                </div>
                <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800">
                  সতর্কবার্তা
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs sm:text-sm space-y-1">
                <span className="font-semibold text-slate-700">গৃহীত পদক্ষেপ:</span>
                <p className="text-slate-800">{n.actionTaken}</p>
              </div>

              {n.followUp && (
                <p className="text-xs text-slate-500">
                  <strong>ফলো-আপ:</strong> {n.followUp}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Certificate Request Modal */}
      {certModalOpen && (
        <Modal
          isOpen={certModalOpen}
          onClose={() => setCertModalOpen(false)}
          title="নতুন সনদপত্রের আবেদন"
        >
          <form onSubmit={handleRequestCertificate} className="space-y-4">
            <Select
              label="সনদের ধরন নির্বাচন *"
              value={certType}
              onChange={(e) => setCertType(e.target.value)}
              options={[
                { label: 'প্রশংসাপত্র (Testimonial)', value: 'TESTIMONIAL' },
                { label: 'ছাড়পত্র (Transfer Certificate / TC)', value: 'TRANSFER_CERTIFICATE' },
                { label: 'চারিত্রিক সনদ (Character Certificate)', value: 'CHARACTER' },
                { label: 'অধ্যয়নরত প্রত্যয়নপত্র (Bonafide Certificate)', value: 'BONAFIDE' },
              ]}
            />
            <Textarea
              label="আবেদনের সুনির্দিষ্ট উদ্দেশ্য / কারণ *"
              placeholder="যেমন: অন্য শিক্ষাপ্রতিষ্ঠানে ভর্তি বা পাসপোর্ট আবেদনের জন্য..."
              value={certPurpose}
              onChange={(e) => setCertPurpose(e.target.value)}
              rows={3}
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setCertModalOpen(false)}>
                বাতিল
              </Button>
              <Button type="submit" variant="primary">
                আবেদন জমা দিন
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Health Update Request Modal */}
      {healthModalOpen && (
        <Modal
          isOpen={healthModalOpen}
          onClose={() => setHealthModalOpen(false)}
          title="স্বাস্থ্য তথ্য সংশোধনের আবেদন"
        >
          <form onSubmit={handleRequestHealthUpdate} className="space-y-4">
            <Textarea
              label="প্রস্তাবিত নতুন তথ্য / এলার্জি *"
              placeholder="যেমন: সম্প্রতি অ্যালার্জি টেস্টে চিনাবাদাম ছাড়াও ডিমে অ্যালার্জি ধরা পড়েছে..."
              value={proposedAllergies}
              onChange={(e) => setProposedAllergies(e.target.value)}
              rows={3}
              required
            />
            <Input
              label="তথ্য পরিবর্তনের কারণ বা রেফারেন্স *"
              placeholder="যেমন: ডাক্তারের পরামর্শ অনুযায়ী..."
              value={healthReason}
              onChange={(e) => setHealthReason(e.target.value)}
              required
            />
            <p className="text-[11px] text-slate-500">
              🔒 আপনার আবেদনটি বিদ্যালয়ের স্বাস্থ্য কর্মকর্তার অনুমোদনের পর সন্তানের স্থায়ী রেকর্ডে যুক্ত হবে।
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setHealthModalOpen(false)}>
                বাতিল
              </Button>
              <Button type="submit" variant="primary">
                আবেদন প্রেরণ করুন
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
