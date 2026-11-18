'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Can } from '@/components/auth/can';
import { HostelAllocationBoard } from '@/components/madrasa/hostel-allocation-board';
import { OutpassApprovalModal, OutpassRecord } from '@/components/madrasa/outpass-approval-modal';
import { HijriDateToggle } from '@/components/madrasa/hijri-date-toggle';

export default function MadrasaHostelPage() {
  const [activeTab, setActiveTab] = useState<
    'allocation' | 'outpass' | 'meals' | 'visitors' | 'night'
  >('allocation');
  const [selectedOutpass, setSelectedOutpass] = useState<OutpassRecord | null>(null);

  // Outpass list with Guardian Confirmation status
  const [outpasses, setOutpasses] = useState<OutpassRecord[]>([
    {
      id: 'out-1',
      studentId: 'stu-m1',
      studentName: 'মুহাম্মদ আব্দুল্লাহ',
      studentRoll: 101,
      reason: 'পারিবারিক জরুরি অনুষ্ঠান ও ছুটির আবেদন',
      destination: 'নারায়ণগঞ্জ নিজ বাড়ি',
      outTime: '2025-01-16 10:00 AM',
      expectedReturnTime: '2025-01-18 05:00 PM',
      isGuardianConfirmed: true, // GUARDIAN HAS CONFIRMED -> CAN BE APPROVED
      guardianConfirmedAt: '2025-01-15 08:30 PM',
      status: 'GUARDIAN_CONFIRMED',
    },
    {
      id: 'out-2',
      studentId: 'stu-m2',
      studentName: 'আহমেদ জুবায়ের',
      studentRoll: 102,
      reason: 'ডাক্তারের অ্যাপয়েন্টমেন্ট ও চিকিৎসা',
      destination: 'ঢাকা মেডিকেল কলেজ হাসপাতাল',
      outTime: '2025-01-16 02:00 PM',
      expectedReturnTime: '2025-01-16 08:00 PM',
      isGuardianConfirmed: false, // NOT CONFIRMED -> APPROVE MUST BE BLOCKED
      status: 'PENDING_GUARDIAN',
    },
  ]);

  // Visitor logs
  interface VisitorLogItem {
    id: string;
    visitorName: string;
    relation: string;
    studentName: string;
    inTime: string;
    outTime?: string | undefined;
    approvedBy: string;
  }

  const [visitors, setVisitors] = useState<VisitorLogItem[]>([
    {
      id: 'vis-1',
      visitorName: 'মাওলানা আব্দুল কুদ্দুস',
      relation: 'পিতা (Father)',
      studentName: 'মুহাম্মদ আব্দুল্লাহ (রোল ১০১)',
      inTime: '2025-01-15 04:15 PM',
      outTime: '2025-01-15 05:30 PM',
      approvedBy: 'হোস্টেল সুপার মাওলানা আসাদ',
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
              approvedByStaffName: 'হোস্টেল সুপার মাওলানা আসাদুল্লাহ',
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
    setOutpasses((prev) =>
      prev.map((o) => {
        if (o.id !== outpassId) return o;
        if (type === 'OUT') {
          return {
            ...o,
            status: 'CHECKED_OUT',
            gateCheckedOutAt: new Date().toLocaleTimeString('bn-BD'),
          };
        } else {
          return {
            ...o,
            status: 'RETURNED',
            gateCheckedInAt: new Date().toLocaleTimeString('bn-BD'),
          };
        }
      }),
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/madrasa" className="text-slate-400 hover:text-slate-600 text-sm">
              মাদরাসা ড্যাশবোর্ড
            </Link>
            <span className="text-slate-300">/</span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              ছাত্রাবাস ও হোস্টেল ব্যবস্থাপনা (Hostel & Residency)
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            রুম ও বেড বণ্টন, আহার উপস্থিতি (সেহরি/ইফতার), অভিভাবক সাক্ষাতকার ও আউটপাস প্রটোকল।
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
          🛏️ রুম ও বেড বণ্টন বোর্ড
        </button>
        <button
          onClick={() => setActiveTab('outpass')}
          className={`pb-2.5 px-3 border-b-2 transition whitespace-nowrap ${
            activeTab === 'outpass'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          🚪 আউটপাস অনুমোদন ও গেইট পাস ({outpasses.length})
        </button>
        <button
          onClick={() => setActiveTab('meals')}
          className={`pb-2.5 px-3 border-b-2 transition whitespace-nowrap ${
            activeTab === 'meals'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          🍲 আহার ও খাবার মিল হাজিরা
        </button>
        <button
          onClick={() => setActiveTab('visitors')}
          className={`pb-2.5 px-3 border-b-2 transition whitespace-nowrap ${
            activeTab === 'visitors'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          👥 অভিভাবক ভিজিটর লগ
        </button>
      </div>

      {/* Tab 1: Allocation Board */}
      {activeTab === 'allocation' && (
        <HostelAllocationBoard
          onAllocateBed={async (bedId, stuId) => {
            alert(`বেড (${bedId}) সফলভাবে শিক্ষার্থীকে (${stuId}) বরাদ্দ দেওয়া হয়েছে।`);
          }}
          onTransferBed={async (current, target, reason) => {
            alert(`বেড সফলভাবে স্থানান্তরিত হয়েছে (${current} -> ${target}): ${reason}`);
          }}
          onVacateBed={async (bedId, reason) => {
            alert(`বেড (${bedId}) সফলভাবে খালি করা হয়েছে: ${reason}`);
          }}
        />
      )}

      {/* Tab 2: Outpass Queue */}
      {activeTab === 'outpass' && (
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3.5 rounded-xl text-xs space-y-1">
            <p className="font-bold">
              🔒 কঠোর নিরাপত্তা নিয়মাবলী: অভিভাবক নিশ্চিতকরণ প্রটোকল (Guardian Confirmation Required):
            </p>
            <p className="text-amber-800">
              অভিভাবক তাঁর নিজস্ব পোর্টাল বা এসএমএস ওটিপি দ্বারা আউটপাস অনুরোধ নিশ্চিত না করা পর্যন্ত কোনো
              ছাত্রকে বাইরে যাওয়ার অনুমতি অনুমোদন করা যাবে না।
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-700 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">শিক্ষার্থী</th>
                  <th className="p-3">কারণ ও গন্তব্য</th>
                  <th className="p-3">প্রস্থান ও প্রত্যাশিত ফেরা</th>
                  <th className="p-3">অভিভাবকের সম্মতি স্ট্যাটাস</th>
                  <th className="p-3">আউটপাস অবস্থা</th>
                  <th className="p-3 text-right">পদক্ষেপ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {outpasses.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition">
                    <td className="p-3 font-bold text-slate-900">
                      {item.studentName} (রোল {item.studentRoll})
                    </td>
                    <td className="p-3">
                      <p className="font-semibold text-slate-800">{item.reason}</p>
                      <p className="text-[11px] text-slate-500">{item.destination}</p>
                    </td>
                    <td className="p-3">
                      <p className="text-slate-800">বের: {item.outTime}</p>
                      <p className="text-slate-500">ফেরা: {item.expectedReturnTime}</p>
                    </td>
                    <td className="p-3">
                      {item.isGuardianConfirmed ? (
                        <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2 py-0.5 rounded">
                          ✓ নিশ্চিতকৃত ({item.guardianConfirmedAt})
                        </span>
                      ) : (
                        <span className="bg-amber-100 text-amber-800 text-[11px] font-bold px-2 py-0.5 rounded">
                          ⏳ অভিভাবকের সম্মতি অপেক্ষমাণ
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
                          onClick={() => setSelectedOutpass(item)}
                          className="text-xs bg-slate-800 hover:bg-slate-900 text-white"
                        >
                          পর্যালোচনা ও অনুমোদন
                        </Button>
                      </Can>
                    </td>
                  </tr>
                ))}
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
              <h3 className="text-sm font-bold text-slate-900">দৈনিক আহার ও রমাদান মিল হাজিরা</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                সকাল, দুপুর, রাতের খাবার এবং রমাদানে সেহরি ও ইফতার খাবার বরাদ্দ ও অপচয় রোধ।
              </p>
            </div>
            <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-1 rounded">
              আজকের মিল রেডি
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center">
              <span className="text-xs text-slate-500 font-semibold block">
                সকালের নাস্তা / সেহরি
              </span>
              <p className="text-2xl font-bold text-slate-800 mt-1">৮২ জন উপস্থিত</p>
              <button
                type="button"
                onClick={() => alert('সকালের মিল উপস্থিতি সংরক্ষিত হয়েছে।')}
                className="mt-3 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-1 px-3 rounded"
              >
                হাজিরা গ্রহণ করুন
              </button>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center">
              <span className="text-xs text-slate-500 font-semibold block">
                দুপুরের খাবার / ইফতার
              </span>
              <p className="text-2xl font-bold text-slate-800 mt-1">৮৫ জন উপস্থিত</p>
              <button
                type="button"
                onClick={() => alert('দুপুরের মিল উপস্থিতি সংরক্ষিত হয়েছে।')}
                className="mt-3 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-1 px-3 rounded"
              >
                হাজিরা গ্রহণ করুন
              </button>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center">
              <span className="text-xs text-slate-500 font-semibold block">
                রাতের খাবার (Dinner)
              </span>
              <p className="text-2xl font-bold text-slate-800 mt-1">৮০ জন উপস্থিত</p>
              <button
                type="button"
                onClick={() => alert('রাতের মিল উপস্থিতি সংরক্ষিত হয়েছে।')}
                className="mt-3 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-1 px-3 rounded"
              >
                হাজিরা গ্রহণ করুন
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
                অভিভাবক ভিজিটর লগ (Append-Only Visitor Audit)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                ক্যাম্পাসে আগত সকল অভিভাবকের নাম, সম্পর্ক, প্রবেশ ও প্রস্থান সময় অপরিবর্তনীয়ভাবে সংরক্ষিত হয়।
              </p>
            </div>
            <Can permission="hostel.manage">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  const newVis = {
                    id: `vis-${Date.now()}`,
                    visitorName: 'মুহাম্মদ রিয়াজুল ইসলাম',
                    relation: 'চাচা (Uncle)',
                    studentName: 'আহমেদ জুবায়ের (রোল ১০২)',
                    inTime: new Date().toLocaleTimeString('bn-BD'),
                    approvedBy: 'হোস্টেল সহকারী সুপার',
                  };
                  setVisitors((prev) => [newVis, ...prev]);
                }}
                className="text-xs bg-slate-800 text-white"
              >
                + নতুন সাক্ষাতকার এন্ট্রি
              </Button>
            </Can>
          </div>

          <div className="divide-y divide-slate-100">
            {visitors.map((v) => (
              <div key={v.id} className="py-3 flex justify-between items-center text-xs">
                <div>
                  <p className="font-bold text-slate-800">
                    {v.visitorName} ({v.relation})
                  </p>
                  <p className="text-slate-500">
                    শিক্ষার্থী: <strong>{v.studentName}</strong> | অনুমোদক: {v.approvedBy}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-emerald-700 font-semibold block">প্রবেশ: {v.inTime}</span>
                  {v.outTime ? (
                    <span className="text-slate-500">প্রস্থান: {v.outTime}</span>
                  ) : (
                    <span className="text-amber-600 font-bold">ক্যাম্পাসে উপস্থিত আছেন</span>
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
