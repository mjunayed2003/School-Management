'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Button, Input, Select } from '@/components/ui/index';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface StudentOption {
  id: string;
  studentCode?: string;
  nameEn?: string;
  nameBn?: string;
}

interface AuthorizedPickupPerson {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  isBlocked?: boolean;
  blockReason?: string | null;
}

interface VerifyResponse {
  success?: boolean;
  status?: string;
  allowed?: boolean;
  message?: string;
  personName?: string;
}

function unwrapArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
}

export default function KgGatePickupPage() {
  const { bi } = useDashboardI18n();
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [authorizedList, setAuthorizedList] = useState<AuthorizedPickupPerson[]>([]);
  const [otpCode, setOtpCode] = useState('');
  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    try {
      const res = await apiClient.get<unknown>('/api/v1/students?limit=100');
      const list = unwrapArray<StudentOption>(res);
      setStudents(list);
      if (list.length > 0) {
        setSelectedStudentId((prev) => prev || list[0]!.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load students');
    }
  }, []);

  const loadAuthorized = useCallback(async (stuId: string) => {
    if (!stuId) return;
    setError(null);
    try {
      const res = await apiClient.get<unknown>(
        `/api/v1/kg/pickup/authorized/students/${encodeURIComponent(stuId)}`,
      );
      setAuthorizedList(unwrapArray<AuthorizedPickupPerson>(res));
    } catch (err) {
      setAuthorizedList([]);
      setError(err instanceof Error ? err.message : 'Failed to load authorized pickup list');
    }
  }, []);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    if (selectedStudentId) {
      void loadAuthorized(selectedStudentId);
    }
  }, [selectedStudentId, loadAuthorized]);

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId || !otpCode.trim()) return;
    setSubmitting(true);
    setError(null);
    setVerifyResult(null);
    try {
      const res = await apiClient.post<VerifyResponse>('/api/v1/kg/pickup/verify', {
        studentId: selectedStudentId,
        method: 'ONE_TIME_CODE',
        code: otpCode.trim(),
      });
      setVerifyResult(res);
      setOtpCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pickup OTP verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyAuthorizedPerson = async (person: AuthorizedPickupPerson) => {
    if (!selectedStudentId) return;
    setSubmitting(true);
    setError(null);
    setVerifyResult(null);
    try {
      const res = await apiClient.post<VerifyResponse>('/api/v1/kg/pickup/verify', {
        studentId: selectedStudentId,
        method: 'AUTHORIZED_LIST_PHOTO',
        pickupPersonId: person.id,
        pickupPersonName: person.name,
        pickupPersonPhone: person.phone,
      });
      setVerifyResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pickup verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link href="/dashboard/kg" className="hover:text-slate-700">
            {bi('KG Dashboard', 'কেজি ড্যাশবোর্ড')}
          </Link>
          <span>/</span>
          <span className="font-semibold text-slate-800">
            {bi('Gate Pickup Verification Station', 'গেইট পিকআপ ভেরিফিকেশন স্টেশন')}
          </span>
        </div>
        <h1 className="text-xl font-bold text-slate-900 mt-1">
          {bi('Live Gate Pickup Verification', 'লাইভ গেইট পিকআপ ভেরিফিকেশন')}
        </h1>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
          ⚠️ {error}
        </div>
      )}

      {verifyResult &&
        (() => {
          const isDenied =
            verifyResult.allowed === false ||
            verifyResult.success === false ||
            verifyResult.status === 'BLOCKED_REFUSED' ||
            verifyResult.status === 'FAILED_UNAUTHORIZED';
          return isDenied ? (
            <div
              role="alert"
              className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-sm font-semibold"
            >
              🚫{' '}
              {verifyResult.message ||
                bi(
                  'Pickup denied. Do not release the student.',
                  'পিকআপ অনুমোদিত নয়। শিক্ষার্থীকে হস্তান্তর করবেন না।',
                )}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
              ✅{' '}
              {verifyResult.message ||
                bi('Pickup verified and logged.', 'পিকআপ যাচাই ও লগ সম্পন্ন হয়েছে।')}
            </div>
          );
        })()}

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
        <Select
          label={bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
          value={selectedStudentId}
          onChange={(e) => setSelectedStudentId(e.target.value)}
          options={[
            { label: bi('-- Select Student --', '-- শিক্ষার্থী নির্বাচন করুন --'), value: '' },
            ...students.map((s) => ({
              value: s.id,
              label: `${s.nameBn || s.nameEn || 'Student'}${s.studentCode ? ` (${s.studentCode})` : ''}`,
            })),
          ]}
        />

        <form
          onSubmit={(e) => void handleVerifyOtp(e)}
          className="flex flex-col sm:flex-row gap-3 sm:items-end"
        >
          <div className="flex-1">
            <Input
              label={bi('One-Time Pickup OTP Code', 'ওয়ান-টাইম পিকআপ ওটিপি কোড')}
              placeholder={bi('Enter 6-digit OTP from guardian', 'অভিভাবকের ৬-সংখ্যার ওটিপি লিখুন')}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              required
            />
          </div>
          <Button type="submit" variant="primary" disabled={submitting || !selectedStudentId}>
            {submitting ? bi('Verifying...', 'যাচাই হচ্ছে...') : bi('Verify OTP', 'ওটিপি যাচাই করুন')}
          </Button>
        </form>

        <div className="space-y-3 pt-2 border-t border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900">
            {bi('Authorized Pickup Persons', 'অনুমোদিত পিকআপ ব্যক্তিবর্গ')}
          </h2>
          {authorizedList.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bi(
                'No authorized pickup persons registered for this student yet.',
                'এই শিক্ষার্থীর জন্য এখনো কোনো অনুমোদিত পিকআপ ব্যক্তি নিবন্ধিত নেই।',
              )}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {authorizedList.map((p) => (
                <div
                  key={p.id}
                  className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
                    p.isBlocked ? 'bg-rose-50 border-rose-300' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div>
                    <p className="font-bold text-sm text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-600">
                      {p.relationship} · {p.phone}
                    </p>
                    {p.isBlocked && (
                      <p className="text-xs font-bold text-rose-700 mt-1">
                        🚫 {bi('BLOCKED:', 'নিষিদ্ধ:')} {p.blockReason || 'Handover forbidden'}
                      </p>
                    )}
                  </div>
                  {!p.isBlocked && (
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={submitting}
                      onClick={() => void handleVerifyAuthorizedPerson(p)}
                    >
                      {bi('Verify & Release', 'যাচাই ও হস্তান্তর')}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
