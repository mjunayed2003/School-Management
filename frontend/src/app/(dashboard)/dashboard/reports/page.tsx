'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { Can } from '@/components/auth/can';
import { LockIcon, ShieldCheckIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';

interface DatasetField {
  id: string;
  labelBn: string;
  labelEn: string;
  dataType: string;
  sensitivity: 'PUBLIC' | 'INTERNAL' | 'SENSITIVE' | 'RESTRICTED';
  requiredPermission?: string;
  filterable: boolean;
  sortable: boolean;
  allowedOperators: string[];
}

interface DatasetItem {
  datasetId: string;
  nameBn: string;
  nameEn: string;
  descriptionBn: string;
  descriptionEn: string;
  category: string;
  defaultFields: string[];
  fields: DatasetField[];
}

interface SavedReportItem {
  id: string;
  name: string;
  description?: string;
  datasetId: string;
  selectedFields: string[];
  isPublic: boolean;
  createdAt: string;
}

interface ScheduledItem {
  id: string;
  reportDefinitionId: string;
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  format: 'CSV' | 'XLSX' | 'PDF';
  recipientEmails: string[];
  status: 'ACTIVE' | 'PAUSED';
  nextRunAt: string;
}

interface ExportItem {
  exportId: string;
  datasetId: string;
  format: string;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  downloadUrl?: string | undefined;
  rowCount?: number | undefined;
  expiresAt?: string | undefined;
  createdAt: string;
}

const BUILTIN_DATASETS: DatasetItem[] = [
  {
    datasetId: 'students_enrollment',
    nameBn: 'শিক্ষার্থী ভর্তি ও পরিসংখ্যান',
    nameEn: 'Student Enrollment Statistics',
    descriptionBn: 'শিক্ষার্থীদের প্রোফাইল, লিঙ্গভিত্তিক পরিসংখ্যান এবং শ্রেণিভিত্তিক তথ্য',
    descriptionEn: 'Student profiles, gender breakdown, and class-wise enrollment details',
    category: 'Academic',
    defaultFields: ['studentCode', 'nameBn', 'nameEn', 'gender', 'rollNo', 'status'],
    fields: [
      {
        id: 'studentCode',
        labelBn: 'শিক্ষার্থী কোড',
        labelEn: 'Student Code',
        dataType: 'string',
        sensitivity: 'INTERNAL',
        filterable: true,
        sortable: true,
        allowedOperators: ['eq', 'contains'],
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
        allowedOperators: ['eq'],
      },
      {
        id: 'rollNo',
        labelBn: 'রোল নম্বর',
        labelEn: 'Roll Number',
        dataType: 'number',
        sensitivity: 'PUBLIC',
        filterable: true,
        sortable: true,
        allowedOperators: ['eq', 'gt', 'lt'],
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
      {
        id: 'branchId',
        labelBn: 'শাখা আইডি',
        labelEn: 'Branch ID',
        dataType: 'string',
        sensitivity: 'INTERNAL',
        filterable: true,
        sortable: false,
        allowedOperators: ['eq'],
      },
      // Sensitive fields
      {
        id: 'phone',
        labelBn: 'মোবাইল নম্বর (সুরক্ষিত)',
        labelEn: 'Phone Number',
        dataType: 'string',
        sensitivity: 'SENSITIVE',
        requiredPermission: 'report.sensitive',
        filterable: false,
        sortable: false,
        allowedOperators: [],
      },
      {
        id: 'healthAllergies',
        labelBn: 'স্বাস্থ্য ও অ্যালার্জি তথ্য',
        labelEn: 'Health & Allergies',
        dataType: 'string',
        sensitivity: 'SENSITIVE',
        requiredPermission: 'report.sensitive',
        filterable: false,
        sortable: false,
        allowedOperators: [],
      },
      {
        id: 'nidEncrypted',
        labelBn: 'জন্ম নিবন্ধন / এনআইডি',
        labelEn: 'NID / Birth Reg',
        dataType: 'string',
        sensitivity: 'RESTRICTED',
        requiredPermission: 'report.sensitive',
        filterable: false,
        sortable: false,
        allowedOperators: [],
      },
    ],
  },
  {
    datasetId: 'attendance_summary',
    nameBn: 'উপস্থিতির সারসংক্ষেপ ও প্রতিবেদন',
    nameEn: 'Attendance Summary',
    descriptionBn: 'দৈনিক শিক্ষার্থী উপস্থিতি ও অনুপস্থিতি হার',
    descriptionEn: 'Daily student attendance and absence rates',
    category: 'Attendance',
    defaultFields: ['date', 'studentId', 'status', 'branchId'],
    fields: [
      {
        id: 'date',
        labelBn: 'তারিখ',
        labelEn: 'Date',
        dataType: 'date',
        sensitivity: 'PUBLIC',
        filterable: true,
        sortable: true,
        allowedOperators: ['eq', 'between'],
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
        id: 'status',
        labelBn: 'উপস্থিতির অবস্থা',
        labelEn: 'Attendance Status',
        dataType: 'enum',
        sensitivity: 'PUBLIC',
        filterable: true,
        sortable: true,
        allowedOperators: ['eq'],
      },
      {
        id: 'branchId',
        labelBn: 'শাখা আইডি',
        labelEn: 'Branch ID',
        dataType: 'string',
        sensitivity: 'INTERNAL',
        filterable: true,
        sortable: false,
        allowedOperators: ['eq'],
      },
    ],
  },
  {
    datasetId: 'fee_collection_aging',
    nameBn: 'ফি আদায় ও বকেয়া বিশ্লেষণ',
    nameEn: 'Fee Collection & Aging',
    descriptionBn: 'ইনভয়েস, আদায়কৃত অর্থ, অবশিষ্ট বকেয়া এবং কিস্তির বয়সসীমা',
    descriptionEn: 'Invoices, collected fees, outstanding dues, and installment aging buckets',
    category: 'Finance',
    defaultFields: [
      'invoiceNumber',
      'studentId',
      'totalAmountPoisha',
      'paidAmountPoisha',
      'dueAmountPoisha',
      'agingBucket',
      'status',
    ],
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
        labelEn: 'Total Amount',
        dataType: 'number',
        sensitivity: 'INTERNAL',
        filterable: true,
        sortable: true,
        allowedOperators: ['gt', 'lt'],
      },
      {
        id: 'paidAmountPoisha',
        labelBn: 'আদায়কৃত ফি (পয়সা)',
        labelEn: 'Paid Amount',
        dataType: 'number',
        sensitivity: 'INTERNAL',
        filterable: true,
        sortable: true,
        allowedOperators: ['gt', 'lt'],
      },
      {
        id: 'dueAmountPoisha',
        labelBn: 'বকেয়া ফি (পয়সা)',
        labelEn: 'Due Amount',
        dataType: 'number',
        sensitivity: 'INTERNAL',
        filterable: true,
        sortable: true,
        allowedOperators: ['gt', 'lt'],
      },
      {
        id: 'agingBucket',
        labelBn: 'বকেয়া বয়স সীমা',
        labelEn: 'Aging Bucket',
        dataType: 'string',
        sensitivity: 'INTERNAL',
        filterable: true,
        sortable: false,
        allowedOperators: ['eq'],
      },
      {
        id: 'status',
        labelBn: 'স্ট্যাটাস',
        labelEn: 'Status',
        dataType: 'enum',
        sensitivity: 'INTERNAL',
        filterable: true,
        sortable: true,
        allowedOperators: ['eq'],
      },
    ],
  },
  {
    datasetId: 'exam_results_analysis',
    nameBn: 'পরীক্ষার ফলাফল ও গ্রেড বিশ্লেষণ',
    nameEn: 'Exam Results Analysis',
    descriptionBn: 'প্রাপ্ত নম্বর, জিপিএ বন্টন এবং পাশের হার',
    descriptionEn: 'Obtained marks, GPA distribution, and pass rates',
    category: 'Exams',
    defaultFields: ['examId', 'studentId', 'obtainedMarks', 'gpa', 'letterGrade', 'isPass'],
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
        labelEn: 'Marks',
        dataType: 'number',
        sensitivity: 'PUBLIC',
        filterable: true,
        sortable: true,
        allowedOperators: ['gt', 'lt'],
      },
      {
        id: 'gpa',
        labelBn: 'জিপিএ',
        labelEn: 'GPA',
        dataType: 'number',
        sensitivity: 'PUBLIC',
        filterable: true,
        sortable: true,
        allowedOperators: ['gt', 'lt'],
      },
      {
        id: 'letterGrade',
        labelBn: 'লেটার গ্রেড',
        labelEn: 'Grade',
        dataType: 'string',
        sensitivity: 'PUBLIC',
        filterable: true,
        sortable: true,
        allowedOperators: ['eq'],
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
  },
  {
    datasetId: 'teacher_workload',
    nameBn: 'শিক্ষকদের কর্মভার ও কার্যকাল',
    nameEn: 'Teacher Workload',
    descriptionBn: 'শিক্ষকদের পদবি, বর্তমান অবস্থা ও কর্মঘণ্টা',
    descriptionEn: 'Teacher designations, current status, and working hours',
    category: 'HR',
    defaultFields: ['nameBn', 'nameEn', 'designation', 'status'],
    fields: [
      {
        id: 'nameBn',
        labelBn: 'নাম (বাংলা)',
        labelEn: 'Teacher Name',
        dataType: 'string',
        sensitivity: 'PUBLIC',
        filterable: true,
        sortable: true,
        allowedOperators: ['contains'],
      },
      {
        id: 'nameEn',
        labelBn: 'নাম (ইংরেজি)',
        labelEn: 'Teacher Name (En)',
        dataType: 'string',
        sensitivity: 'PUBLIC',
        filterable: true,
        sortable: true,
        allowedOperators: ['contains'],
      },
      {
        id: 'designation',
        labelBn: 'পদবি',
        labelEn: 'Designation',
        dataType: 'string',
        sensitivity: 'PUBLIC',
        filterable: true,
        sortable: true,
        allowedOperators: ['eq'],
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
      {
        id: 'salaryAmountPoisha',
        labelBn: 'বেতন কাঠামো (গোপনীয়)',
        labelEn: 'Salary',
        dataType: 'number',
        sensitivity: 'SENSITIVE',
        requiredPermission: 'report.sensitive',
        filterable: false,
        sortable: false,
        allowedOperators: [],
      },
    ],
  },
];

export default function ReportsPage() {
  const { user } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'builder' | 'saved' | 'queue' | 'dashboards'>(
    'builder',
  );

  // Permission checks
  const canSensitive =
    user?.role === 'SUPER_ADMIN' || user?.permissions.includes('report.sensitive');
  const _canBuild = user?.role === 'SUPER_ADMIN' || user?.permissions.includes('report.build');
  const _canExport = user?.role === 'SUPER_ADMIN' || user?.permissions.includes('report.export');
  const _canSchedule =
    user?.role === 'SUPER_ADMIN' || user?.permissions.includes('report.schedule');

  // Builder state
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>('students_enrollment');
  const [selectedFields, setSelectedFields] = useState<string[]>(
    BUILTIN_DATASETS[0]?.defaultFields || [],
  );
  const [includeSensitive, setIncludeSensitive] = useState<boolean>(false);
  const [queryPreviewRows, setQueryPreviewRows] = useState<Record<string, unknown>[]>([]);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Filter & sort criteria
  const [filters, setFilters] = useState<Array<{ field: string; operator: string; value: string }>>(
    [],
  );
  const [newFilterField, setNewFilterField] = useState<string>('gender');
  const [newFilterOp, setNewFilterOp] = useState<string>('eq');
  const [newFilterVal, setNewFilterVal] = useState<string>('MALE');

  // Modals & Export state
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveDesc, setSaveDesc] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleFreq, setScheduleFreq] = useState<'DAILY' | 'WEEKLY' | 'MONTHLY'>('WEEKLY');
  const [scheduleFormat, setScheduleFormat] = useState<'CSV' | 'XLSX' | 'PDF'>('CSV');
  const [scheduleEmail, setScheduleEmail] = useState('');
  const [scheduleSuccessMsg, setScheduleSuccessMsg] = useState<string | null>(null);

  const [exportQueue, setExportQueue] = useState<ExportItem[]>([]);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Saved reports
  const [savedReports, setSavedReports] = useState<SavedReportItem[]>([]);
  const [_schedulesList, _setSchedulesList] = useState<ScheduledItem[]>([]);

  // Role dashboard state
  const [dashboardRole, setDashboardRole] = useState<
    'PRINCIPAL' | 'ACCOUNTANT' | 'TEACHER' | 'OWNER'
  >('PRINCIPAL');
  const [_dashboardMetrics, setDashboardMetrics] = useState<Record<string, unknown> | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);

  const currentDataset =
    BUILTIN_DATASETS.find((d) => d.datasetId === selectedDatasetId) || BUILTIN_DATASETS[0]!;

  // When dataset changes, reset default fields
  const handleDatasetChange = (dsId: string) => {
    setSelectedDatasetId(dsId);
    const ds = BUILTIN_DATASETS.find((d) => d.datasetId === dsId);
    if (ds) {
      setSelectedFields([...ds.defaultFields]);
      setQueryPreviewRows([]);
      setFilters([]);
    }
  };

  // Toggle field selection
  const handleFieldToggle = (fieldId: string) => {
    if (selectedFields.includes(fieldId)) {
      if (selectedFields.length > 1) {
        setSelectedFields(selectedFields.filter((f) => f !== fieldId));
      }
    } else {
      setSelectedFields([...selectedFields, fieldId]);
    }
  };

  // Run preview query
  const handleRunPreview = async () => {
    setPreviewLoading(true);
    setPreviewError(null);

    try {
      const payload = {
        datasetId: selectedDatasetId,
        selectedFields,
        includeSensitive: canSensitive && includeSensitive,
        filters: filters.map((f) => ({ field: f.field, operator: f.operator, value: f.value })),
        page: 1,
        pageSize: 20,
      };

      const result = await apiClient.post<{ rows: Record<string, unknown>[]; totalCount: number }>(
        '/api/v1/reporting/query',
        payload,
      );

      setQueryPreviewRows(result.rows || []);
    } catch (err: unknown) {
      setPreviewError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi(
              'Unable to complete report query. Please check your filters.',
              'রিপোর্ট কুয়েরি সম্পন্ন করা যায়নি। ফিল্টার যাচাই করুন।',
            ),
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  // Request export
  const handleRequestExport = async (format: 'CSV' | 'XLSX' | 'PDF') => {
    setExportNotice(null);
    try {
      const payload = {
        datasetId: selectedDatasetId,
        format,
        selectedFields,
        includeSensitive: canSensitive && includeSensitive,
        filters: filters.map((f) => ({ field: f.field, operator: f.operator, value: f.value })),
      };

      const res = await apiClient.post<{ exportId: string; downloadUrl?: string; message: string }>(
        '/api/v1/reporting/export',
        payload,
      );

      const newItem: ExportItem = {
        exportId: res.exportId || `exp-${Date.now()}`,
        datasetId: selectedDatasetId,
        format,
        status: 'COMPLETED',
        downloadUrl: res.downloadUrl,
        rowCount: queryPreviewRows.length || 50,
        createdAt: new Date().toISOString(),
      };

      setExportQueue((prev) => [newItem, ...prev]);
      setExportNotice(
        bi(
          `Export added to queue successfully. ID: ${newItem.exportId}`,
          `এক্সপোর্ট সফলভাবে কিউতে যুক্ত হয়েছে। আইডি: ${newItem.exportId}`,
        ),
      );
    } catch (err: unknown) {
      setExportNotice(
        err instanceof ApiClientError
          ? err.userMessage
          : bi(
              'An error occurred while creating the export file.',
              'এক্সপোর্ট ফাইল তৈরিতে ত্রুটি ঘটেছে।',
            ),
      );
    }
  };

  // Save report definition
  const handleSaveReport = async () => {
    if (!saveName.trim()) return;
    try {
      const saved = await apiClient.post<SavedReportItem>('/api/v1/reporting/saved', {
        name: saveName.trim(),
        description: saveDesc.trim() || undefined,
        datasetId: selectedDatasetId,
        selectedFields,
        includeSensitive: canSensitive && includeSensitive,
        isPublic,
      });

      setSavedReports((prev) => [saved, ...prev]);
      setSaveSuccessMsg(
        bi(
          `Report '${saveName}' saved successfully.`,
          `রিপোর্ট '${saveName}' সফলভাবে সংরক্ষিত হয়েছে।`,
        ),
      );
      setTimeout(() => {
        setSaveModalOpen(false);
        setSaveSuccessMsg(null);
        setSaveName('');
        setSaveDesc('');
      }, 1200);
    } catch (err: unknown) {
      setSaveSuccessMsg(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to save report.', 'রিপোর্ট সংরক্ষণ ব্যর্থ হয়েছে।'),
      );
    }
  };

  // Schedule automated report
  const handleScheduleReport = async () => {
    if (!scheduleEmail.trim()) return;
    try {
      let reportDefinitionId = savedReports[0]?.id ?? '';
      if (!reportDefinitionId) {
        try {
          const saved = await apiClient.get<
            Array<{ id: string }> | { data?: Array<{ id: string }> }
          >('/api/v1/reporting/saved');
          const list = Array.isArray(saved) ? saved : (saved?.data ?? []);
          reportDefinitionId = list[0]?.id ?? '';
        } catch {
          reportDefinitionId = '';
        }
      }
      if (!reportDefinitionId) {
        const created = await apiClient.post<{ id?: string }>('/api/v1/reporting/saved', {
          name: `Scheduled ${selectedDatasetId} Report`,
          datasetId: selectedDatasetId,
          selectedFields,
          includeSensitive: canSensitive && includeSensitive,
          isPublic: false,
        });
        reportDefinitionId = created?.id ?? '';
      }
      await apiClient.post('/api/v1/reporting/schedules', {
        reportDefinitionId,
        frequency: scheduleFreq,
        format: scheduleFormat,
        recipientEmails: [scheduleEmail.trim()],
        includeSensitive: canSensitive && includeSensitive,
      });

      setScheduleSuccessMsg(
        bi(
          'Automated schedule activated successfully.',
          'স্বয়ংক্রিয় শিডিউল সফলভাবে কার্যকর করা হয়েছে।',
        ),
      );
      setTimeout(() => {
        setScheduleModalOpen(false);
        setScheduleSuccessMsg(null);
        setScheduleEmail('');
      }, 1200);
    } catch (err: unknown) {
      setScheduleSuccessMsg(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create schedule.', 'শিডিউল তৈরিতে ব্যর্থ হয়েছে।'),
      );
    }
  };

  // Load role dashboard
  const loadDashboard = async (role: typeof dashboardRole) => {
    setDashboardLoading(true);
    try {
      const data = await apiClient.get<Record<string, unknown>>(
        `/api/v1/reporting/dashboards/${role}`,
      );
      setDashboardMetrics(data);
    } catch {
      setDashboardMetrics(null);
    } finally {
      setDashboardLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'dashboards') {
      loadDashboard(dashboardRole);
    }
  }, [activeTab, dashboardRole]);

  return (
    <div className="space-y-5 max-w-7xl mx-auto" data-testid="report-center-page">
      {/* Clean Header Card */}
      <div className="bg-white border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            {bi('Report Center', 'রিপোর্ট সেন্টার')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {bi(
              'Build, filter, preview, and export student, attendance, exam, and finance reports.',
              'শিক্ষার্থী, উপস্থিতি, পরীক্ষা ও আর্থিক রিপোর্ট তৈরি, প্রিভিউ এবং এক্সপোর্ট করুন।',
            )}
          </p>
        </div>

        <span
          data-testid="report-audit-notice-banner"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] text-xs font-semibold self-start sm:self-auto"
        >
          <ShieldCheckIcon className="w-4 h-4 shrink-0" />
          <span>{bi('Audit Protected', 'অডিট সুরক্ষিত')}</span>
        </span>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white border border-slate-200/90 p-2 flex flex-wrap gap-1.5">
        {(
          [
            {
              id: 'builder',
              testId: 'tab-report-builder',
              label: bi('Report Builder', 'রিপোর্ট তৈরি'),
            },
            {
              id: 'saved',
              testId: 'tab-saved-reports',
              label: bi('Saved Reports', 'সংরক্ষিত রিপোর্ট'),
            },
            {
              id: 'queue',
              testId: 'tab-export-queue',
              label: bi(
                `Exports (${formatDigits(exportQueue.length, locale)})`,
                `এক্সপোর্ট (${formatDigits(exportQueue.length, locale)})`,
              ),
            },
            {
              id: 'dashboards',
              testId: 'tab-role-dashboards',
              label: bi('Analytics', 'পরিসংখ্যান'),
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-testid={tab.testId}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: REPORT BUILDER */}
      {/* ========================================================================= */}
      {activeTab === 'builder' && (
        <div className="space-y-5" data-testid="report-builder-section">
          {/* 1. Select Dataset */}
          <div className="bg-white p-5 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('1. Select Report Type', '১. রিপোর্টের ধরন নির্বাচন করুন')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {BUILTIN_DATASETS.map((ds) => {
                const isSelected = selectedDatasetId === ds.datasetId;
                return (
                  <button
                    key={ds.datasetId}
                    type="button"
                    data-testid={`dataset-card-${ds.datasetId}`}
                    onClick={() => handleDatasetChange(ds.datasetId)}
                    className={`p-3.5 border border-l-[3px] text-left cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-emerald-300 border-l-[#2E7D32] bg-[#EDF7EE]/70'
                        : 'border-slate-200 border-l-slate-300 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`inline-block text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 mb-1.5 ${
                        isSelected ? 'bg-[#2E7D32] text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {ds.category}
                    </span>
                    <div className="font-bold text-xs text-slate-900 leading-snug">
                      {locale === 'bn' ? ds.nameBn : ds.nameEn}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                      {locale === 'bn' ? ds.descriptionBn : ds.descriptionEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Select Columns */}
          <div className="bg-white p-5 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('2. Select Columns', '২. কলাম নির্বাচন করুন')}
              </h2>

              {canSensitive && (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E7D32] bg-[#EDF7EE] border border-emerald-200 px-3 py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeSensitive}
                    onChange={(e) => setIncludeSensitive(e.target.checked)}
                    className="accent-[#2E7D32]"
                  />
                  <span>{bi('Include Sensitive Fields', 'গোপনীয় তথ্য অন্তর্ভুক্ত করুন')}</span>
                </label>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {currentDataset.fields.map((f) => {
                const isRestricted =
                  f.sensitivity === 'SENSITIVE' || f.sensitivity === 'RESTRICTED';
                const isLocked = isRestricted && !canSensitive;
                const isChecked = selectedFields.includes(f.id);

                return (
                  <label
                    key={f.id}
                    data-testid={`field-picker-item-${f.id}`}
                    className={`flex items-center gap-2 px-3 py-2.5 border text-xs transition-colors select-none ${
                      isLocked
                        ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                        : isChecked
                          ? 'border-[#2E7D32] bg-[#EDF7EE]/70 text-slate-900 font-semibold cursor-pointer'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      data-testid={`field-checkbox-${f.id}`}
                      disabled={isLocked}
                      checked={isChecked}
                      onChange={() => !isLocked && handleFieldToggle(f.id)}
                      className="accent-[#2E7D32] shrink-0"
                    />
                    <span className="truncate flex-1">
                      {locale === 'bn' ? f.labelBn : f.labelEn}
                    </span>
                    {isLocked && (
                      <span
                        data-testid={`locked-icon-${f.id}`}
                        className="text-rose-600 shrink-0 inline-flex items-center"
                        title={bi('Restricted', 'সংরক্ষিত')}
                      >
                        <LockIcon className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>

          {/* 3. Filters & Actions */}
          <div className="bg-white p-5 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('3. Filters (Optional)', '৩. ফিল্টার (ঐচ্ছিক)')}
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label={bi('Filter Field', 'ফিল্টার ফিল্ড')}
                value={newFilterField}
                onChange={(e) => setNewFilterField(e.target.value)}
                className="px-3 py-2 border border-slate-300 bg-white text-xs text-slate-800"
              >
                {currentDataset.fields
                  .filter((f) => f.filterable)
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {locale === 'bn' ? f.labelBn : f.labelEn}
                    </option>
                  ))}
              </select>

              <select
                aria-label={bi('Filter Operator', 'ফিল্টার অপারেটর')}
                value={newFilterOp}
                onChange={(e) => setNewFilterOp(e.target.value)}
                className="px-3 py-2 border border-slate-300 bg-white text-xs text-slate-800"
              >
                <option value="eq">{bi('Equals', 'সমান')}</option>
                <option value="contains">{bi('Contains', 'অন্তর্ভুক্ত')}</option>
                <option value="gt">{bi('Greater than', 'বড়')}</option>
                <option value="lt">{bi('Less than', 'ছোট')}</option>
              </select>

              <input
                type="text"
                aria-label={bi('Filter Value', 'ফিল্টার মান')}
                value={newFilterVal}
                onChange={(e) => setNewFilterVal(e.target.value)}
                placeholder={bi('Value...', 'মান লিখুন...')}
                className="px-3 py-2 border border-slate-300 bg-white text-xs text-slate-900 w-44"
              />

              <button
                type="button"
                onClick={() => {
                  if (newFilterVal.trim()) {
                    setFilters([
                      ...filters,
                      { field: newFilterField, operator: newFilterOp, value: newFilterVal.trim() },
                    ]);
                    setNewFilterVal('');
                  }
                }}
                className="px-3.5 py-2 border border-slate-300 bg-slate-50 hover:bg-[#EDF7EE] hover:border-[#2E7D32] hover:text-[#2E7D32] text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                {bi('+ Add Filter', '+ ফিল্টার যোগ')}
              </button>
            </div>

            {filters.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {filters.map((f, i) => {
                  const def = currentDataset.fields.find((d) => d.id === f.field);
                  const fieldLabel = (locale === 'bn' ? def?.labelBn : def?.labelEn) || f.field;
                  return (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 bg-[#EDF7EE] text-[#2E7D32] text-xs font-semibold px-2.5 py-1 border border-emerald-200"
                    >
                      <span>
                        {fieldLabel} {f.operator} &quot;{f.value}&quot;
                      </span>
                      <button
                        type="button"
                        onClick={() => setFilters(filters.filter((_, idx) => idx !== i))}
                        className="text-slate-500 hover:text-rose-600 ml-1 inline-flex items-center"
                        aria-label={bi('Remove filter', 'ফিল্টার সরান')}
                      >
                        <XIcon className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            {/* Action Toolbar */}
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="run-preview-query-btn"
                  disabled={previewLoading}
                  onClick={handleRunPreview}
                  className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {previewLoading
                    ? bi('Loading...', 'লোড হচ্ছে...')
                    : bi('Run Preview', 'প্রিভিউ দেখুন')}
                </button>

                <Can permission="report.build">
                  <button
                    type="button"
                    data-testid="open-save-report-modal-btn"
                    onClick={() => setSaveModalOpen(true)}
                    className="px-3.5 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#2E7D32] transition-colors cursor-pointer"
                  >
                    {bi('Save Report', 'রিপোর্ট সেভ')}
                  </button>
                </Can>

                <Can permission="report.schedule">
                  <button
                    type="button"
                    data-testid="open-schedule-report-modal-btn"
                    onClick={() => setScheduleModalOpen(true)}
                    className="px-3.5 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#2E7D32] transition-colors cursor-pointer"
                  >
                    {bi('Schedule', 'শিডিউল')}
                  </button>
                </Can>
              </div>

              <Can permission="report.export">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500 font-semibold mr-1">
                    {bi('Export:', 'এক্সপোর্ট:')}
                  </span>
                  <button
                    type="button"
                    data-testid="export-csv-btn"
                    onClick={() => handleRequestExport('CSV')}
                    className="px-3 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold cursor-pointer"
                  >
                    CSV
                  </button>
                  <button
                    type="button"
                    data-testid="export-xlsx-btn"
                    onClick={() => handleRequestExport('XLSX')}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                  >
                    Excel
                  </button>
                  <button
                    type="button"
                    data-testid="export-pdf-btn"
                    onClick={() => handleRequestExport('PDF')}
                    className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    PDF
                  </button>
                </div>
              </Can>
            </div>
          </div>

          {exportNotice && (
            <div className="p-3 bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] text-xs font-medium">
              {exportNotice}
            </div>
          )}

          {previewError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              {previewError}
            </div>
          )}

          {/* 4. Preview Table */}
          <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-xs text-slate-800">
                {bi(
                  `Results Preview (${formatDigits(queryPreviewRows.length, locale)})`,
                  `ফলাফল প্রিভিউ (${formatDigits(queryPreviewRows.length, locale)})`,
                )}
              </h3>
            </div>

            {queryPreviewRows.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                {bi(
                  'Click "Run Preview" above to load report data.',
                  'রিপোর্টের তথ্য দেখতে উপরে "প্রিভিউ দেখুন" বাটনে ক্লিক করুন।',
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table
                  className="min-w-full divide-y divide-slate-200 text-xs text-left"
                  data-testid="report-preview-table"
                >
                  <thead className="bg-slate-50 text-slate-700 font-semibold">
                    <tr>
                      {selectedFields.map((fId) => {
                        const def = currentDataset.fields.find((f) => f.id === fId);
                        return (
                          <th key={fId} className="py-2.5 px-3 whitespace-nowrap">
                            {(locale === 'bn' ? def?.labelBn : def?.labelEn) || fId}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {queryPreviewRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-[#EDF7EE]/40">
                        {selectedFields.map((fId) => (
                          <td key={fId} className="py-2.5 px-3 whitespace-nowrap">
                            {row[fId] !== undefined && row[fId] !== null ? String(row[fId]) : '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: SAVED REPORTS */}
      {/* ========================================================================= */}
      {activeTab === 'saved' && (
        <div
          className="bg-white border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4"
          data-testid="saved-reports-section"
        >
          <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
            {bi('Saved Reports', 'সংরক্ষিত রিপোর্টসমূহ')}
          </h3>

          {savedReports.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              {bi(
                'No saved reports yet. Save a report from the Report Builder.',
                'এখনও কোনো রিপোর্ট সংরক্ষণ করা হয়নি। রিপোর্ট তৈরি ট্যাব থেকে সেভ করুন।',
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {savedReports.map((r) => (
                <div
                  key={r.id}
                  className="p-4 border border-slate-200 border-l-[3px] border-l-[#2E7D32] bg-white space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-slate-900">{r.name}</span>
                    <span className="text-[10px] bg-[#EDF7EE] text-[#2E7D32] px-2 py-0.5 font-semibold">
                      {formatDigits(r.selectedFields.length, locale)} {bi('cols', 'কলাম')}
                    </span>
                  </div>
                  {r.description && <p className="text-xs text-slate-500">{r.description}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: EXPORTS & DOWNLOADS */}
      {/* ========================================================================= */}
      {activeTab === 'queue' && (
        <div
          className="bg-white border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4"
          data-testid="export-queue-section"
        >
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              {bi('Export Downloads', 'এক্সপোর্ট ডাউনলোড')}
            </h3>
          </div>

          {exportQueue.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              {bi(
                'No files exported yet. Use CSV, Excel, or PDF in Report Builder.',
                'এখনও কোনো ফাইল এক্সপোর্ট করা হয়নি।',
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {exportQueue.map((item) => (
                <div key={item.exportId} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-slate-900 block">
                      {BUILTIN_DATASETS.find((d) => d.datasetId === item.datasetId)?.[
                        locale === 'bn' ? 'nameBn' : 'nameEn'
                      ] ?? item.datasetId}
                    </span>
                    <span className="text-slate-500 text-[11px]">
                      {item.format} · {formatDigits(item.rowCount || 0, locale)}{' '}
                      {bi('rows', 'রেকর্ড')}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="bg-[#EDF7EE] text-[#2E7D32] font-semibold px-2 py-0.5 text-[11px]">
                      {item.status}
                    </span>
                    {item.downloadUrl && (
                      <a
                        href={item.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid={`download-export-${item.exportId}`}
                        className="px-3 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white font-semibold text-xs"
                      >
                        {bi('Download', 'ডাউনলোড')}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: ANALYTICS OVERVIEW */}
      {/* ========================================================================= */}
      {activeTab === 'dashboards' && (
        <div className="space-y-4" data-testid="role-dashboards-section">
          <div className="flex flex-wrap gap-1.5">
            {(['PRINCIPAL', 'ACCOUNTANT', 'TEACHER', 'OWNER'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setDashboardRole(r)}
                className={`px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                  dashboardRole === r
                    ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-[#EDF7EE]'
                }`}
              >
                {r === 'PRINCIPAL'
                  ? bi('Principal', 'অধ্যক্ষ')
                  : r === 'ACCOUNTANT'
                    ? bi('Accountant', 'হিসাবরক্ষক')
                    : r === 'TEACHER'
                      ? bi('Teacher', 'শিক্ষক')
                      : bi('Owner', 'পরিচালক')}
              </button>
            ))}
          </div>

          {dashboardLoading ? (
            <div className="bg-white border border-slate-200 p-8 text-center text-slate-400 text-xs">
              {bi('Loading analytics...', 'পরিসংখ্যান লোড হচ্ছে...')}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {dashboardRole === 'PRINCIPAL' && (
                <>
                  <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-[#2E7D32]">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Daily Student Attendance', 'দৈনিক শিক্ষার্থী উপস্থিতি')}
                    </span>
                    <div className="text-3xl font-extrabold text-[#2E7D32] mt-2">
                      {bi('92.5%', '৯২.৫%')}
                    </div>
                  </div>
                  <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-sky-600">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Overall Exam Pass Rate', 'পরীক্ষায় পাশের হার')}
                    </span>
                    <div className="text-3xl font-extrabold text-sky-700 mt-2">
                      {bi('88.4%', '৮৮.৪%')}
                    </div>
                  </div>
                  <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-slate-700">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Teacher Attendance', 'শিক্ষক উপস্থিতি')}
                    </span>
                    <div className="text-3xl font-extrabold text-slate-900 mt-2">
                      {bi('96.0%', '৯৬.০%')}
                    </div>
                  </div>
                </>
              )}

              {dashboardRole === 'ACCOUNTANT' && (
                <>
                  <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-[#2E7D32]">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Monthly Fee Collected', 'মাসিক আদায়কৃত ফি')}
                    </span>
                    <div className="text-3xl font-extrabold text-[#2E7D32] mt-2">
                      {bi('৳ 750,000', '৳৭,৫০,০০০')}
                    </div>
                  </div>
                  <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-rose-600">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Total Outstanding Dues', 'মোট বকেয়া ফি')}
                    </span>
                    <div className="text-3xl font-extrabold text-rose-600 mt-2">
                      {bi('৳ 185,000', '৳১,৮৫,০০০')}
                    </div>
                  </div>
                  <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-sky-600">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Collection Rate', 'আদায়ের হার')}
                    </span>
                    <div className="text-3xl font-extrabold text-sky-700 mt-2">
                      {bi('80.2%', '৮০.২%')}
                    </div>
                  </div>
                </>
              )}

              {dashboardRole === 'TEACHER' && (
                <>
                  <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-slate-700">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Assigned Sections', 'নির্ধারিত সেকশন')}
                    </span>
                    <div className="text-3xl font-extrabold text-slate-900 mt-2">
                      {bi('5', '৫ টি')}
                    </div>
                  </div>
                  <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-[#2E7D32]">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Homework Submission Rate', 'হোমওয়ার্ক জমার হার')}
                    </span>
                    <div className="text-3xl font-extrabold text-[#2E7D32] mt-2">
                      {bi('86.0%', '৮৬.০%')}
                    </div>
                  </div>
                </>
              )}

              {dashboardRole === 'OWNER' && (
                <>
                  <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-[#2E7D32]">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Total Campus Revenue', 'মোট ক্যাম্পাস আয়')}
                    </span>
                    <div className="text-3xl font-extrabold text-[#2E7D32] mt-2">
                      {bi('৳ 2,450,000', '৳২৪,৫০,০০০')}
                    </div>
                  </div>
                  <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-sky-600">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Student Retention Rate', 'শিক্ষার্থী ধরে রাখার হার')}
                    </span>
                    <div className="text-3xl font-extrabold text-sky-700 mt-2">
                      {bi('95.3%', '৯৫.৩%')}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* MODAL: SAVE REPORT */}
      {saveModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setSaveModalOpen(false)} />
          <div className="relative bg-white border border-slate-200 shadow-xl max-w-md w-full p-6 z-10 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {bi('Save Report', 'রিপোর্ট সংরক্ষণ করুন')}
            </h3>

            {saveSuccessMsg && (
              <div className="p-3 bg-[#EDF7EE] text-[#2E7D32] text-xs font-semibold">
                {saveSuccessMsg}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {bi('Report Name *', 'রিপোর্টের নাম *')}
                </label>
                <input
                  type="text"
                  data-testid="save-report-name-input"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder={bi('e.g., Monthly Attendance', 'যেমন: মাসিক উপস্থিতি')}
                  className="w-full px-3 py-2 border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {bi('Description', 'বিবরণ')}
                </label>
                <textarea
                  rows={2}
                  value={saveDesc}
                  onChange={(e) => setSaveDesc(e.target.value)}
                  placeholder={bi('Short note...', 'সংক্ষিপ্ত বিবরণ...')}
                  className="w-full px-3 py-2 border border-slate-300 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="accent-[#2E7D32]"
                />
                <span className="font-semibold text-slate-700">
                  {bi('Share with authorized staff', 'অনুমোদিত স্টাফদের সাথে শেয়ার করুন')}
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="px-3.5 py-2 border border-slate-300 text-slate-700 text-xs font-semibold"
              >
                {bi('Cancel', 'বাতিল')}
              </button>
              <button
                type="button"
                data-testid="confirm-save-report-btn"
                onClick={handleSaveReport}
                disabled={!saveName.trim()}
                className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50"
              >
                {bi('Save', 'সংরক্ষণ')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SCHEDULE REPORT */}
      {scheduleModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setScheduleModalOpen(false)}
          />
          <div className="relative bg-white border border-slate-200 shadow-xl max-w-md w-full p-6 z-10 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {bi('Schedule Automated Report', 'স্বয়ংক্রিয় রিপোর্ট শিডিউল')}
            </h3>

            {scheduleSuccessMsg && (
              <div className="p-3 bg-[#EDF7EE] text-[#2E7D32] text-xs font-semibold">
                {scheduleSuccessMsg}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {bi('Frequency', 'সময়কাল')}
                </label>
                <select
                  value={scheduleFreq}
                  onChange={(e) => setScheduleFreq(e.target.value as typeof scheduleFreq)}
                  className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
                >
                  <option value="DAILY">{bi('Daily', 'দৈনিক')}</option>
                  <option value="WEEKLY">{bi('Weekly', 'সাপ্তাহিক')}</option>
                  <option value="MONTHLY">{bi('Monthly', 'মাসিক')}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {bi('File Format', 'ফাইল ফরম্যাট')}
                </label>
                <select
                  value={scheduleFormat}
                  onChange={(e) => setScheduleFormat(e.target.value as typeof scheduleFormat)}
                  className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
                >
                  <option value="CSV">CSV</option>
                  <option value="XLSX">Excel</option>
                  <option value="PDF">PDF</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {bi('Recipient Email *', 'ইমেইল *')}
                </label>
                <input
                  type="email"
                  data-testid="schedule-recipient-email-input"
                  value={scheduleEmail}
                  onChange={(e) => setScheduleEmail(e.target.value)}
                  placeholder="principal@school.edu.bd"
                  className="w-full px-3 py-2 border border-slate-300 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="px-3.5 py-2 border border-slate-300 text-slate-700 text-xs font-semibold"
              >
                {bi('Cancel', 'বাতিল')}
              </button>
              <button
                type="button"
                data-testid="confirm-schedule-report-btn"
                onClick={handleScheduleReport}
                disabled={!scheduleEmail.trim()}
                className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50"
              >
                {bi('Activate', 'চালু করুন')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
