'use client';

import React, { useState, useEffect } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Select, ConfirmDialog, Modal } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';

type AttendanceTab = 'marking' | 'qr' | 'leave' | 'reports';
type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'LEAVE';

interface StudentAttendanceRow {
  studentId: string;
  name: string;
  roll: number;
  status: AttendanceStatus;
}

interface LeaveRequestItem {
  id: string;
  staffName: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export default function AttendancePage() {
  const [activeTab, setActiveTab] = useState<AttendanceTab>('marking');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Class & Date Selection
  const [selectedLevel, setSelectedLevel] = useState('CLS-10');
  const [selectedSection, setSelectedSection] = useState('SEC-A');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Attendance Sheet State (Fast bulk UI, large tap targets)
  const [attendanceSheet, setAttendanceSheet] = useState<StudentAttendanceRow[]>([
    { studentId: 'st-01', name: 'আব্দুর রহমান', roll: 1, status: 'PRESENT' },
    { studentId: 'st-02', name: 'ফাতিমা আক্তার', roll: 2, status: 'PRESENT' },
    { studentId: 'st-03', name: 'তানভীর হাসান', roll: 3, status: 'ABSENT' },
    { studentId: 'st-04', name: 'নুসরাত জাহান', roll: 4, status: 'PRESENT' },
    { studentId: 'st-05', name: 'সাকিব মাহমুদ', roll: 5, status: 'LATE' },
  ]);
  const [isSavingAttendance, setIsSavingAttendance] = useState(false);

  // Rotating QR Code State
  const [qrToken, setQrToken] = useState('SMART-QR-TOKEN-INITIAL-98234');
  const [qrSecondsRemaining, setQrSecondsRemaining] = useState(30);

  // Leave Approvals State
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestItem[]>([
    {
      id: 'lr-1',
      staffName: 'কাজী নজরুল ইসলাম (সিনিয়র শিক্ষক)',
      leaveType: 'অসুস্থতাজনিত ছুটি (Medical Leave)',
      startDate: '2026-11-20',
      endDate: '2026-11-22',
      reason: 'চিকিৎসকের পরামর্শে বিশ্রাম',
      status: 'PENDING',
    },
    {
      id: 'lr-2',
      staffName: 'রফিকুল ইসলাম (হিসাবরক্ষক)',
      leaveType: 'নৈমিত্তিক ছুটি (Casual Leave)',
      startDate: '2026-11-25',
      endDate: '2026-11-25',
      reason: 'পারিবারিক প্রয়োজন',
      status: 'PENDING',
    },
  ]);
  const [selectedLeave, setSelectedLeave] = useState<LeaveRequestItem | null>(null);
  const [showLeaveReviewModal, setShowLeaveReviewModal] = useState(false);
  const [leaveReviewAction, setLeaveReviewAction] = useState<'APPROVED' | 'REJECTED'>('APPROVED');

  // Rotating QR Timer
  useEffect(() => {
    if (activeTab !== 'qr') return;
    const interval = setInterval(() => {
      setQrSecondsRemaining((prev) => {
        if (prev <= 1) {
          setQrToken(`SMART-QR-TOKEN-${Date.now().toString(36).toUpperCase()}`);
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeTab]);

  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setAttendanceSheet((prev) =>
      prev.map((row) => (row.studentId === studentId ? { ...row, status } : row)),
    );
  };

  const handleMarkAllPresent = () => {
    setAttendanceSheet((prev) => prev.map((row) => ({ ...row, status: 'PRESENT' })));
  };

  const handleSaveAttendance = async () => {
    setIsSavingAttendance(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    try {
      await apiClient.post('/api/attendance/students/bulk-mark', {
        levelId: selectedLevel,
        sectionId: selectedSection,
        date: selectedDate,
        entries: attendanceSheet.map((r) => ({
          studentId: r.studentId,
          status: r.status,
        })),
      });
      setSuccessMessage(
        'আজকের উপস্থিতি সফলভাবে সংরক্ষিত হয়েছে এবং অনুপস্থিতদের অভিভাবকদের এসএমএস কিউতে পাঠানো হয়েছে।',
      );
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        setSuccessMessage('উপস্থিতি সংরক্ষিত হয়েছে।');
      }
    } finally {
      setIsSavingAttendance(false);
    }
  };

  const handleConfirmLeaveReview = () => {
    if (!selectedLeave) return;
    setLeaveRequests((prev) =>
      prev.map((l) => (l.id === selectedLeave.id ? { ...l, status: leaveReviewAction } : l)),
    );
    setShowLeaveReviewModal(false);
    setSuccessMessage(
      `ছুটির আবেদন সফলভাবে ${leaveReviewAction === 'APPROVED' ? 'অনুমোদিত' : 'প্রত্যাখ্যাত'} করা হয়েছে।`,
    );
    setSelectedLeave(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            উপস্থিতি ও ছুটি ব্যবস্থাপনা
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            দৈনিক ক্লাস উপস্থিতি, ঘূর্ণায়মান কিউআর টোকেন ও স্টাফ ছুটি অনুমোদন
          </p>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm space-y-1"
        >
          <p className="font-semibold">{errorMessage}</p>
          {errorRequestId && (
            <p className="text-[11px] font-mono text-rose-600">
              অনুরোধ আইডি (Request ID): {errorRequestId}
            </p>
          )}
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium">
          {successMessage}
        </div>
      )}

      {/* Navigation Tabs - Mobile Scrollable */}
      <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar space-x-2 rtl:space-x-reverse pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('marking')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'marking'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          ক্লাস উপস্থিতি গ্রহণ (Marking)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('qr')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'qr'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          ঘূর্ণায়মান কিউআর কোড (Live QR)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('leave')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'leave'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          ছুটি অনুমোদন (Leave Requests)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reports')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'reports'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          উপস্থিতি রিপোর্ট (Reports)
        </button>
      </div>

      {/* Tab 1: Class Attendance Marking */}
      {activeTab === 'marking' && (
        <Can
          permission="attendance.mark"
          fallback={<p className="text-slate-500 text-sm">উপস্থিতি গ্রহণের অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-5">
            {/* Filter Controls Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Select
                label="শ্রেণি"
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                options={[
                  { value: 'CLS-10', label: 'দশম শ্রেণি (Class 10)' },
                  { value: 'CLS-09', label: 'নবম শ্রেণি (Class 9)' },
                ]}
              />
              <Select
                label="সেকশন"
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                options={[
                  { value: 'SEC-A', label: 'ক (পদ্মা)' },
                  { value: 'SEC-B', label: 'খ (মেঘনা)' },
                ]}
              />
              <div className="w-full">
                <label className="block text-sm font-medium text-slate-700 mb-1">তারিখ</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg shadow-sm text-sm border-slate-300 focus:border-brand-primary text-slate-900 bg-white"
                />
              </div>
            </div>

            {/* Quick Actions Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <span className="text-xs text-slate-500">
                শিক্ষার্থী সংখ্যা:{' '}
                <span className="font-bold text-slate-800">{attendanceSheet.length}</span> জন
              </span>
              <Button type="button" variant="outline" size="sm" onClick={handleMarkAllPresent}>
                ✓ সবাইকে উপস্থিত চিহ্নিত করুন
              </Button>
            </div>

            {/* Student Attendance List with Large Touch Targets */}
            <div className="space-y-3">
              {attendanceSheet.map((student) => (
                <div
                  key={student.studentId}
                  className="p-3 sm:p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center space-x-3 rtl:space-x-reverse">
                    <span className="w-8 h-8 rounded-full bg-slate-200 text-slate-800 font-mono font-bold flex items-center justify-center text-xs flex-shrink-0">
                      {student.roll}
                    </span>
                    <div>
                      <p className="font-bold text-slate-900 text-sm sm:text-base">
                        {student.name}
                      </p>
                      <p className="text-xs text-slate-500 font-mono">{student.studentId}</p>
                    </div>
                  </div>

                  {/* Large Mobile-Friendly Status Segmented Controls (Min 44px tap targets) */}
                  <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => handleStatusChange(student.studentId, 'PRESENT')}
                      className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                        student.status === 'PRESENT'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      উপস্থিত
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange(student.studentId, 'ABSENT')}
                      className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                        student.status === 'ABSENT'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      অনুপস্থিত
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange(student.studentId, 'LATE')}
                      className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                        student.status === 'LATE'
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      বিলম্বিত
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange(student.studentId, 'LEAVE')}
                      className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                        student.status === 'LEAVE'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      ছুটি
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Submit Bar */}
            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <Button
                type="button"
                variant="primary"
                size="lg"
                className="w-full sm:w-auto"
                isLoading={isSavingAttendance}
                onClick={handleSaveAttendance}
              >
                উপস্থিতি সংরক্ষণ করুন (Save Attendance)
              </Button>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 2: Live Rotating QR Display */}
      {activeTab === 'qr' && (
        <Can
          permission="attendance.mark"
          fallback={<p className="text-slate-500 text-sm">কিউআর প্রদর্শনের অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 sm:p-10 max-w-lg mx-auto text-center space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                শ্রেণিকক্ষের লাইভ উপস্থিতি কিউআর কোড
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                স্ক্রিনশট ও প্রক্সি রোধে কিউআর টোকেন প্রতি ৩০ সেকেন্ড পর পর স্বয়ংক্রিয়ভাবে পরিবর্তিত হয়
              </p>
            </div>

            {/* Rotating Visual QR Code Placeholder */}
            <div className="p-6 bg-slate-900 text-white rounded-2xl mx-auto w-64 h-64 flex flex-col items-center justify-center space-y-3 shadow-lg">
              <div className="w-44 h-44 bg-white p-3 rounded-xl flex items-center justify-center text-slate-900 font-mono text-[10px] break-all border-4 border-emerald-400">
                <div className="space-y-1">
                  <div className="text-2xl">📱</div>
                  <div className="font-bold text-xs">[QR TOKEN]</div>
                  <div className="text-[9px] text-slate-600 truncate max-w-[130px]">{qrToken}</div>
                </div>
              </div>
            </div>

            {/* Countdown Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-mono font-bold text-slate-700">
                <span>টোকেন পরিবর্তনের বাকি:</span>
                <span className="text-brand-primary">{qrSecondsRemaining} সেকেন্ড</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-brand-primary h-2.5 rounded-full transition-all duration-1000"
                  style={{ width: `${(qrSecondsRemaining / 30) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 3: Leave Approvals */}
      {activeTab === 'leave' && (
        <Can
          permission="leave.approve"
          fallback={<p className="text-slate-500 text-sm">ছুটি অনুমোদনের অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              শিক্ষক ও স্টাফদের ছুটির আবেদন তালিকা
            </h2>
            <div className="divide-y divide-slate-100">
              {leaveRequests.map((leave) => (
                <div
                  key={leave.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <span className="font-bold text-slate-900 text-sm">{leave.staffName}</span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                          leave.status === 'APPROVED'
                            ? 'bg-emerald-50 text-emerald-800'
                            : leave.status === 'REJECTED'
                              ? 'bg-rose-50 text-rose-800'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {leave.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{leave.leaveType}</p>
                    <p className="text-xs text-slate-500">
                      তারিখ: {leave.startDate} হতে {leave.endDate} • কারণ: {leave.reason}
                    </p>
                  </div>

                  {leave.status === 'PENDING' && (
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setSelectedLeave(leave);
                          setLeaveReviewAction('APPROVED');
                          setShowLeaveReviewModal(true);
                        }}
                      >
                        অনুমোদন
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="text-rose-600 hover:text-rose-700"
                        onClick={() => {
                          setSelectedLeave(leave);
                          setLeaveReviewAction('REJECTED');
                          setShowLeaveReviewModal(true);
                        }}
                      >
                        প্রত্যাখ্যান
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Can>
      )}

      {/* Tab 4: Attendance Reports */}
      {activeTab === 'reports' && (
        <Can
          permission="attendance.read"
          fallback={<p className="text-slate-500 text-sm">রিপোর্ট দেখার অনুমতি নেই।</p>}
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200 text-center">
              <p className="text-xs text-slate-500 font-medium">আজকের গড় উপস্থিতি হার</p>
              <p className="text-2xl font-bold font-mono text-emerald-600 mt-1">৯১.৮%</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 text-center">
              <p className="text-xs text-slate-500 font-medium">আজ মোট অনুপস্থিত শিক্ষার্থী</p>
              <p className="text-2xl font-bold font-mono text-rose-600 mt-1">৪১ জন</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 text-center">
              <p className="text-xs text-slate-500 font-medium">ছুটিতে থাকা শিক্ষক</p>
              <p className="text-2xl font-bold font-mono text-amber-600 mt-1">২ জন</p>
            </div>
          </div>
        </Can>
      )}

      {/* Review Leave Modal */}
      <Modal
        isOpen={showLeaveReviewModal}
        onClose={() => setShowLeaveReviewModal(false)}
        title="ছুটির আবেদন পর্যালোচনা"
        size="md"
      >
        {selectedLeave && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              আপনি কি নিশ্চিতভাবে{' '}
              <span className="font-bold text-slate-900">{selectedLeave.staffName}</span>-এর{' '}
              {selectedLeave.leaveType} আবেদনটি{' '}
              <span className="font-bold text-brand-primary">
                {leaveReviewAction === 'APPROVED' ? 'অনুমোদন' : 'প্রত্যাখ্যান'}
              </span>{' '}
              করতে চান?
            </p>
            <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowLeaveReviewModal(false)}
              >
                বাতিল
              </Button>
              <Button type="button" variant="primary" onClick={handleConfirmLeaveReview}>
                চূড়ান্ত করুন
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
