'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { ApiClientError, apiClient } from '@/lib/api-client';

interface FormFillupWindowItem {
  id: string;
  title: string;
  examType: string;
  startDate: string;
  endDate: string;
  regularFeePoisha: string | number;
  lateFeePoisha?: string | number;
  minAttendancePercentage: number | string;
  requireDuesCleared: boolean;
  isPublished: boolean;
}

interface SubjectOption {
  code: string;
  nameEn?: string;
  nameBn?: string;
}

interface SubjectCombinationItem {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string;
  stream?: string;
  compulsorySubjects?: SubjectOption[];
  electiveSubjects?: SubjectOption[];
  fourthSubjectOptions?: SubjectOption[];
  requiresFourthSubject?: boolean;
}

interface EligibilityResponse {
  isEligible: boolean;
  reasons: string[];
  attendancePercentage: number | null;
  duesCleared: boolean;
  priorResultsSatisfied: boolean;
}

interface AdmitCardRecord {
  id: string;
  admitCardNumber: string;
  examCenterName?: string | null;
  examCenterCode?: string | null;
  rollNumber?: string | null;
  status?: string;
}

interface ExamFormFillupRecord {
  id: string;
  windowId: string;
  combinationId?: string | null;
  status: string;
  paymentStatus: string;
  paymentReference?: string | null;
  feeAmountPoisha: string | number;
  admitCard?: AdmitCardRecord | null;
}

function parseSubjects(raw: unknown): SubjectOption[] {
  if (!Array.isArray(raw)) return [];
  const result: SubjectOption[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      result.push({ code: item, nameEn: item, nameBn: item });
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      const code = String(obj.code || obj.subjectCode || '');
      if (!code) continue;
      const option: SubjectOption = { code };
      if (typeof obj.nameEn === 'string') option.nameEn = obj.nameEn;
      if (typeof obj.nameBn === 'string') option.nameBn = obj.nameBn;
      result.push(option);
    }
  }
  return result;
}

export interface PortalFormFillupPageProps {
  initialAttendance?: number;
  initialHasDues?: boolean;
}

