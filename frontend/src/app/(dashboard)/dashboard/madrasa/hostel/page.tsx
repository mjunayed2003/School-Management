'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Can } from '@/components/auth/can';
import { HostelAllocationBoard } from '@/components/madrasa/hostel-allocation-board';
import { OutpassApprovalModal, OutpassRecord } from '@/components/madrasa/outpass-approval-modal';
import { HijriDateToggle } from '@/components/madrasa/hijri-date-toggle';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface BilingualOutpass extends OutpassRecord {
  studentNameBn?: string;
  reasonBn?: string;
  destinationBn?: string;
}

interface VisitorLogItem {
  id: string;
  visitorName: string;
  visitorNameBn?: string;
  relation: string;
  relationBn?: string;
  studentName: string;
  studentNameBn?: string;
  inTime: string;
  outTime?: string | undefined;
  approvedBy: string;
  approvedByBn?: string;
}

export default function MadrasaHostelPage() {
  const { locale, bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<
    'allocation' | 'outpass' | 'meals' | 'visitors' | 'night'
  >('allocation');
  const [selectedOutpass, setSelectedOutpass] = useState<OutpassRecord | null>(null);

  // Outpass list with Guardian Confirmation status
  const [outpasses, setOutpasses] = useState<BilingualOutpass[]>([
    {
      id: 'out-1',
      studentId: 'stu-m1',
      studentName: 'Muhammad Abdullah',
      studentNameBn: 'মুহাম্মদ আব্দুল্লাহ',
      studentRoll: 101,
      reason: 'Urgent family event and leave request',
      reasonBn: 'পারিবারিক জরুরি অনুষ্ঠান ও ছুটির আবেদন',
      destination: 'Narayanganj Home',
      destinationBn: 'নারায়ণগঞ্জ নিজ বাড়ি',
      outTime: '2025-01-16 10:00 AM',
      expectedReturnTime: '2025-01-18 05:00 PM',
      isGuardianConfirmed: true, // GUARDIAN HAS CONFIRMED -> CAN BE APPROVED
      guardianConfirmedAt: '2025-01-15 08:30 PM',
      status: 'GUARDIAN_CONFIRMED',
    },
    {
      id: 'out-2',
      studentId: 'stu-m2',
      studentName: 'Ahmed Zubair',
      studentNameBn: 'আহমেদ জুবায়ের',
      studentRoll: 102,
      reason: 'Doctor appointment and medical checkup',
      reasonBn: 'ডাক্তারের অ্যাপয়েন্টমেন্ট ও চিকিৎসা',
      destination: 'Dhaka Medical College Hospital',
      destinationBn: 'ঢাকা মেডিকেল কলেজ হাসপাতাল',
      outTime: '2025-01-16 02:00 PM',
      expectedReturnTime: '2025-01-16 08:00 PM',
      isGuardianConfirmed: false, // NOT CONFIRMED -> APPROVE MUST BE BLOCKED
      status: 'PENDING_GUARDIAN',
    },
  ]);

  const [visitors, setVisitors] = useState<VisitorLogItem[]>([
    {
      id: 'vis-1',
      visitorName: 'Maulana Abdul Quddus',
      visitorNameBn: 'মাওলানা আব্দুল কুদ্দুস',
      relation: 'Father',
      relationBn: 'পিতা (Father)',
      studentName: 'Muhammad Abdullah (Roll 101)',
      studentNameBn: 'মুহাম্মদ আব্দুল্লাহ (রোল ১০১)',
      inTime: '2025-01-15 04:15 PM',
      outTime: '2025-01-15 05:30 PM',
      approvedBy: 'Hostel Super Maulana Asad',
      approvedByBn: 'হোস্টেল সুপার মাওলানা আসাদ',
    },
  ]);

  // Outpass Handlers
  const handleApproveOutpass = async (outpassId: string, _notes?: string) => {
    setOutpasses((prev) =>
      prev.map((o) =>
        o.id === outpassId
          ? {
              ...o,
              status: 'APPROVED',
              approvedByStaffName: bi(
                'Hostel Super Maulana Asadullah',
                'হোস্টেল সুপার মাওলানা আসাদুল্লাহ',
              ),
            }
          : o,
      ),
    );
  };

  const handleRejectOutpass = async (outpassId: string, _reason: string) => {
    setOutpasses((prev) =>
      prev.map((o) =>
        o.id === outpassId
          ? {
              ...o,
              status: 'REJECTED',
            }
          : o,
      ),
    );
  };

  const handleGateCheck = async (outpassId: string, type: 'OUT' | 'IN') => {
    const timeStr = new Date().toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-US');
    setOutpasses((prev) =>
      prev.map((o) => {
        if (o.id !== outpassId) return o;
        if (type === 'OUT') {
          return {
            ...o,
            status: 'CHECKED_OUT',
            gateCheckedOutAt: timeStr,
          };
        } else {
          return {
            ...o,
            status: 'RETURNED',
            gateCheckedInAt: timeStr,
          };
        }
      }),
    );
  };

  const resolveField = (enVal: string, bnVal?: string) =>
    locale === 'bn' ? (bnVal ?? enVal) : enVal;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/madrasa" className="text-slate-400 hover:text-slate-600 text-sm">
              {bi('Madrasa Dashboard', 'মাদরাসা ড্যাশবোর্ড')}
            </Link>
            <span className="text-slate-300">/</span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              {bi(
                'Hostel & Residency Management',
                'ছাত্রাবাস ও হোস্টেল ব্যবস্থাপনা (Hostel & Residency)',
              )}
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Room & bed allocation, meal attendance (Sehri/Iftar), guardian visits, and outpass protocol.',
              'রুম ও বেড বণ্টন, আহার উপস্থিতি (সেহরি/ইফতার), অভিভাবক সাক্ষাতকার ও আউটপাস প্রটোকল।',
            )}
          </p>
        </div>

        <div>
          <HijriDateToggle showToggle={true} />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto text-xs font-semibold">
        <button
          onClick={() => setActiveTab('allocation')}
          className={`pb-2.5 px-3 border-b-2 transition whitespace-nowrap ${
            activeTab === 'allocation'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('🛏️ Room & Bed Allocation Board', '🛏️ রুম ও বেড বণ্টন বোর্ড')}
        </button>
        <button
          onClick={() => setActiveTab('outpass')}
          className={`pb-2.5 px-3 border-b-2 transition whitespace-nowrap ${
            activeTab === 'outpass'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi(
            `🚪 Outpass Approval & Gate Pass (${outpasses.length})`,
            `🚪 আউটপাস অনুমোদন ও গেইট পাস (${outpasses.length})`,
          )}
        </button>
        <button
          onClick={() => setActiveTab('meals')}
          className={`pb-2.5 px-3 border-b-2 transition whitespace-nowrap ${
            activeTab === 'meals'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('🍲 Meal & Dining Attendance', '🍲 আহার ও খাবার মিল হাজিরা')}
        </button>
        <button
          onClick={() => setActiveTab('visitors')}
          className={`pb-2.5 px-3 border-b-2 transition whitespace-nowrap ${
            activeTab === 'visitors'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('👥 Guardian Visitor Log', '👥 অভিভাবক ভিজিটর লগ')}
        </button>
      </div>

      {/* Tab 1: Allocation Board */}
      {activeTab === 'allocation' && (
        <HostelAllocationBoard
          onAllocateBed={async (bedId, stuId) => {
            alert(
              bi(
                `Bed (${bedId}) successfully allocated to student (${stuId}).`,
                `বেড (${bedId}) সফলভাবে শিক্ষার্থীকে (${stuId}) বরাদ্দ দেওয়া হয়েছে।`,
              ),
            );
          }}
          onTransferBed={async (current, target, reason) => {
            alert(
              bi(
                `Bed transferred successfully (${current} -> ${target}): ${reason}`,
                `বেড সফলভাবে স্থানান্তরিত হয়েছে (${current} -> ${target}): ${reason}`,
              ),
            );
          }}
          onVacateBed={async (bedId, reason) => {
            alert(
              bi(
                `Bed (${bedId}) vacated successfully: ${reason}`,
                `বেড (${bedId}) সফলভাবে খালি করা হয়েছে: ${reason}`,
              ),
            );
          }}
        />
      )}

      {/* Tab 2: Outpass Queue */}
      {activeTab === 'outpass' && (
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3.5 rounded-xl text-xs space-y-1">
            <p className="font-bold">
              {bi(
                '🔒 Strict Security Rule: Guardian Confirmation Required:',
                '🔒 কঠোর নিরাপত্তা নিয়মাবলী: অভিভাবক নিশ্চিতকরণ প্রটোকল (Guardian Confirmation Required):',
              )}
            </p>
            <p className="text-amber-800">
              {bi(
                'No student may be approved to leave campus until the guardian confirms the outpass request via their portal or SMS OTP.',
                'অভিভাবক তাঁর নিজস্ব পোর্টাল বা এসএমএস ওটিপি দ্বারা আউটপাস অনুরোধ নিশ্চিত না করা পর্যন্ত কোনো ছাত্রকে বাইরে যাওয়ার অনুমতি অনুমোদন করা যাবে না।',
              )}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-700 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">{bi('Student', 'শিক্ষার্থী')}</th>
                  <th className="p-3">{bi('Reason & Destination', 'কারণ ও গন্তব্য')}</th>
                  <th className="p-3">
                    {bi('Departure & Expected Return', 'প্রস্থান ও প্রত্যাশিত ফেরা')}
                  </th>
                  <th className="p-3">
                    {bi('Guardian Confirmation Status', 'অভিভাবকের সম্মতি স্ট্যাটাস')}
                  </th>
                  <th className="p-3">{bi('Outpass Status', 'আউটপাস অবস্থা')}</th>
                  <th className="p-3 text-right">{bi('Actions', 'পদক্ষেপ')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {outpasses.map((item) => {
                  const displayStudentName = resolveField(item.studentName, item.studentNameBn);
                  const displayReason = resolveField(item.reason, item.reasonBn);
                  const displayDestination = resolveField(item.destination, item.destinationBn);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition">
                      <td className="p-3 font-bold text-slate-900">
                        {displayStudentName} ({bi(`Roll ${item.studentRoll}`, `রোল ${item.studentRoll}`)})
                      </td>
                      <td className="p-3">
                        <p className="font-semibold text-slate-800">{displayReason}</p>
                        <p className="text-[11px] text-slate-500">{displayDestination}</p>
                      </td>
                      <td className="p-3">
                        <p className="text-slate-800">
                          {bi(`Out: ${item.outTime}`, `বের: ${item.outTime}`)}
                        </p>
                        <p className="text-slate-500">
                          {bi(
                            `Return: ${item.expectedReturnTime}`,
                            `ফেরা: ${item.expectedReturnTime}`,
                          )}
                        </p>
                      </td>
                      <td className="p-3">
                        {item.isGuardianConfirmed ? (
                          <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2 py-0.5 rounded">
                            {bi(
                              `✓ Confirmed (${item.guardianConfirmedAt})`,
                              `✓ নিশ্চিতকৃত (${item.guardianConfirmedAt})`,
                            )}
                          </span>
                        ) : (
                          <span className="bg-amber-100 text-amber-800 text-[11px] font-bold px-2 py-0.5 rounded">
                            {bi(
                              '⏳ Awaiting Guardian Confirmation',
                              '⏳ অভিভাবকের সম্মতি অপেক্ষমাণ',
                            )}
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <span className="font-semibold text-slate-700">{item.status}</span>
                      </td>
                      <td className="p-3 text-right">
                        <Can permission="hostel.read">
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              setSelectedOutpass({
                                ...item,
                                studentName: displayStudentName,
                                reason: displayReason,
                                destination: displayDestination,
                              })
                            }
                            className="text-xs bg-slate-800 hover:bg-slate-900 text-white"
                          >
                            {bi('Review & Approve', 'পর্যালোচনা ও অনুমোদন')}
                          </Button>
                        </Can>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Meals Attendance */}
      {activeTab === 'meals' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {bi('Daily Meal & Ramadan Dining Attendance', 'দৈনিক আহার ও রমাদান মিল হাজিরা')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Breakfast, lunch, dinner, and Ramadan Sehri/Iftar meal allocation and waste reduction.',
                  'সকাল, দুপুর, রাতের খাবার এবং রমাদানে সেহরি ও ইফতার খাবার বরাদ্দ ও অপচয় রোধ।',
                )}
              </p>
            </div>
            <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-1 rounded">
              {bi("Today's Meal Ready", 'আজকের মিল রেডি')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center">
              <span className="text-xs text-slate-500 font-semibold block">
                {bi('Breakfast / Sehri', 'সকালের নাস্তা / সেহরি')}
              </span>
              <p className="text-2xl font-bold text-slate-800 mt-1">
                {bi('82 Present', '৮২ জন উপস্থিত')}
              </p>
              <button
                type="button"
                onClick={() =>
                  alert(
                    bi(
                      'Morning meal attendance saved.',
                      'সকালের মিল উপস্থিতি সংরক্ষিত হয়েছে।',
                    ),
                  )
                }
                className="mt-3 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-1 px-3 rounded"
              >
                {bi('Take Attendance', 'হাজিরা গ্রহণ করুন')}
              </button>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center">
              <span className="text-xs text-slate-500 font-semibold block">
                {bi('Lunch / Iftar', 'দুপুরের খাবার / ইফতার')}
              </span>
              <p className="text-2xl font-bold text-slate-800 mt-1">
                {bi('85 Present', '৮৫ জন উপস্থিত')}
              </p>
              <button
                type="button"
                onClick={() =>
                  alert(
                    bi(
                      'Lunch meal attendance saved.',
                      'দুপুরের মিল উপস্থিতি সংরক্ষিত হয়েছে।',
                    ),
                  )
                }
                className="mt-3 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-1 px-3 rounded"
              >
                {bi('Take Attendance', 'হাজিরা গ্রহণ করুন')}
              </button>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center">
              <span className="text-xs text-slate-500 font-semibold block">
                {bi('Dinner', 'রাতের খাবার (Dinner)')}
              </span>
              <p className="text-2xl font-bold text-slate-800 mt-1">
                {bi('80 Present', '৮০ জন উপস্থিত')}
              </p>
              <button
                type="button"
                onClick={() =>
                  alert(
                    bi(
                      'Dinner meal attendance saved.',
                      'রাতের মিল উপস্থিতি সংরক্ষিত হয়েছে।',
                    ),
                  )
                }
                className="mt-3 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-1 px-3 rounded"
              >
                {bi('Take Attendance', 'হাজিরা গ্রহণ করুন')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Visitor Logs */}
      {activeTab === 'visitors' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {bi(
                  'Guardian Visitor Log (Append-Only Visitor Audit)',
                  'অভিভাবক ভিজিটর লগ (Append-Only Visitor Audit)',
                )}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'All campus guardian visits—name, relation, entry and exit times—are immutably recorded.',
                  'ক্যাম্পাসে আগত সকল অভিভাবকের নাম, সম্পর্ক, প্রবেশ ও প্রস্থান সময় অপরিবর্তনীয়ভাবে সংরক্ষিত হয়।',
                )}
              </p>
            </div>
            <Can permission="hostel.manage">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  const newVis: VisitorLogItem = {
                    id: `vis-${Date.now()}`,
                    visitorName: bi('Muhammad Riazul Islam', 'মুহাম্মদ রিয়াজুল ইসলাম'),
                    relation: bi('Uncle', 'চাচা (Uncle)'),
                    studentName: bi('Ahmed Zubair (Roll 102)', 'আহমেদ জুবায়ের (রোল ১০২)'),
                    inTime: new Date().toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-US'),
                    approvedBy: bi('Assistant Hostel Super', 'হোস্টেল সহকারী সুপার'),
                  };
                  setVisitors((prev) => [newVis, ...prev]);
                }}
                className="text-xs bg-slate-800 text-white"
              >
                {bi('+ New Visitor Entry', '+ নতুন সাক্ষাতকার এন্ট্রি')}
              </Button>
            </Can>
          </div>

          <div className="divide-y divide-slate-100">
            {visitors.map((v) => (
              <div key={v.id} className="py-3 flex justify-between items-center text-xs">
                <div>
                  <p className="font-bold text-slate-800">
                    {resolveField(v.visitorName, v.visitorNameBn)} (
                    {resolveField(v.relation, v.relationBn)})
                  </p>
                  <p className="text-slate-500">
                    {bi('Student:', 'শিক্ষার্থী:')}{' '}
                    <strong>{resolveField(v.studentName, v.studentNameBn)}</strong> |{' '}
                    {bi('Approved by:', 'অনুমোদক:')}{' '}
                    {resolveField(v.approvedBy, v.approvedByBn)}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-emerald-700 font-semibold block">
                    {bi(`In: ${v.inTime}`, `প্রবেশ: ${v.inTime}`)}
                  </span>
                  {v.outTime ? (
                    <span className="text-slate-500">
                      {bi(`Out: ${v.outTime}`, `প্রস্থান: ${v.outTime}`)}
                    </span>
                  ) : (
                    <span className="text-amber-600 font-bold">
                      {bi('Currently on Campus', 'ক্যাম্পাসে উপস্থিত আছেন')}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Outpass Approval Modal */}
      {selectedOutpass && (
        <OutpassApprovalModal
          isOpen={true}
          onClose={() => setSelectedOutpass(null)}
          outpass={selectedOutpass}
          onApprove={handleApproveOutpass}
          onReject={handleRejectOutpass}
          onGateCheck={handleGateCheck}
        />
      )}
    </div>
  );
}
