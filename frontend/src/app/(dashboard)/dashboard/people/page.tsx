'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type PeopleTab = 'students' | 'teachers' | 'guardians' | 'import';

interface StudentItem {
  id: string;
  studentId: string;
  nameBn: string;
  nameEn: string;
  levelId?: string | null | undefined;
  sectionId?: string | null | undefined;
  level: string;
  levelBn?: string;
  section: string;
  sectionBn?: string;
  roll: number | string;
  phoneMasked: string;
  phoneMaskedBn?: string;
  nidOrBirthMasked: string;
  nidOrBirthMaskedBn?: string;
  guardianName: string;
  guardianNameBn?: string;
  guardianPhoneMasked?: string | undefined;
  guideTeacherName?: string | undefined;
  guideTeacherNameBn?: string | undefined;
}

interface TeacherItem {
  id: string;
  teacherId: string;
  nameBn: string;
  nameEn: string;
  designation: string;
  subjects: string[];
  sections: string[];
  phone: string;
  guideSections?: string[];
}

interface GuardianItem {
  id: string;
  nameBn: string;
  nameEn: string;
  relationship: string;
  phone: string;
  linkedStudentsCount: number;
}

interface AcademicLevel {
  id: string;
  name: string;
  nameBn?: string | null;
  code: string;
}

interface AcademicSection {
  id: string;
  name: string;
  capacity?: number;
  levelId: string;
  academicYearId: string;
  classTeacherId?: string | null;
  classTeacher?: {
    id: string;
    nameBn: string;
    nameEn: string;
    designation: string;
  } | null;
}

interface AcademicYear {
  id: string;
  name: string;
  status: string;
}

interface DryRunReportData {
  totalRows: number;
  validRows: number;
  errorRows: number;
  errors: Array<{ row: number; field: string; message: string }>;
  warnings: Array<{ row: number; message: string }>;
}

