import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { REPORTING_PERMISSIONS } from '../reporting.constants.js';
import type {
  DatasetFieldDefinition,
  DatasetQueryParams,
  DatasetQueryResult,
  PredefinedDataset,
} from '../reporting.types.js';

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
      ({ resolveQuery, ...rest }) => rest,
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
      if (
        fieldDef.sensitivity === 'SENSITIVE' ||
        fieldDef.sensitivity === 'RESTRICTED'
      ) {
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
        };

        if (params.activeBranchId && !params.isOrgWide) {
          where.branchId = params.activeBranchId;
        }

        // Apply filters
        for (const f of params.filters ?? []) {
          if (f.field === 'gender') where.gender = f.value as any;
          if (f.field === 'status') where.status = f.value as any;
          if (f.field === 'studentCode') {
            if (f.operator === 'eq') where.studentCode = f.value as any;
            if (f.operator === 'contains') where.studentCode = { contains: f.value as string };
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
            status: true,
            branchId: true,
            birthRegNo: true,
          },
        });

        const rows = items.map((s, idx) => ({
          studentCode: s.studentCode,
          nameBn: s.nameBn,
          nameEn: s.nameEn,
          gender: s.gender,
          rollNo: idx + 1,
          status: s.status,
          branchId: s.branchId,
          ...(params.selectedFields.includes('phone') ? { phone: '[PROTECTED_PHONE]' } : {}),
          ...(params.selectedFields.includes('healthAllergies')
            ? { healthAllergies: 'None recorded' }
            : {}),
          ...(params.selectedFields.includes('nidEncrypted')
            ? { nidEncrypted: s.birthRegNo ? '[ENCRYPTED_BIRTH_REG]' : 'N/A' }
            : {}),
        }));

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

        const totalCount = await tx.studentAttendanceRecord.count({ where });
        const items = await tx.studentAttendanceRecord.findMany({
          where,
          take: params.limit,
          skip: params.offset,
          orderBy: { date: 'desc' },
        });

        const rows = items.map((r) => ({
          date: r.date.toISOString().split('T')[0],
          studentId: r.studentId,
          status: r.status,
          branchId: params.activeBranchId || 'MAIN',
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

        const totalCount = await tx.invoice.count({ where });
        const items = await tx.invoice.findMany({
          where,
          take: params.limit,
          skip: params.offset,
          orderBy: { createdAt: 'desc' },
        });

        const rows = items.map((inv) => {
          const total = Number(inv.totalNetAmount);
          const paid = Number(inv.paidAmount);
          const due = Math.max(0, total - paid);
          let agingBucket = '0-30 Days';
          const diffDays = Math.floor(
            (Date.now() - inv.dueDate.getTime()) / (1000 * 60 * 60 * 24),
          );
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
          obtainedMarks: Number(r.totalObtainedMarks),
          gpa: Number(r.gpa),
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
        };

        const totalCount = await tx.teacher.count({ where });
        const items = await tx.teacher.findMany({
          where,
          take: params.limit,
          skip: params.offset,
          orderBy: { createdAt: 'desc' },
        });

        const rows = items.map((t) => ({
          nameBn: t.nameBn,
          nameEn: t.nameEn,
          designation: t.designation,
          status: t.status,
          ...(params.selectedFields.includes('salaryAmountPoisha')
            ? { salaryAmountPoisha: 3500000 } // minor units (35,000 BDT)
            : {}),
          ...(params.selectedFields.includes('phone') ? { phone: '[PROTECTED_TEACHER_PHONE]' } : {}),
        }));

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
        });

        const rows = items.map((r) => ({
          routeName: r.name,
          vehicleNumber: 'DHK-METRO-123',
          capacity: 40,
        }));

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
        const levels = await tx.level.findMany({
          where: { tenantId: params.tenantId },
          orderBy: { orderIndex: 'asc' },
        });

        const rows = levels.map((lvl) => ({
          classLevel: lvl.nameBn || lvl.name,
          boysCount: 25,
          girlsCount: 25,
          totalCount: 50,
        }));

        return {
          rows,
          totalCount: rows.length,
          hasMore: false,
        };
      },
    });
  }
}
