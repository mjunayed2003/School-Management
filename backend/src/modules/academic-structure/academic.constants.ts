import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ACADEMIC_AUDIT_ACTIONS = {
  YEAR_CREATED: 'ACADEMIC_YEAR_CREATED',
  YEAR_UPDATED: 'ACADEMIC_YEAR_UPDATED',
  YEAR_ACTIVATED: 'ACADEMIC_YEAR_ACTIVATED',
  YEAR_CLOSED: 'ACADEMIC_YEAR_CLOSED',
  CLOSED_YEAR_MODIFIED: 'ACADEMIC_CLOSED_YEAR_MODIFIED',
  TEMPLATE_APPLIED: 'ACADEMIC_TEMPLATE_APPLIED',
  LEVEL_CREATED: 'ACADEMIC_LEVEL_CREATED',
  LEVEL_UPDATED: 'ACADEMIC_LEVEL_UPDATED',
  LEVEL_DELETED: 'ACADEMIC_LEVEL_DELETED',
  SECTION_CREATED: 'ACADEMIC_SECTION_CREATED',
  SECTION_UPDATED: 'ACADEMIC_SECTION_UPDATED',
  SECTION_DELETED: 'ACADEMIC_SECTION_DELETED',
  SUBJECT_CREATED: 'ACADEMIC_SUBJECT_CREATED',
  SUBJECT_UPDATED: 'ACADEMIC_SUBJECT_UPDATED',
  SUBJECT_DELETED: 'ACADEMIC_SUBJECT_DELETED',
  TEACHER_ASSIGNED: 'ACADEMIC_TEACHER_ASSIGNED',
  TEACHER_UNASSIGNED: 'ACADEMIC_TEACHER_UNASSIGNED',
} as const;

export interface InstitutionTemplateData {
  institutionType: string;
  name: string;
  description: string;
  levels: Array<{ name: string; nameBn?: string; code: string; orderIndex: number }>;
  shifts: Array<{ name: string; startTime: string; endTime: string }>;
  departments: Array<{ name: string; nameBn?: string; code: string }>;
  subjectGroups: Array<{ name: string; nameBn?: string; code: string }>;
  subjects: Array<{
    name: string;
    nameBn?: string;
    nameEn?: string;
    nameAr?: string;
    code: string;
    type: 'THEORY' | 'PRACTICAL' | 'BOTH';
    creditHours?: number;
    passRule?: string;
    isOptional?: boolean;
  }>;
}

const currentDir =
  typeof __dirname !== 'undefined' ? __dirname : dirname(fileURLToPath(import.meta.url));
const templatesDir = join(currentDir, 'templates');

function loadTemplateJson(filename: string): InstitutionTemplateData {
  try {
    const raw = readFileSync(join(templatesDir, filename), 'utf8');
    return JSON.parse(raw) as InstitutionTemplateData;
  } catch (err) {
    // Fallback when bundled in tests or alternative root
    const fallbackPath = join(process.cwd(), 'src/modules/academic-structure/templates', filename);
    const raw = readFileSync(fallbackPath, 'utf8');
    return JSON.parse(raw) as InstitutionTemplateData;
  }
}

export const INSTITUTION_TEMPLATES: Record<string, InstitutionTemplateData> = {
  KG: loadTemplateJson('kg.template.json'),
  SCHOOL: loadTemplateJson('school.template.json'),
  MADRASA: loadTemplateJson('madrasa.template.json'),
  COLLEGE: loadTemplateJson('college.template.json'),
  POLYTECHNIC: loadTemplateJson('polytechnic.template.json'),
};
