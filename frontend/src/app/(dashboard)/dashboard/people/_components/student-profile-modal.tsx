'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Can } from '@/components/auth/can';
import { LockIcon } from '@/components/ui/icons';
import { Button, Input, Select, Modal, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type { AcademicLevel, AcademicSection, RawStudentApi, StudentItem } from './types';

interface StudentProfileModalProps {
  student: StudentItem | null;
  cachedDetail?: StudentItem | undefined;
  levels: AcademicLevel[];
  sections: AcademicSection[];
  canEditStudent: boolean;
  isTeacher?: boolean;
  onClose: () => void;
  onDetailLoaded?: (detail: StudentItem) => void;
  onStudentUpdated: (updated: StudentItem, message: string) => void;
  onError: (message: string, requestId?: string | null) => void;
}

export function StudentProfileModal({
  student,
  cachedDetail,
  levels,
  sections,
  canEditStudent,
  isTeacher = false,
  onClose,
  onDetailLoaded,
  onStudentUpdated,
  onError,
}: StudentProfileModalProps) {
  const { locale, bi } = useDashboardI18n();
  const pickName = useCallback(
    (en?: string | null, bn?: string | null, fallback = '') =>
      locale === 'bn' ? bn || en || fallback : en || bn || fallback,
    [locale],
  );

  const [detailStudent, setDetailStudent] = useState<StudentItem | null>(student);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [revealedPii, setRevealedPii] = useState<Record<string, string>>({});
  const [showRevealConfirm, setShowRevealConfirm] = useState(false);
  const [piiFieldToReveal, setPiiFieldToReveal] = useState<'phone' | 'nidOrBirth' | null>(null);
  const [isRevealing, setIsRevealing] = useState(false);

  const [editForm, setEditForm] = useState({
    nameBn: '',
    nameEn: '',
    nameAr: '',
    fatherName: '',
    motherName: '',
    guardianPhone: '',
    dateOfBirth: '',
    gender: 'MALE',
    religion: '',
    bloodGroup: '',
    status: 'ACTIVE',
    currentLevelId: '',
    currentSectionId: '',
    currentRollNumber: '',
    previousInstitution: '',
    presentAddress: '',
    permanentAddress: '',
    birthRegNo: '',
  });

  const populateForm = useCallback((item: StudentItem) => {
    const addr = item.address ?? {};
    const presentAddr =
      typeof addr.present === 'string'
        ? addr.present
        : typeof addr.address === 'string'
          ? addr.address
          : '';
    const permanentAddr = typeof addr.permanent === 'string' ? addr.permanent : '';
    const isMaskedPhone = (item.phoneMasked || '').includes('*');
    const isMaskedBirth = (item.nidOrBirthMasked || '').includes('*');

    setEditForm({
      nameBn: item.nameBn || '',
      nameEn: item.nameEn || '',
      nameAr: item.nameAr || '',
      fatherName:
        item.fatherName || (typeof addr.fatherName === 'string' ? addr.fatherName : '') || '',
      motherName:
        item.motherName || (typeof addr.motherName === 'string' ? addr.motherName : '') || '',
      guardianPhone: isMaskedPhone ? '' : item.phoneMasked || '',
      dateOfBirth: item.dateOfBirth ? item.dateOfBirth.slice(0, 10) : '',
      gender: item.gender || 'MALE',
      religion: item.religion || '',
      bloodGroup: item.bloodGroup || '',
      status: item.status || 'ACTIVE',
      currentLevelId: item.levelId || '',
      currentSectionId: item.sectionId || '',
      currentRollNumber: item.roll && item.roll !== '-' ? String(item.roll) : '',
      previousInstitution: item.previousInstitution || '',
      presentAddress: presentAddr,
      permanentAddress: permanentAddr,
      birthRegNo: isMaskedBirth ? '' : item.nidOrBirthMasked || '',
    });
  }, []);

  const mergeDetail = useCallback(
    (base: StudentItem, detail: RawStudentApi): StudentItem => {
      const matchedLevel = levels.find((l) => l.id === detail.currentLevelId);
      const matchedSection = sections.find((sec) => sec.id === detail.currentSectionId);
      const primaryGuardian = detail.guardians?.[0];
      return {
        ...base,
        studentId: detail.studentCode || base.studentId,
        nameBn: detail.nameBn,
        nameEn: detail.nameEn,
        nameAr: detail.nameAr ?? null,
        fatherName: detail.fatherName ?? null,
        motherName: detail.motherName ?? null,
        dateOfBirth: detail.dateOfBirth,
        gender: detail.gender,
        religion: detail.religion ?? null,
        bloodGroup: detail.bloodGroup ?? null,
        status: detail.status || 'ACTIVE',
        previousInstitution: detail.previousInstitution ?? null,
        address: detail.address ?? null,
        createdAt: detail.createdAt,
        updatedAt: detail.updatedAt,
        levelId: detail.currentLevelId ?? null,
        sectionId: detail.currentSectionId ?? null,
        level: matchedLevel?.name || matchedLevel?.nameBn || base.level,
        levelBn: matchedLevel?.nameBn || matchedLevel?.name || base.levelBn,
        section: matchedSection?.name || base.section,
        sectionBn: matchedSection?.name || base.sectionBn,
        roll: detail.currentRollNumber || '-',
        phoneMasked: primaryGuardian?.phone || base.phoneMasked,
        phoneMaskedBn: primaryGuardian?.phone || base.phoneMaskedBn,
        nidOrBirthMasked: detail.birthRegNo || base.nidOrBirthMasked,
        nidOrBirthMaskedBn: detail.birthRegNo || base.nidOrBirthMaskedBn,
        guardianName: primaryGuardian?.nameEn || primaryGuardian?.nameBn || base.guardianName,
        guardianNameBn: primaryGuardian?.nameBn || primaryGuardian?.nameEn || base.guardianNameBn,
        guardians: detail.guardians ?? base.guardians ?? [],
        guideTeacherName:
          matchedSection?.classTeacher?.nameEn ||
          matchedSection?.classTeacher?.nameBn ||
          base.guideTeacherName,
        guideTeacherNameBn:
          matchedSection?.classTeacher?.nameBn ||
          matchedSection?.classTeacher?.nameEn ||
          base.guideTeacherNameBn,
      };
    },
    [levels, sections],
  );

  const mergeDetailRef = useRef(mergeDetail);
  mergeDetailRef.current = mergeDetail;
  const studentRef = useRef(student);
  studentRef.current = student;
  const cachedDetailRef = useRef(cachedDetail);
  cachedDetailRef.current = cachedDetail;
  const onDetailLoadedRef = useRef(onDetailLoaded);
  onDetailLoadedRef.current = onDetailLoaded;
  const studentId = student?.id ?? null;

  // Fetch full live student record only when not already cached for this student
  useEffect(() => {
    const current = studentRef.current;
    if (!studentId || !current) {
      setDetailStudent(null);
      setIsEditing(false);
      setEditError(null);
      setRevealedPii({});
      return;
    }

    const cached = cachedDetailRef.current;
    if (cached && cached.id === studentId) {
      setDetailStudent(cached);
      setRevealedPii({});
      setIsEditing(false);
      setEditError(null);
      populateForm(cached);
      setIsLoadingDetail(false);
      return;
    }

    let cancelled = false;
    setDetailStudent(current);
    setRevealedPii({});
    setIsEditing(false);
    setEditError(null);
    populateForm(current);

    async function fetchDetail(target: StudentItem) {
      setIsLoadingDetail(true);
      try {
        const detail = await apiClient.get<RawStudentApi>(`/api/students/${target.id}`);
        if (!cancelled && detail && detail.id) {
          const enriched = mergeDetailRef.current(target, detail);
          setDetailStudent(enriched);
          populateForm(enriched);
          onDetailLoadedRef.current?.(enriched);
        }
      } catch {
        // Keep the already-loaded list summary if detail request fails
      } finally {
        if (!cancelled) setIsLoadingDetail(false);
      }
    }

    void fetchDetail(current);
    return () => {
      cancelled = true;
    };
  }, [studentId, populateForm]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailStudent) return;
    setIsSaving(true);
    setEditError(null);

    try {
      const payload: Record<string, unknown> = {
        nameEn: editForm.nameEn.trim(),
        nameBn: editForm.nameBn.trim(),
        nameAr: editForm.nameAr.trim() ? editForm.nameAr.trim() : null,
        fatherName: editForm.fatherName.trim() ? editForm.fatherName.trim() : null,
        motherName: editForm.motherName.trim() ? editForm.motherName.trim() : null,
        gender: editForm.gender,
        religion: editForm.religion ? editForm.religion : null,
        bloodGroup: editForm.bloodGroup ? editForm.bloodGroup : null,
        status: editForm.status,
        previousInstitution: editForm.previousInstitution.trim()
          ? editForm.previousInstitution.trim()
          : null,
        currentLevelId: editForm.currentLevelId || null,
        currentSectionId: editForm.currentSectionId || null,
        currentRollNumber: editForm.currentRollNumber.trim()
          ? editForm.currentRollNumber.trim()
          : null,
      };

      if (editForm.dateOfBirth) {
        payload.dateOfBirth = editForm.dateOfBirth;
      }
      if (editForm.guardianPhone.trim() && !editForm.guardianPhone.includes('*')) {
        payload.guardianPhone = editForm.guardianPhone.trim();
      }

      const present = editForm.presentAddress.trim();
      const permanent = editForm.permanentAddress.trim();
      if (present || permanent) {
        payload.address = {
          ...(detailStudent.address ?? {}),
          present: present || null,
          permanent: permanent || null,
        };
      } else {
        payload.address = null;
      }

      if (editForm.birthRegNo.trim() && !editForm.birthRegNo.includes('*')) {
        payload.birthRegNo = editForm.birthRegNo.trim();
      }

      const updated = await apiClient.patch<RawStudentApi>(
        `/api/students/${detailStudent.id}`,
        payload,
      );
      const nextStudent = mergeDetail(detailStudent, updated);
      setDetailStudent(nextStudent);
      populateForm(nextStudent);
      setIsEditing(false);
      setRevealedPii({});
      onStudentUpdated(
        nextStudent,
        bi(
          `Student "${nextStudent.nameEn || nextStudent.nameBn}" updated successfully!`,
          `শিক্ষার্থী "${nextStudent.nameBn || nextStudent.nameEn}"-এর তথ্য সফলভাবে আপডেট করা হয়েছে!`,
        ),
      );
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setEditError(err.userMessage);
      } else {
        setEditError(
          bi('Failed to update student profile.', 'শিক্ষার্থীর তথ্য আপডেট করতে সমস্যা হয়েছে।'),
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmReveal = async () => {
    if (!detailStudent || !piiFieldToReveal) return;
    setIsRevealing(true);
    try {
      const res = await apiClient.post<{ fieldName: string; value: string }>(
        `/api/students/${detailStudent.id}/reveal`,
        {
          fieldName: piiFieldToReveal === 'phone' ? 'phone' : 'birthRegNo',
          reason: bi(
            'Administrative Verification',
            'দাপ্তরিক প্রশাসনিক যাচাইকরণ (Administrative Verification)',
          ),
        },
      );
      setRevealedPii((prev) => ({
        ...prev,
        [piiFieldToReveal]: res?.value || '',
      }));
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        onError(err.userMessage, err.requestId || null);
      } else {
        onError(
          bi('Failed to reveal sensitive information.', 'সংবেদনশীল তথ্য উন্মোচন করতে সমস্যা হয়েছে।'),
        );
      }
    } finally {
      setShowRevealConfirm(false);
      setIsRevealing(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={Boolean(detailStudent)}
        onClose={onClose}
        title={
          isEditing
            ? bi('Edit Student Profile', 'শিক্ষার্থী প্রোফাইল এডিট করুন')
            : bi('Student Profile & Sensitive Info', 'শিক্ষার্থী প্রোফাইল ও সংবেদনশীল তথ্য')
        }
        size="lg"
      >
        {detailStudent && (
          <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
            {/* Header Summary + Edit Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div className="flex items-center space-x-4 rtl:space-x-reverse">
                <div className="w-12 h-12 rounded-full bg-brand-primary text-white font-bold flex items-center justify-center text-lg shrink-0">
                  {pickName(detailStudent.nameEn, detailStudent.nameBn).charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-slate-900 text-base">
                      {pickName(detailStudent.nameEn, detailStudent.nameBn)}
                    </h3>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        detailStudent.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : detailStudent.status === 'SUSPENDED' ||
                              detailStudent.status === 'DROPPED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {detailStudent.status || 'ACTIVE'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-mono">
                    {bi(
                      `ID: ${detailStudent.studentId} • Roll: ${detailStudent.roll}`,
                      `আইডি: ${detailStudent.studentId} • রোল: ${detailStudent.roll}`,
                    )}
                  </p>
                  <p className="text-xs text-slate-600">
                    {pickName(detailStudent.level, detailStudent.levelBn)} -{' '}
                    {pickName(detailStudent.section, detailStudent.sectionBn)}
                  </p>
                  {(detailStudent.guideTeacherName || detailStudent.guideTeacherNameBn) && (
                    <p className="text-xs font-bold text-indigo-800 mt-1">
                      {bi('Guide Teacher:', 'গাইড শিক্ষক:')}{' '}
                      {pickName(detailStudent.guideTeacherName, detailStudent.guideTeacherNameBn)}
                    </p>
                  )}
                </div>
              </div>

              {canEditStudent && !isEditing && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    populateForm(detailStudent);
                    setEditError(null);
                    setIsEditing(true);
                  }}
                >
                  {bi('Edit Profile', 'প্রোফাইল এডিট করুন')}
                </Button>
              )}
            </div>

            {isLoadingDetail && (
              <p className="text-xs text-slate-500 text-center py-1">
                {bi('Loading full student record...', 'শিক্ষার্থীর সম্পূর্ণ তথ্য লোড হচ্ছে...')}
              </p>
            )}

            {editError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
              >
                {editError}
              </div>
            )}

            {isEditing ? (
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Name (English) *', 'নাম (ইংরেজি) *')}
                    </label>
                    <Input
                      required
                      value={editForm.nameEn}
                      onChange={(e) => setEditForm({ ...editForm, nameEn: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Name (Bangla) *', 'নাম (বাংলা) *')}
                    </label>
                    <Input
                      required
                      value={editForm.nameBn}
                      onChange={(e) => setEditForm({ ...editForm, nameBn: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Name (Arabic)', 'নাম (আরবি)')}
                    </label>
                    <Input
                      value={editForm.nameAr}
                      onChange={(e) => setEditForm({ ...editForm, nameAr: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi("Father's Name", 'পিতার নাম')}
                    </label>
                    <Input
                      value={editForm.fatherName}
                      onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi("Mother's Name", 'মাতার নাম')}
                    </label>
                    <Input
                      value={editForm.motherName}
                      onChange={(e) => setEditForm({ ...editForm, motherName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Mobile Phone Number', 'মোবাইল ফোন নম্বর')}
                    </label>
                    <Input
                      placeholder={bi('e.g. 01712345678', 'যেমন: 01712345678')}
                      value={editForm.guardianPhone}
                      onChange={(e) => setEditForm({ ...editForm, guardianPhone: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Date of Birth', 'জন্ম তারিখ')}
                    </label>
                    <Input
                      type="date"
                      value={editForm.dateOfBirth}
                      onChange={(e) => setEditForm({ ...editForm, dateOfBirth: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Gender', 'লিঙ্গ')}
                    </label>
                    <Select
                      value={editForm.gender}
                      onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}
                      options={[
                        { value: 'MALE', label: bi('Male', 'ছেলে (Male)') },
                        { value: 'FEMALE', label: bi('Female', 'মেয়ে (Female)') },
                        { value: 'OTHER', label: bi('Other', 'অন্যান্য (Other)') },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Religion', 'ধর্ম')}
                    </label>
                    <Select
                      value={editForm.religion}
                      onChange={(e) => setEditForm({ ...editForm, religion: e.target.value })}
                      options={[
                        { value: '', label: bi('-- Not specified --', '-- উল্লেখ নেই --') },
                        { value: 'ISLAM', label: bi('Islam', 'ইসলাম') },
                        { value: 'HINDUISM', label: bi('Hinduism', 'হিন্দু') },
                        { value: 'BUDDHISM', label: bi('Buddhism', 'বৌদ্ধ') },
                        { value: 'CHRISTIANITY', label: bi('Christianity', 'খ্রিস্টান') },
                        { value: 'OTHER', label: bi('Other', 'অন্যান্য') },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Blood Group', 'রক্তের গ্রুপ')}
                    </label>
                    <Select
                      value={editForm.bloodGroup}
                      onChange={(e) => setEditForm({ ...editForm, bloodGroup: e.target.value })}
                      options={[
                        { value: '', label: bi('-- Not specified --', '-- উল্লেখ নেই --') },
                        { value: 'A_POSITIVE', label: 'A+' },
                        { value: 'A_NEGATIVE', label: 'A-' },
                        { value: 'B_POSITIVE', label: 'B+' },
                        { value: 'B_NEGATIVE', label: 'B-' },
                        { value: 'AB_POSITIVE', label: 'AB+' },
                        { value: 'AB_NEGATIVE', label: 'AB-' },
                        { value: 'O_POSITIVE', label: 'O+' },
                        { value: 'O_NEGATIVE', label: 'O-' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Status', 'অবস্থা (Status)')}
                    </label>
                    <Select
                      value={editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                      options={[
                        { value: 'ACTIVE', label: bi('Active', 'সক্রিয় (Active)') },
                        { value: 'TRANSFERRED', label: bi('Transferred', 'বদলি (Transferred)') },
                        { value: 'PASSED_OUT', label: bi('Passed Out', 'উত্তীর্ণ (Passed Out)') },
                        { value: 'DROPPED', label: bi('Dropped', 'ঝরে পড়া (Dropped)') },
                        { value: 'SUSPENDED', label: bi('Suspended', 'স্থগিত (Suspended)') },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Class / Level', 'শ্রেণি')}
                    </label>
                    <Select
                      value={editForm.currentLevelId}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          currentLevelId: e.target.value,
                          currentSectionId: '',
                        })
                      }
                      options={[
                        { value: '', label: bi('-- Unassigned --', '-- অনির্ধারিত --') },
                        ...levels.map((l) => ({
                          value: l.id,
                          label: pickName(l.name, l.nameBn),
                        })),
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Section', 'শাখা')}
                    </label>
                    <Select
                      value={editForm.currentSectionId}
                      onChange={(e) =>
                        setEditForm({ ...editForm, currentSectionId: e.target.value })
                      }
                      options={[
                        { value: '', label: bi('-- Unassigned --', '-- অনির্ধারিত --') },
                        ...sections
                          .filter(
                            (sec) =>
                              !editForm.currentLevelId || sec.levelId === editForm.currentLevelId,
                          )
                          .map((sec) => ({ value: sec.id, label: sec.name })),
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Roll Number', 'রোল নম্বর')}
                    </label>
                    <Input
                      value={editForm.currentRollNumber}
                      onChange={(e) =>
                        setEditForm({ ...editForm, currentRollNumber: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Previous Institution', 'পূর্ববর্তী শিক্ষাপ্রতিষ্ঠান')}
                    </label>
                    <Input
                      value={editForm.previousInstitution}
                      onChange={(e) =>
                        setEditForm({ ...editForm, previousInstitution: e.target.value })
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Present Address', 'বর্তমান ঠিকানা')}
                    </label>
                    <Input
                      value={editForm.presentAddress}
                      onChange={(e) => setEditForm({ ...editForm, presentAddress: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Permanent Address', 'স্থায়ী ঠিকানা')}
                    </label>
                    <Input
                      value={editForm.permanentAddress}
                      onChange={(e) =>
                        setEditForm({ ...editForm, permanentAddress: e.target.value })
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi(
                        'Birth Registration Number (Birth Reg No)',
                        'জন্ম নিবন্ধন নম্বর (Birth Reg No)',
                      )}
                    </label>
                    <Input
                      placeholder={bi('Enter birth registration number', 'জন্ম নিবন্ধন নম্বর লিখুন')}
                      value={editForm.birthRegNo}
                      onChange={(e) => setEditForm({ ...editForm, birthRegNo: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsEditing(false);
                      setEditError(null);
                    }}
                    disabled={isSaving}
                  >
                    {bi('Cancel', 'বাতিল')}
                  </Button>
                  <Button type="submit" variant="primary" isLoading={isSaving}>
                    {bi('Save Changes', 'পরিবর্তন সংরক্ষণ করুন')}
                  </Button>
                </div>
              </form>
            ) : isTeacher ? (
              /* Guide Teacher Restricted View: ONLY Name, Mobile Number, Father's Name, and Address */
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-slate-500 block">
                      {bi('Name (English)', 'নাম (ইংরেজি)')}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {detailStudent.nameEn || '-'}
                    </span>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-slate-500 block">
                      {bi('Name (Bangla)', 'নাম (বাংলা)')}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {detailStudent.nameBn || '-'}
                    </span>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-slate-500 block">{bi("Father's Name", 'পিতার নাম')}</span>
                    <span className="font-semibold text-slate-900">
                      {detailStudent.fatherName ||
                        (typeof detailStudent.address?.fatherName === 'string'
                          ? detailStudent.address.fatherName
                          : '') ||
                        '-'}
                    </span>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-slate-500 block">
                      {bi('Mobile Phone Number', 'মোবাইল ফোন নম্বর')}
                    </span>
                    {detailStudent.phoneMasked && !detailStudent.phoneMasked.includes('*') ? (
                      <a
                        href={`tel:${detailStudent.phoneMasked}`}
                        className="font-mono font-bold text-brand-primary hover:underline text-sm"
                      >
                        {detailStudent.phoneMasked}
                      </a>
                    ) : (
                      <span className="font-mono font-bold text-slate-900">
                        {detailStudent.phoneMasked || '-'}
                      </span>
                    )}
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 sm:col-span-2">
                    <span className="text-slate-500 block">{bi('Address', 'ঠিকানা')}</span>
                    <span className="font-semibold text-slate-900">
                      {(() => {
                        const addr = detailStudent.address;
                        if (!addr || typeof addr !== 'object') return '-';
                        const parts: string[] = [];
                        if (typeof addr.present === 'string' && addr.present.trim()) {
                          parts.push(`${bi('Present', 'বর্তমান')}: ${addr.present.trim()}`);
                        }
                        if (typeof addr.permanent === 'string' && addr.permanent.trim()) {
                          parts.push(`${bi('Permanent', 'স্থায়ী')}: ${addr.permanent.trim()}`);
                        }
                        return parts.length > 0 ? parts.join(' • ') : '-';
                      })()}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Full Student Details Grid */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {bi('Student Details', 'শিক্ষার্থীর বিস্তারিত তথ্য')}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                      <span className="text-slate-500 block">
                        {bi('Name (English)', 'নাম (ইংরেজি)')}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {detailStudent.nameEn || '-'}
                      </span>
                    </div>
                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                      <span className="text-slate-500 block">
                        {bi('Name (Bangla)', 'নাম (বাংলা)')}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {detailStudent.nameBn || '-'}
                      </span>
                    </div>
                    {detailStudent.nameAr && (
                      <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                        <span className="text-slate-500 block">
                          {bi('Name (Arabic)', 'নাম (আরবি)')}
                        </span>
                        <span className="font-semibold text-slate-900">{detailStudent.nameAr}</span>
                      </div>
                    )}
                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                      <span className="text-slate-500 block">
                        {bi("Father's Name", 'পিতার নাম')}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {detailStudent.fatherName ||
                          (typeof detailStudent.address?.fatherName === 'string'
                            ? detailStudent.address.fatherName
                            : '') ||
                          '-'}
                      </span>
                    </div>
                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                      <span className="text-slate-500 block">
                        {bi("Mother's Name", 'মাতার নাম')}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {detailStudent.motherName ||
                          (typeof detailStudent.address?.motherName === 'string'
                            ? detailStudent.address.motherName
                            : '') ||
                          '-'}
                      </span>
                    </div>
                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                      <span className="text-slate-500 block">
                        {bi('Date of Birth', 'জন্ম তারিখ')}
                      </span>
                      <span className="font-semibold text-slate-900 font-mono">
                        {detailStudent.dateOfBirth || '-'}
                      </span>
                    </div>
                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                      <span className="text-slate-500 block">{bi('Gender', 'লিঙ্গ')}</span>
                      <span className="font-semibold text-slate-900">
                        {detailStudent.gender || '-'}
                      </span>
                    </div>
                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                      <span className="text-slate-500 block">{bi('Religion', 'ধর্ম')}</span>
                      <span className="font-semibold text-slate-900">
                        {detailStudent.religion || '-'}
                      </span>
                    </div>
                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                      <span className="text-slate-500 block">{bi('Blood Group', 'রক্তের গ্রুপ')}</span>
                      <span className="font-semibold text-slate-900">
                        {detailStudent.bloodGroup
                          ? detailStudent.bloodGroup
                              .replace('_POSITIVE', '+')
                              .replace('_NEGATIVE', '-')
                          : '-'}
                      </span>
                    </div>
                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                      <span className="text-slate-500 block">
                        {bi('Previous Institution', 'পূর্ববর্তী শিক্ষাপ্রতিষ্ঠান')}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {detailStudent.previousInstitution || '-'}
                      </span>
                    </div>
                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 sm:col-span-2">
                      <span className="text-slate-500 block">{bi('Address', 'ঠিকানা')}</span>
                      <span className="font-semibold text-slate-900">
                        {(() => {
                          const addr = detailStudent.address;
                          if (!addr || typeof addr !== 'object') return '-';
                          const parts: string[] = [];
                          if (typeof addr.present === 'string' && addr.present.trim()) {
                            parts.push(`${bi('Present', 'বর্তমান')}: ${addr.present.trim()}`);
                          }
                          if (typeof addr.permanent === 'string' && addr.permanent.trim()) {
                            parts.push(`${bi('Permanent', 'স্থায়ী')}: ${addr.permanent.trim()}`);
                          }
                          if (parts.length > 0) return parts.join(' • ');
                          const fallback = Object.entries(addr)
                            .filter(
                              ([k, v]) =>
                                k !== 'fatherName' &&
                                k !== 'motherName' &&
                                typeof v === 'string' &&
                                v.trim(),
                            )
                            .map(([, v]) => String(v).trim())
                            .join(', ');
                          return fallback || '-';
                        })()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Linked Guardians Section */}
                {detailStudent.guardians && detailStudent.guardians.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {bi('Linked Guardians', 'সংযুক্ত অভিভাবকবৃন্দ')}
                    </h4>
                    <div className="space-y-2">
                      {detailStudent.guardians.map((g, idx) => (
                        <div
                          key={g.guardianId || `${g.nameEn || g.nameBn || 'guardian'}-${idx}`}
                          className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">
                              {pickName(g.nameEn, g.nameBn)}{' '}
                              <span className="text-[10px] font-medium text-slate-500">
                                ({g.relationship})
                              </span>
                            </p>
                            {g.email && <p className="text-slate-500">{g.email}</p>}
                          </div>
                          <div className="flex items-center gap-2">
                            {g.isPrimary && (
                              <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold text-[10px]">
                                {bi('Primary', 'প্রধান')}
                              </span>
                            )}
                            {g.isEmergencyContact && (
                              <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold text-[10px]">
                                {bi('Emergency', 'জরুরি')}
                              </span>
                            )}
                            <span className="font-mono font-semibold text-slate-700">
                              {g.phone || '-'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* PII Fields Section */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {bi(
                      'Sensitive Personal Info (PII Protection)',
                      'সংবেদনশীল ব্যক্তিগত তথ্য (PII Protection)',
                    )}
                  </h4>

                  {/* Phone Field */}
                  {(() => {
                    const displayPhone =
                      revealedPii.phone ||
                      pickName(detailStudent.phoneMasked, detailStudent.phoneMaskedBn);
                    const isPhoneMasked = displayPhone.includes('*');
                    return (
                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between gap-3">
                        <div>
                          <span className="text-xs text-slate-500 block">
                            {bi('Mobile Phone Number', 'মোবাইল ফোন নম্বর')}
                          </span>
                          {!isPhoneMasked && displayPhone ? (
                            <a
                              href={`tel:${displayPhone}`}
                              className="text-sm font-mono font-bold text-brand-primary hover:underline"
                            >
                              {displayPhone}
                            </a>
                          ) : (
                            <span className="text-sm font-mono font-bold text-slate-900">
                              {displayPhone}
                            </span>
                          )}
                        </div>
                        {revealedPii.phone ? (
                          <span className="text-[11px] bg-amber-50 border border-amber-200 text-amber-800 font-semibold px-2 py-1 rounded">
                            {bi('Revealed (Audited)', 'উন্মোচিত (অডিটেড)')}
                          </span>
                        ) : !isPhoneMasked ? (
                          <span className="text-[11px] bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold px-2 py-1 rounded">
                            {bi('Visible (Audited)', 'দৃশ্যমান (অডিটেড)')}
                          </span>
                        ) : (
                          <Can permission="pii.reveal">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setPiiFieldToReveal('phone');
                                setShowRevealConfirm(true);
                              }}
                            >
                              {bi('Reveal', 'উন্মোচন করুন (Reveal)')}
                            </Button>
                          </Can>
                        )}
                      </div>
                    );
                  })()}

                  {/* NID / Birth Reg Field */}
                  {(() => {
                    const displayBirthReg =
                      revealedPii.nidOrBirth ||
                      pickName(detailStudent.nidOrBirthMasked, detailStudent.nidOrBirthMaskedBn);
                    const isBirthMasked = displayBirthReg.includes('*');
                    return (
                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between gap-3">
                        <div>
                          <span className="text-xs text-slate-500 block">
                            {bi(
                              'Birth Registration Number (Birth Reg No)',
                              'জন্ম নিবন্ধন নম্বর (Birth Reg No)',
                            )}
                          </span>
                          <span className="text-sm font-mono font-bold text-slate-900">
                            {displayBirthReg}
                          </span>
                        </div>
                        {revealedPii.nidOrBirth ? (
                          <span className="text-[11px] bg-amber-50 border border-amber-200 text-amber-800 font-semibold px-2 py-1 rounded">
                            {bi('Revealed (Audited)', 'উন্মোচিত (অডিটেড)')}
                          </span>
                        ) : !isBirthMasked ? (
                          <span className="text-[11px] bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold px-2 py-1 rounded">
                            {bi('Visible (Audited)', 'দৃশ্যমান (অডিটেড)')}
                          </span>
                        ) : (
                          <Can permission="pii.reveal">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setPiiFieldToReveal('nidOrBirth');
                                setShowRevealConfirm(true);
                              }}
                            >
                              {bi('Reveal', 'উন্মোচন করুন (Reveal)')}
                            </Button>
                          </Can>
                        )}
                      </div>
                    );
                  })()}
                </div>

                <div className="text-[11px] bg-[#EDF7EE] border border-[#C8E6C9] p-3 rounded-none text-[#1B5E20] flex items-center gap-2">
                  <LockIcon className="w-3.5 h-3.5 text-[#2E7D32] shrink-0" />
                  <span>
                    {bi(
                      'Revealing sensitive data is strictly logged and audited. Unauthorized access is a punishable offense.',
                      'সংবেদনশীল ডেটা উন্মোচন কঠোরভাবে লগ ও অডিট করা হয়। অননুমোদিত অ্যাক্সেস শাস্তিযোগ্য অপরাধ।',
                    )}
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={showRevealConfirm}
        onCancel={() => setShowRevealConfirm(false)}
        onConfirm={handleConfirmReveal}
        title={bi(
          'Sensitive Data (PII) Reveal Confirmation',
          'সংবেদনশীল ডেটা (PII) উন্মোচন নিশ্চিতকরণ',
        )}
        message={bi(
          'This reveal action will be immutably recorded in the central audit log with your user ID, IP address, and timestamp. Do you want to proceed?',
          'এই তথ্য উন্মোচন অ্যাকশনটি আপনার ইউজার আইডি, আইপি অ্যাড্রেস এবং টাইমস্ট্যাম্প সহ কেন্দ্রীয় অডিট লগে অপরিবর্তনীয়ভাবে রেকর্ড করা হবে। আপনি কি এগিয়ে যেতে চান?',
        )}
        confirmLabel={bi('Yes, Reveal & Log Record', 'হ্যাঁ, উন্মোচন করুন ও লগ রেকর্ড করুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive={false}
        isLoading={isRevealing}
      />
    </>
  );
}
