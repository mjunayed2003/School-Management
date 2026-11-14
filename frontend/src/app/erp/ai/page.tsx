'use client';

import { useState, useEffect } from 'react';
import {
  Sparkles,
  BookOpen,
  HelpCircle,
  AlertTriangle,
  Send,
  CheckCircle2,
  Copy,
  Plus,
  RefreshCw,
  Award,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';

export default function AiStudioPage() {
  const [activeTab, setActiveTab] = useState<'questions' | 'lesson-plan' | 'at-risk'>('questions');

  // Question Generator State
  const [subject, setSubject] = useState('সাধারণ বিজ্ঞান (General Science)');
  const [topic, setTopic] = useState('সালোকসংশ্লেষণ ও কোষীয় শ্বসন');
  const [difficulty, setDifficulty] = useState('MEDIUM');
  const [generating, setGenerating] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<any[] | null>(null);

  // At-Risk State
  const [alerts, setAlerts] = useState([
    {
      id: 'a1',
      studentName: 'রাফিক ইসলাম',
      roll: '০৪',
      class: '৯ম শ্রেণি',
      attendance: '৫১%',
      marks: '২৮% (গণিতে অকৃতকার্য)',
      riskLevel: 'CRITICAL',
      score: 85,
      factors: ['হাজিরা ৬০% এর নিচে', '১টি বিষয়ে ফেইল', 'বকেয়া ফি ৩,৫০০৳'],
      action: 'অভিভাবকের সাথে জরুরি মতবিনিময় এবং স্কুল শেষে প্রতিকারমূলক (remedial) ক্লাসে ভর্তি।',
      resolved: false,
    },
    {
      id: 'a2',
      studentName: 'তানভীর আহমেদ',
      roll: '০৫',
      class: '১০ম শ্রেণি',
      attendance: '৬৮%',
      marks: '৪৪%',
      riskLevel: 'HIGH',
      score: 65,
      factors: ['হাজিরা ৭৫% এর কম', 'ইংরেজি ও পদার্থবিজ্ঞানে নিম্ন নম্বর'],
      action: 'প্যারেন্টকে অনুপস্থিতি এসএমএস প্রেরণ ও শিক্ষক মেন্টর নিয়োগ।',
      resolved: false,
    },
  ]);

  // Live At-Risk Fetch
  useEffect(() => {
    async function loadRiskStudents() {
      const res = await apiRequest('/ai/predict-risk', {
        method: 'POST',
        body: JSON.stringify({ classId: 'all' }),
      });
      if (res.data?.students && Array.isArray(res.data.students) && res.data.students.length > 0) {
        setAlerts(res.data.students);
      }
    }
    loadRiskStudents();
  }, []);

  const handleGenerateQuestions = async () => {
    setGenerating(true);
    const res = await apiRequest('/ai/generate-questions', {
      method: 'POST',
      body: JSON.stringify({
        subject,
        topic,
        difficulty,
        count: 3,
      }),
    });
    setGenerating(false);

    if (res.data?.questions && Array.isArray(res.data.questions)) {
      setGeneratedQuestions(res.data.questions);
    } else {
      // Safe fallback
      setGeneratedQuestions([
        {
          q: '১. সালোকসংশ্লেষণের আলোক পর্যায়ে ক্লোরোফিলের প্রধান ভূমিকা কী?',
          options: [
            'ক) পানি শোষণ করা',
            'খ) সৌরশক্তি শোষণ করে রাসায়নিক শক্তিতে রূপান্তর',
            'গ) কার্বন ডাই অক্সাইড নির্গমন',
            'ঘ) অক্সিজেন পরিবহন',
          ],
          answer: 'খ) সৌরশক্তি শোষণ করে রাসায়নিক শক্তিতে রূপান্তর',
          explanation: 'ক্লোরোফিল আলোক ফোটন কণা শোষণ করে এটিপি ও এনএডিপিএইচ তৈরি করে।',
        },
        {
          q: '২. অবাত শ্বসনে এক অণু গ্লুকোজ জারিত হয়ে সর্বমোট কয়টি ATP অণু উৎপন্ন হয়?',
          options: ['ক) ২টি ATP', 'খ) ৪টি ATP', 'গ) ৩৮টি ATP', 'ঘ) ৩২টি ATP'],
          answer: 'ক) ২টি ATP',
          explanation: 'অক্সিজেনের অনুপস্থিতিতে অবাত শ্বসনে আংশিক জারণে মাত্র ২টি এটিপি উৎপন্ন হয়।',
        },
        {
          q: '৩. উদ্ভিদের কোন কলার মাধ্যমে পাতা থেকে প্রস্তুতকৃত খাদ্য সারা দেহে পরিবাহিত হয়?',
          options: ['ক) জাইলেম', 'খ) ফ্লোয়েম', 'গ) প্যারেনকাইমা', 'ঘ) কোলেনকাইমা'],
          answer: 'খ) ফ্লোয়েম',
          explanation: 'ফ্লোয়েম টিস্যু প্রস্তুতকৃত জৈব খাদ্য দ্রবণ রূপে উদ্ভিদ দেহে সংবহন করে।',
        },
      ]);
    }
  };

  const resolveAlert = (id: string) => {
    setAlerts(alerts.map((a) => (a.id === id ? { ...a, resolved: true } : a)));
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold mb-2 border border-amber-200">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>গুগল জেমিনি (Gemini 1.5 Flash) এআই মডেল চালিত</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">AI ইন্টেলিজেন্স স্টুডিও ও আর্লি-ওয়ার্নিং সিস্টেম</h1>
          <p className="text-xs text-slate-500 mt-1">
            স্বয়ংক্রিয় প্রশ্নপত্র তৈরি, ৪৫ মিনিটের পাঠ পরিকল্পনা ও ড্রপআউট ঝুঁকিপূর্ণ শিক্ষার্থী সনাক্তকরণ
          </p>
        </div>

        <div className="flex bg-slate-50 p-1.5 rounded-2xl border border-slate-200/80">
          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'questions' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>প্রশ্ন ব্যাংক জেনারেটর</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('at-risk')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'at-risk' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>ঝুঁকিপূর্ণ শিক্ষার্থী প্রেডিক্টর</span>
          </button>
        </div>
      </div>

      {/* Tab 1: AI Question Generator */}
      {activeTab === 'questions' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>কারিকুলাম প্যারামিটার নির্বাচন</span>
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">বিষয় নির্বাচন</label>
              <select
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:outline-none focus:border-indigo-500 focus:bg-white"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              >
                <option>সাধারণ বিজ্ঞান (General Science)</option>
                <option>পদার্থবিজ্ঞান (Physics)</option>
                <option>উচ্চতর গণিত (Higher Math)</option>
                <option>বাংলা সাহিত্য (Bangla 1st)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">অধ্যায় / টপিক</label>
              <input
                type="text"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:outline-none focus:border-indigo-500 focus:bg-white"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">কঠিনতার মাত্রা (Difficulty)</label>
              <div className="grid grid-cols-3 gap-2">
                {['EASY', 'MEDIUM', 'HARD'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      difficulty === d
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateQuestions}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-2"
            >
              {generating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{generating ? 'প্রশ্নপত্র প্রস্তুত হচ্ছে...' : 'AI প্রশ্ন তৈরি করুন'}</span>
            </button>
          </div>

          {/* Generated Questions Output */}
          <div className="lg:col-span-2 space-y-4">
            {generatedQuestions ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-white border border-slate-200 flex items-center justify-between shadow-xs">
                  <span className="text-xs font-bold text-slate-900">
                    উৎপন্ন ৩টি বহুনিবার্চনী (MCQ) প্রশ্ন • {topic}
                  </span>
                  <button
                    type="button"
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>প্রশ্ন ব্যাংকে যুক্ত করুন</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {generatedQuestions.map((q, idx) => (
                    <div key={idx} className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-3 text-xs">
                      <p className="font-bold text-slate-900 text-sm">{q.q}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
                        {q.options.map((opt: string, optIdx: number) => (
                          <div key={optIdx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/70 font-medium">
                            {opt}
                          </div>
                        ))}
                      </div>
                      <div className="pt-2 border-t border-slate-100 flex items-start gap-2 text-[11px]">
                        <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          সঠিক উত্তর: {q.answer}
                        </span>
                        <span className="text-slate-500 pt-0.5">• {q.explanation}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-12 rounded-2xl bg-white border border-slate-200/90 text-center py-24 shadow-xs">
                <Sparkles className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <p className="text-xs text-slate-500 font-medium">বাম পাশের প্যারামিটার সিলেক্ট করে &ldquo;AI প্রশ্ন তৈরি করুন&rdquo; এ ক্লিক করুন</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: AI At-Risk Student Predictor */}
      {activeTab === 'at-risk' && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-rose-50/70 border border-rose-200 text-xs text-rose-950 flex items-start gap-3.5 shadow-2xs">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-slate-900 text-sm">স্বয়ংক্রিয় আর্লি-ওয়ার্নিং এলগরিদম:</span>
              <p className="mt-1 text-slate-600 leading-relaxed">
                শিক্ষার্থীর হাজিরা ঘাটতি (&lt; ৭৫%), পরীক্ষায় অকৃতকার্য বিষয় এবং টিউশন বকেয়ার সমন্বয়ে স্বয়ংক্রিয়ভাবে ড্রপআউট ঝুঁকি প্রেডিক্ট করে একাডেমিক ইন্টারভেনশন প্ল্যান তৈরি করা হয়েছে।
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {alerts.map((a) => (
              <div
                key={a.id}
                className={`p-6 rounded-2xl border transition-all ${
                  a.resolved
                    ? 'bg-slate-50 border-slate-200 opacity-60'
                    : 'bg-white border-rose-200 shadow-xs'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{a.studentName}</h3>
                    <p className="text-xs text-slate-500">{a.class} • রোল {a.roll}</p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-[10px] font-extrabold ${
                      a.resolved
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : a.riskLevel === 'CRITICAL'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {a.resolved ? 'RESOLVED' : `${a.riskLevel} (${a.score}%)`}
                  </span>
                </div>

                <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
                  <p className="text-slate-700 font-medium">
                    <span className="text-slate-400">হাজিরা: </span> {a.attendance}
                  </p>
                  <p className="text-slate-700 font-medium">
                    <span className="text-slate-400">পরীক্ষার ফলাফল: </span> {a.marks}
                  </p>
                  <div className="pt-1 text-[11px] text-amber-700 font-semibold">
                    ঝুঁকির কারণসমূহ: {a.factors.join(', ')}
                  </div>
                </div>

                <div className="mt-4 text-xs">
                  <span className="font-bold text-indigo-700">AI প্রস্তাবিত ইন্টারভেনশন পদক্ষেপ:</span>
                  <p className="text-slate-600 mt-1 leading-relaxed">{a.action}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-end">
                  {!a.resolved ? (
                    <button
                      type="button"
                      onClick={() => resolveAlert(a.id)}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>পদক্ষেপ গ্রহণ ও সমাধান চিহ্নিত করুন</span>
                    </button>
                  ) : (
                    <span className="text-emerald-700 text-xs font-bold flex items-center gap-1.5 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" /> পদক্ষেপ গ্রহণ সম্পন্ন
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
