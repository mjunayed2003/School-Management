export type PeopleTab = 'students' | 'teachers' | 'guardians' | 'import';

export interface StudentGuardianSummary {
  guardianId: string;
  relationship: string;
  isPrimary: boolean;
  isEmergencyContact: boolean;
  nameEn: string;
  nameBn?: string | null;
  email?: string | null;
  phone: string;
}

export interface StudentItem {
  id: string;
  studentId: string;
  nameBn: string;
  nameEn: string;
  nameAr?: string | null | undefined;
  fatherName?: string | null | undefined;
  motherName?: string | null | undefined;
  dateOfBirth?: string | undefined;
  gender?: string | undefined;
  religion?: string | null | undefined;
  bloodGroup?: string | null | undefined;
  status?: string | undefined;
  previousInstitution?: string | null | undefined;
  address?: Record<string, unknown> | null | undefined;
  createdAt?: string | undefined;
  updatedAt?: string | undefined;
  levelId?: string | null | undefined;
  sectionId?: string | null | undefined;
  level: string;
  levelBn?: string | undefined;
  section: string;
  sectionBn?: string | undefined;
  roll: number | string;
  phoneMasked: string;
  phoneMaskedBn?: string | undefined;
  nidOrBirthMasked: string;
  nidOrBirthMaskedBn?: string | undefined;
  guardianName: string;
  guardianNameBn?: string | undefined;
  guardianPhoneMasked?: string | undefined;
  guardians?: StudentGuardianSummary[] | undefined;
  canViewProfile?: boolean | undefined;
  guideTeacherName?: string | undefined;
  guideTeacherNameBn?: string | undefined;
}