export default function PortalFormFillupPage(_props?: PortalFormFillupPageProps) {
  const { user } = useAuth();
  const { activeChild, isLoading: childLoading } = usePortalChild();
  const studentId = activeChild?.id || user?.id || '';

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [windows, setWindows] = useState<FormFillupWindowItem[]>([]);
  const [selectedWindowId, setSelectedWindowId] = useState<string>('');
  const [combinations, setCombinations] = useState<SubjectCombinationItem[]>([]);
  const [selectedCombinationId, setSelectedCombinationId] = useState<string>('');

  const [eligibility, setEligibility] = useState<EligibilityResponse | null>(null);
  const [existingForm, setExistingForm] = useState<ExamFormFillupRecord | null>(null);

  const [selectedMainElective, setSelectedMainElective] = useState<string>('');
  const [selectedFourthSubject, setSelectedFourthSubject] = useState<string>('');
  const [paymentReference, setPaymentReference] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [paying, setPaying] = useState<boolean>(false);

  const loadInitialData = useCallback(async () => {
    if (childLoading) return;
    setLoading(true);
    setError(null);

    try {
      const [windowsRes, combinationsRes] = await Promise.all([
        apiClient.get<FormFillupWindowItem[] | { data?: FormFillupWindowItem[] }>(
          '/api/v1/form-fillup/windows',
        ),
        apiClient
          .get<SubjectCombinationItem[] | { data?: SubjectCombinationItem[] }>(
            '/api/v1/form-fillup/combinations',
          )
          .catch(() => []),
      ]);

      const windowList = Array.isArray(windowsRes)
        ? windowsRes
        : Array.isArray(windowsRes?.data)
          ? windowsRes.data
          : [];
      const combinationList = Array.isArray(combinationsRes)
        ? combinationsRes
        : Array.isArray(combinationsRes?.data)
          ? combinationsRes.data
          : [];

      const publishedWindows = windowList.filter((w) => w.isPublished);
      const effectiveWindows = publishedWindows.length > 0 ? publishedWindows : windowList;

      setWindows(effectiveWindows);
      setCombinations(combinationList);

      setSelectedWindowId((prev) =>
        effectiveWindows.some((w) => w.id === prev) ? prev : (effectiveWindows[0]?.id ?? ''),
      );
      setSelectedCombinationId((prev) =>
        combinationList.some((c) => c.id === prev) ? prev : (combinationList[0]?.id ?? ''),
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : 'ফরম ফিলাপের তথ্য লোড করা যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।',
      );
      setWindows([]);
      setCombinations([]);
    } finally {
      setLoading(false);
    }
  }, [childLoading]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const loadStudentWindowState = useCallback(async () => {
    if (!studentId || !selectedWindowId) {
      setEligibility(null);
      setExistingForm(null);
      return;
    }

    try {
      const [eligRes, formsRes] = await Promise.all([
        apiClient
          .get<EligibilityResponse>(
            `/api/v1/form-fillup/eligibility?studentId=${encodeURIComponent(studentId)}&windowId=${encodeURIComponent(selectedWindowId)}`,
          )
          .catch(() => null),
        apiClient
          .get<ExamFormFillupRecord[] | { data?: ExamFormFillupRecord[] }>(
            `/api/v1/form-fillup/forms?windowId=${encodeURIComponent(selectedWindowId)}&studentId=${encodeURIComponent(studentId)}`,
          )
          .catch(() => []),
      ]);

      setEligibility(eligRes);
      const formList = Array.isArray(formsRes)
        ? formsRes
        : Array.isArray(formsRes?.data)
          ? formsRes.data
          : [];
      const currentForm = formList[0] || null;
      setExistingForm(currentForm);
      if (currentForm?.combinationId) {
        setSelectedCombinationId(currentForm.combinationId);
      }
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.userMessage : 'যোগ্যতা ও আবেদনের তথ্য যাচাই করা যায়নি।',
      );
    }
  }, [selectedWindowId, studentId]);

  useEffect(() => {
    void loadStudentWindowState();
  }, [loadStudentWindowState]);

  const selectedWindow = windows.find((w) => w.id === selectedWindowId) || null;
  const selectedCombination = combinations.find((c) => c.id === selectedCombinationId) || null;

  const compulsorySubjects = parseSubjects(selectedCombination?.compulsorySubjects);
  const electiveOptions = parseSubjects(selectedCombination?.electiveSubjects);
  const fourthSubjectOptions = parseSubjects(selectedCombination?.fourthSubjectOptions);

  useEffect(() => {
    if (
      electiveOptions.length > 0 &&
      !electiveOptions.some((o) => o.code === selectedMainElective)
    ) {
      setSelectedMainElective(electiveOptions[0]?.code ?? '');
    }
    if (
      fourthSubjectOptions.length > 0 &&
      !fourthSubjectOptions.some((o) => o.code === selectedFourthSubject)
    ) {
      setSelectedFourthSubject(fourthSubjectOptions[0]?.code ?? '');
    }
  }, [electiveOptions, fourthSubjectOptions, selectedMainElective, selectedFourthSubject]);

  const isEligible = eligibility?.isEligible ?? false;
  const attendancePercentage = eligibility?.attendancePercentage ?? null;
  const minAttendanceRequired = Number(selectedWindow?.minAttendancePercentage ?? 75);
  const hasDues = eligibility ? !eligibility.duesCleared : false;

  const feePoisha = Number(existingForm?.feeAmountPoisha ?? selectedWindow?.regularFeePoisha ?? 0);
  const regularFeeTaka = feePoisha / 100;

  const formSubmitted = Boolean(
    existingForm && ['SUBMITTED', 'APPROVED', 'PAID', 'ADMIT_ISSUED'].includes(existingForm.status),
  );
  const isPaid = Boolean(
    existingForm &&
    (existingForm.paymentStatus === 'PAID' ||
      existingForm.status === 'PAID' ||
      existingForm.status === 'ADMIT_ISSUED'),
  );
  const admitCard = existingForm?.admitCard || null;

  const handleSubmitForm = async () => {
    setActionError(null);
    setActionSuccess(null);

    if (!studentId || !selectedWindowId) {
      setActionError('শিক্ষার্থী বা পরীক্ষার সেশন পাওয়া যায়নি।');
      return;
    }

    if (!isEligible) {
      setActionError('যোগ্যতার শর্ত পূরণ না হওয়ায় ফরম ফিলাপ সম্ভব নয়।');
      return;
    }

    setSubmitting(true);
    try {
      let studentSubjectChoiceId: string | undefined;

      if (selectedCombinationId && (selectedMainElective || selectedFourthSubject)) {
        const choiceRes = await apiClient.post<{ id?: string }>('/api/v1/form-fillup/choices', {
          studentId,
          combinationId: selectedCombinationId,
          selectedElectiveCodes: selectedMainElective ? [selectedMainElective] : [],
          ...(selectedFourthSubject ? { fourthSubjectCode: selectedFourthSubject } : {}),
        });
        studentSubjectChoiceId = choiceRes?.id;
      }

      await apiClient.post('/api/v1/form-fillup/forms', {
        studentId,
        windowId: selectedWindowId,
        ...(selectedCombinationId ? { combinationId: selectedCombinationId } : {}),
        ...(studentSubjectChoiceId ? { studentSubjectChoiceId } : {}),
      });

      setActionSuccess('ফরম ফিলাপ আবেদন সফলভাবে জমা দেওয়া হয়েছে।');
      await loadStudentWindowState();
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.userMessage : 'ফরম ফিলাপ আবেদন জমা দেওয়া যায়নি।',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);

    if (!existingForm?.id) return;
    const trimmedRef = paymentReference.trim();
    if (!trimmedRef) {
      setActionError('অনুগ্রহ করে পেমেন্ট ট্রানজেকশন রেফারেন্স নম্বর প্রদান করুন।');
      return;
    }

    setPaying(true);
    try {
      await apiClient.post(`/api/v1/form-fillup/forms/${encodeURIComponent(existingForm.id)}/pay`, {
        paymentReference: trimmedRef,
      });
      setPaymentReference('');
      setActionSuccess('ফি পরিশোধের তথ্য সফলভাবে সংরক্ষণ করা হয়েছে।');
      await loadStudentWindowState();
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.userMessage : 'ফি পরিশোধ সংরক্ষণ করা যায়নি।',
      );
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Title */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">
            বোর্ড ও চূড়ান্ত পরীক্ষা ফরম ফিলাপ (Exam Form Fill-Up)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            শিক্ষার্থী:{' '}
            <span className="font-semibold">{activeChild?.nameBn || user?.name || 'শিক্ষার্থী'}</span>
            {selectedWindow && (
              <>
                {' '}
                | পরীক্ষা: <span className="font-semibold">{selectedWindow.title}</span>
              </>
            )}
          </p>
        </div>

        {windows.length > 1 && (
          <select
            value={selectedWindowId}
            onChange={(e) => setSelectedWindowId(e.target.value)}
            className="text-xs p-2 border border-slate-300 rounded-lg bg-white"
          >
            {windows.map((w) => (
              <option key={w.id} value={w.id}>
                {w.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl text-xs flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadInitialData()}
            className="px-3 py-1.5 bg-white border border-rose-300 text-rose-700 font-semibold rounded-lg hover:bg-rose-100 whitespace-nowrap"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      )}

      {loading || childLoading ? (
        <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
          ফরম ফিলাপের তথ্য লোড হচ্ছে...
        </div>
      ) : !selectedWindow ? (
        <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-400 text-sm">
          বর্তমানে কোনো সক্রিয় ফরম ফিলাপ সেশন উন্মুক্ত নেই।
        </div>
      ) : (
        <>
          {/* Eligibility Banner */}
          {eligibility && (
            <div
              className={`p-4 rounded-xl border ${
                isEligible
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                <span>{isEligible ? '✓' : '⚠️'}</span>
                <span>
                  {isEligible
                    ? 'ফরম ফিলাপের যোগ্যতা যাচাই সম্পন্ন (Eligible)'
                    : 'ফরম ফিলাপের অযোগ্যতা নোটিশ (Not Eligible)'}
                </span>
              </div>
              <div className="mt-2 text-xs space-y-1">
                {attendancePercentage !== null && (
                  <p>
                    • ক্লাসে উপস্থিতি: <span className="font-bold">{attendancePercentage}%</span>{' '}
                    {attendancePercentage >= minAttendanceRequired ? (
                      <span className="text-emerald-700">
                        (শর্ত পূরণ হয়েছে - ন্যূনতম {minAttendanceRequired}%)
                      </span>
                    ) : (
                      <span className="text-rose-700 font-bold">
                        (শর্ত অপূর্ণ - ন্যূনতম {minAttendanceRequired}% উপস্থিতি আবশ্যক)
                      </span>
                    )}
                  </p>
                )}
                <p>
                  • প্রাতিষ্ঠানিক ফি ও বকেয়া স্ট্যাটাস:{' '}
                  {!hasDues ? (
                    <span className="text-emerald-700 font-semibold">কোনো বকেয়া নেই (Cleared)</span>
                  ) : (
                    <span className="text-rose-700 font-bold">
                      বকেয়া রয়েছে (ফি পরিশোধ সাপেক্ষে ফরম ফিলাপ উন্মুক্ত হবে)
                    </span>
                  )}
                </p>
                {eligibility.reasons.map((reason, idx) => (
                  <p key={idx} className="text-rose-700">
                    • {reason}
                  </p>
                ))}
              </div>
            </div>
          )}

          {actionSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-medium">
              ✓ {actionSuccess}
            </div>
          )}

          {actionError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl font-medium">
              {actionError}
            </div>
          )}

          {/* Main Form Fillup Card */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-5">
            <h2 className="text-sm font-bold text-slate-800 border-b pb-2">
              বিষয় নির্বাচন ও ৪র্থ বিষয় নির্ধারণ (Subject Selection)
            </h2>

            {combinations.length === 0 ? (
              <p className="text-xs text-slate-500">
                কোনো বিষয় কম্বিনেশন কনফিগার করা হয়নি। সরাসরি আবেদন জমা দিতে পারবেন।
              </p>
            ) : (
              <div className="space-y-4">
                {combinations.length > 1 && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      বিভাগ / কম্বিনেশন (Subject Combination)
                    </label>
                    <select
                      disabled={formSubmitted}
                      value={selectedCombinationId}
                      onChange={(e) => setSelectedCombinationId(e.target.value)}
                      className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500"
                    >
                      {combinations.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nameBn || c.nameEn} ({c.code})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {compulsorySubjects.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      আবশ্যিক বিষয়সমূহ (Compulsory Subjects)
                    </label>
                    <div className="p-3 bg-slate-50 border rounded-lg text-xs text-slate-600 flex flex-wrap gap-2">
                      {compulsorySubjects.map((s) => (
                        <span
                          key={s.code}
                          className="bg-white border border-slate-200 px-2 py-1 rounded"
                        >
                          {s.nameBn || s.nameEn || s.code} ({s.code})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {(electiveOptions.length > 0 || fourthSubjectOptions.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {electiveOptions.length > 0 && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          প্রধান নৈর্বাচনিক বিষয় (Main Elective) *
                        </label>
                        <select
                          disabled={formSubmitted}
                          value={selectedMainElective}
                          onChange={(e) => setSelectedMainElective(e.target.value)}
                          className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500"
                        >
                          {electiveOptions.map((opt) => (
                            <option key={opt.code} value={opt.code}>
                              {opt.nameBn || opt.nameEn || opt.code} ({opt.code})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {fourthSubjectOptions.length > 0 && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          ৪র্থ (ঐচ্ছিক) বিষয় (4th Optional Subject) *
                        </label>
                        <select
                          disabled={formSubmitted}
                          value={selectedFourthSubject}
                          onChange={(e) => setSelectedFourthSubject(e.target.value)}
                          className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500"
                        >
                          {fourthSubjectOptions.map((opt) => (
                            <option key={opt.code} value={opt.code}>
                              {opt.nameBn || opt.nameEn || opt.code} ({opt.code})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Fee & Payment Section */}
            <div className="border-t pt-4 space-y-3">
              <div className="flex justify-between items-center text-sm font-semibold">
                <span>নির্ধারিত বোর্ড ও কেন্দ্র ফি:</span>
                <span className="text-base font-bold text-slate-800">
                  ৳{regularFeeTaka.toLocaleString('bn-BD')}
                </span>
              </div>

              {!formSubmitted ? (
                <button
                  type="button"
                  onClick={() => void handleSubmitForm()}
                  disabled={!isEligible || submitting}
                  className={`w-full py-2.5 rounded-lg text-xs font-bold transition-all shadow-sm ${
                    isEligible
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {submitting
                    ? 'আবেদন জমা হচ্ছে...'
                    : isEligible
                      ? 'ফরম ফিলাপ আবেদন জমা দিন'
                      : 'শর্ত অপূর্ণ থাকায় ফরম ফিলাপ বন্ধ'}
                </button>
              ) : !isPaid ? (
                <form
                  onSubmit={(e) => void handleRecordPayment(e)}
                  className="p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-3"
                >
                  <div className="text-xs text-amber-900 font-bold">
                    ✓ আপনার আবেদন জমা হয়েছে (স্ট্যাটাস: {existingForm?.status})। ফি পরিশোধের রেফারেন্স
                    দিয়ে নিশ্চিত করুন।
                  </div>
                  <input
                    type="text"
                    required
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="পেমেন্ট ট্রানজেকশন রেফারেন্স (TrxID) লিখুন..."
                    className="w-full px-3 py-2 text-xs bg-white border border-amber-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={paying}
                    className="w-full py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 shadow-sm disabled:opacity-50"
                  >
                    {paying
                      ? 'পেমেন্ট যাচাই হচ্ছে...'
                      : `ফি পরিশোধ নিশ্চিত করুন (৳${regularFeeTaka.toLocaleString('bn-BD')})`}
                  </button>
                </form>
              ) : (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs font-semibold flex items-center justify-between">
                  <span>✓ ফি সফলভাবে পরিশোধিত হয়েছে</span>
                  {existingForm?.paymentReference && (
                    <span className="text-[11px] bg-emerald-100 px-2 py-0.5 rounded font-mono">
                      TrxID: {existingForm.paymentReference}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Admit Card Download Section */}
          {admitCard && (
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b pb-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-800">
                    প্রবেশপত্র প্রস্তুত হয়েছে (Admit Card Ready)
                  </h2>
                  <p className="text-xs text-slate-500">
                    প্রবেশপত্র নং:{' '}
                    <span className="font-mono font-bold text-emerald-700">
                      {admitCard.admitCardNumber}
                    </span>
                  </p>
                </div>
                <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-1 rounded">
                  ইস্যুকৃত
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  {admitCard.examCenterName && (
                    <p className="font-semibold text-slate-700">
                      পরীক্ষা কেন্দ্র: {admitCard.examCenterName}
                    </p>
                  )}
                  {(admitCard.examCenterCode || admitCard.rollNumber) && (
                    <p className="text-slate-500">
                      {admitCard.examCenterCode ? `কেন্দ্র কোড: ${admitCard.examCenterCode}` : ''}
                      {admitCard.examCenterCode && admitCard.rollNumber ? ' | ' : ''}
                      {admitCard.rollNumber ? `রোল: ${admitCard.rollNumber}` : ''}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400">
                    * পরীক্ষার হলে মূল রঙিন প্রবেশপত্র সঙ্গে আনা বাধ্যতামূলক।
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={`/api/v1/form-fillup/admit-cards/${encodeURIComponent(admitCard.id)}/pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 shadow-sm whitespace-nowrap"
                  >
                    📥 প্রবেশপত্র ডাউনলোড (PDF)
                  </a>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
