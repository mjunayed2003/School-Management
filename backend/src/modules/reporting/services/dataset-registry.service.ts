import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import type {
  Gender,
  InvoiceStatus,
  Prisma,
  StudentAttendanceStatus,
  StudentStatus,
  TeacherStatus,
} from '@prisma/client';
import { REPORTING_PERMISSIONS } from '../reporting.constants.js';
import type { DatasetFieldDefinition, PredefinedDataset } from '../reporting.types.js';

@Injectable()
export class DatasetRegistryService {
  private readonly datasets = new Map<string, PredefinedDataset>();

  constructor() {
    this.registerBuiltinDatasets();
  }

  registerDataset(dataset: PredefinedDataset): void {
    this.datasets.set(dataset.datasetId, dataset);
  }

  getDataset(datasetId: string): PredefinedDataset | undefined {
    return this.datasets.get(datasetId);
  }

  listDatasets(): Array<Omit<PredefinedDataset, 'resolveQuery'>> {
    return Array.from(this.datasets.values()).map(
      ({ resolveQuery: _resolveQuery, ...rest }) => rest,
    );
  }

  /**
   * Validates selected fields against dataset allowlist and verifies sensitivity permissions.
   */
  validateAndFilterFields(
    dataset: PredefinedDataset,
    requestedFields: string[],
    hasSensitivePermission: boolean,
    includeSensitive = false,
  ): DatasetFieldDefinition[] {
    const fieldMap = new Map(dataset.fields.map((f) => [f.id, f]));
    const validated: DatasetFieldDefinition[] = [];

    for (const fieldId of requestedFields) {
      const fieldDef = fieldMap.get(fieldId);
      if (!fieldDef) {
        throw new BadRequestException(
          `Field '${fieldId}' is not allowlisted for dataset '${dataset.datasetId}'`,
        );
      }

      // Check sensitivity: SENSITIVE and RESTRICTED require report.sensitive permission
      if (fieldDef.sensitivity === 'SENSITIVE' || fieldDef.sensitivity === 'RESTRICTED') {
        if (!includeSensitive || !hasSensitivePermission) {
          throw new ForbiddenException(
            `Access to sensitive field '${fieldId}' requires '${REPORTING_PERMISSIONS.REPORT_SENSITIVE}' permission`,
          );
        }
      }

      validated.push(fieldDef);
    }

    return validated;
  }

