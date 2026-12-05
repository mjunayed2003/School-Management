'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { Can } from '@/components/auth/can';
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
    <div className="space-y-6 max-w-7xl mx-auto" data-testid="report-center-page">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center space-x-2 rtl:space-x-reverse">
            <span>{bi('Report Center & Analytics Hub', 'রিপোর্ট সেন্টার ও এনালিটিক্স হাব')}</span>
            <span className="text-xs bg-brand-primary/10 text-brand-primary font-bold px-2 py-0.5 rounded-full">
              {bi('Enterprise Safe Engine', 'এন্টারপ্রাইজ সেফ ইঞ্জিন')}
            </span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Academic, financial, and institutional analytics. Raw or unsafe SQL queries are strictly prohibited.',
              'অ্যাকাডেমিক, আর্থিক ও প্রাতিষ্ঠানিক পরিসংখ্যান। কোনো অপরিশোধিত বা অনিরাপদ এসকিউএল অনুমোদনযোগ্য নয়।',
            )}
          </p>
        </div>

        {/* Audit logging notice banner */}
        <div
          data-testid="report-audit-notice-banner"
          className="bg-amber-50 border border-amber-200 text-amber-900 px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center space-x-2"
        >
          <span className="text-base">🔒</span>
          <span>
            {bi(
              'Every query and export from this report is permanently recorded in the audit log.',
              'এই রিপোর্টের প্রতিটি অনুসন্ধান ও এক্সপোর্ট অডিট লগে স্থায়ীভাবে সংরক্ষিত হয়।',
            )}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 space-x-4 rtl:space-x-reverse text-sm font-medium overflow-x-auto">
        <button
          type="button"
          data-testid="tab-report-builder"
          onClick={() => setActiveTab('builder')}
          className={`pb-3 px-1 border-b-2 transition whitespace-nowrap ${
            activeTab === 'builder'
              ? 'border-brand-primary text-brand-primary font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('Report Builder (Safe Builder)', 'রিপোর্ট বিল্ডার (Safe Builder)')}
        </button>

        <button
          type="button"
          data-testid="tab-saved-reports"
          onClick={() => setActiveTab('saved')}
          className={`pb-3 px-1 border-b-2 transition whitespace-nowrap ${
            activeTab === 'saved'
              ? 'border-brand-primary text-brand-primary font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('Saved & Scheduled Reports', 'সংরক্ষিত ও শিডিউলড রিপোর্ট')}
        </button>

        <button
          type="button"
          data-testid="tab-export-queue"
          onClick={() => setActiveTab('queue')}
          className={`pb-3 px-1 border-b-2 transition whitespace-nowrap ${
            activeTab === 'queue'
              ? 'border-brand-primary text-brand-primary font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi(
            `Export Queue & Downloads (${formatDigits(exportQueue.length, locale)})`,
            `এক্সপোর্ট কিউ ও ডাউনলোড (${formatDigits(exportQueue.length, locale)})`,
          )}
        </button>

        <button
          type="button"
          data-testid="tab-role-dashboards"
          onClick={() => setActiveTab('dashboards')}
          className={`pb-3 px-1 border-b-2 transition whitespace-nowrap ${
            activeTab === 'dashboards'
              ? 'border-brand-primary text-brand-primary font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('Role-Based Analytics Dashboards', 'ভূমিকা-ভিত্তিক এনালিটিক্স ড্যাশবোর্ড')}
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: REPORT BUILDER */}
      {/* ========================================================================= */}
      {activeTab === 'builder' && (
        <div className="space-y-6" data-testid="report-builder-section">
          {/* 1. Dataset Picker */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
            <label className="block text-sm font-bold text-slate-900">
              {bi('1. Select Dataset (Dataset Picker)', '১. ডেটাসেট নির্বাচন করুন (Dataset Picker)')}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {BUILTIN_DATASETS.map((ds) => (
                <div
                  key={ds.datasetId}
                  data-testid={`dataset-card-${ds.datasetId}`}
                  onClick={() => handleDatasetChange(ds.datasetId)}
                  className={`p-3.5 rounded-lg border text-left cursor-pointer transition ${
                    selectedDatasetId === ds.datasetId
                      ? 'border-brand-primary bg-brand-primary/5 ring-1 ring-brand-primary shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900">
                      {locale === 'bn' ? ds.nameBn : ds.nameEn}
                    </span>
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono">
                      {ds.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {locale === 'bn' ? ds.descriptionBn : ds.descriptionEn}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Field Picker with Visibly Locked Restricted Fields */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {bi(
                    '2. Select Column Fields (Field Picker)',
                    '২. কলাম ফিল্ড নির্বাচন করুন (Field Picker)',
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Sensitive and personal health or NID data is locked according to security policy.',
                    'নিরাপত্তা নীতি অনুযায়ী স্পর্শকাতর ও ব্যক্তিগত স্বাস্থ্য বা এনআইডি ডেটা লক করা রয়েছে।',
                  )}
                </p>
              </div>

              {canSensitive && (
                <label className="flex items-center space-x-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-md cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeSensitive}
                    onChange={(e) => setIncludeSensitive(e.target.checked)}
                    className="rounded text-indigo-600"
                  />
                  <span>
                    {bi(
                      'Enable inclusion of sensitive columns',
                      'স্পর্শকাতর কলাম অন্তর্ভুক্ত করার অনুমতি সক্রিয়',
                    )}
                  </span>
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {currentDataset.fields.map((f) => {
                const isRestricted =
                  f.sensitivity === 'SENSITIVE' || f.sensitivity === 'RESTRICTED';
                const isLocked = isRestricted && !canSensitive;
                const isChecked = selectedFields.includes(f.id);

                return (
                  <label
                    key={f.id}
                    data-testid={`field-picker-item-${f.id}`}
                    className={`flex items-start p-3 rounded-lg border text-xs transition cursor-pointer select-none ${
                      isLocked
                        ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                        : isChecked
                          ? 'border-brand-primary bg-brand-primary/5 text-slate-900 font-semibold'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      data-testid={`field-checkbox-${f.id}`}
                      disabled={isLocked}
                      checked={isChecked}
                      onChange={() => !isLocked && handleFieldToggle(f.id)}
                      className="mt-0.5 mr-2 rtl:mr-0 rtl:ml-2 rounded text-brand-primary"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-1 rtl:space-x-reverse truncate">
                        <span>{locale === 'bn' ? f.labelBn : f.labelEn}</span>
                        {isLocked && (
                          <span
                            data-testid={`locked-icon-${f.id}`}
                            className="text-rose-600 flex-shrink-0"
                            title={bi(
                              'Locked: requires report.sensitive permission',
                              'লকড: report.sensitive অনুমতি প্রয়োজন',
                            )}
                          >
                            🔒
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        {locale === 'bn' ? f.labelEn : f.id}
                      </div>
                      {isRestricted && (
                        <span
                          data-testid={`field-badge-restricted-${f.id}`}
                          className={`inline-block mt-1 text-[9px] font-bold px-1.5 py-0.2 rounded ${
                            isLocked ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {isLocked
                            ? bi('Locked / Permission Required', 'লকড / অনুমতি আবশ্যক')
                            : bi('Sensitive', 'স্পর্শকাতর')}
                        </span>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 3. Filters & Sorts */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              {bi('3. Filters & Sorts', '৩. ফিল্টার ও ক্রমবিন্যাস (Filters & Sorts)')}
            </h3>

            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label={bi('Filter Field', 'ফিল্টার ফিল্ড')}
                value={newFilterField}
                onChange={(e) => setNewFilterField(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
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
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
              >
                <option value="eq">{bi('Equals (=)', 'সমান (=)')}</option>
                <option value="contains">{bi('Contains', 'অন্তর্ভুক্ত (contains)')}</option>
                <option value="gt">{bi('Greater than (>)', 'বড় (>)')}</option>
                <option value="lt">{bi('Less than (<)', 'ছোট (<)')}</option>
              </select>

              <input
                type="text"
                aria-label={bi('Filter Value', 'ফিল্টার মান')}
                value={newFilterVal}
                onChange={(e) => setNewFilterVal(e.target.value)}
                placeholder={bi('Enter value...', 'মান লিখুন...')}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs w-40"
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
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg"
              >
                {bi('+ Add Filter', '+ ফিল্টার যুক্ত করুন')}
              </button>
            </div>

            {filters.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {filters.map((f, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center space-x-1.5 bg-slate-100 text-slate-800 text-xs px-2.5 py-1 rounded-full border border-slate-200"
                  >
                    <span>
                      {f.field} {f.operator} &quot;{f.value}&quot;
                    </span>
                    <button
                      type="button"
                      onClick={() => setFilters(filters.filter((_, idx) => idx !== i))}
                      className="text-slate-400 hover:text-rose-600 font-bold ml-1"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Builder Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-100 p-4 rounded-xl border border-slate-200">
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <button
                type="button"
                data-testid="run-preview-query-btn"
                disabled={previewLoading}
                onClick={handleRunPreview}
                className="px-4 py-2 bg-brand-primary text-white text-xs font-bold rounded-lg hover:bg-brand-primary/90 shadow-xs disabled:opacity-50 flex items-center space-x-1.5"
              >
                {previewLoading ? (
                  <span>{bi('Loading...', 'লোড হচ্ছে...')}</span>
                ) : (
                  <span>{bi('👁️ Run Preview', '👁️ প্রিভিউ দেখুন')}</span>
                )}
              </button>

              <Can permission="report.build">
                <button
                  type="button"
                  data-testid="open-save-report-modal-btn"
                  onClick={() => setSaveModalOpen(true)}
                  className="px-3.5 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50"
                >
                  {bi('💾 Save Report', '💾 রিপোর্ট সংরক্ষণ')}
                </button>
              </Can>

              <Can permission="report.schedule">
                <button
                  type="button"
                  data-testid="open-schedule-report-modal-btn"
                  onClick={() => setScheduleModalOpen(true)}
                  className="px-3.5 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50"
                >
                  {bi('⏰ Schedule', '⏰ শিডিউল তৈরি')}
                </button>
              </Can>
            </div>

            <Can permission="report.export">
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <span className="text-xs text-slate-500 font-semibold">
                  {bi('Export:', 'এক্সপোর্ট:')}
                </span>
                <button
                  type="button"
                  data-testid="export-csv-btn"
                  onClick={() => handleRequestExport('CSV')}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-xs"
                >
                  {bi('CSV (UTF-8 BOM)', 'CSV (বাংলা BOM)')}
                </button>
                <button
                  type="button"
                  data-testid="export-xlsx-btn"
                  onClick={() => handleRequestExport('XLSX')}
                  className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-lg shadow-xs"
                >
                  Excel XML
                </button>
                <button
                  type="button"
                  data-testid="export-pdf-btn"
                  onClick={() => handleRequestExport('PDF')}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg shadow-xs"
                >
                  PDF
                </button>
              </div>
            </Can>
          </div>

          {exportNotice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg font-medium">
              {exportNotice}
            </div>
          )}

          {previewError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg font-medium">
              {previewError}
            </div>
          )}

          {/* 4. Table Preview */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h4 className="font-bold text-xs text-slate-800">
                {bi(
                  `Query Results Preview (${formatDigits(queryPreviewRows.length, locale)} records)`,
                  `কুয়েরি ফলাফল প্রিভিউ (${formatDigits(queryPreviewRows.length, locale)} রেকর্ড)`,
                )}
              </h4>
              <span className="text-[10px] text-slate-500">
                {bi(
                  '* Server-side RLS and branch filtering applied',
                  '* সার্ভার-সাইড RLS ও ব্রাঞ্চ ফিল্টারিং প্রযোজ্য',
                )}
              </span>
            </div>

            {queryPreviewRows.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                {bi(
                  'Click the "Run Preview" button above to view results.',
                  'প্রিভিউ দেখতে উপরের "প্রিভিউ দেখুন" বাটনে ক্লিক করুন।',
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
                      <tr key={idx} className="hover:bg-slate-50">
                        {selectedFields.map((fId) => (
                          <td key={fId} className="py-2 px-3 whitespace-nowrap">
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
      {/* TAB 2: SAVED & SCHEDULED REPORTS */}
      {/* ========================================================================= */}
      {activeTab === 'saved' && (
        <div className="space-y-6" data-testid="saved-reports-section">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-2">
              {bi('Saved Reports', 'সংরক্ষিত রিপোর্টসমূহ')}
            </h3>

            {savedReports.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-xs">
                {bi(
                  'No custom reports saved yet. Create and save a report from the Report Builder.',
                  'এখনও কোনো কাস্টম রিপোর্ট সংরক্ষণ করা হয়নি। রিপোর্ট বিল্ডার থেকে নতুন রিপোর্ট তৈরি করে সংরক্ষণ করুন।',
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedReports.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 border border-slate-200 rounded-lg bg-slate-50/50 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-900">{r.name}</span>
                      <span className="text-[10px] bg-slate-200 px-2 py-0.5 rounded font-mono">
                        {r.datasetId}
                      </span>
                    </div>
                    {r.description && <p className="text-xs text-slate-500">{r.description}</p>}
                    <div className="text-[11px] text-slate-400">
                      {bi(
                        `Selected fields: ${formatDigits(r.selectedFields.length, locale)}`,
                        `নির্বাচিত ফিল্ড: ${formatDigits(r.selectedFields.length, locale)} টি`,
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: EXPORT QUEUE & DOWNLOAD */}
      {/* ========================================================================= */}
      {activeTab === 'queue' && (
        <div
          className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4"
          data-testid="export-queue-section"
        >
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {bi('Export Queue & Secure Downloads', 'এক্সপোর্ট কিউ ও নিরাপদ ডাউনলোড')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Download links are secured with cryptographic tokens valid for 15 minutes.',
                  'ডাউনলোড লিংকসমূহ ১৫ মিনিট মেয়াদ সম্পন্ন ক্রিপ্টোগ্রাফিক টোকেন দ্বারা সুরক্ষিত।',
                )}
              </p>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              {bi('24h Retention', '২৪ ঘণ্টা সংরক্ষণ')}
            </span>
          </div>

          {exportQueue.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              {bi(
                'No files exported in this session. Export a file from the Report Builder.',
                'এই সেশনে কোনো ফাইল এক্সপোর্ট করা হয়নি। রিপোর্ট বিল্ডার থেকে ফাইল এক্সপোর্ট করুন।',
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {exportQueue.map((item) => (
                <div key={item.exportId} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-slate-900 block">{item.datasetId}</span>
                    <span className="text-slate-400 text-[10px]">
                      {bi(
                        `Format: ${item.format} | Records: ${formatDigits(item.rowCount || 0, locale)}`,
                        `ফরম্যাট: ${item.format} | রেকর্ড সংখ্যা: ${formatDigits(item.rowCount || 0, locale)}`,
                      )}
                    </span>
                  </div>

                  <div className="flex items-center space-x-3 rtl:space-x-reverse">
                    <span className="bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded text-[11px]">
                      {item.status}
                    </span>
                    {item.downloadUrl && (
                      <a
                        href={item.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid={`download-export-${item.exportId}`}
                        className="px-3 py-1 bg-brand-primary text-white font-bold rounded hover:bg-brand-primary/90 text-xs"
                      >
                        {bi('⬇️ Download', '⬇️ ডাউনলোড')}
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
      {/* TAB 4: ROLE DASHBOARDS */}
      {/* ========================================================================= */}
      {activeTab === 'dashboards' && (
        <div className="space-y-6" data-testid="role-dashboards-section">
          {/* Role selector */}
          <div className="flex items-center space-x-2 rtl:space-x-reverse bg-slate-100 p-1.5 rounded-lg text-xs font-semibold max-w-fit">
            {(['PRINCIPAL', 'ACCOUNTANT', 'TEACHER', 'OWNER'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setDashboardRole(r)}
                className={`px-3 py-1.5 rounded-md transition ${
                  dashboardRole === r
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r === 'PRINCIPAL'
                  ? bi('Principal', 'অধ্যক্ষ (Principal)')
                  : r === 'ACCOUNTANT'
                    ? bi('Accountant', 'হিসাবরক্ষক (Accountant)')
                    : r === 'TEACHER'
                      ? bi('Teacher', 'শিক্ষক (Teacher)')
                      : bi('Owner / Governing Body', 'মালিক / গভর্নিং বডি')}
              </button>
            ))}
          </div>

          {dashboardLoading ? (
            <div className="p-8 text-center text-slate-400 text-sm">
              {bi('Loading dashboard metrics...', 'ড্যাশবোর্ড মেট্রিক্স লোড হচ্ছে...')}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {dashboardRole === 'PRINCIPAL' && (
                <>
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Daily Student Attendance', 'দৈনিক শিক্ষার্থী উপস্থিতি')}
                    </span>
                    <div className="text-3xl font-extrabold text-emerald-600 mt-2">
                      {bi('92.5%', '৯২.৫%')}
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      {bi('Target: 90%', 'টার্গেট: ৯০%')}
                    </span>
                  </div>
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Overall Exam Pass Rate', 'পরীক্ষায় পাশের সামগ্রিক হার')}
                    </span>
                    <div className="text-3xl font-extrabold text-indigo-600 mt-2">
                      {bi('88.4%', '৮৮.৪%')}
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      {bi('Latest published term', 'সর্বশেষ প্রকাশিত টার্ম')}
                    </span>
                  </div>
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Total Teacher Attendance', 'মোট শিক্ষক উপস্থিতি')}
                    </span>
                    <div className="text-3xl font-extrabold text-slate-900 mt-2">
                      {bi('96.0%', '৯৬.০%')}
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      {bi("Today's attendance record", 'আজকের উপস্থিতি রেকর্ড')}
                    </span>
                  </div>
                </>
              )}

              {dashboardRole === 'ACCOUNTANT' && (
                <>
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Monthly Fee Collected', 'মাসিক আদায়কৃত ফি')}
                    </span>
                    <div className="text-3xl font-extrabold text-emerald-600 mt-2">
                      {bi('৳ 750,000', '৳৭,৫০,০০০')}
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      {bi('Current month', 'চলতি মাস')}
                    </span>
                  </div>
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Total Outstanding Dues', 'মোট বকেয়া ফি')}
                    </span>
                    <div className="text-3xl font-extrabold text-rose-600 mt-2">
                      {bi('৳ 185,000', '৳১,৮৫,০০০')}
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      {bi('60+ days overdue: ৳ 45,000', '৬০+ দিন বকেয়া: ৳৪৫,০০০')}
                    </span>
                  </div>
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Collection Efficiency Rate', 'আদায় কার্যকারিতা হার')}
                    </span>
                    <div className="text-3xl font-extrabold text-indigo-600 mt-2">
                      {bi('80.2%', '৮০.২%')}
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      {bi('Collection target: 85%', 'আদায় লক্ষ্যমাত্রা: ৮৫%')}
                    </span>
                  </div>
                </>
              )}

              {dashboardRole === 'TEACHER' && (
                <>
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Assigned Subjects & Sections', 'অ্যাসাইনকৃত বিষয় ও সেকশন')}
                    </span>
                    <div className="text-3xl font-extrabold text-slate-900 mt-2">
                      {bi('5', '৫ টি')}
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      {bi('Weekly classes: 18', 'সাপ্তাহিক ক্লাস সংখ্যা: ১৮')}
                    </span>
                  </div>
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Homework Submission Rate', 'হোমওয়ার্ক জমা হার')}
                    </span>
                    <div className="text-3xl font-extrabold text-emerald-600 mt-2">
                      {bi('86.0%', '৮৬.০%')}
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      {bi('Last 3 assignments', 'সর্বশেষ ৩ অ্যাসাইনমেন্ট')}
                    </span>
                  </div>
                </>
              )}

              {dashboardRole === 'OWNER' && (
                <>
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Total Campus Revenue', 'মোট ক্যাম্পাস রেভিনিউ')}
                    </span>
                    <div className="text-3xl font-extrabold text-emerald-600 mt-2">
                      {bi('৳ 2,450,000', '৳২৪,৫০,০০০')}
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      {bi('Across all branches in organization', 'সংগঠনের সকল শাখা মিলিয়ে')}
                    </span>
                  </div>
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Org-Wide Retention Rate', 'প্রতিষ্ঠান-ব্যাপী ধরে রাখার হার')}
                    </span>
                    <div className="text-3xl font-extrabold text-indigo-600 mt-2">
                      {bi('95.3%', '৯৫.৩%')}
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      {bi('Annual student dropout: 4.7%', 'বার্ষিক শিক্ষার্থী ড্রপ-আউট: ৪.৭%')}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: SAVE REPORT DEFINITION */}
      {/* ========================================================================= */}
      {saveModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setSaveModalOpen(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-xl max-w-md w-full p-6 z-10 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {bi('Save Report Configuration', 'রিপোর্ট কনফিগারেশন সংরক্ষণ করুন')}
            </h3>

            {saveSuccessMsg && (
              <div className="p-3 bg-emerald-50 text-emerald-800 text-xs rounded-lg font-semibold">
                {saveSuccessMsg}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {bi('Report Name *', 'রিপোর্টের নাম *')}
                </label>
                <input
                  type="text"
                  data-testid="save-report-name-input"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder={bi(
                    'e.g. Monthly Student Attendance Report',
                    'যেমন: মাসিক শিক্ষার্থী উপস্থিতি প্রতিবেদন',
                  )}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {bi('Description', 'বিবরণ')}
                </label>
                <textarea
                  rows={2}
                  value={saveDesc}
                  onChange={(e) => setSaveDesc(e.target.value)}
                  placeholder={bi(
                    'Report purpose and description...',
                    'রিপোর্টের উদ্দেশ্য ও বিবরণ...',
                  )}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <label className="flex items-center space-x-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="rounded text-brand-primary"
                />
                <span className="font-semibold text-slate-800">
                  {bi(
                    'Make visible to all authorized staff in the institution',
                    'প্রতিষ্ঠানের সকল অনুমোদিত স্টাফদের জন্য দৃশ্যমান করুন',
                  )}
                </span>
              </label>
            </div>

            <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-2">
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="px-3.5 py-2 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg"
              >
                {bi('Cancel', 'বাতিল')}
              </button>
              <button
                type="button"
                data-testid="confirm-save-report-btn"
                onClick={handleSaveReport}
                disabled={!saveName.trim()}
                className="px-4 py-2 bg-brand-primary text-white text-xs font-bold rounded-lg disabled:opacity-50"
              >
                {bi('Save', 'সংরক্ষণ করুন')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: SCHEDULE AUTOMATED REPORT */}
      {/* ========================================================================= */}
      {scheduleModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setScheduleModalOpen(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-xl max-w-md w-full p-6 z-10 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {bi('Create Automated Schedule', 'স্বয়ংক্রিয় শিডিউল তৈরি করুন')}
            </h3>

            {scheduleSuccessMsg && (
              <div className="p-3 bg-emerald-50 text-emerald-800 text-xs rounded-lg font-semibold">
                {scheduleSuccessMsg}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {bi('Delivery Frequency', 'প্রেরণের পুনরাবৃত্তি (Frequency)')}
                </label>
                <select
                  value={scheduleFreq}
                  onChange={(e) => setScheduleFreq(e.target.value as typeof scheduleFreq)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="DAILY">{bi('Daily', 'দৈনিক (Daily)')}</option>
                  <option value="WEEKLY">{bi('Weekly', 'সাপ্তাহিক (Weekly)')}</option>
                  <option value="MONTHLY">{bi('Monthly', 'মাসিক (Monthly)')}</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {bi('Export File Format', 'এক্সপোর্ট ফাইল ফরম্যাট')}
                </label>
                <select
                  value={scheduleFormat}
                  onChange={(e) => setScheduleFormat(e.target.value as typeof scheduleFormat)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="CSV">CSV</option>
                  <option value="XLSX">Excel XML</option>
                  <option value="PDF">PDF</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {bi('Recipient Email *', 'প্রাপকের ইমেইল *')}
                </label>
                <input
                  type="email"
                  data-testid="schedule-recipient-email-input"
                  value={scheduleEmail}
                  onChange={(e) => setScheduleEmail(e.target.value)}
                  placeholder="admin@school.edu.bd"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
                <span className="text-[10px] text-slate-400 block mt-1">
                  {bi(
                    '* The server automatically verifies real-time user permissions at delivery time.',
                    '* প্রেরণের সময় সার্ভার স্বয়ংক্রিয়ভাবে ব্যবহারকারীর রিয়েল-টাইম অনুমতি যাচাই করবে।',
                  )}
                </span>
              </div>
            </div>

            <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-2">
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="px-3.5 py-2 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg"
              >
                {bi('Cancel', 'বাতিল')}
              </button>
              <button
                type="button"
                data-testid="confirm-schedule-report-btn"
                onClick={handleScheduleReport}
                disabled={!scheduleEmail.trim()}
                className="px-4 py-2 bg-brand-primary text-white text-xs font-bold rounded-lg disabled:opacity-50"
              >
                {bi('Activate Schedule', 'শিডিউল কার্যকর করুন')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