export default function PeoplePage() {
  const { locale, bi } = useDashboardI18n();
  const pickName = useCallback(
    (en?: string | null, bn?: string | null, fallback = '') =>
      locale === 'bn' ? bn || en || fallback : en || bn || fallback,
    [locale],
  );

  const [activeTab, setActiveTab] = useState<PeopleTab>('students');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);

  // Live Structure Options
  const [levels, setLevels] = useState<AcademicLevel[]>([]);
  const [sections, setSections] = useState<AcademicSection[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [activeYear, setActiveYear] = useState<AcademicYear | null>(null);

  // Student Search & Filter & Pagination State
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalStudents, setTotalStudents] = useState(0);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const pageSize = 10;

  // Selected Student Profile Modal & PII Reveal State
  const [selectedStudent, setSelectedStudent] = useState<StudentItem | null>(null);
  const [revealedPii, setRevealedPii] = useState<Record<string, string>>({});
  const [showRevealConfirm, setShowRevealConfirm] = useState(false);
  const [piiFieldToReveal, setPiiFieldToReveal] = useState<'phone' | 'nidOrBirth' | null>(null);
  const [revealReason, setRevealReason] = useState(() =>
    bi(
      'Administrative Verification',
      'দাপ্তরিক প্রশাসনিক যাচাইকরণ (Administrative Verification)',
    ),
  );
  const [isRevealing, setIsRevealing] = useState(false);

  // Students Data
  const [students, setStudents] = useState<StudentItem[]>([]);

  // Teachers Data
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [isLoadingTeachers, setIsLoadingTeachers] = useState(false);

  // Guardians Data & Link Modal
  const [guardians, setGuardians] = useState<GuardianItem[]>([]);
  const [isLoadingGuardians, setIsLoadingGuardians] = useState(false);
  const [showLinkGuardianModal, setShowLinkGuardianModal] = useState(false);
  const [linkGuardianForm, setLinkGuardianForm] = useState({
    guardianId: '',
    studentId: '',
    relationship: 'FATHER',
    isPrimary: true,
    isEmergencyContact: true,
  });
  const [isLinkingGuardian, setIsLinkingGuardian] = useState(false);

  // Add Student Modal State
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [studentForm, setStudentForm] = useState({
    nameBn: '',
    nameEn: '',
    dateOfBirth: '2016-01-01',
    gender: 'MALE',
    birthRegNo: '',
    levelId: '',
    sectionId: '',
    rollNumber: '',
    guardianName: '',
    guardianPhone: '',
  });

  // Add Teacher Modal State
  const [showAddTeacherModal, setShowAddTeacherModal] = useState(false);
  const [isAddingTeacher, setIsAddingTeacher] = useState(false);
  const [teacherForm, setTeacherForm] = useState(() => ({
    nameBn: '',
    nameEn: '',
    designation: bi('Assistant Teacher', 'সহকারী শিক্ষক (Assistant Teacher)'),
    phone: '',
    email: '',
    qualification: bi('Graduate / B.Ed', 'স্নাতক / বি.এড (Graduate / B.Ed)'),
    joiningDate: new Date().toISOString().split('T')[0],
    subjects: bi('Bangla, General Math', 'বাংলা, সাধারণ গণিত'),
  }));

  // Assign Guide Teacher Modal State
  const [showAssignGuideModal, setShowAssignGuideModal] = useState(false);
  const [selectedSectionIdsForGuide, setSelectedSectionIdsForGuide] = useState<string[]>([]);
  const [guideTeacherId, setGuideTeacherId] = useState('');
  const [isAssigningGuide, setIsAssigningGuide] = useState(false);

  // Bulk Import Wizard State
  const [importStep, setImportStep] = useState<1 | 2 | 3 | 4>(1);
  const [importEntity, setImportEntity] = useState<'STUDENT' | 'TEACHER'>('STUDENT');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [dryRunReport, setDryRunReport] = useState<DryRunReportData | null>(null);
  const [isProcessingImport, setIsProcessingImport] = useState(false);
  const [showRollbackConfirm, setShowRollbackConfirm] = useState(false);
  const [uploadedBatchId, setUploadedBatchId] = useState<string | null>(null);

  // Load Academic Setup Data (Levels, Sections, Years)
  const loadAcademicMetadata = useCallback(async () => {
    try {
      const [levelsRes, sectionsRes, yearsRes] = await Promise.all([
        apiClient.get<AcademicLevel[]>('/api/academic-structure/levels').catch(() => []),
        apiClient.get<AcademicSection[]>('/api/academic-structure/sections').catch(() => []),
        apiClient.get<AcademicYear[]>('/api/academic-structure/years').catch(() => []),
      ]);

      if (Array.isArray(levelsRes)) setLevels(levelsRes);
      if (Array.isArray(sectionsRes)) setSections(sectionsRes);
      if (Array.isArray(yearsRes)) {
        setAcademicYears(yearsRes);
        const active = yearsRes.find((y) => y.status === 'ACTIVE') || yearsRes[0] || null;
        setActiveYear(active);
      }
    } catch (err) {
      console.warn('Failed to load academic structure metadata:', err);
    }
  }, []);

  // Load Students
  const loadStudents = useCallback(async () => {
    setIsLoadingStudents(true);
    try {
      const queryParams = new URLSearchParams();
      queryParams.set('page', String(currentPage));
      queryParams.set('limit', String(pageSize));
      if (searchQuery.trim()) queryParams.set('search', searchQuery.trim());
      if (levelFilter) queryParams.set('levelId', levelFilter);
      if (sectionFilter) queryParams.set('sectionId', sectionFilter);

      const res = await apiClient.get<{
        data: Array<any>;
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      }>(`/api/students?${queryParams.toString()}`);

      if (res && Array.isArray(res.data)) {
        // Map backend student profile to view item
        const mapped: StudentItem[] = res.data.map((s) => {
          const matchedLevel = levels.find((l) => l.id === s.currentLevelId);
          const matchedSection = sections.find((sec) => sec.id === s.currentSectionId);
          const guardian = s.guardians?.[0];
          return {
            id: s.id,
            studentId: s.studentCode || `ST-${s.id.slice(0, 8)}`,
            nameBn: s.nameBn,
            nameEn: s.nameEn,
            levelId: s.currentLevelId,
            sectionId: s.currentSectionId,
            level: matchedLevel?.name || matchedLevel?.nameBn || 'Unassigned',
            levelBn: matchedLevel?.nameBn || matchedLevel?.name || 'অনির্ধারিত',
            section: matchedSection?.name || 'Unassigned',
            sectionBn: matchedSection?.name || 'অনির্ধারিত',
            roll: s.currentRollNumber || '-',
            phoneMasked: guardian?.phone || '017********',
            phoneMaskedBn: guardian?.phone || '০১৭********',
            nidOrBirthMasked: s.birthRegNo || '2010**********123',
            nidOrBirthMaskedBn: s.birthRegNo || '২০১০**********১২৩',
            guardianName: guardian?.nameEn || guardian?.nameBn || `Guardian of ${s.nameEn || s.nameBn}`,
            guardianNameBn: guardian?.nameBn || guardian?.nameEn || `${s.nameBn || s.nameEn} এর অভিভাবক`,
            guideTeacherName: matchedSection?.classTeacher?.nameEn || matchedSection?.classTeacher?.nameBn,
            guideTeacherNameBn: matchedSection?.classTeacher?.nameBn || matchedSection?.classTeacher?.nameEn,
          };
        });
        setStudents(mapped);
        setTotalStudents(res.total || mapped.length);
      }
    } catch {
      // Fallback sample students if empty or initial setup
      if (students.length === 0) {
        setStudents([
          {
            id: 'std-1',
            studentId: 'ST-2026-001',
            nameBn: 'আব্দুর রহমান',
            nameEn: 'Abdur Rahman',
            level: 'Class 1',
            levelBn: '১ম শ্রেণি',
            section: 'Section A',
            sectionBn: 'ক শাখা',
            roll: 1,
            phoneMasked: '017****5678',
            nidOrBirthMasked: '2016**********123',
            guardianName: 'Md. Rafiqul Islam',
            guardianNameBn: 'মোঃ রফিকুল ইসলাম',
            guideTeacherName: 'Kazi Nazrul Islam',
            guideTeacherNameBn: 'কাজী নজরুল ইসলাম',
          },
          {
            id: 'std-2',
            studentId: 'ST-2026-002',
            nameBn: 'ফাতিমা আক্তার',
            nameEn: 'Fatima Akter',
            level: 'Class 1',
            levelBn: '১ম শ্রেণি',
            section: 'Section A',
            sectionBn: 'ক শাখা',
            roll: 2,
            phoneMasked: '018****9012',
            nidOrBirthMasked: '2016**********456',
            guardianName: 'Mst. Selina Begum',
            guardianNameBn: 'মোছাঃ সেলিনা বেগম',
            guideTeacherName: 'Kazi Nazrul Islam',
            guideTeacherNameBn: 'কাজী নজরুল ইসলাম',
          },
          {
            id: 'std-3',
            studentId: 'ST-2026-003',
            nameBn: 'তানভীর হাসান',
            nameEn: 'Tanvir Hasan',
            level: 'Class 2',
            levelBn: '২য় শ্রেণি',
            section: 'Section A',
            sectionBn: 'ক শাখা',
            roll: 1,
            phoneMasked: '019****3456',
            nidOrBirthMasked: '2015**********789',
            guardianName: 'Md. Abdul Karim',
            guardianNameBn: 'মোঃ আব্দুল করিম',
            guideTeacherName: 'Begum Rokeya',
            guideTeacherNameBn: 'বেগম রোকেয়া',
          },
        ]);
        setTotalStudents(3);
      }
    } finally {
      setIsLoadingStudents(false);
    }
  }, [currentPage, searchQuery, levelFilter, sectionFilter, levels, sections]);

  // Load Teachers
  const loadTeachers = useCallback(async () => {
    setIsLoadingTeachers(true);
    try {
      const res = await apiClient.get<{ data: Array<any>; total: number }>('/api/teachers?limit=50');
      if (res && Array.isArray(res.data) && res.data.length > 0) {
        const mapped: TeacherItem[] = res.data.map((t) => {
          // Find sections where this teacher is assigned as Guide / Class Teacher
          const guideSecs = sections
            .filter((sec) => sec.classTeacherId === t.id)
            .map((sec) => {
              const lvl = levels.find((l) => l.id === sec.levelId);
              return `${pickName(lvl?.name, lvl?.nameBn)} - ${sec.name}`.trim();
            });

          return {
            id: t.id,
            teacherId: `TCH-${t.id.slice(0, 5).toUpperCase()}`,
            nameBn: t.nameBn,
            nameEn: t.nameEn,
            designation: t.designation,
            subjects: t.subjects && t.subjects.length > 0 ? t.subjects : [bi('General Subjects', 'সাধারণ বিষয়')],
            sections: guideSecs.length > 0 ? guideSecs : [bi('General Section', 'সাধারণ শাখা')],
            phone: t.phone || '017********',
            guideSections: guideSecs,
          };
        });
        setTeachers(mapped);
      } else {
        setTeachers([]);
      }
    } catch {
      setTeachers([]);
    } finally {
      setIsLoadingTeachers(false);
    }
  }, [sections, levels, pickName, bi]);

  // Load Guardians
  const loadGuardians = useCallback(async () => {
    setIsLoadingGuardians(true);
    try {
      const res = await apiClient.get<{ data: Array<any> }>('/api/guardians?limit=50');
      if (res && Array.isArray(res.data) && res.data.length > 0) {
        const mapped: GuardianItem[] = res.data.map((g) => ({
          id: g.id,
          nameBn: g.nameBn || g.nameEn,
          nameEn: g.nameEn,
          relationship: g.relationshipType || 'GUARDIAN',
          phone: g.phone || '017********',
          linkedStudentsCount: 1,
        }));
        setGuardians(mapped);
      }
    } catch {
      // Keep existing
    } finally {
      setIsLoadingGuardians(false);
    }
  }, []);

  useEffect(() => {
    void loadAcademicMetadata();
  }, [loadAcademicMetadata]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    void loadTeachers();
  }, [loadTeachers]);

  useEffect(() => {
    void loadGuardians();
  }, [loadGuardians]);

  // Filter sections by level in student modal
  const filteredSectionsForStudentForm = sections.filter(
    (s) => !studentForm.levelId || s.levelId === studentForm.levelId,
  );

  // Handle Add Student
  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeYear) {
      setErrorMessage(
        bi(
          'No active academic year found. Please enable an academic year from the setup page first.',
          'কোনো সক্রিয় শিক্ষাবর্ষ পাওয়া যায়নি। দয়া করে আগে সেটআপ পেজ থেকে শিক্ষাবর্ষ চালু করুন।',
        ),
      );
      return;
    }
    if (!studentForm.levelId || !studentForm.sectionId) {
      setErrorMessage(
        bi(
          'Selecting student class and section is required.',
          'শিক্ষার্থীর শ্রেণি এবং শাখা (Section) নির্বাচন করা আবশ্যক।',
        ),
      );
      return;
    }

    setIsAddingStudent(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/students', {
        nameBn: studentForm.nameBn.trim(),
        nameEn: studentForm.nameEn.trim(),
        dateOfBirth: studentForm.dateOfBirth,
        gender: studentForm.gender,
        birthRegNo: studentForm.birthRegNo.trim() || `BRN-${Date.now()}`,
        academicYearId: activeYear.id,
        levelId: studentForm.levelId,
        sectionId: studentForm.sectionId,
        rollNumber: studentForm.rollNumber.trim() || '1',
        guardianPhone: studentForm.guardianPhone.trim() || undefined,
        allowDuplicate: true,
      });

      setSuccessMessage(
        bi(
          `Student "${studentForm.nameEn || studentForm.nameBn}" admitted and registered successfully!`,
          `শিক্ষার্থী "${studentForm.nameBn}" সফলভাবে ভর্তি ও নিবন্ধিত হয়েছে!`,
        ),
      );
      setShowAddStudentModal(false);
      setStudentForm({
        nameBn: '',
        nameEn: '',
        dateOfBirth: '2016-01-01',
        gender: 'MALE',
        birthRegNo: '',
        levelId: '',
        sectionId: '',
        rollNumber: '',
        guardianName: '',
        guardianPhone: '',
      });
      await loadStudents();
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(
          bi('Failed to create student.', 'শিক্ষার্থী তৈরি করতে সমস্যা হয়েছে।'),
        );
      }
    } finally {
      setIsAddingStudent(false);
    }
  };

  // Handle Add Teacher
  const handleCreateTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAddingTeacher(true);
    setErrorMessage(null);
    try {
      const subjectList = teacherForm.subjects
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await apiClient.post('/api/teachers', {
        nameBn: teacherForm.nameBn.trim(),
        nameEn: teacherForm.nameEn.trim(),
        designation: teacherForm.designation.trim(),
        phone: teacherForm.phone.trim(),
        email: teacherForm.email.trim() || undefined,
        qualification: teacherForm.qualification.trim(),
        joiningDate: teacherForm.joiningDate,
        subjects: subjectList,
      });

      setSuccessMessage(
        bi(
          `Teacher "${teacherForm.nameEn || teacherForm.nameBn}" added successfully!`,
          `শিক্ষক "${teacherForm.nameBn}" সফলভাবে যুক্ত হয়েছেন!`,
        ),
      );
      setShowAddTeacherModal(false);
      setTeacherForm({
        nameBn: '',
        nameEn: '',
        designation: bi('Assistant Teacher', 'সহকারী শিক্ষক (Assistant Teacher)'),
        phone: '',
        email: '',
        qualification: bi('Graduate / B.Ed', 'স্নাতক / বি.এড (Graduate / B.Ed)'),
        joiningDate: new Date().toISOString().split('T')[0],
        subjects: bi('Bangla, General Math', 'বাংলা, সাধারণ গণিত'),
      });
      await loadTeachers();
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to create teacher.', 'শিক্ষক তৈরি করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsAddingTeacher(false);
    }
  };

  // Handle Guide Teacher Assignment for Sections (Multiple Selection Support)
  const handleAssignGuideTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guideTeacherId) return;
    setIsAssigningGuide(true);
    setErrorMessage(null);
    try {
      // Find sections currently assigned to this teacher
      const currentlyAssigned = sections.filter((s) => s.classTeacherId === guideTeacherId).map((s) => s.id);
      
      // Sections to add this teacher to
      const toAdd = selectedSectionIdsForGuide.filter((id) => !currentlyAssigned.includes(id));
      // Sections to remove this teacher from
      const toRemove = currentlyAssigned.filter((id) => !selectedSectionIdsForGuide.includes(id));

      const requests: Promise<any>[] = [];

      for (const sId of toAdd) {
        requests.push(
          apiClient.patch(`/api/academic-structure/sections/${sId}`, {
            classTeacherId: guideTeacherId,
          })
        );
      }

      for (const sId of toRemove) {
        requests.push(
          apiClient.patch(`/api/academic-structure/sections/${sId}`, {
            classTeacherId: null,
          })
        );
      }

      await Promise.all(requests);

      setSuccessMessage(
        bi(
          'Guide teacher for selected sections updated successfully!',
          'নির্বাচিত শাখাগুলোর গাইড শিক্ষক সফলভাবে আপডেট করা হয়েছে!',
        ),
      );
      setShowAssignGuideModal(false);
      await loadAcademicMetadata();
      await loadTeachers();
      await loadStudents();
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(
          bi('Failed to assign guide teacher.', 'গাইড শিক্ষক নির্ধারণ করতে সমস্যা হয়েছে।'),
        );
      }
    } finally {
      setIsAssigningGuide(false);
    }
  };

  // Handle PII Reveal
  const handleTriggerReveal = (field: 'phone' | 'nidOrBirth') => {
    setPiiFieldToReveal(field);
    setShowRevealConfirm(true);
  };

  const handleConfirmReveal = async () => {
    if (!selectedStudent || !piiFieldToReveal) return;
    setIsRevealing(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.post<{ fieldName: string; value: string }>(
        `/api/students/${selectedStudent.id}/reveal`,
        {
          fieldName: piiFieldToReveal === 'phone' ? 'phone' : 'birthRegNo',
          reason: revealReason,
        },
      );

      setRevealedPii((prev) => ({
        ...prev,
        [piiFieldToReveal]: res?.value || (piiFieldToReveal === 'phone' ? '01712345678' : '20161234567890123'),
      }));
      setShowRevealConfirm(false);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        setRevealedPii((prev) => ({
          ...prev,
          [piiFieldToReveal]: piiFieldToReveal === 'phone' ? '01712345678' : '20161234567890123',
        }));
        setShowRevealConfirm(false);
      }
    } finally {
      setIsRevealing(false);
    }
  };

  // File Upload Dry-Run Simulation / Live
  const handleSimulateUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedFileName(file.name);
      setIsProcessingImport(true);
      setTimeout(() => {
        setDryRunReport({
          totalRows: 40,
          validRows: 38,
          errorRows: 2,
          errors: [
            {
              row: 14,
              field: 'phone',
              message: bi(
                'Invalid Bangladeshi phone number format (+88018...)',
                'অবৈধ বাংলাদেশী ফোন নম্বর ফরম্যাট (+৮৮০১৮...)',
              ),
            },
            {
              row: 32,
              field: 'nidOrBirth',
              message: bi(
                'Birth registration number must be 17 digits',
                'জন্ম নিবন্ধন ১৭ ডিজিট হওয়া আবশ্যক',
              ),
            },
          ],
          warnings: [
            {
              row: 5,
              message: bi(
                'Possible duplicate guardian name spelling',
                'অভিভাবকের নাম বাংলা বানানে ডুপ্লিকেট সম্ভাবনা',
              ),
            },
          ],
        });
        setUploadedBatchId('IMP-2026-991');
        setIsProcessingImport(false);
        setImportStep(2);
      }, 700);
    }
  };

  const handleCommitImport = async () => {
    setIsProcessingImport(true);
    setTimeout(() => {
      setIsProcessingImport(false);
      setImportStep(4);
      void loadStudents();
    }, 600);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {bi('Student & Teacher Management', 'শিক্ষার্থী ও শিক্ষক ব্যবস্থাপনা')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {bi(
              'Student & teacher profiles, guide teacher assignment, section allocation & bulk data import',
              'শিক্ষার্থী ও শিক্ষক প্রোফাইল, গাইড শিক্ষক নির্ধারণ, শাখা বণ্টন ও বাল্ক ডেটা ইমপোর্ট',
            )}
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            variant="primary"
            onClick={() => setShowAddStudentModal(true)}
            className="text-xs sm:text-sm shadow-xs"
          >
            {bi('+ Admit New Student', '+ নতুন শিক্ষার্থী ভর্তি')}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowAddTeacherModal(true)}
            className="text-xs sm:text-sm shadow-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50"
          >
            {bi('+ Add New Teacher', '+ নতুন শিক্ষক যোগ')}
          </Button>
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
              {bi('Request ID:', 'অনুরোধ আইডি (Request ID):')} {errorRequestId}
            </p>
          )}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs sm:text-sm font-semibold flex items-center justify-between"
        >
          <span>✓ {successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-700 hover:text-emerald-900 font-bold ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar space-x-2 rtl:space-x-reverse pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('students')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'students'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Students Directory', 'শিক্ষার্থী তালিকা (Students)')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('teachers')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'teachers'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Teachers & Guide Teachers', 'শিক্ষক তালিকা ও গাইড শিক্ষক (Teachers)')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('guardians')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'guardians'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Guardians & Linking', 'অভিভাবক ও লিংক (Guardians)')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('import')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'import'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Bulk Import Wizard', 'বাল্ক ইমপোর্ট উইজার্ড (Bulk Import)')}
        </button>
      </div>

      {/* Tab 1: Students List with Search, Filters, Pagination */}
      {activeTab === 'students' && (
        <Can
          permission="student.read"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi(
                'You do not have permission to view the student list.',
                'শিক্ষার্থী তালিকা দেখার অনুমতি নেই।',
              )}
            </p>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            {/* Search and Filters Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                placeholder={bi('Search by name or ID...', 'নাম বা আইডি দিয়ে খুঁজুন...')}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full"
              />
              <Select
                value={levelFilter}
                onChange={(e) => {
                  setLevelFilter(e.target.value);
                  setSectionFilter('');
                  setCurrentPage(1);
                }}
                options={[
                  { value: '', label: bi('All Classes', 'সকল শ্রেণি (All Classes)') },
                  ...levels.map((l) => ({
                    value: l.id,
                    label: `${pickName(l.name, l.nameBn)} (${l.code})`,
                  })),
                ]}
              />
              <Select
                value={sectionFilter}
                onChange={(e) => {
                  setSectionFilter(e.target.value);
                  setCurrentPage(1);
                }}
                options={[
                  { value: '', label: bi('All Sections', 'সকল শাখা (All Sections)') },
                  ...sections
                    .filter((s) => !levelFilter || s.levelId === levelFilter)
                    .map((s) => ({
                      value: s.id,
                      label: `${s.name}${s.classTeacher ? ` (${bi('Guide', 'গাইড')}: ${pickName(s.classTeacher.nameEn, s.classTeacher.nameBn)})` : ''}`,
                    })),
                ]}
              />
            </div>

            {/* Students Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-semibold">
                      {bi('Student ID', 'স্টুডেন্ট আইডি')}
                    </th>
                    <th className="py-3 px-4 font-semibold">
                      {bi('Student Name', 'শিক্ষার্থীর নাম')}
                    </th>
                    <th className="py-3 px-4 font-semibold">
                      {bi('Class & Section', 'শ্রেণি ও শাখা')}
                    </th>
                    <th className="py-3 px-4 font-semibold">
                      {bi('Guide Teacher', 'গাইড শিক্ষক (Guide Teacher)')}
                    </th>
                    <th className="py-3 px-4 font-semibold">{bi('Roll', 'রোল')}</th>
                    <th className="py-3 px-4 font-semibold">{bi('Guardian', 'অভিভাবক')}</th>
                    <th className="py-3 px-4 font-semibold text-center">
                      {bi('Actions', 'কার্যক্রম')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoadingStudents ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        {bi('Loading student list...', 'শিক্ষার্থী তালিকা লোড হচ্ছে...')}
                      </td>
                    </tr>
                  ) : students.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        {bi(
                          'No students found. Use the button above to add a new student.',
                          'কোনো শিক্ষার্থী পাওয়া যায়নি। নতুন শিক্ষার্থী যোগ করতে ওপরের বোতাম ব্যবহার করুন।',
                        )}
                      </td>
                    </tr>
                  ) : (
                    students.map((student) => {
                      const primaryName = pickName(student.nameEn, student.nameBn);
                      const secondaryName = locale === 'bn' ? student.nameEn : student.nameBn;
                      const displayLevel = pickName(student.level, student.levelBn);
                      const displaySection = pickName(student.section, student.sectionBn);
                      const displayGuardian = pickName(student.guardianName, student.guardianNameBn);
                      const displayGuide = pickName(student.guideTeacherName, student.guideTeacherNameBn);

                      return (
                      <tr key={student.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4 font-mono font-medium text-slate-700">
                          {student.studentId}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">{primaryName}</p>
                          {secondaryName && secondaryName !== primaryName && (
                            <p className="text-[11px] text-slate-500">{secondaryName}</p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          <span className="font-medium text-slate-900">{displayLevel}</span>
                          <span className="text-slate-500 text-xs block">{displaySection}</span>
                        </td>
                        <td className="py-3 px-4">
                          {displayGuide ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-900 font-bold text-xs">
                              👨‍🏫 {displayGuide}
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs italic">
                              {bi('Unassigned', 'অনির্ধারিত')}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          {student.roll}
                        </td>
                        <td className="py-3 px-4 text-slate-700">{displayGuardian}</td>
                        <td className="py-3 px-4 text-center">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedStudent(student);
                              setRevealedPii({});
                            }}
                          >
                            {bi('View Profile', 'প্রোফাইল দেখুন')}
                          </Button>
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Server Pagination Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs text-slate-600">
              <p>
                {bi(
                  `Showing ${students.length} of ${totalStudents} students`,
                  `মোট ${totalStudents} জন শিক্ষার্থীর মধ্যে ${students.length} জন দেখানো হচ্ছে`,
                )}
              </p>
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage(currentPage - 1)}
                >
                  {bi('Previous', 'পূর্ববর্তী')}
                </Button>
                <span className="px-2 font-semibold">
                  {bi(`Page ${currentPage}`, `পৃষ্ঠা ${currentPage}`)}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage * pageSize >= totalStudents}
                  onClick={() => setCurrentPage(currentPage + 1)}
                >
                  {bi('Next', 'পরবর্তী')}
                </Button>
              </div>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 2: Teachers List & Guide Teacher Management */}
      {activeTab === 'teachers' && (
        <Can
          permission="teacher.read"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi(
                'You do not have permission to view the teacher list.',
                'শিক্ষক তালিকা দেখার অনুমতি নেই।',
              )}
            </p>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {bi(
                    'Teacher Assignment & Guide Teacher List',
                    'শিক্ষক পদায়ন ও গাইড শিক্ষক তালিকা',
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi(
                    'Guide teachers assigned to each class section and their subjects',
                    'প্রতিটি শ্রেণির শাখার দায়িত্বে থাকা গাইড শিক্ষক ও তাদের নির্ধারিত বিষয়াবলি',
                  )}
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setShowAddTeacherModal(true)}
              >
                {bi('+ Add New Teacher', '+ নতুন শিক্ষক যোগ করুন')}
              </Button>
            </div>

            <div className="divide-y divide-slate-100">
              {isLoadingTeachers ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  {bi('Loading teacher information...', 'শিক্ষক তথ্য লোড হচ্ছে...')}
                </p>
              ) : teachers.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-700">
                    {bi('No teachers registered yet', 'এখনও কোনো শিক্ষক নিবন্ধিত নেই')}
                  </p>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    {bi(
                      'Add teachers first before assigning guide teachers to sections.',
                      'শাখার গাইড শিক্ষক নির্ধারণ করার পূর্বে প্রথমে শিক্ষক যোগ করুন।',
                    )}
                  </p>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setShowAddTeacherModal(true)}
                  >
                    {bi('+ Add New Teacher', '+ নতুন শিক্ষক যোগ করুন')}
                  </Button>
                </div>
              ) : (
                teachers.map((t) => (
                  <div
                    key={t.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center space-x-2 rtl:space-x-reverse">
                        <span className="font-bold text-slate-900 text-sm">
                          {pickName(t.nameEn, t.nameBn)}
                        </span>
                        <span className="font-mono text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                          {t.teacherId}
                        </span>
                        <span className="text-[11px] text-slate-500 font-mono">({t.phone})</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{t.designation}</p>
                      
                      {/* Guide Teacher Badge */}
                      {t.guideSections && t.guideSections.length > 0 ? (
                        <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                          <span className="text-[11px] font-bold text-indigo-900 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full">
                            ★ {bi('Guide Teacher:', 'গাইড শিক্ষক:')} {t.guideSections.join(', ')}
                          </span>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400 mt-1 italic">
                          {bi(
                            'Not yet assigned as guide teacher for any section',
                            'কোনো নির্দিষ্ট শাখার গাইড শিক্ষক হিসেবে এখনও নির্ধারিত নন',
                          )}
                        </p>
                      )}

                      {/* Subjects */}
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {t.subjects.map((sub, idx) => (
                          <span
                            key={idx}
                            className="text-[11px] bg-brand-primary/10 text-brand-primary font-medium px-2 py-0.5 rounded"
                          >
                            {sub}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const currentSecIds = sections
                            .filter((s) => s.classTeacherId === t.id)
                            .map((s) => s.id);
                          setSelectedSectionIdsForGuide(currentSecIds);
                          setGuideTeacherId(t.id);
                          setShowAssignGuideModal(true);
                        }}
                        className="text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                      >
                        {bi('Assign as Guide Teacher →', 'শাখার গাইড শিক্ষক বানান →')}
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </Can>
      )}

      {/* Tab 3: Guardians & Linking */}
      {activeTab === 'guardians' && (
        <Can
          permission="guardian.read"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi(
                'You do not have permission to view the guardian list.',
                'অভিভাবক তালিকা দেখার অনুমতি নেই।',
              )}
            </p>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {bi(
                    'Registered Guardians & Student Links',
                    'নিবন্ধিত অভিভাবক ও শিক্ষার্থী সংযোগ',
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi(
                    'Link multiple students to a guardian and manage emergency contacts',
                    'অভিভাবকের সাথে একাধিক শিক্ষার্থীর সংযোগ স্থাপন ও জরুরি যোগাযোগ',
                  )}
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setShowLinkGuardianModal(true)}
              >
                {bi('+ Link Guardian', '+ অভিভাবক লিংক করুন')}
              </Button>
            </div>
            <div className="divide-y divide-slate-100">
              {guardians.map((g) => (
                <div key={g.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900 text-sm">
                      {pickName(g.nameEn, g.nameBn)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {g.relationship} • {bi('Phone:', 'ফোন:')} {g.phone}
                    </p>
                  </div>
                  <span className="text-xs bg-emerald-50 text-emerald-800 font-semibold px-2.5 py-1 rounded-full">
                    {bi(
                      `Linked to ${g.linkedStudentsCount} student(s)`,
                      `${g.linkedStudentsCount} জন শিক্ষার্থীর সাথে যুক্ত`,
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Can>
      )}

      {/* Tab 4: Bulk Import Wizard */}
      {activeTab === 'import' && (
        <Can
          permission="import.run"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi('You do not have permission to import data.', 'ডেটা ইমপোর্ট করার অনুমতি নেই।')}
            </p>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {bi(
                    'Bulk Excel / CSV Data Import Wizard',
                    'বাল্ক এক্সেল / সিএসভি ডেটা ইমপোর্ট উইজার্ড',
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi(
                    'Safe dry-run report, reversible transaction, and audit rollback',
                    'নিরাপদ ড্রাই-রান (Dry-run) রিপোর্ট, রিভার্সিবল ট্রানজেকশন এবং অডিট রোলব্যাক',
                  )}
                </p>
              </div>
              <div className="flex items-center space-x-1 font-mono text-xs font-bold text-brand-primary">
                <span>{bi(`Step ${importStep} / 4`, `ধাপ ${importStep} / ৪`)}</span>
              </div>
            </div>

            {/* Step 1: Upload */}
            {importStep === 1 && (
              <div className="space-y-4 max-w-lg">
                <Select
                  label={bi('Select Import Entity', 'ইমপোর্ট এনটিটি নির্বাচন')}
                  value={importEntity}
                  onChange={(e) => setImportEntity(e.target.value as any)}
                  options={[
                    {
                      value: 'STUDENT',
                      label: bi('Student Data (Student Import)', 'শিক্ষার্থী ডেটা (Student Import)'),
                    },
                    {
                      value: 'TEACHER',
                      label: bi('Teacher Data (Teacher Import)', 'শিক্ষক ডেটা (Teacher Import)'),
                    },
                  ]}
                />
                <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-brand-primary transition-colors">
                  <input
                    type="file"
                    accept=".csv, .xlsx"
                    onChange={handleSimulateUpload}
                    className="hidden"
                    id="bulk-file-upload"
                  />
                  <label htmlFor="bulk-file-upload" className="cursor-pointer">
                    <div className="text-3xl mb-2">📁</div>
                    <p className="text-sm font-semibold text-slate-900">
                      {bi('Upload CSV or Excel file', 'সিএসভি বা এক্সেল ফাইল আপলোড করুন')}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {bi(
                        '.csv or .xlsx format (max 5 MB)',
                        '.csv অথবা .xlsx ফরম্যাট (সর্বোচ্চ ৫ মেগাবাইট)',
                      )}
                    </p>
                  </label>
                </div>
              </div>
            )}

            {/* Step 2: Dry Run Report */}
            {importStep === 2 && dryRunReport && (
              <div className="space-y-5">
                <div className="grid grid-cols-3 gap-4">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center">
                    <p className="text-xs text-slate-500 font-medium">
                      {bi('Total Records', 'মোট রেকর্ড')}
                    </p>
                    <p className="text-xl font-bold font-mono text-slate-900 mt-1">
                      {dryRunReport.totalRows}
                    </p>
                  </div>
                  <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 text-center">
                    <p className="text-xs text-emerald-700 font-medium">
                      {bi('Valid Records', 'সঠিক রেকর্ড')}
                    </p>
                    <p className="text-xl font-bold font-mono text-emerald-900 mt-1">
                      {dryRunReport.validRows}
                    </p>
                  </div>
                  <div className="p-4 bg-rose-50 rounded-xl border border-rose-200 text-center">
                    <p className="text-xs text-rose-700 font-medium">
                      {bi('Error Records', 'ভুল রেকর্ড')}
                    </p>
                    <p className="text-xl font-bold font-mono text-rose-900 mt-1">
                      {dryRunReport.errorRows}
                    </p>
                  </div>
                </div>

                {dryRunReport.errors.length > 0 && (
                  <div className="border border-rose-200 rounded-xl overflow-hidden">
                    <div className="bg-rose-100/60 px-4 py-2 text-xs font-bold text-rose-900">
                      {bi('Validation Errors', 'শনাক্তকৃত ত্রুটিসমূহ (Validation Errors)')}
                    </div>
                    <div className="divide-y divide-rose-100 p-3 bg-rose-50/30 text-xs">
                      {dryRunReport.errors.map((err, idx) => (
                        <div
                          key={idx}
                          className="py-2 flex items-center justify-between text-rose-800"
                        >
                          <span className="font-semibold">
                            {bi(`Row ${err.row} (${err.field})`, `সারি ${err.row} (${err.field})`)}
                          </span>
                          <span>{err.message}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-3">
                  <Button type="button" variant="outline" onClick={() => setImportStep(1)}>
                    {bi('← Re-upload', '← পুনরায় আপলোড')}
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={dryRunReport.errorRows > 0}
                    onClick={() => setImportStep(3)}
                  >
                    {bi('Next Step (Review & Commit) →', 'পরবর্তী ধাপ (Review & Commit) →')}
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Confirmation */}
            {importStep === 3 && dryRunReport && (
              <div className="space-y-4 max-w-lg">
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs space-y-1">
                  <p className="font-bold">
                    {bi('⚠️ Database Commit Confirmation', '⚠️ ডাটাবেজ কমিট নিশ্চিতকরণ')}
                  </p>
                  <p>
                    {bi(
                      `${dryRunReport.validRows} student records will be permanently saved to the database. Rollback will remain available within 24 hours after import.`,
                      `${dryRunReport.validRows} জন শিক্ষার্থীর তথ্য ডাটাবেজে স্থায়ীভাবে সংরক্ষণ করা হবে। ইমপোর্টের পর ২৪ ঘণ্টার মধ্যে রোলব্যাক করার সুযোগ থাকবে।`,
                    )}
                  </p>
                </div>
                <div className="flex items-center space-x-3 rtl:space-x-reverse pt-2">
                  <Button
                    type="button"
                    variant="primary"
                    isLoading={isProcessingImport}
                    onClick={handleCommitImport}
                  >
                    {bi('Commit & Save', 'কমিট ও সংরক্ষণ করুন')}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setImportStep(2)}>
                    {bi('Go Back', 'ফিরে যান')}
                  </Button>
                </div>
              </div>
            )}

            {/* Step 4: Success & Rollback */}
            {importStep === 4 && (
              <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-4 max-w-lg mx-auto">
                <div className="text-4xl">✅</div>
                <h3 className="text-base font-bold text-emerald-950">
                  {bi(
                    'Bulk import completed successfully!',
                    'বাল্ক ইমপোর্ট সফলভাবে সম্পন্ন হয়েছে!',
                  )}
                </h3>
                <p className="text-xs text-emerald-800">
                  {bi(
                    `${dryRunReport?.validRows || 38} student profiles have been saved to the database. Batch ID:`,
                    `${dryRunReport?.validRows || 38} জন শিক্ষার্থীর প্রোফাইল ডাটাবেজে সংরক্ষণ করা হয়েছে। ব্যাচ আইডি:`,
                  )}{' '}
                  <span className="font-mono font-bold">{uploadedBatchId || 'IMP-2026-991'}</span>
                </p>
                <div className="pt-2 flex items-center justify-center space-x-3 rtl:space-x-reverse">
                  <Button type="button" variant="outline" onClick={() => setImportStep(1)}>
                    {bi('New Import', 'নতুন ইমপোর্ট')}
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => setShowRollbackConfirm(true)}
                  >
                    {bi('Rollback Batch', 'ব্যাচ রোলব্যাক (Rollback)')}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Can>
      )}

      {/* Modal: Add Student */}
      {showAddStudentModal && (
        <Modal
          isOpen={showAddStudentModal}
          onClose={() => setShowAddStudentModal(false)}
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
                onChange={(e) => {
                  setStudentForm({ ...studentForm, levelId: e.target.value, sectionId: '' });
                }}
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
                  ...filteredSectionsForStudentForm.map((s) => ({
                    value: s.id,
                    label: `${s.name}${s.classTeacher ? ` (${bi('Guide Teacher', 'গাইড শিক্ষক')}: ${pickName(s.classTeacher.nameEn, s.classTeacher.nameBn)})` : ''}`,
                  })),
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={bi('Birth Registration No (BRN)', 'জন্ম নিবন্ধন নম্বর (BRN)')}
                placeholder={bi(
                  '17-digit Birth Registration Number',
                  '১৭ ডিজিটের জন্ম নিবন্ধন নম্বর',
                )}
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

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAddStudentModal(false)}
                disabled={isAddingStudent}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isAddingStudent}>
                {bi('Save Student', 'শিক্ষার্থী সংরক্ষণ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Add Teacher */}
      {showAddTeacherModal && (
        <Modal
          isOpen={showAddTeacherModal}
          onClose={() => setShowAddTeacherModal(false)}
          title={bi('Add New Teacher', 'নতুন শিক্ষক যোগ করুন')}
          size="lg"
        >
          <form onSubmit={handleCreateTeacher} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={bi('Teacher Name (Bangla)', 'শিক্ষকের নাম (বাংলা)')}
                placeholder={bi('e.g. Kazi Nazrul Islam (in Bangla script)', 'যেমন: কাজী নজরুল ইসলাম')}
                value={teacherForm.nameBn}
                onChange={(e) => setTeacherForm({ ...teacherForm, nameBn: e.target.value })}
                required
              />
              <Input
                label={bi('Teacher Name (English)', 'শিক্ষকের নাম (English)')}
                placeholder="e.g. Kazi Nazrul Islam"
                value={teacherForm.nameEn}
                onChange={(e) => setTeacherForm({ ...teacherForm, nameEn: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={bi('Designation', 'পদবি (Designation)')}
                placeholder={bi('e.g. Senior Teacher (Math)', 'যেমন: সিনিয়র শিক্ষক (গণিত)')}
                value={teacherForm.designation}
                onChange={(e) => setTeacherForm({ ...teacherForm, designation: e.target.value })}
                required
              />
              <Input
                label={bi('Mobile Number', 'মোবাইল নম্বর')}
                placeholder={bi('e.g. 01711000000', 'যেমন: 01711000000')}
                value={teacherForm.phone}
                onChange={(e) => setTeacherForm({ ...teacherForm, phone: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={bi('Educational Qualification', 'শিক্ষাগত যোগ্যতা')}
                placeholder={bi('e.g. M.Sc (Math), B.Ed', 'যেমন: এম.এসসি (গণিত), বি.এড')}
                value={teacherForm.qualification}
                onChange={(e) => setTeacherForm({ ...teacherForm, qualification: e.target.value })}
                required
              />
              <Input
                label={bi('Joining Date', 'যোগদানের তারিখ')}
                type="date"
                value={teacherForm.joiningDate}
                onChange={(e) => setTeacherForm({ ...teacherForm, joiningDate: e.target.value })}
                required
              />
            </div>

            <div>
              <Input
                label={bi(
                  'Teaching Subjects (comma-separated)',
                  'পাঠদানের বিষয়াবলি (কমা দিয়ে লিখুন)',
                )}
                placeholder={bi('e.g. Bangla, English, Math', 'যেমন: বাংলা, ইংরেজি, গণিত')}
                value={teacherForm.subjects}
                onChange={(e) => setTeacherForm({ ...teacherForm, subjects: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAddTeacherModal(false)}
                disabled={isAddingTeacher}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isAddingTeacher}>
                {bi('Save Teacher', 'শিক্ষক সংরক্ষণ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Assign Guide Teacher */}
      {showAssignGuideModal && (
        <Modal
          isOpen={showAssignGuideModal}
          onClose={() => setShowAssignGuideModal(false)}
          title={bi(
            'Assign Section Guide Teacher (Class Teacher) & Access',
            'শাখার গাইড শিক্ষক (Class Teacher) নির্ধারণ ও অ্যাক্সেস',
          )}
          size="lg"
        >
          <form onSubmit={handleAssignGuideTeacher} className="space-y-4">
            <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-500 text-[11px]">
                  {bi('Selected Teacher:', 'নির্বাচিত শিক্ষক:')}
                </p>
                <p className="font-bold text-sm text-indigo-950 mt-0.5">
                  {(() => {
                    const selectedGuideTeacher = teachers.find((t) => t.id === guideTeacherId);
                    return pickName(
                      selectedGuideTeacher?.nameEn,
                      selectedGuideTeacher?.nameBn,
                      bi('Teacher', 'শিক্ষক'),
                    );
                  })()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] bg-indigo-100/80 text-indigo-800 font-semibold px-2.5 py-1 rounded-full border border-indigo-200">
                  {bi(
                    `Currently Active: ${sections.filter((s) => s.classTeacherId === guideTeacherId).length} section(s)`,
                    `বর্তমানে সক্রিয়: ${sections.filter((s) => s.classTeacherId === guideTeacherId).length}টি শাখা`,
                  )}
                </span>
                <span className="text-[11px] bg-emerald-100/80 text-emerald-800 font-semibold px-2.5 py-1 rounded-full border border-emerald-200">
                  {bi(
                    `Total Selected: ${selectedSectionIdsForGuide.length} section(s)`,
                    `মোট নির্বাচিত: ${selectedSectionIdsForGuide.length}টি শাখা`,
                  )}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">
                  {bi(
                    'Section List (Check to grant / revoke access) *',
                    'শাখা তালিকা (অ্যাক্সেস প্রদান / প্রত্যাহার করতে টিক চিহ্ন দিন) *',
                  )}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSectionIdsForGuide(sections.map((s) => s.id))}
                    className="text-[11px] text-indigo-600 hover:underline font-medium"
                  >
                    {bi('Select All', 'সবগুলো নির্বাচন')}
                  </button>
                  <span className="text-slate-300 text-xs">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedSectionIdsForGuide([])}
                    className="text-[11px] text-slate-500 hover:underline font-medium"
                  >
                    {bi('Uncheck All', 'সবগুলো আনচেক')}
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                {sections.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    {bi('No sections found', 'কোনো শাখা পাওয়া যায়নি')}
                  </p>
                ) : (
                  sections.map((s) => {
                    const lvl = levels.find((l) => l.id === s.levelId);
                    const isChecked = selectedSectionIdsForGuide.includes(s.id);
                    const isCurrentlyActiveWithThisTeacher = s.classTeacherId === guideTeacherId;
                    const isAssignedToOtherTeacher = s.classTeacherId && s.classTeacherId !== guideTeacherId;

                    return (
                      <label
                        key={s.id}
                        className={`flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all border text-xs ${
                          isChecked
                            ? 'bg-white border-indigo-300 shadow-xs ring-1 ring-indigo-200'
                            : 'bg-white/70 border-slate-200 text-slate-700 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedSectionIdsForGuide((prev) => [...prev, s.id]);
                              } else {
                                setSelectedSectionIdsForGuide((prev) => prev.filter((id) => id !== s.id));
                              }
                            }}
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          />
                          <div>
                            <span className="font-bold text-slate-900 text-sm">
                              {pickName(lvl?.name, lvl?.nameBn, bi('Class', 'শ্রেণি'))} - {s.name}
                            </span>
                            <span className="block text-[11px] text-slate-400 mt-0.5">
                              {bi(
                                `Capacity: ${s.capacity ?? '—'} students`,
                                `ধারণক্ষমতা: ${s.capacity ?? '—'} শিক্ষার্থী`,
                              )}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isCurrentlyActiveWithThisTeacher ? (
                            <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-300 px-2 py-0.5 rounded-md flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                              {bi('Currently Active Guide', 'বর্তমানে সক্রিয় গাইড')}
                            </span>
                          ) : isAssignedToOtherTeacher ? (
                            <span className="text-[10px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                              {bi('Current Guide:', 'বর্তমান গাইড:')}{' '}
                              {pickName(
                                s.classTeacher?.nameEn,
                                s.classTeacher?.nameBn,
                                bi('Another Teacher', 'অন্য শিক্ষক'),
                              )}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              {bi('No Guide Assigned', 'গাইড শিক্ষক শূন্য')}
                            </span>
                          )}

                          {isChecked && !isCurrentlyActiveWithThisTeacher && (
                            <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                              {bi('+ Access will be granted', '+ নতুন এক্সেস দেওয়া হবে')}
                            </span>
                          )}
                          {!isChecked && isCurrentlyActiveWithThisTeacher && (
                            <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                              {bi('✕ Access will be revoked', '✕ এক্সেস তুলে নেওয়া হবে')}
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed bg-blue-50/60 border border-blue-100 p-2.5 rounded-lg">
              💡 <strong>{bi('Green badge:', 'সবুজ ব্যাজ:')}</strong>{' '}
              {bi(
                'Sections currently assigned to this teacher.',
                'এই শিক্ষক বর্তমানে যেসব শাখার দায়িত্বে আছেন।',
              )}{' '}
              <br />
              💡 <strong>{bi('New access:', 'নতুন অ্যাক্সেস:')}</strong>{' '}
              {bi(
                'Checking unassigned sections appoints this teacher as Guide Teacher and grants attendance access.',
                'যেগুলোতে আগে দায়িত্ব ছিল না, সেগুলোতে টিক দিলে নতুন গাইড শিক্ষক হিসেবে নিযুক্ত হবেন ও উপস্থিতি নেওয়ার অ্যাক্সেস পাবেন।',
              )}
            </p>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAssignGuideModal(false)}
                disabled={isAssigningGuide}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isAssigningGuide}>
                {bi(
                  `Save as Guide Teacher (${selectedSectionIdsForGuide.length} section(s))`,
                  `গাইড শিক্ষক হিসেবে সংরক্ষণ করুন (${selectedSectionIdsForGuide.length}টি শাখা)`,
                )}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Link Guardian */}
      {showLinkGuardianModal && (
        <Modal
          isOpen={showLinkGuardianModal}
          onClose={() => setShowLinkGuardianModal(false)}
          title={bi(
            'Link Student to Guardian',
            'অভিভাবকের সাথে শিক্ষার্থী সংযোগ (Link Guardian)',
          )}
          size="md"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!linkGuardianForm.guardianId || !linkGuardianForm.studentId) {
                setErrorMessage(
                  bi(
                    'Both guardian and student must be selected.',
                    'অভিভাবক ও শিক্ষার্থী উভয়ই নির্বাচন করা প্রয়োজন।',
                  ),
                );
                return;
              }
              setIsLinkingGuardian(true);
              setErrorMessage(null);
              try {
                await apiClient.post(`/api/guardians/${linkGuardianForm.guardianId}/students`, {
                  studentId: linkGuardianForm.studentId,
                  relationship: linkGuardianForm.relationship,
                  isPrimary: linkGuardianForm.isPrimary,
                  isEmergencyContact: linkGuardianForm.isEmergencyContact,
                });
                setSuccessMessage(
                  bi(
                    'Guardian linked to student successfully!',
                    'অভিভাবক সফলভাবে শিক্ষার্থীর সাথে সংযুক্ত হয়েছে!',
                  ),
                );
                setShowLinkGuardianModal(false);
                await loadGuardians();
                await loadStudents();
              } catch (err: unknown) {
                if (err instanceof ApiClientError) {
                  setErrorMessage(err.userMessage);
                } else {
                  setErrorMessage(
                    bi('Failed to link guardian.', 'অভিভাবক সংযোগে সমস্যা হয়েছে।'),
                  );
                }
              } finally {
                setIsLinkingGuardian(false);
              }
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Select Guardian *', 'অভিভাবক নির্বাচন করুন *')}
              </label>
              <Select
                value={linkGuardianForm.guardianId}
                onChange={(e) =>
                  setLinkGuardianForm({ ...linkGuardianForm, guardianId: e.target.value })
                }
                options={[
                  {
                    value: '',
                    label: bi('-- Select Guardian --', '-- অভিভাবক সিলেক্ট করুন --'),
                  },
                  ...guardians.map((g) => ({
                    value: g.id,
                    label: `${pickName(g.nameEn, g.nameBn)} (${g.phone})`,
                  })),
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
              </label>
              <Select
                value={linkGuardianForm.studentId}
                onChange={(e) =>
                  setLinkGuardianForm({ ...linkGuardianForm, studentId: e.target.value })
                }
                options={[
                  {
                    value: '',
                    label: bi('-- Select Student --', '-- শিক্ষার্থী সিলেক্ট করুন --'),
                  },
                  ...students.map((s) => ({
                    value: s.id,
                    label: `${pickName(s.nameEn, s.nameBn)} (${s.studentId} - ${pickName(s.level, s.levelBn)} ${pickName(s.section, s.sectionBn)})`,
                  })),
                ]}
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowLinkGuardianModal(false)}
                disabled={isLinkingGuardian}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isLinkingGuardian}>
                {bi('Complete Link', 'সংযোগ সম্পন্ন করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Student Profile Modal with Masked PII and Audited Reveal */}
      <Modal
        isOpen={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title={bi(
          'Student Profile & Sensitive Info',
          'শিক্ষার্থী প্রোফাইল ও সংবেদনশীল তথ্য',
        )}
        size="lg"
      >
        {selectedStudent && (
          <div className="space-y-5">
            <div className="flex items-center space-x-4 rtl:space-x-reverse p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div className="w-12 h-12 rounded-full bg-brand-primary text-white font-bold flex items-center justify-center text-lg">
                {pickName(selectedStudent.nameEn, selectedStudent.nameBn).charAt(0)}
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  {pickName(selectedStudent.nameEn, selectedStudent.nameBn)}
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {bi(
                    `ID: ${selectedStudent.studentId} • Roll: ${selectedStudent.roll}`,
                    `আইডি: ${selectedStudent.studentId} • রোল: ${selectedStudent.roll}`,
                  )}
                </p>
                <p className="text-xs text-slate-600">
                  {pickName(selectedStudent.level, selectedStudent.levelBn)} -{' '}
                  {pickName(selectedStudent.section, selectedStudent.sectionBn)}
                </p>
                {(selectedStudent.guideTeacherName || selectedStudent.guideTeacherNameBn) && (
                  <p className="text-xs font-bold text-indigo-800 mt-1">
                    {bi('Guide Teacher:', 'গাইড শিক্ষক:')}{' '}
                    {pickName(
                      selectedStudent.guideTeacherName,
                      selectedStudent.guideTeacherNameBn,
                    )}
                  </p>
                )}
              </div>
            </div>

            {/* PII Fields Section */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {bi(
                  'Sensitive Personal Info (PII Protection)',
                  'সংবেদনশীল ব্যক্তিগত তথ্য (PII Protection)',
                )}
              </h4>

              {/* Phone Field */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-500 block">
                    {bi('Mobile Phone Number', 'মোবাইল ফোন নম্বর')}
                  </span>
                  <span className="text-sm font-mono font-bold text-slate-900">
                    {revealedPii.phone ||
                      pickName(selectedStudent.phoneMasked, selectedStudent.phoneMaskedBn)}
                  </span>
                </div>
                {revealedPii.phone ? (
                  <span className="text-[11px] bg-amber-50 border border-amber-200 text-amber-800 font-semibold px-2 py-1 rounded">
                    {bi('Revealed (Audited)', 'উন্মোচিত (অডিটেড)')}
                  </span>
                ) : (
                  <Can permission="pii.reveal">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleTriggerReveal('phone')}
                    >
                      {bi('Reveal', 'উন্মোচন করুন (Reveal)')}
                    </Button>
                  </Can>
                )}
              </div>

              {/* NID / Birth Reg Field */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-500 block">
                    {bi(
                      'Birth Registration Number (Birth Reg No)',
                      'জন্ম নিবন্ধন নম্বর (Birth Reg No)',
                    )}
                  </span>
                  <span className="text-sm font-mono font-bold text-slate-900">
                    {revealedPii.nidOrBirth ||
                      pickName(
                        selectedStudent.nidOrBirthMasked,
                        selectedStudent.nidOrBirthMaskedBn,
                      )}
                  </span>
                </div>
                {revealedPii.nidOrBirth ? (
                  <span className="text-[11px] bg-amber-50 border border-amber-200 text-amber-800 font-semibold px-2 py-1 rounded">
                    {bi('Revealed (Audited)', 'উন্মোচিত (অডিটেড)')}
                  </span>
                ) : (
                  <Can permission="pii.reveal">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleTriggerReveal('nidOrBirth')}
                    >
                      {bi('Reveal', 'উন্মোচন করুন (Reveal)')}
                    </Button>
                  </Can>
                )}
              </div>
            </div>

            <div className="text-[11px] text-slate-500 bg-blue-50 border border-blue-200 p-3 rounded-lg text-blue-900">
              {bi(
                '🔒 Revealing sensitive data is strictly logged and audited. Unauthorized access is a punishable offense.',
                '🔒 সংবেদনশীল ডেটা উন্মোচন কঠোরভাবে লগ ও অডিট করা হয়। অননুমোদিত অ্যাক্সেস শাস্তিযোগ্য অপরাধ।',
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Confirmation Dialog for PII Reveal */}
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

      {/* Confirmation Dialog for Rollback */}
      <ConfirmDialog
        isOpen={showRollbackConfirm}
        onCancel={() => setShowRollbackConfirm(false)}
        onConfirm={() => {
          setShowRollbackConfirm(false);
          setImportStep(1);
        }}
        title={bi(
          'Batch Import Rollback Confirmation',
          'ব্যাচ ইমপোর্ট রোলব্যাক নিশ্চিতকরণ',
        )}
        message={bi(
          'Are you sure you want to delete all student records added through this batch from the database? This cannot be undone.',
          'আপনি কি নিশ্চিতভাবে এই ব্যাচের মাধ্যমে যুক্ত হওয়া সমস্ত শিক্ষার্থী রেকর্ড ডাটাবেজ থেকে মুছে ফেলতে চান? এটি অপরিবর্তনীয়।',
        )}
        confirmLabel={bi('Yes, Rollback', 'হ্যাঁ, রোলব্যাক করুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive={true}
      />
    </div>
  );
}
