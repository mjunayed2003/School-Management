'use client';

import React, { useState } from 'react';
import { Button, Input, Select, Modal } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type { AcademicLevel, AcademicSection, AcademicYear } from './types';

interface AdmitStudentModalProps {
  isOpen: boolean;
  activeYear: AcademicYear | null;
  levels: AcademicLevel[];
  sections: AcademicSection[];
  onClose: () => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

const INITIAL_FORM = {
  nameBn: '',
  nameEn: '',
  fatherName: '',
  motherName: '',
  presentAddress: '',
  permanentAddress: '',
  dateOfBirth: '2016-01-01',
  gender: 'MALE',
  birthRegNo: '',
  levelId: '',
  sectionId: '',
  rollNumber: '',
  guardianPhone: '',
  guardianEmail: '',
};

export function AdmitStudentModal({
  isOpen,
  activeYear,
  levels,
  sections,
  onClose,
  onSuccess,
  onError,
}: AdmitStudentModalProps) {
  const { locale, bi } = useDashboardI18n();
  const pickName = (en?: string | null, bn?: string | null, fallback = '') =>
    locale === 'bn' ? bn || en || fallback : en || bn || fallback;

  const [studentForm, setStudentForm] = useState(INITIAL_FORM);
  const [isAddingStudent, setIsAddingStudent] = useState(false);

  const filteredSections = sections.filter(
    (s) => !studentForm.levelId || s.levelId === studentForm.levelId,
  );

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeYear) {
      onError(
        bi(
          'No active academic year found. Please enable an academic year from the setup page first.',
          'কোনো সক্রিয় শিক্ষাবর্ষ পাওয়া যায়নি। দয়া করে আগে সেটআপ পেজ থেকে শিক্ষাবর্ষ চালু করুন।',
        ),
      );
      return;
    }
    if (!studentForm.levelId || !studentForm.sectionId) {
      onError(
        bi(
          'Selecting student class and section is required.',
          'শিক্ষার্থীর শ্রেণি এবং শাখা (Section) নির্বাচন করা আবশ্যক।',
        ),
      );
      return;
    }

