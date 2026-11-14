'use client';

import { useState, useEffect } from 'react';
import {
  BarChart3,
  Award,
  Lock,
  Unlock,
  Download,
  Filter,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';

export default function ExamTabulationPage() {
  const [term, setTerm] = useState('বার্ষিক পরীক্ষা ২০২৬');
  const [selectedClass, setSelectedClass] = useState('১০ম শ্রেণি (বিজ্ঞান)');
  const [isLocked, setIsLocked] = useState(false);
  const [loading, setLoading] = useState(false);

  const [students, setStudents] = useState([
    {
      roll: '০১',
      name: 'মারিয়াম আক্তার',
      bangla: { mark: 85, gp: 5.0 },
      english: { mark: 82, gp: 5.0 },
      math: { mark: 94, gp: 5.0 },
      science: { mark: 88, gp: 5.0 },
      fourthSub: { name: 'উচ্চতর গণিত', mark: 90, gp: 5.0, bonus: 3.0 },
      totalMarks: 439,
      finalGpa: 5.0,
      grade: 'A+',
      rank: '১ম',
      status: 'PASSED',
      feeDue: false,
    },
    {
      roll: '০২',
      name: 'আব্দুল্লাহ আল মামুন',
      bangla: { mark: 78, gp: 4.0 },
      english: { mark: 74, gp: 4.0 },
      math: { mark: 86, gp: 5.0 },
      science: { mark: 80, gp: 5.0 },
      fourthSub: { name: 'কৃষি শিক্ষা', mark: 84, gp: 5.0, bonus: 3.0 },
      totalMarks: 402,
      finalGpa: 4.75,
      grade: 'A',
      rank: '২য়',
      status: 'PASSED',
      feeDue: false,
    },
    {
      roll: '০৩',
      name: 'সাদিয়া সুলতানা',
      bangla: { mark: 72, gp: 4.0 },
      english: { mark: 68, gp: 3.5 },
      math: { mark: 75, gp: 4.0 },
      science: { mark: 71, gp: 4.0 },
      fourthSub: { name: 'জীববিজ্ঞান', mark: 65, gp: 3.5, bonus: 1.5 },
      totalMarks: 351,
      finalGpa: 4.13,
      grade: 'A',
      rank: '৩য়',
      status: 'PASSED',
      feeDue: true, // Fee due blocks marksheet!
    },
    {
      roll: '০৪',
      name: 'রাফিক ইসলাম',
      bangla: { mark: 45, gp: 2.0 },
      english: { mark: 42, gp: 2.0 },
      math: { mark: 28, gp: 0.0 }, // Failed in Math
      science: { mark: 52, gp: 3.0 },
      fourthSub: { name: 'কৃষি শিক্ষা', mark: 70, gp: 4.0, bonus: 2.0 },
      totalMarks: 237,
      finalGpa: 0.0,
      grade: 'F',
      rank: '-',
      status: 'FAILED',
      feeDue: false,
    },
  ]);

  useEffect(() => {
    async function loadTabulation() {
      setLoading(true);
      const res = await apiRequest(`/exam/tabulation-sheet?termId=term-1&classId=class-10&sectionId=sec-a`);
      setLoading(false);
      if (res.data?.students && Array.isArray(res.data.students) && res.data.students.length > 0) {
        setStudents(res.data.students);
      }
    }
    loadTabulation();
  }, [term, selectedClass]);

  const handleToggleLock = async () => {
    const nextLocked = !isLocked;
    setIsLocked(nextLocked);
    await apiRequest('/exam/terms/term-1/lock', {
      method: 'PATCH',
      body: JSON.stringify({ isMarksLocked: nextLocked }),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-600" />
            <span>ট্যাবুলেশন শিট ও প্রমিত রেজাল্ট প্রসেসিং</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            বাংলাদেশ শিক্ষা বোর্ড অনুমোদিত ৪র্থ বিষয় নীতি ও জিপিএ ৫.০০ স্কেল
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:outline-none focus:border-indigo-500"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          >
            <option>বার্ষিক পরীক্ষা ২০২৬</option>
            <option>অর্ধ-বার্ষিক পরীক্ষা ২০২৬</option>
          </select>
          <select
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:outline-none focus:border-indigo-500"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
          >
            <option>১০ম শ্রেণি (বিজ্ঞান)</option>
            <option>৯ম শ্রেণি (ব্যবসায় শিক্ষা)</option>
          </select>
          <button
            type="button"
            onClick={handleToggleLock}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs ${
              isLocked
                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }`}
          >
            {isLocked ? <Lock className="w-4 h-4 text-rose-600" /> : <Unlock className="w-4 h-4" />}
            <span>{isLocked ? 'মার্কশিট লক করা আছে' : 'ফলাফল লক করুন'}</span>
          </button>
        </div>
      </div>

      {/* NCTB 4th Subject Formula Info Banner */}
      <div className="p-5 rounded-2xl bg-indigo-50/70 border border-indigo-100 text-xs text-indigo-950 flex items-start gap-3.5 shadow-2xs">
        <Award className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-slate-900 text-sm">বাংলাদেশ ৪র্থ বিষয় (Optional Subject) জিপিএ নিয়মাবলী:</span>
          <p className="mt-1 text-slate-600 leading-relaxed">
            ৪র্থ বিষয়ে ২.০ এর অতিরিক্ত গ্রেড পয়েন্ট (GP - 2.0) মূল গ্রেড পয়েন্টের সাথে যোগ হয় এবং সর্বোচ্চ GPA ৫.০০ পর্যন্ত গণ্য হয়। ৪র্থ বিষয়ে ফেইল করলেও শিক্ষার্থী সামগ্রিকভাবে ফেইল করে না; কিন্তু যে কোনো বাধ্যতামূলক বিষয়ে ফেইল করলে সামগ্রিক জিপিএ ০.০০ (গ্রেড F) হয়।
          </p>
        </div>
      </div>

      {/* Tabulation Broadsheet Table */}
      <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-xs">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span className="text-sm font-bold text-slate-900">
              ব্রডশিট ট্যাবুলেশন শিট • {selectedClass} • {term}
            </span>
          </div>
          <button
            type="button"
            className="px-3.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <Download className="w-3.5 h-3.5 text-indigo-600" />
            <span>এক্সেল এক্সপোর্ট</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200/80 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-4">মেধা</th>
                <th className="py-3.5 px-4">রোল</th>
                <th className="py-3.5 px-4">শিক্ষার্থীর নাম</th>
                <th className="py-3.5 px-4 text-center">বাংলা</th>
                <th className="py-3.5 px-4 text-center">ইংরেজি</th>
                <th className="py-3.5 px-4 text-center">গণিত</th>
                <th className="py-3.5 px-4 text-center">বিজ্ঞান</th>
                <th className="py-3.5 px-4 text-center">৪র্থ বিষয় (বোনাস)</th>
                <th className="py-3.5 px-4 text-center">মোট নম্বর</th>
                <th className="py-3.5 px-4 text-center">GPA (গ্রেড)</th>
                <th className="py-3.5 px-4 text-center">মার্কশিট ডাউনলোড</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-4 font-bold text-amber-600">{s.rank}</td>
                  <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{s.roll}</td>
                  <td className="py-3.5 px-4 font-semibold text-slate-800">{s.name}</td>
                  <td className="py-3.5 px-4 text-center font-mono text-slate-700">
                    {s.bangla.mark} <span className="text-[10px] text-indigo-600 font-bold">({s.bangla.gp})</span>
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-slate-700">
                    {s.english.mark} <span className="text-[10px] text-indigo-600 font-bold">({s.english.gp})</span>
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-slate-700">
                    <span className={s.math.mark < 33 ? 'text-rose-600 font-bold' : ''}>
                      {s.math.mark}
                    </span>{' '}
                    <span className="text-[10px] text-indigo-600 font-bold">({s.math.gp})</span>
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-slate-700">
                    {s.science.mark} <span className="text-[10px] text-indigo-600 font-bold">({s.science.gp})</span>
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-slate-700">
                    {s.fourthSub.mark} <span className="text-emerald-600 font-bold text-[10px]">(+{s.fourthSub.bonus})</span>
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-900">{s.totalMarks}</td>
                  <td className="py-3.5 px-4 text-center">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        s.finalGpa >= 5.0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : s.finalGpa === 0.0
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      }`}
                    >
                      {s.finalGpa.toFixed(2)} ({s.grade})
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    {s.feeDue ? (
                      <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                        ফি বকেয়া (Locked)
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-semibold border border-slate-200 transition-colors"
                      >
                        PDF মার্কশিট
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
