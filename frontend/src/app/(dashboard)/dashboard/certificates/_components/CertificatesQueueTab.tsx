'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { CheckIcon, InfoIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  CERTIFICATE_TYPE_LABELS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  formatDhakaDateTime,
  type BiHelper,
  type CertificateRecord,
  type CertificateTypeCode,
  type StudentOption,
} from './types';

interface Props {
  students: StudentOption[];
  queueList: CertificateRecord[];
  loading: boolean;
  submitting: boolean;
  busyId: string | null;
  currentUserId?: string | undefined;
  onCreateRequest: (payload: {
    studentId: string;
    typeCode: CertificateTypeCode;
    reason: string;
  }) => Promise<void>;
  onApprove: (id: string) => Promise<void>;
  onIssue: (id: string) => Promise<void>;
  bi: BiHelper;
}

export function CertificatesQueueTab({
  students,
  queueList,
  loading,
  submitting,
  busyId,
  currentUserId,
  onCreateRequest,
  onApprove,
  onIssue,
  bi,
}: Props) {
  const [studentId, setStudentId] = useState(students[0]?.id ?? '');
  const [typeCode, setTypeCode] = useState<CertificateTypeCode>('TESTIMONIAL');
  const [reason, setReason] = useState('');
  const [search, setSearch] = useState('');

  const resolvedStudentId = studentId || students[0]?.id || '';

  const filteredQueue = queueList.filter((item) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return [
      item.student?.nameEn ?? '',
      item.student?.nameBn ?? '',
      item.student?.studentCode ?? '',
      item.typeCode,
      item.reason ?? '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedStudentId) return;
    await onCreateRequest({
      studentId: resolvedStudentId,
      typeCode,
      reason: reason.trim(),
    });
    setReason('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#EDF7EE] border border-[#2E7D32]/25 p-3.5 flex items-start gap-3 text-xs text-slate-700">
        <InfoIcon className="w-4 h-4 text-[#2E7D32] mt-0.5 shrink-0" />
        <p>
          {bi(
            'Maker-checker policy is strictly enforced server-side: the staff member who submits a certificate request cannot approve their own request.',
            'মেকার-চেকার নীতি অনুসারে, যিনি সার্টিফিকেটের আবেদন তৈরি করেন তিনি নিজেই সেটি অনুমোদন করতে পারবেন না।',
          )}
        </p>
      </div>

      {/* Create Certificate Request */}
      <Can permission="certificate.request">
        <form onSubmit={(e) => void handleSubmit(e)} className={`${CARD_CLASS} p-5 space-y-4`}>
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Create New Certificate Request', 'নতুন সার্টিফিকেট আবেদন তৈরি করুন')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
              </label>
              <select
                required
                value={resolvedStudentId}
                onChange={(e) => setStudentId(e.target.value)}
                className={INPUT_CLASS}
              >
                {students.length === 0 ? (
                  <option value="">{bi('No students found', 'কোনো শিক্ষার্থী নেই')}</option>
                ) : (
                  students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameEn || s.nameBn} {s.studentCode ? `(${s.studentCode})` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Certificate Type *', 'সার্টিফিকেটের ধরন *')}
              </label>
              <select
                value={typeCode}
                onChange={(e) => setTypeCode(e.target.value as CertificateTypeCode)}
                className={INPUT_CLASS}
              >
                {CERTIFICATE_TYPE_LABELS.map((item) => (
                  <option key={item.code} value={item.code}>
                    {bi(item.en, item.bn)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Reason / Purpose (Optional)', 'কারণ / উদ্দেশ্য (ঐচ্ছিক)')}
              </label>
              <input
                type="text"
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={bi('e.g. Higher studies admission', 'যেমন: কলেজ ভর্তির জন্য')}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || !resolvedStudentId}
              className={PRIMARY_BTN_CLASS}
            >
              {submitting
                ? bi('Submitting...', 'জমা হচ্ছে...')
                : bi('+ Submit Request', '+ আবেদন জমা দিন')}
            </button>
          </div>
        </form>
      </Can>

      {/* Queue Table */}
      <div className={`${CARD_CLASS} p-5 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Request & Approval Queue', 'আবেদন ও অনুমোদন তালিকা')} ({filteredQueue.length})
          </h2>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={bi('Filter by student or type...', 'শিক্ষার্থী বা ধরন খুঁজুন...')}
            className={`${INPUT_CLASS} sm:max-w-xs`}
          />
        </div>

        {loading ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {bi('Loading certificate queue...', 'সার্টিফিকেট তালিকা লোড হচ্ছে...')}
          </p>
        ) : filteredQueue.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center border border-slate-200 bg-slate-50">
            {bi('No pending certificate requests in queue.', 'কোনো অপেক্ষমাণ আবেদন নেই।')}
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-200">
            <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Student', 'শিক্ষার্থী')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Type', 'ধরন')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Reason', 'কারণ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Requested At', 'আবেদনের সময়')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Status', 'অবস্থা')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">
                    {bi('Actions', 'অ্যাকশন')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredQueue.map((c) => {
                  const isOwnRequest = Boolean(
                    currentUserId && c.requestedById && c.requestedById === currentUserId,
                  );
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {c.student?.nameEn || c.student?.nameBn || c.studentId}
                        {c.student?.studentCode && (
                          <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                            ({c.student.studentCode})
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-700">{c.typeCode}</td>
                      <td className="py-2.5 px-3 text-slate-600">{c.reason || '—'}</td>
                      <td className="py-2.5 px-3 text-xs text-slate-500">
                        {formatDhakaDateTime(c.createdAt)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 text-[11px] font-bold border rounded-none ${
                            c.status === 'APPROVED'
                              ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/25'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {['REQUESTED', 'PENDING', 'REVIEWED'].includes(c.status) && (
                            <Can permission="certificate.approve">
                              <button
                                type="button"
                                disabled={busyId === c.id || isOwnRequest}
                                title={
                                  isOwnRequest
                                    ? bi(
                                        'Maker-checker: You cannot approve your own request',
                                        'মেকার-চেকার: নিজের আবেদন অনুমোদন করা যাবে না',
                                      )
                                    : undefined
                                }
                                onClick={() => void onApprove(c.id)}
                                className={OUTLINE_BTN_CLASS}
                              >
                                <CheckIcon className="w-3.5 h-3.5" />
                                {busyId === c.id
                                  ? bi('Approving...', 'অনুমোদন হচ্ছে...')
                                  : bi('Approve', 'অনুমোদন')}
                              </button>
                            </Can>
                          )}

                          {c.status === 'APPROVED' && (
                            <Can permission="certificate.issue">
                              <button
                                type="button"
                                disabled={busyId === c.id}
                                onClick={() => void onIssue(c.id)}
                                className={PRIMARY_BTN_CLASS}
                              >
                                {busyId === c.id
                                  ? bi('Issuing...', 'ইস্যু হচ্ছে...')
                                  : bi('Issue & Print', 'ইস্যু করুন')}
                              </button>
                            </Can>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