export interface TeacherItem {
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

export interface GuardianItem {
  id: string;
  nameBn: string;
  nameEn: string;
  relationship: string;
  phone: string;
  email?: string | null;
  occupation?: string | null;
  linkedStudentsCount: number;
}

export interface AcademicLevel {
  id: string;
  name: string;
  nameBn?: string | null;
  code: string;
}

export interface SectionSubjectAssignment {
  id: string;
  sectionId?: string;
  subjectId: string;
  teacherId: string;
  subject?: {
    id: string;
    name: string;
    nameBn?: string | null;
    code?: string;
  };
  teacher?: {
    id: string;
    nameEn: string;
    nameBn: string;
  };
}

export interface AcademicSection {
  id: string;
  name: string;
  capacity?: number;
  levelId: string;
  academicYearId: string;
  classTeacherId?: string | null;
  attendanceMode?: 'DAILY' | 'SUBJECT_WISE';
  classTeacher?: {
    id: string;
    nameBn: string;
    nameEn: string;
    designation: string;
  } | null;
  sectionSubjectTeachers?: SectionSubjectAssignment[];
}

export interface AcademicYear {
  id: string;
  name: string;
  status: string;
}

export interface DryRunReportData {
  totalRows: number;
  validRows: number;
  errorRows: number;
  errors: Array<{ row: number; field: string; message: string }>;
  warnings: Array<{ row: number; message: string }>;
}

export interface RawStudentApi {
  id: string;
  studentCode?: string;
  nameBn: string;
  nameEn: string;
  nameAr?: string | null;
  fatherName?: string | null;
  motherName?: string | null;
  dateOfBirth?: string;
  gender?: string;
  religion?: string | null;
  bloodGroup?: string | null;
  status?: string;
  previousInstitution?: string | null;
  address?: Record<string, unknown> | null;
  createdAt?: string;
  updatedAt?: string;
  currentLevelId?: string | null;
  currentSectionId?: string | null;
  currentRollNumber?: string | null;
  birthRegNo?: string;
  canViewProfile?: boolean;
  guardians?: StudentGuardianSummary[];
}

export interface RawTeacherApi {
  id: string;
  nameBn: string;
  nameEn: string;
  designation: string;
  subjects?: string[];
  phone?: string;
}

export interface RawGuardianApi {
  id: string;
  nameBn?: string | null;
  nameEn: string;
  relationshipType?: string;
  phone?: string;
  email?: string | null;
  occupation?: string | null;
  linkedStudentsCount?: number;
}

export interface PeopleInitialData {
  hydratedFromServer: boolean;
  levels: AcademicLevel[];
  sections: AcademicSection[];
  academicYears: AcademicYear[];
  activeYear: AcademicYear | null;
  students: StudentItem[];
  totalStudents: number;
  teachers: TeacherItem[];
  guardians: GuardianItem[];
}

export function mapRawStudents(
  rawList: RawStudentApi[],
  levels: AcademicLevel[],
  sections: AcademicSection[],
): StudentItem[] {
  return rawList.map((s) => {
    const matchedLevel = levels.find((l) => l.id === s.currentLevelId);
    const matchedSection = sections.find((sec) => sec.id === s.currentSectionId);
    const guardian = s.guardians?.[0];
    return {
      id: s.id,
      studentId: s.studentCode || `ST-${s.id.slice(0, 8)}`,
      nameBn: s.nameBn,
      nameEn: s.nameEn,
      nameAr: s.nameAr ?? null,
      fatherName: s.fatherName ?? null,
      motherName: s.motherName ?? null,
      dateOfBirth: s.dateOfBirth,
      gender: s.gender,
      religion: s.religion ?? null,
      bloodGroup: s.bloodGroup ?? null,
      status: s.status || 'ACTIVE',
      previousInstitution: s.previousInstitution ?? null,
      address: s.address ?? null,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
      levelId: s.currentLevelId,
      sectionId: s.currentSectionId,
      level: matchedLevel?.name || matchedLevel?.nameBn || 'Unassigned',
      levelBn: matchedLevel?.nameBn || matchedLevel?.name || 'অনির্ধারিত',
      section: matchedSection?.name || 'Unassigned',
      sectionBn: matchedSection?.name || 'অনির্ধারিত',
      roll: s.currentRollNumber || '—',
      phoneMasked: guardian?.phone || '—',
      phoneMaskedBn: guardian?.phone || '—',
      nidOrBirthMasked: s.birthRegNo || '—',
      nidOrBirthMaskedBn: s.birthRegNo || '—',
      guardianName: guardian?.nameEn || guardian?.nameBn || `Guardian of ${s.nameEn || s.nameBn}`,
      guardianNameBn: guardian?.nameBn || guardian?.nameEn || `${s.nameBn || s.nameEn} এর অভিভাবক`,
      guardians: s.guardians ?? [],
      canViewProfile: s.canViewProfile,
      guideTeacherName:
        matchedSection?.classTeacher?.nameEn || matchedSection?.classTeacher?.nameBn,
      guideTeacherNameBn:
        matchedSection?.classTeacher?.nameBn || matchedSection?.classTeacher?.nameEn,
    };
  });
}

export function mapRawTeachers(
  rawList: RawTeacherApi[],
  levels: AcademicLevel[],
  sections: AcademicSection[],
): TeacherItem[] {
  return rawList.map((t) => {
    const guideSecs = sections
      .filter((sec) => sec.classTeacherId === t.id)
      .map((sec) => {
        const lvl = levels.find((l) => l.id === sec.levelId);
        return `${lvl?.name || lvl?.nameBn || ''} - ${sec.name}`.trim();
      });

    return {
      id: t.id,
      teacherId: `TCH-${t.id.slice(0, 5).toUpperCase()}`,
      nameBn: t.nameBn,
      nameEn: t.nameEn,
      designation: t.designation,
      subjects: t.subjects && t.subjects.length > 0 ? t.subjects : ['General Subjects'],
      sections: guideSecs.length > 0 ? guideSecs : ['—'],
      phone: t.phone || '—',
      guideSections: guideSecs,
    };
  });
}

export function mapRawGuardians(rawList: RawGuardianApi[]): GuardianItem[] {
  return rawList.map((g) => ({
    id: g.id,
    nameBn: g.nameBn || g.nameEn,
    nameEn: g.nameEn,
    relationship: g.relationshipType || 'GUARDIAN',
    phone: g.phone || '—',
    email: g.email ?? null,
    occupation: g.occupation ?? null,
    linkedStudentsCount: typeof g.linkedStudentsCount === 'number' ? g.linkedStudentsCount : 0,
  }));
}
