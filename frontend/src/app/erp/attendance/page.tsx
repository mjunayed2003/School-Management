'use client';

import { useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Send,
  Download,
  Filter,
  Users,
  AlertCircle,
} from 'lucide-react';

export default function AttendanceSheetPage() {
  const [selectedClass, setSelectedClass] = useState('Class 10');
  const [selectedSection, setSelectedSection] = useState('Section A');
  const [selectedDate, setSelectedDate] = useState('2026-11-12');
  const [smsSent, setSmsSent] = useState(false);
  const [saved, setSaved] = useState(false);

  const [students, setStudents] = useState([
    { id: '1', roll: '০১', name: 'আব্দুল্লাহ আল মামুন', status: 'PRESENT', inTime: '07:45 AM' },
    { id: '2', roll: '০২', name: 'মারিয়াম আক্তার', status: 'PRESENT', inTime: '07:50 AM' },
    { id: '3', roll: '০৩', name: 'সাদিয়া সুলতানা', status: 'PRESENT', inTime: '07:40 AM' },
    { id: '4', roll: '০৪', name: 'রাফিক ইসলাম', status: 'ABSENT', inTime: '-' },
    { id: '5', roll: '০৫', name: 'তানভীর আহমেদ', status: 'LATE', inTime: '08:18 AM' },
    { id: '6', roll: '০৬', name: 'নুসরাত জাহান', status: 'PRESENT', inTime: '07:55 AM' },
    { id: '7', roll: '০৭', name: 'মেহেদী হাসান', status: 'PRESENT', inTime: '07:48 AM' },
    { id: '8', roll: '০৮', name: 'জান্নাতুল ফেরদৌস', status: 'ABSENT', inTime: '-' },
  ]);

  const toggleStatus = (id: string, newStatus: string) => {
    setStudents(
      students.map((s) => (s.id === id ? { ...s, status: newStatus } : s)),
    );
  };

  const presentCount = students.filter((s) => s.status === 'PRESENT').length;
  const absentCount = students.filter((s) => s.status === 'ABSENT').length;
  const lateCount = students.filter((s) => s.status === 'LATE').length;

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleSendAbsentSms = () => {
    setSmsSent(true);
    setTimeout(() => setSmsSent(false), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Controls */}
      <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-indigo-400" />
            <span>ফাস্ট ডিজিটাল হাজিরা খাতা (Daily Register)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            ডিফল্ট প্রেজেন্ট সিস্টেম • এক ক্লিকে অনুপস্থিত বা লেট চিহ্নিত করুন
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          <select
            className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
          >
            <option>Class 10</option>
            <option>Class 9</option>
            <option>Class 8</option>
          </select>
          <select
            className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
          >
            <option>Section A (Morning)</option>
            <option>Section B (Day)</option>
          </select>
        </div>
      </div>

      {/* KPI Stats Counter Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">মোট শিক্ষার্থী</p>
            <p className="text-xl font-extrabold text-white mt-0.5">{students.length} জন</p>
          </div>
          <Users className="w-5 h-5 text-slate-500" />
        </div>
        <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/30 flex items-center justify-between">
          <div>
            <p className="text-xs text-emerald-400">উপস্থিত (Present)</p>
            <p className="text-xl font-extrabold text-white mt-0.5">{presentCount} জন</p>
          </div>
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
        </div>
        <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-500/30 flex items-center justify-between">
          <div>
            <p className="text-xs text-rose-400">অনুপস্থিত (Absent)</p>
            <p className="text-xl font-extrabold text-white mt-0.5">{absentCount} জন</p>
          </div>
          <XCircle className="w-5 h-5 text-rose-400" />
        </div>
        <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-500/30 flex items-center justify-between">
          <div>
            <p className="text-xs text-amber-400">দেরিতে উপস্থিত (Late)</p>
            <p className="text-xl font-extrabold text-white mt-0.5">{lateCount} জন</p>
          </div>
          <Clock className="w-5 h-5 text-amber-400" />
        </div>
      </div>

      {/* Action Notifications */}
      {saved && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>আজকের ক্লাসের উপস্থিতি সফলভাবে ডেটাবেসে সংরক্ষিত হয়েছে!</span>
        </div>
      )}

      {smsSent && (
        <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs flex items-center gap-2">
          <Send className="w-4 h-4 text-indigo-400" />
          <span>
            {absentCount} জন অনুপস্থিত শিক্ষার্থীর অভিভাবকদের মোবাইলে স্বয়ংক্রিয় অনুপস্থিতি SMS পাঠানো হয়েছে (SMS Wallet হতে {absentCount} ক্রেডিট কর্তন)।
          </span>
        </div>
      )}

      {/* Attendance Sheet Table */}
      <div className="rounded-xl bg-slate-950 border border-slate-800 overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <span className="text-xs font-bold text-white">
            {selectedClass} • {selectedSection} • তারিখ: {selectedDate}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSendAbsentSms}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-300 hover:text-white border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>অনুপস্থিত SMS পাঠান</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all"
            >
              হাজিরা সংরক্ষণ করুন
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/60 text-slate-400 font-semibold border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">রোল</th>
                <th className="py-3 px-4">শিক্ষার্থীর নাম</th>
                <th className="py-3 px-4">বায়োমেট্রিক টাইম</th>
                <th className="py-3 px-4 text-center">উপস্থিতি স্ট্যাটাস সিলেক্টর</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {students.map((student) => (
                <tr key={student.id} className="hover:bg-slate-900/40 transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-white">{student.roll}</td>
                  <td className="py-3 px-4 font-semibold text-slate-200">{student.name}</td>
                  <td className="py-3 px-4 font-mono text-slate-400">{student.inTime}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleStatus(student.id, 'PRESENT')}
                        className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all ${
                          student.status === 'PRESENT'
                            ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        P (Present)
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleStatus(student.id, 'ABSENT')}
                        className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all ${
                          student.status === 'ABSENT'
                            ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        A (Absent)
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleStatus(student.id, 'LATE')}
                        className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all ${
                          student.status === 'LATE'
                            ? 'bg-amber-500 text-white shadow-md shadow-amber-500/20'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        L (Late)
                      </button>
                    </div>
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