  private registerBuiltinDatasets(): void {
    // 1. Students Enrollment Dataset
    this.registerDataset({
      datasetId: 'students_enrollment',
      nameBn: 'শিক্ষার্থী ভর্তি ও পরিসংখ্যান',
      nameEn: 'Student Enrollment Statistics',
      description: 'Comprehensive student profile, enrollment, and demographic data',
      category: 'Academic',
      fields: [
        {
          id: 'studentCode',
          labelBn: 'শিক্ষার্থী কোড',
          labelEn: 'Student Code',
          dataType: 'string',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'contains', 'in'],
        },
        {
          id: 'nameBn',
          labelBn: 'নাম (বাংলা)',
          labelEn: 'Name (Bangla)',
          dataType: 'string',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'contains'],
        },
        {
          id: 'nameEn',
          labelBn: 'নাম (ইংরেজি)',
          labelEn: 'Name (English)',
          dataType: 'string',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'contains'],
        },
        {
          id: 'gender',
          labelBn: 'লিঙ্গ',
          labelEn: 'Gender',
          dataType: 'enum',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'in'],
        },
        {
          id: 'rollNo',
          labelBn: 'রোল নম্বর',
          labelEn: 'Roll Number',
          dataType: 'number',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'gt', 'gte', 'lt', 'lte', 'between'],
        },
        {
          id: 'status',
          labelBn: 'অবস্থা',
          labelEn: 'Status',
          dataType: 'enum',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'in'],
        },
        {
          id: 'branchId',
          labelBn: 'ক্যাম্পাস / শাখা আইডি',
          labelEn: 'Branch ID',
          dataType: 'string',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: false,
          allowedOperators: ['eq', 'in'],
        },
        // Sensitive Fields
        {
          id: 'phone',
          labelBn: 'মোবাইল নম্বর',
          labelEn: 'Phone Number',
          dataType: 'string',
          sensitivity: 'SENSITIVE',
          requiredPermission: REPORTING_PERMISSIONS.REPORT_SENSITIVE,
          filterable: false,
          sortable: false,
          allowedOperators: ['eq'],
        },
        {
          id: 'healthAllergies',
          labelBn: 'স্বাস্থ্য ও অ্যালার্জি তথ্য',
          labelEn: 'Health & Allergies',
          dataType: 'string',
          sensitivity: 'SENSITIVE',
          requiredPermission: REPORTING_PERMISSIONS.REPORT_SENSITIVE,
          filterable: false,
          sortable: false,
          allowedOperators: [],
        },
        {
          id: 'nidEncrypted',
          labelBn: 'এনআইডি (সুরক্ষিত)',
          labelEn: 'Encrypted NID',
          dataType: 'string',
          sensitivity: 'RESTRICTED',
          requiredPermission: REPORTING_PERMISSIONS.REPORT_SENSITIVE,
          filterable: false,
          sortable: false,
          allowedOperators: [],
        },
      ],
      defaultFields: ['studentCode', 'nameBn', 'nameEn', 'gender', 'rollNo', 'status'],
      resolveQuery: async (tx, params) => {
        const where: Prisma.StudentWhereInput = {
          tenantId: params.tenantId,
          deletedAt: null,
        };

        if (params.activeBranchId && !params.isOrgWide) {
          where.branchId = params.activeBranchId;
        }

        // Apply allowlisted filters
        for (const f of params.filters ?? []) {
          if (f.field === 'gender') where.gender = String(f.value) as Gender;
          if (f.field === 'status') where.status = String(f.value) as StudentStatus;
          if (f.field === 'branchId' && params.isOrgWide) {
            where.branchId = String(f.value);
          }
          if (f.field === 'studentCode') {
            if (f.operator === 'eq') where.studentCode = String(f.value);
            if (f.operator === 'contains') {
              where.studentCode = { contains: String(f.value), mode: 'insensitive' };
            }
          }
          if (f.field === 'nameBn') {
            if (f.operator === 'eq') where.nameBn = String(f.value);
            if (f.operator === 'contains') {
              where.nameBn = { contains: String(f.value), mode: 'insensitive' };
            }
          }
          if (f.field === 'nameEn') {
            if (f.operator === 'eq') where.nameEn = String(f.value);
            if (f.operator === 'contains') {
              where.nameEn = { contains: String(f.value), mode: 'insensitive' };
            }
          }
          if (f.field === 'rollNo' && f.operator === 'eq') {
            where.currentRollNumber = String(f.value);
          }
        }

        const totalCount = await tx.student.count({ where });
        const items = await tx.student.findMany({
          where,
          take: params.limit,
          skip: params.offset,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            studentCode: true,
            nameBn: true,
            nameEn: true,
            gender: true,
            currentRollNumber: true,
            status: true,
            branchId: true,
            birthRegNo: true,
            healthRecord: {
              select: { allergiesEncrypted: true },
            },
            guardians: {
              where: { deletedAt: null },
              take: 1,
              orderBy: { isPrimary: 'desc' },
              select: {
                guardian: { select: { phone: true } },
              },
            },
          },
        });

        const rows = items.map((s) => {
          const guardianPhone = s.guardians?.[0]?.guardian?.phone;
          const hasAllergies = Boolean(s.healthRecord?.allergiesEncrypted);
          return {
            studentCode: s.studentCode,
            nameBn: s.nameBn,
            nameEn: s.nameEn,
            gender: s.gender,
            rollNo: s.currentRollNumber ?? null,
            status: s.status,
            branchId: s.branchId ?? null,
            ...(params.selectedFields.includes('phone')
              ? { phone: guardianPhone ? '[ENCRYPTED_PHONE]' : 'N/A' }
              : {}),
            ...(params.selectedFields.includes('healthAllergies')
              ? { healthAllergies: hasAllergies ? '[ENCRYPTED_HEALTH_RECORD]' : 'N/A' }
              : {}),
            ...(params.selectedFields.includes('nidEncrypted')
              ? { nidEncrypted: s.birthRegNo ? '[ENCRYPTED_BIRTH_REG]' : 'N/A' }
              : {}),
          };
        });

        return {
          rows,
          totalCount,
          hasMore: params.offset + items.length < totalCount,
        };
      },
    });

    // 2. Attendance Summary Dataset
    this.registerDataset({
      datasetId: 'attendance_summary',
      nameBn: 'উপস্থিতির সারসংক্ষেপ',
      nameEn: 'Attendance Summary',
      description: 'Daily student attendance records, punch times, and status',
      category: 'Attendance',
      fields: [
        {
          id: 'date',
          labelBn: 'তারিখ',
          labelEn: 'Date',
          dataType: 'date',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'gt', 'gte', 'lt', 'lte', 'between'],
        },
        {
          id: 'studentId',
          labelBn: 'শিক্ষার্থী আইডি',
          labelEn: 'Student ID',
          dataType: 'string',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: false,
          allowedOperators: ['eq', 'in'],
        },
        {
          id: 'status',
          labelBn: 'উপস্থিতির অবস্থা',
          labelEn: 'Attendance Status',
          dataType: 'enum',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'in'],
        },
        {
          id: 'branchId',
          labelBn: 'ক্যাম্পাস আইডি',
          labelEn: 'Branch ID',
          dataType: 'string',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: false,
          allowedOperators: ['eq'],
        },
      ],
      defaultFields: ['date', 'studentId', 'status', 'branchId'],
      resolveQuery: async (tx, params) => {
        const where: Prisma.StudentAttendanceRecordWhereInput = {
          tenantId: params.tenantId,
        };

        if (params.activeBranchId && !params.isOrgWide) {
          where.student = { branchId: params.activeBranchId };
        }

        for (const f of params.filters ?? []) {
          if (f.field === 'status') where.status = String(f.value) as StudentAttendanceStatus;
          if (f.field === 'studentId') where.studentId = String(f.value);
          if (f.field === 'branchId' && params.isOrgWide) {
            where.student = { branchId: String(f.value) };
          }
          if (f.field === 'date' && f.operator === 'eq' && typeof f.value === 'string') {
            const parsed = new Date(`${f.value}T00:00:00.000Z`);
            if (!Number.isNaN(parsed.getTime())) {
              where.date = parsed;
            }
          }
        }

        const totalCount = await tx.studentAttendanceRecord.count({ where });
        const items = await tx.studentAttendanceRecord.findMany({
          where,
          take: params.limit,
          skip: params.offset,
          orderBy: { date: 'desc' },
          include: {
            student: { select: { branchId: true } },
          },
        });

        const rows = items.map((r) => ({
          date: r.date.toISOString().split('T')[0],
          studentId: r.studentId,
          status: r.status,
          branchId: r.student?.branchId ?? null,
        }));

        return {
          rows,
          totalCount,
          hasMore: params.offset + items.length < totalCount,
        };
      },
    });

    // 3. Fee Collection & Dues Aging Dataset
    this.registerDataset({
      datasetId: 'fee_collection_aging',
      nameBn: 'ফি আদায় ও বকেয়া বিশ্লেষণ',
      nameEn: 'Fee Collection and Dues Aging',
      description: 'Invoices, collected amounts, pending balances, and aging buckets',
      category: 'Finance',
      fields: [
        {
          id: 'invoiceNumber',
          labelBn: 'ইনভয়েস নম্বর',
          labelEn: 'Invoice Number',
          dataType: 'string',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'contains'],
        },
        {
          id: 'studentId',
          labelBn: 'শিক্ষার্থী আইডি',
          labelEn: 'Student ID',
          dataType: 'string',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: false,
          allowedOperators: ['eq'],
        },
        {
          id: 'totalAmountPoisha',
          labelBn: 'মোট ফি (পয়সা)',
          labelEn: 'Total Amount (Poisha)',
          dataType: 'number',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: true,
          allowedOperators: ['gt', 'gte', 'lt', 'lte'],
        },
        {
          id: 'paidAmountPoisha',
          labelBn: 'আদায়কৃত ফি (পয়সা)',
          labelEn: 'Paid Amount (Poisha)',
          dataType: 'number',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: true,
          allowedOperators: ['gt', 'gte', 'lt', 'lte'],
        },
        {
          id: 'dueAmountPoisha',
          labelBn: 'বকেয়া ফি (পয়সা)',
          labelEn: 'Due Amount (Poisha)',
          dataType: 'number',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: true,
          allowedOperators: ['gt', 'gte', 'lt', 'lte'],
        },
        {
          id: 'agingBucket',
          labelBn: 'বকেয়া বয়স সীমা',
          labelEn: 'Aging Bucket',
          dataType: 'string',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: false,
          allowedOperators: ['eq', 'in'],
        },
        {
          id: 'status',
          labelBn: 'স্ট্যাটাস',
          labelEn: 'Status',
          dataType: 'enum',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'in'],
        },
      ],
      defaultFields: [
        'invoiceNumber',
        'studentId',
        'totalAmountPoisha',
        'paidAmountPoisha',
        'dueAmountPoisha',
        'agingBucket',
        'status',
      ],
      resolveQuery: async (tx, params) => {
        const where: Prisma.InvoiceWhereInput = {
          tenantId: params.tenantId,
        };

        if (params.activeBranchId && !params.isOrgWide) {
          where.student = { branchId: params.activeBranchId };
        }

        for (const f of params.filters ?? []) {
          if (f.field === 'status') where.status = String(f.value) as InvoiceStatus;
          if (f.field === 'studentId') where.studentId = String(f.value);
          if (f.field === 'invoiceNumber') {
            where.invoiceNumber =
              f.operator === 'contains'
                ? { contains: String(f.value), mode: 'insensitive' }
                : String(f.value);
          }
        }

        const totalCount = await tx.invoice.count({ where });
        const items = await tx.invoice.findMany({
          where,
          take: params.limit,
          skip: params.offset,
          orderBy: { createdAt: 'desc' },
        });

        const rows = items.map((inv) => {
          const total = Number(inv.totalNetAmount ?? 0);
          const paid = Number(inv.paidAmount ?? 0);
          const due = Math.max(0, total - paid);
          let agingBucket = '0-30 Days';
          const diffDays = Math.floor((Date.now() - inv.dueDate.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays > 60) agingBucket = '60+ Days';
          else if (diffDays > 30) agingBucket = '31-60 Days';

          return {
            invoiceNumber: inv.invoiceNumber,
            studentId: inv.studentId,
            totalAmountPoisha: total,
            paidAmountPoisha: paid,
            dueAmountPoisha: due,
            agingBucket,
            status: inv.status,
          };
        });

        return {
          rows,
          totalCount,
          hasMore: params.offset + items.length < totalCount,
        };
      },
    });

    // 4. Exam Results Analysis Dataset
    this.registerDataset({
      datasetId: 'exam_results_analysis',
      nameBn: 'পরীক্ষার ফলাফল বিশ্লেষণ',
      nameEn: 'Exam Results Analysis',
      description: 'Exam marks, GPA distributions, letter grades, and pass/fail statistics',
      category: 'Exams',
      fields: [
        {
          id: 'examId',
          labelBn: 'পরীক্ষা আইডি',
          labelEn: 'Exam ID',
          dataType: 'string',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: false,
          allowedOperators: ['eq'],
        },
        {
          id: 'studentId',
          labelBn: 'শিক্ষার্থী আইডি',
          labelEn: 'Student ID',
          dataType: 'string',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: false,
          allowedOperators: ['eq'],
        },
        {
          id: 'obtainedMarks',
          labelBn: 'প্রাপ্ত নম্বর',
          labelEn: 'Obtained Marks',
          dataType: 'number',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['gt', 'gte', 'lt', 'lte'],
        },
        {
          id: 'gpa',
          labelBn: 'জিপিএ',
          labelEn: 'GPA',
          dataType: 'number',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['gt', 'gte', 'lt', 'lte'],
        },
        {
          id: 'letterGrade',
          labelBn: 'লেটার গ্রেড',
          labelEn: 'Letter Grade',
          dataType: 'string',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'in'],
        },
        {
          id: 'isPass',
          labelBn: 'উত্তীর্ণের অবস্থা',
          labelEn: 'Pass Status',
          dataType: 'boolean',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq'],
        },
      ],
      defaultFields: ['examId', 'studentId', 'obtainedMarks', 'gpa', 'letterGrade', 'isPass'],
      resolveQuery: async (tx, params) => {
        const where: Prisma.ExamResultWhereInput = {
          tenantId: params.tenantId,
        };

        if (params.activeBranchId && !params.isOrgWide) {
          where.student = { branchId: params.activeBranchId };
        }

        for (const f of params.filters ?? []) {
          if (f.field === 'examId') where.examId = String(f.value);
          if (f.field === 'studentId') where.studentId = String(f.value);
          if (f.field === 'letterGrade') where.letterGrade = String(f.value);
          if (f.field === 'isPass') {
            where.isPass = f.value === true || String(f.value).toLowerCase() === 'true';
          }
        }

        const totalCount = await tx.examResult.count({ where });
        const items = await tx.examResult.findMany({
          where,
          take: params.limit,
          skip: params.offset,
          orderBy: { createdAt: 'desc' },
        });

        const rows = items.map((r) => ({
          examId: r.examId,
          studentId: r.studentId,
          obtainedMarks: Number(r.totalObtainedMarks ?? 0),
          gpa: Number(r.gpa ?? 0),
          letterGrade: r.letterGrade,
          isPass: r.isPass,
        }));

        return {
          rows,
          totalCount,
          hasMore: params.offset + items.length < totalCount,
        };
      },
    });

    // 5. Teacher Workload Dataset
    this.registerDataset({
      datasetId: 'teacher_workload',
      nameBn: 'শিক্ষকদের কর্মভার ও কার্যকাল',
      nameEn: 'Teacher Workload',
      description: 'Teacher profiles, designations, assigned sections, and workload periods',
      category: 'HR',
      fields: [
        {
          id: 'nameBn',
          labelBn: 'শিক্ষকের নাম (বাংলা)',
          labelEn: 'Teacher Name (Bangla)',
          dataType: 'string',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'contains'],
        },
        {
          id: 'nameEn',
          labelBn: 'শিক্ষকের নাম (ইংরেজি)',
          labelEn: 'Teacher Name (English)',
          dataType: 'string',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'contains'],
        },
        {
          id: 'designation',
          labelBn: 'পদবি',
          labelEn: 'Designation',
          dataType: 'string',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'in'],
        },
        {
          id: 'status',
          labelBn: 'অবস্থা',
          labelEn: 'Status',
          dataType: 'enum',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq'],
        },
        // Sensitive Fields
        {
          id: 'salaryAmountPoisha',
          labelBn: 'বেতন (পয়সা)',
          labelEn: 'Salary (Poisha)',
          dataType: 'number',
          sensitivity: 'SENSITIVE',
          requiredPermission: REPORTING_PERMISSIONS.REPORT_SENSITIVE,
          filterable: false,
          sortable: false,
          allowedOperators: [],
        },
        {
          id: 'phone',
          labelBn: 'মোবাইল',
          labelEn: 'Phone',
          dataType: 'string',
          sensitivity: 'SENSITIVE',
          requiredPermission: REPORTING_PERMISSIONS.REPORT_SENSITIVE,
          filterable: false,
          sortable: false,
          allowedOperators: [],
        },
      ],
      defaultFields: ['nameBn', 'nameEn', 'designation', 'status'],
      resolveQuery: async (tx, params) => {
        const where: Prisma.TeacherWhereInput = {
          tenantId: params.tenantId,
          deletedAt: null,
        };

        if (params.activeBranchId && !params.isOrgWide) {
          where.branchId = params.activeBranchId;
        }

        for (const f of params.filters ?? []) {
          if (f.field === 'status') where.status = String(f.value) as TeacherStatus;
          if (f.field === 'designation') where.designation = String(f.value);
          if (f.field === 'nameBn') {
            where.nameBn =
              f.operator === 'contains'
                ? { contains: String(f.value), mode: 'insensitive' }
                : String(f.value);
          }
          if (f.field === 'nameEn') {
            where.nameEn =
              f.operator === 'contains'
                ? { contains: String(f.value), mode: 'insensitive' }
                : String(f.value);
          }
        }

        const totalCount = await tx.teacher.count({ where });
        const items = await tx.teacher.findMany({
          where,
          take: params.limit,
          skip: params.offset,
          orderBy: { createdAt: 'desc' },
          include: {
            salaryAssignments: {
              where: { isActive: true },
              take: 1,
              orderBy: { effectiveFrom: 'desc' },
              select: {
                id: true,
                salaryStructure: { select: { name: true } },
              },
            },
          },
        });

        const rows = items.map((t) => {
          const activeSalary = t.salaryAssignments?.[0];
          return {
            nameBn: t.nameBn,
            nameEn: t.nameEn,
            designation: t.designation,
            status: t.status,
            ...(params.selectedFields.includes('salaryAmountPoisha')
              ? {
                  salaryAmountPoisha: activeSalary
                    ? activeSalary.salaryStructure?.name
                      ? `${activeSalary.salaryStructure.name} (Encrypted)`
                      : 'Assigned (Encrypted)'
                    : 'Not assigned',
                }
              : {}),
            ...(params.selectedFields.includes('phone')
              ? { phone: t.phone ? '[ENCRYPTED_PHONE]' : 'N/A' }
              : {}),
          };
        });

        return {
          rows,
          totalCount,
          hasMore: params.offset + items.length < totalCount,
        };
      },
    });

    // 6. Library Usage Dataset
    this.registerDataset({
      datasetId: 'library_usage',
      nameBn: 'গ্রন্থাগার ব্যবহারের রিপোর্ট',
      nameEn: 'Library Usage',
      description: 'Library book circulation, issued books, and overdue status',
      category: 'Library',
      fields: [
        {
          id: 'accessionNumber',
          labelBn: 'একসেশন নম্বর',
          labelEn: 'Accession Number',
          dataType: 'string',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'contains'],
        },
        {
          id: 'borrowerId',
          labelBn: 'গ্রহীতা আইডি',
          labelEn: 'Borrower ID',
          dataType: 'string',
          sensitivity: 'INTERNAL',
          filterable: true,
          sortable: false,
          allowedOperators: ['eq'],
        },
        {
          id: 'isOverdue',
          labelBn: 'দেরিতে জমা অবস্থা',
          labelEn: 'Overdue Status',
          dataType: 'boolean',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq'],
        },
      ],
      defaultFields: ['accessionNumber', 'borrowerId', 'isOverdue'],
      resolveQuery: async (tx, params) => {
        const where: Prisma.LibraryIssueWhereInput = {
          tenantId: params.tenantId,
        };

        const totalCount = await tx.libraryIssue.count({ where });
        const items = await tx.libraryIssue.findMany({
          where,
          take: params.limit,
          skip: params.offset,
          orderBy: { createdAt: 'desc' },
        });

        const rows = items.map((iss) => ({
          accessionNumber: iss.copyId,
          borrowerId: iss.memberId,
          isOverdue: iss.status === 'OVERDUE',
        }));

        return {
          rows,
          totalCount,
          hasMore: params.offset + items.length < totalCount,
        };
      },
    });

    // 7. Transport Usage Dataset
    this.registerDataset({
      datasetId: 'transport_usage',
      nameBn: 'পরিবহন ব্যবহারের রিপোর্ট',
      nameEn: 'Transport Usage',
      description: 'Bus routes, vehicle registrations, and subscribed students',
      category: 'Logistics',
      fields: [
        {
          id: 'routeName',
          labelBn: 'রুটের নাম',
          labelEn: 'Route Name',
          dataType: 'string',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'contains'],
        },
        {
          id: 'vehicleNumber',
          labelBn: 'গাড়ি নম্বর',
          labelEn: 'Vehicle Number',
          dataType: 'string',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'contains'],
        },
        {
          id: 'capacity',
          labelBn: 'আসন সংখ্যা',
          labelEn: 'Capacity',
          dataType: 'number',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['gt', 'gte', 'lt', 'lte'],
        },
      ],
      defaultFields: ['routeName', 'vehicleNumber', 'capacity'],
      resolveQuery: async (tx, params) => {
        const where: Prisma.TransportRouteWhereInput = {
          tenantId: params.tenantId,
        };

        const totalCount = await tx.transportRoute.count({ where });
        const items = await tx.transportRoute.findMany({
          where,
          take: params.limit,
          skip: params.offset,
          orderBy: { createdAt: 'desc' },
          include: {
            assignedVehicles: {
              select: { registrationNumber: true, capacity: true },
            },
          },
        });

        const rows = items.map((r) => {
          const vehicles = r.assignedVehicles ?? [];
          return {
            routeName: r.name,
            vehicleNumber:
              vehicles.length > 0
                ? vehicles.map((v) => v.registrationNumber).join(', ')
                : 'Unassigned',
            capacity: vehicles.reduce((sum, v) => sum + Number(v.capacity || 0), 0),
          };
        });

        return {
          rows,
          totalCount,
          hasMore: params.offset + items.length < totalCount,
        };
      },
    });

    // 8. Government EMIS Enrollment Breakdown Dataset
    this.registerDataset({
      datasetId: 'emis_enrollment',
      nameBn: 'ইএমআইএস শিক্ষার্থী তথ্য (বোর্ড ও সরকারি)',
      nameEn: 'EMIS Enrollment Report',
      description: 'Official ministry/board breakdown by grade, gender, and special categories',
      category: 'Government',
      fields: [
        {
          id: 'classLevel',
          labelBn: 'শ্রেণি',
          labelEn: 'Class Level',
          dataType: 'string',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq', 'in'],
        },
        {
          id: 'boysCount',
          labelBn: 'ছাত্র সংখ্যা',
          labelEn: 'Boys Count',
          dataType: 'number',
          sensitivity: 'PUBLIC',
          filterable: false,
          sortable: true,
          allowedOperators: [],
        },
        {
          id: 'girlsCount',
          labelBn: 'ছাত্রী সংখ্যা',
          labelEn: 'Girls Count',
          dataType: 'number',
          sensitivity: 'PUBLIC',
          filterable: false,
          sortable: true,
          allowedOperators: [],
        },
        {
          id: 'totalCount',
          labelBn: 'মোট শিক্ষার্থী',
          labelEn: 'Total Count',
          dataType: 'number',
          sensitivity: 'PUBLIC',
          filterable: false,
          sortable: true,
          allowedOperators: [],
        },
      ],
      defaultFields: ['classLevel', 'boysCount', 'girlsCount', 'totalCount'],
      resolveQuery: async (tx, params) => {
        const [levels, students] = await Promise.all([
          tx.level.findMany({
            where: { tenantId: params.tenantId },
            orderBy: { orderIndex: 'asc' },
          }),
          tx.student.findMany({
            where: {
              tenantId: params.tenantId,
              deletedAt: null,
              ...(params.activeBranchId && !params.isOrgWide
                ? { branchId: params.activeBranchId }
                : {}),
            },
            select: { currentLevelId: true, gender: true },
          }),
        ]);

        const countsByLevel = new Map<string, { boys: number; girls: number; total: number }>();
        for (const st of students) {
          if (!st.currentLevelId) continue;
          const entry = countsByLevel.get(st.currentLevelId) ?? { boys: 0, girls: 0, total: 0 };
          entry.total += 1;
          if (st.gender === 'MALE') entry.boys += 1;
          else if (st.gender === 'FEMALE') entry.girls += 1;
          countsByLevel.set(st.currentLevelId, entry);
        }

        const rows = levels.map((lvl) => {
          const stats = countsByLevel.get(lvl.id) ?? { boys: 0, girls: 0, total: 0 };
          return {
            classLevel: lvl.nameBn || lvl.name,
            boysCount: stats.boys,
            girlsCount: stats.girls,
            totalCount: stats.total,
          };
        });

        return {
          rows,
          totalCount: rows.length,
          hasMore: false,
        };
      },
    });
  }
}
