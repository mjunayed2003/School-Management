'use client';

import { useState, useEffect } from 'react';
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
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';

export default function AttendanceSheetPage() {
  const [selectedClass, setSelectedClass] = useState('Class 10');
  const [selectedSection, setSelectedSection] = useState('Section A');
  const [selectedDate, setSelectedDate] = useState('2026-11-14');
  const [smsSent, setSmsSent] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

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

  // Live Sheet Fetching
  const fetchAttendanceSheet = async () => {
    setLoading(true);
    const res = await apiRequest(
      `/attendance/students/sheet?date=${selectedDate}&classId=${selectedClass}&sectionId=${selectedSection}`
    );
    setLoading(false);

    if (res.data?.students && Array.isArray(res.data.students)) {
      setStudents(
        res.data.students.map((s: any, idx: number) => ({
          id: s.id || String(idx + 1),
          roll: s.roll || String(idx + 1),
          name: s.name,
          status: s.status || 'PRESENT',
          inTime: s.inTime || '-',
        }))
      );
    }
  };

  useEffect(() => {
    fetchAttendanceSheet();
  }, [selectedClass, selectedSection, selectedDate]);

  const toggleStatus = (id: string, newStatus: string) => {
    setStudents(
      students.map((s) => (s.id === id ? { ...s, status: newStatus } : s)),
    );
  };

  const presentCount = students.filter((s) => s.status === 'PRESENT').length;
  const absentCount = students.filter((s) => s.status === 'ABSENT').length;
  const lateCount = students.filter((s) => s.status === 'LATE').length;

  const handleSave = async () => {
    setLoading(true);
    await apiRequest('/attendance/students/bulk', {
      method: 'POST',
      body: JSON.stringify({
        date: selectedDate,
        classId: selectedClass,
        sectionId: selectedSection,
        attendances: students.map((s) => ({
          studentId: s.id,
          status: s.status,
        })),
      }),
    });
    setLoading(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleSendAbsentSms = async () => {
    setLoading(true);
    await apiRequest('/attendance/absent-sms', {
      method: 'POST',
      body: JSON.stringify({
        date: selectedDate,
        classId: selectedClass,
        sectionId: selectedSection,
      }),
    });
    setLoading(false);
    setSmsSent(true);
    setTimeout(() => setSmsSent(false), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Controls Card */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-indigo-600" />
            <span>ফাস্ট ডিজিটাল ওয়ান-ক্লিক হাজিরা খাতা (Daily Register)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            ডিফল্ট প্রেজেন্ট সিস্টেম • অনুপস্থিত বা দেরিতে আসা শিক্ষার্থী চিহ্নিত করে ১-ক্লিকে SMS পাঠান
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:outline-none focus:border-indigo-500 focus:bg-white"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          <select
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:outline-none focus:border-indigo-500 focus:bg-white"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
          >
            <option>Class 10</option>
            <option>Class 9</option>
            <option>Class 8</option>
          </select>
          <select
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:outline-none focus:border-indigo-500 focus:bg-white"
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
        <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">মোট শিক্ষার্থী</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-0.5">{students.length} জন</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-emerald-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs text-emerald-600 font-medium">উপস্থিত (Present)</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-0.5">{presentCount} জন</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-rose-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs text-rose-600 font-medium">অনুপস্থিত (Absent)</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-0.5">{absentCount} জন</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <XCircle className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-amber-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs text-amber-600 font-medium">বিলম্বিত (Late)</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-0.5">{lateCount} জন</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Action Notification Banners */}
      {saved && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2.5 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>আজকের ক্লাসের উপস্থিতি সফলভাবে ডেটাবেসে সংরক্ষিত হয়েছে!</span>
        </div>
      )}

      {smsSent && (
        <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-medium flex items-center gap-2.5 animate-in fade-in">
          <Send className="w-4 h-4 text-indigo-600" />
          <span>
            {absentCount} জন অনুপস্থিত শিক্ষার্থীর অভিভাবকদের মোবাইলে স্বয়ংক্রিয় নোটিফিকেশন SMS সফলভাবে পাঠানো হয়েছে (SMS Wallet ব্যালেন্স সমন্বিত)।
          </span>
        </div>
      )}

      {/* Attendance Register Table */}
      <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-xs">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <span className="text-sm font-bold text-slate-900">
              {selectedClass} • {selectedSection} • তারিখ: {selectedDate}
            </span>
            <p className="text-xs text-slate-400 mt-0.5">ZKTeco বায়োমেট্রিক পাঞ্চিং ও ম্যানুয়াল ওভাররাইড সক্রিয়</p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleSendAbsentSms}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-indigo-600 border border-indigo-200 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <Send className="w-3.5 h-3.5" />
              <span>অনুপস্থিত SMS পাঠান</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-all"
            >
              হাজিরা সংরক্ষণ করুন
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200/80 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-5">রোল</th>
                <th className="py-3.5 px-5">শিক্ষার্থীর নাম</th>
                <th className="py-3.5 px-5">বায়োমেট্রিক ইন-টাইম</th>
                <th className="py-3.5 px-5 text-center">উপস্থিতি মার্কিং সিলেক্টর</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((student) => (
                <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-4 px-5 font-mono font-bold text-slate-900">{student.roll}</td>
                  <td className="py-4 px-5 font-semibold text-slate-800 text-sm">{student.name}</td>
                  <td className="py-4 px-5 font-mono text-slate-500">{student.inTime}</td>
                  <td className="py-4 px-5">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleStatus(student.id, 'PRESENT')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          student.status === 'PRESENT'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        P (Present)
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleStatus(student.id, 'ABSENT')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          student.status === 'ABSENT'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        A (Absent)
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleStatus(student.id, 'LATE')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          student.status === 'LATE'
                            ? 'bg-amber-500 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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