    setIsAddingStudent(true);
    try {
      const createdStudent = await apiClient.post<{
        guardianAccount?: {
          guardianId: string;
          userId: string | null;
          loginIdentifier: string;
          email: string | null;
          isNewAccount: boolean;
          temporaryPassword?: string;
        };
      }>('/api/students', {
        nameBn: studentForm.nameBn.trim(),
        nameEn: studentForm.nameEn.trim(),
        ...(studentForm.fatherName.trim() ? { fatherName: studentForm.fatherName.trim() } : {}),
        ...(studentForm.motherName.trim() ? { motherName: studentForm.motherName.trim() } : {}),
        ...(studentForm.presentAddress.trim() || studentForm.permanentAddress.trim()
          ? {
              address: {
                ...(studentForm.presentAddress.trim()
                  ? { present: studentForm.presentAddress.trim() }
                  : {}),
                ...(studentForm.permanentAddress.trim()
                  ? { permanent: studentForm.permanentAddress.trim() }
                  : {}),
              },
            }
          : {}),
        dateOfBirth: studentForm.dateOfBirth,
        gender: studentForm.gender,
        birthRegNo: studentForm.birthRegNo.trim() || `BRN-${Date.now()}`,
        academicYearId: activeYear.id,
        levelId: studentForm.levelId,
        sectionId: studentForm.sectionId,
        rollNumber: studentForm.rollNumber.trim() || '1',
        guardianPhone: studentForm.guardianPhone.trim() || undefined,
        ...(studentForm.guardianEmail.trim()
          ? { guardianEmail: studentForm.guardianEmail.trim() }
          : {}),
        allowDuplicate: true,
      });

      const ga = createdStudent?.guardianAccount;
      let msg: string;
      if (ga?.isNewAccount && ga.temporaryPassword) {
        const emailNote = ga.email ? ` / ${ga.email}` : '';
        msg = bi(
          `Student "${studentForm.nameEn || studentForm.nameBn}" admitted! Guardian Portal account created — Login: ${ga.loginIdentifier}${emailNote} | Temporary Password (shown once): ${ga.temporaryPassword}`,
          `শিক্ষার্থী "${studentForm.nameBn}" সফলভাবে ভর্তি হয়েছে! অভিভাবকের পোর্টাল অ্যাকাউন্ট তৈরি হয়েছে — লগইন: ${ga.loginIdentifier}${emailNote} | অস্থায়ী পাসওয়ার্ড (একবারই দেখানো হবে): ${ga.temporaryPassword}`,
        );
      } else if (ga?.guardianId) {
        msg = bi(
          `Student "${studentForm.nameEn || studentForm.nameBn}" admitted and linked to existing guardian account (${ga.loginIdentifier}).`,
          `শিক্ষার্থী "${studentForm.nameBn}" সফলভাবে ভর্তি হয়েছে এবং বিদ্যমান অভিভাবক অ্যাকাউন্ট (${ga.loginIdentifier})-এর সাথে যুক্ত করা হয়েছে।`,
        );
      } else {
        msg = bi(
          `Student "${studentForm.nameEn || studentForm.nameBn}" admitted and registered successfully!`,
          `শিক্ষার্থী "${studentForm.nameBn}" সফলভাবে ভর্তি ও নিবন্ধিত হয়েছে!`,
        );
      }

      setStudentForm(INITIAL_FORM);
      onClose();
      onSuccess(msg);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        onError(err.userMessage);
      } else {
        onError(bi('Failed to create student.', 'শিক্ষার্থী তৈরি করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsAddingStudent(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={bi('Admit / Add New Student', 'নতুন শিক্ষার্থী ভর্তি / যোগ করুন')}
      size="lg"
    >
      <form onSubmit={handleCreateStudent} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={bi('Student Name (Bangla)', 'শিক্ষার্থীর নাম (বাংলা)')}
            placeholder={bi('e.g. Md. Abdullah (in Bangla script)', 'যেমন: মোঃ আব্দুল্লাহ')}
            value={studentForm.nameBn}
            onChange={(e) => setStudentForm({ ...studentForm, nameBn: e.target.value })}
            required
          />
          <Input
            label={bi('Student Name (English)', 'শিক্ষার্থীর নাম (English)')}
            placeholder="e.g. Md Abdullah"
            value={studentForm.nameEn}
            onChange={(e) => setStudentForm({ ...studentForm, nameEn: e.target.value })}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={bi("Father's Name", 'পিতার নাম')}
            placeholder={bi('e.g. Md. Rafiqul Islam', 'যেমন: মোঃ রফিকুল ইসলাম')}
            value={studentForm.fatherName}
            onChange={(e) => setStudentForm({ ...studentForm, fatherName: e.target.value })}
          />
          <Input
            label={bi("Mother's Name", 'মাতার নাম')}
            placeholder={bi('e.g. Mst. Selina Begum', 'যেমন: মোছাঃ সেলিনা বেগম')}
            value={studentForm.motherName}
            onChange={(e) => setStudentForm({ ...studentForm, motherName: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={bi('Present Address', 'বর্তমান ঠিকানা')}
            placeholder={bi('e.g. Mirpur-10, Dhaka', 'যেমন: মিরপুর-১০, ঢাকা')}
            value={studentForm.presentAddress}
            onChange={(e) => setStudentForm({ ...studentForm, presentAddress: e.target.value })}
          />
          <Input
            label={bi('Permanent Address', 'স্থায়ী ঠিকানা')}
            placeholder={bi('e.g. Bogura Sadar', 'যেমন: বগুড়া সদর')}
            value={studentForm.permanentAddress}
            onChange={(e) => setStudentForm({ ...studentForm, permanentAddress: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input
            label={bi('Date of Birth', 'জন্ম তারিখ')}
            type="date"
            value={studentForm.dateOfBirth}
            onChange={(e) => setStudentForm({ ...studentForm, dateOfBirth: e.target.value })}
            required
          />
          <Select
            label={bi('Gender', 'লিঙ্গ')}
            value={studentForm.gender}
            onChange={(e) => setStudentForm({ ...studentForm, gender: e.target.value })}
            options={[
              { value: 'MALE', label: bi('Male', 'ছাত্র (Male)') },
              { value: 'FEMALE', label: bi('Female', 'ছাত্রী (Female)') },
              { value: 'OTHER', label: bi('Other', 'অন্যান্য (Other)') },
            ]}
          />
          <Input
            label={bi('Roll Number', 'রোল নম্বর')}
            placeholder={bi('e.g. 1', 'যেমন: 1')}
            value={studentForm.rollNumber}
            onChange={(e) => setStudentForm({ ...studentForm, rollNumber: e.target.value })}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label={bi('Class / Level', 'ভর্তির শ্রেণি (Class / Level)')}
            value={studentForm.levelId}
            onChange={(e) =>
              setStudentForm({ ...studentForm, levelId: e.target.value, sectionId: '' })
            }
            options={[
              { value: '', label: bi('-- Select Class --', '-- শ্রেণি নির্বাচন করুন --') },
              ...levels.map((l) => ({
                value: l.id,
                label: `${pickName(l.name, l.nameBn)} (${l.code})`,
              })),
            ]}
          />
          <Select
            label={bi('Section', 'শাখা (Section)')}
            value={studentForm.sectionId}
            onChange={(e) => setStudentForm({ ...studentForm, sectionId: e.target.value })}
            options={[
              { value: '', label: bi('-- Select Section --', '-- শাখা নির্বাচন করুন --') },
              ...filteredSections.map((s) => ({
                value: s.id,
                label: `${s.name}${s.classTeacher ? ` (${bi('Guide Teacher', 'গাইড শিক্ষক')}: ${pickName(s.classTeacher.nameEn, s.classTeacher.nameBn)})` : ''}`,
              })),
            ]}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={bi('Birth Registration No (BRN)', 'জন্ম নিবন্ধন নম্বর (BRN)')}
            placeholder={bi('17-digit Birth Registration Number', '১৭ ডিজিটের জন্ম নিবন্ধন নম্বর')}
            value={studentForm.birthRegNo}
            onChange={(e) => setStudentForm({ ...studentForm, birthRegNo: e.target.value })}
            required
          />
          <Input
            label={bi('Guardian Mobile Number', 'অভিভাবকের মোবাইল নম্বর')}
            placeholder={bi('e.g. 01711000000', 'যেমন: 01711000000')}
            value={studentForm.guardianPhone}
            onChange={(e) => setStudentForm({ ...studentForm, guardianPhone: e.target.value })}
          />
        </div>

        <Input
          label={bi('Guardian Email (Optional)', 'অভিভাবকের ইমেইল (ঐচ্ছিক)')}
          type="email"
          placeholder={bi('e.g. guardian@gmail.com', 'যেমন: guardian@gmail.com')}
          value={studentForm.guardianEmail}
          onChange={(e) => setStudentForm({ ...studentForm, guardianEmail: e.target.value })}
        />

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="outline" onClick={onClose} disabled={isAddingStudent}>
            {bi('Cancel', 'বাতিল')}
          </Button>
          <Button type="submit" variant="primary" isLoading={isAddingStudent}>
            {bi('Save Student', 'শিক্ষার্থী সংরক্ষণ করুন')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
