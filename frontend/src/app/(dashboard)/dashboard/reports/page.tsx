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
  reportDefinition?: {
    id: string;
    name: string;
    datasetId: string;
  };
}

interface DashboardMetricsResponse {
  role: string;
  tenantId: string;
  branchId: string | null;
  cachedAt: string;
  metrics: Record<string, unknown>;
}

interface ExportItem {
  exportId: string;
  datasetId: string;
  format: string;
  fileName?: string | undefined;
  fileSizeBytes?: number | undefined;
  storageProvider?: 'r2' | 'local' | undefined;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';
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
  const canViewOwnerAnalytics =
    user?.role === 'SUPER_ADMIN' ||
    user?.role === 'ADMIN' ||
    user?.role === 'OWNER' ||
    user?.role === 'PRINCIPAL' ||
    user?.role === 'HEADMASTER' ||
    Boolean(user?.isOrgWide && user?.permissions.includes('org.dashboard.read'));
  const _canBuild = user?.role === 'SUPER_ADMIN' || user?.permissions.includes('report.build');
  const _canExport = user?.role === 'SUPER_ADMIN' || user?.permissions.includes('report.export');
  const _canSchedule =
    user?.role === 'SUPER_ADMIN' || user?.permissions.includes('report.schedule');

  // Builder state
  const [datasets, setDatasets] = useState<DatasetItem[]>(BUILTIN_DATASETS);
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
  const [newFilterVal, setNewFilterVal] = useState<string>('');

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
  const [latestDownloadUrl, setLatestDownloadUrl] = useState<string | null>(null);
  const [exportsLoading, setExportsLoading] = useState(false);
  const [deletingExportId, setDeletingExportId] = useState<string | null>(null);

  // In-Page File Viewer Modal State (PDF / CSV / Excel)
  const [viewingExport, setViewingExport] = useState<ExportItem | null>(null);
  const [viewerLoading, setViewerLoading] = useState(false);
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [viewerTableRows, setViewerTableRows] = useState<string[][]>([]);
  const [viewerPdfUrl, setViewerPdfUrl] = useState<string | null>(null);

  // Saved reports & schedules (loaded from live DB API)
  const [savedReports, setSavedReports] = useState<SavedReportItem[]>([]);
  const [schedulesList, setSchedulesList] = useState<ScheduledItem[]>([]);
  const [deletingSavedId, setDeletingSavedId] = useState<string | null>(null);
  const [deletingScheduleId, setDeletingScheduleId] = useState<string | null>(null);

  const loadDatasets = React.useCallback(async () => {
    if (process.env.NODE_ENV === 'test') return;
    try {
      const res = await apiClient.get<{
        datasets?: Array<{
          datasetId: string;
          nameBn: string;
          nameEn: string;
          description?: string;
          category: string;
          defaultFields: string[];
          fields: DatasetField[];
        }>;
      }>('/api/v1/reporting/datasets');
      if (Array.isArray(res?.datasets) && res.datasets.length > 0) {
        const merged: DatasetItem[] = res.datasets.map((apiDs) => {
          const fallback = BUILTIN_DATASETS.find((b) => b.datasetId === apiDs.datasetId);
          return {
            datasetId: apiDs.datasetId,
            nameBn: apiDs.nameBn,
            nameEn: apiDs.nameEn,
            descriptionBn: fallback?.descriptionBn ?? apiDs.description ?? apiDs.nameBn,
            descriptionEn: apiDs.description ?? fallback?.descriptionEn ?? apiDs.nameEn,
            category: apiDs.category,
            defaultFields: apiDs.defaultFields,
            fields: apiDs.fields,
          };
        });
        setDatasets(merged);
      }
    } catch {
      // keep initial registry metadata if offline
    }
  }, []);

  const loadExports = React.useCallback(async () => {
    if (process.env.NODE_ENV === 'test') return;
    setExportsLoading(true);
    try {
      const res = await apiClient.get<{ exports?: ExportItem[] }>('/api/v1/reporting/exports');
      if (Array.isArray(res?.exports)) {
        setExportQueue(res.exports);
        if (res.exports[0]?.downloadUrl) {
          setLatestDownloadUrl(res.exports[0].downloadUrl);
        }
      }
    } catch {
      // ignore offline errors
    } finally {
      setExportsLoading(false);
    }
  }, []);

  const loadSavedReports = React.useCallback(async () => {
    if (process.env.NODE_ENV === 'test') return;
    try {
      const res = await apiClient.get<{ reports?: SavedReportItem[] }>('/api/v1/reporting/saved');
      if (Array.isArray(res?.reports)) {
        setSavedReports(res.reports);
      }
    } catch {
      // ignore offline errors
    }
  }, []);

  const loadSchedules = React.useCallback(async () => {
    if (process.env.NODE_ENV === 'test') return;
    try {
      const res = await apiClient.get<{ schedules?: ScheduledItem[] }>(
        '/api/v1/reporting/schedules',
      );
      if (Array.isArray(res?.schedules)) {
        setSchedulesList(res.schedules);
      }
    } catch {
      // ignore offline errors
    }
  }, []);

  useEffect(() => {
    void loadDatasets();
    void loadExports();
    void loadSavedReports();
    void loadSchedules();
  }, [loadDatasets, loadExports, loadSavedReports, loadSchedules]);

  useEffect(() => {
    if (activeTab === 'queue') {
      void loadExports();
    } else if (activeTab === 'saved') {
      void loadSavedReports();
      void loadSchedules();
    }
  }, [activeTab, loadExports, loadSavedReports, loadSchedules]);

  // Role dashboard state (100% live DB metrics from API)
  const [dashboardRole, setDashboardRole] = useState<
    'PRINCIPAL' | 'ACCOUNTANT' | 'TEACHER' | 'OWNER'
  >('PRINCIPAL');
  const [dashboardData, setDashboardData] = useState<DashboardMetricsResponse | null>(null);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);

  const currentDataset = datasets.find((d) => d.datasetId === selectedDatasetId) || datasets[0]!;

  // When dataset changes, reset default fields & filter selector
  const handleDatasetChange = (dsId: string) => {
    setSelectedDatasetId(dsId);
    const ds = datasets.find((d) => d.datasetId === dsId);
    if (ds) {
      setSelectedFields([...ds.defaultFields]);
      setQueryPreviewRows([]);
      setFilters([]);
      const firstFilterable = ds.fields.find((f) => f.filterable);
      setNewFilterField(firstFilterable?.id ?? '');
      setNewFilterVal('');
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
    setLatestDownloadUrl(null);
    try {
      const payload = {
        datasetId: selectedDatasetId,
        format,
        selectedFields,
        includeSensitive: canSensitive && includeSensitive,
        filters: filters.map((f) => ({ field: f.field, operator: f.operator, value: f.value })),
      };

      const res = await apiClient.post<{
        status?: string;
        jobId?: string;
        exportId?: string;
        downloadUrl?: string;
        rowCount?: number;
      }>('/api/v1/reporting/export', payload);

      if (res.downloadUrl) {
        setLatestDownloadUrl(res.downloadUrl);
      }

      setExportNotice(
        bi(
          `${format} report generated! Open the "Exports" tab or click Download below.`,
          `${format} রিপোর্ট তৈরি হয়েছে! নিচের ডাউনলোড বাটনে ক্লিক করুন বা "এক্সপোর্ট" ট্যাবে দেখুন।`,
        ),
      );

      // Refresh real persisted export list (and re-check once after 1.2s if processed by async worker)
      await loadExports();
      if (res.status === 'ENQUEUED') {
        setTimeout(() => {
          void loadExports();
        }, 1200);
      }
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

  const handleViewExport = async (item: ExportItem) => {
    if (!item.downloadUrl) return;
    setViewingExport(item);
    setViewerError(null);
    setViewerTableRows([]);
    setViewerPdfUrl(null);

    const inlineUrl = `${item.downloadUrl}${item.downloadUrl.includes('?') ? '&' : '?'}inline=1`;

    if (item.format === 'PDF') {
      setViewerPdfUrl(inlineUrl);
      return;
    }

    setViewerLoading(true);
    try {
      const resp = await fetch(inlineUrl, { credentials: 'include' });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const rawText = (await resp.text()).replace(/^\uFEFF/, '');

      if (item.format === 'XLSX') {
        const doc = new DOMParser().parseFromString(rawText, 'text/xml');
        const rowNodes = Array.from(doc.getElementsByTagName('Row'));
        const parsedRows = rowNodes.map((rowNode) =>
          Array.from(rowNode.getElementsByTagName('Cell')).map(
            (cell) => cell.getElementsByTagName('Data')[0]?.textContent ?? '',
          ),
        );
        setViewerTableRows(parsedRows.filter((r) => r.length > 0));
      } else {
        // RFC 4180 CSV parser
        const parsed: string[][] = [];
        let row: string[] = [];
        let cell = '';
        let inQuotes = false;
        for (let i = 0; i < rawText.length; i++) {
          const ch = rawText[i]!;
          const next = rawText[i + 1];
          if (inQuotes) {
            if (ch === '"' && next === '"') {
              cell += '"';
              i++;
            } else if (ch === '"') {
              inQuotes = false;
            } else {
              cell += ch;
            }
          } else if (ch === '"') {
            inQuotes = true;
          } else if (ch === ',') {
            row.push(cell);
            cell = '';
          } else if (ch === '\n' || ch === '\r') {
            if (ch === '\r' && next === '\n') i++;
            row.push(cell);
            if (row.some((c) => c.trim() !== '')) parsed.push(row);
            row = [];
            cell = '';
          } else {
            cell += ch;
          }
        }
        if (cell.length > 0 || row.length > 0) {
          row.push(cell);
          if (row.some((c) => c.trim() !== '')) parsed.push(row);
        }
        setViewerTableRows(parsed);
      }
    } catch {
      setViewerError(
        bi(
          'Unable to preview this file. You can download it directly.',
          'ফাইলটি প্রিভিউ করা যায়নি। সরাসরি ডাউনলোড করুন।',
        ),
      );
    } finally {
      setViewerLoading(false);
    }
  };

  const handleDeleteExport = async (exportId: string) => {
    setDeletingExportId(exportId);
    setExportNotice(null);
    try {
      await apiClient.delete(`/api/v1/reporting/exports/${encodeURIComponent(exportId)}`);
      setExportQueue((prev) => prev.filter((item) => item.exportId !== exportId));
    } catch (err: unknown) {
      setExportNotice(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to delete export file.', 'এক্সপোর্ট ফাইল মুছে ফেলা যায়নি।'),
      );
    } finally {
      setDeletingExportId(null);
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
      void loadSchedules();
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

  const handleLoadSavedReport = (report: SavedReportItem) => {
    setSelectedDatasetId(report.datasetId);
    setSelectedFields(report.selectedFields.length > 0 ? [...report.selectedFields] : []);
    setFilters([]);
    setQueryPreviewRows([]);
    setActiveTab('builder');
  };

  const handleDeleteSavedReport = async (reportId: string) => {
    setDeletingSavedId(reportId);
    try {
      await apiClient.delete(`/api/v1/reporting/saved/${encodeURIComponent(reportId)}`);
      setSavedReports((prev) => prev.filter((r) => r.id !== reportId));
    } catch {
      // keep list unchanged on error
    } finally {
      setDeletingSavedId(null);
    }
  };

  const handleDeleteSchedule = async (scheduleId: string) => {
    setDeletingScheduleId(scheduleId);
    try {
      await apiClient.delete(`/api/v1/reporting/schedules/${encodeURIComponent(scheduleId)}`);
      setSchedulesList((prev) => prev.filter((s) => s.id !== scheduleId));
    } catch {
      // keep list unchanged on error
    } finally {
      setDeletingScheduleId(null);
    }
  };

  // Load role dashboard (live DB metrics via API)
  const loadDashboard = React.useCallback(
    async (role: typeof dashboardRole, forceRefresh = false) => {
      if (process.env.NODE_ENV === 'test') return;
      setDashboardLoading(true);
      setDashboardError(null);
      try {
        const suffix = forceRefresh ? '?refresh=1' : '';
        const data = await apiClient.get<DashboardMetricsResponse>(
          `/api/v1/reporting/dashboards/${role}${suffix}`,
        );
        setDashboardData(data);
      } catch (err: unknown) {
        setDashboardData(null);
        setDashboardError(
          err instanceof ApiClientError
            ? err.userMessage
            : bi(
                'Unable to load analytics from database.',
                'ডাটাবেস থেকে পরিসংখ্যান লোড করা যায়নি।',
              ),
        );
      } finally {
        setDashboardLoading(false);
      }
    },
    [bi],
  );

  useEffect(() => {
    if (activeTab === 'dashboards') {
      void loadDashboard(dashboardRole, false);
    }
  }, [activeTab, dashboardRole, loadDashboard]);

  const formatPoishaTaka = (val: unknown): string => {
    const poisha = typeof val === 'number' ? val : Number(val ?? 0);
    const taka = Number.isFinite(poisha) ? Math.round(poisha / 100) : 0;
    const formatted = taka.toLocaleString(locale === 'bn' ? 'en-IN' : 'en-US');
    return `৳ ${formatDigits(formatted, locale)}`;
  };

  const formatPercent = (val: unknown): string => {
    const num = typeof val === 'number' ? val : Number(val ?? 0);
    const safe = Number.isFinite(num) ? num.toFixed(1) : '0.0';
    return `${formatDigits(safe, locale)}%`;
  };

  const formatCount = (val: unknown): string => {
    const num = typeof val === 'number' ? val : Number(val ?? 0);
    const safe = Number.isFinite(num) ? Math.round(num) : 0;
    return formatDigits(safe.toLocaleString('en-US'), locale);
  };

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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {datasets.map((ds) => {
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
            <div className="p-3 bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] text-xs font-medium flex flex-wrap items-center justify-between gap-2">
              <span>{exportNotice}</span>
              <div className="flex items-center gap-2">
                {latestDownloadUrl && (
                  <a
                    href={latestDownloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold"
                  >
                    {bi('Download File', 'ফাইল ডাউনলোড')}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab('queue')}
                  className="px-3 py-1 border border-[#2E7D32] bg-white text-[#2E7D32] hover:bg-[#EDF7EE] text-xs font-semibold cursor-pointer"
                >
                  {bi('View All Exports', 'সব এক্সপোর্ট দেখুন')}
                </button>
              </div>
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
      {/* TAB 2: SAVED REPORTS & SCHEDULES */}
      {/* ========================================================================= */}
      {activeTab === 'saved' && (
        <div className="space-y-5" data-testid="saved-reports-section">
          <div className="bg-white border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4">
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
                    className="p-4 border border-slate-200 border-l-[3px] border-l-[#2E7D32] bg-white space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900">{r.name}</span>
                      <span className="text-[10px] bg-[#EDF7EE] text-[#2E7D32] px-2 py-0.5 font-semibold">
                        {formatDigits(r.selectedFields.length, locale)} {bi('cols', 'কলাম')}
                      </span>
                    </div>
                    {r.description && <p className="text-xs text-slate-500">{r.description}</p>}
                    <div className="pt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>
                        {datasets.find((d) => d.datasetId === r.datasetId)?.[
                          locale === 'bn' ? 'nameBn' : 'nameEn'
                        ] ?? r.datasetId}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleLoadSavedReport(r)}
                          className="px-2.5 py-1 border border-[#2E7D32] bg-white hover:bg-[#EDF7EE] text-[#2E7D32] font-semibold text-xs cursor-pointer"
                        >
                          {bi('Load', 'লোড')}
                        </button>
                        <Can permission="report.build">
                          <button
                            type="button"
                            disabled={deletingSavedId === r.id}
                            onClick={() => void handleDeleteSavedReport(r.id)}
                            className="px-2.5 py-1 border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs cursor-pointer disabled:opacity-50"
                          >
                            {deletingSavedId === r.id
                              ? bi('Deleting...', 'মুছছে...')
                              : bi('Delete', 'মুছুন')}
                          </button>
                        </Can>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              {bi('Scheduled Automated Reports', 'স্বয়ংক্রিয় শিডিউল রিপোর্ট')}
            </h3>

            {schedulesList.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-xs">
                {bi(
                  'No automated schedules configured yet.',
                  'এখনও কোনো স্বয়ংক্রিয় রিপোর্ট শিডিউল তৈরি করা হয়নি।',
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {schedulesList.map((sc) => (
                  <div
                    key={sc.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900 block">
                        {sc.reportDefinition?.name ?? sc.reportDefinitionId}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {sc.frequency} · {sc.format}
                        {Array.isArray(sc.recipientEmails) && sc.recipientEmails.length > 0
                          ? ` · ${sc.recipientEmails.join(', ')}`
                          : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="bg-[#EDF7EE] text-[#2E7D32] font-semibold px-2 py-0.5 text-[11px]">
                        {sc.status}
                      </span>
                      <Can permission="report.schedule">
                        <button
                          type="button"
                          disabled={deletingScheduleId === sc.id}
                          onClick={() => void handleDeleteSchedule(sc.id)}
                          className="px-2.5 py-1 border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs cursor-pointer disabled:opacity-50"
                        >
                          {deletingScheduleId === sc.id
                            ? bi('Deleting...', 'মুছছে...')
                            : bi('Delete', 'মুছুন')}
                        </button>
                      </Can>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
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
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              {bi('Export Downloads', 'এক্সপোর্ট ডাউনলোড')}
            </h3>
            <button
              type="button"
              disabled={exportsLoading}
              onClick={() => void loadExports()}
              className="px-3 py-1 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] text-slate-700 cursor-pointer disabled:opacity-50"
            >
              {exportsLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
            </button>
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
                      {datasets.find((d) => d.datasetId === item.datasetId)?.[
                        locale === 'bn' ? 'nameBn' : 'nameEn'
                      ] ?? item.datasetId}
                    </span>
                    <span className="text-slate-500 text-[11px]">
                      {item.format} · {formatDigits(item.rowCount || 0, locale)}{' '}
                      {bi('rows', 'রেকর্ড')}
                      {item.fileSizeBytes
                        ? ` · ${formatDigits(Math.max(1, Math.round(item.fileSizeBytes / 1024)), locale)} KB`
                        : ''}
                      {item.storageProvider === 'r2' ? ' · Cloudflare R2' : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="bg-[#EDF7EE] text-[#2E7D32] font-semibold px-2 py-0.5 text-[11px]">
                      {item.status}
                    </span>
                    {item.downloadUrl && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleViewExport(item)}
                          className="px-3 py-1.5 border border-[#2E7D32] bg-white hover:bg-[#EDF7EE] text-[#2E7D32] font-semibold text-xs cursor-pointer"
                        >
                          {bi('View', 'দেখুন')}
                        </button>
                        <a
                          href={item.downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid={`download-export-${item.exportId}`}
                          className="px-3 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white font-semibold text-xs"
                        >
                          {bi('Download', 'ডাউনলোড')}
                        </a>
                      </>
                    )}
                    <Can permission="report.export">
                      <button
                        type="button"
                        disabled={deletingExportId === item.exportId}
                        onClick={() => void handleDeleteExport(item.exportId)}
                        className="px-3 py-1.5 border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs cursor-pointer disabled:opacity-50"
                      >
                        {deletingExportId === item.exportId
                          ? bi('Deleting...', 'মুছছে...')
                          : bi('Delete', 'মুছুন')}
                      </button>
                    </Can>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: ANALYTICS OVERVIEW (100% LIVE DATABASE METRICS) */}
      {/* ========================================================================= */}
      {activeTab === 'dashboards' && (
        <div className="space-y-4" data-testid="role-dashboards-section">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  'PRINCIPAL',
                  'ACCOUNTANT',
                  'TEACHER',
                  ...(canViewOwnerAnalytics ? ['OWNER'] : []),
                ] as Array<'PRINCIPAL' | 'ACCOUNTANT' | 'TEACHER' | 'OWNER'>
              ).map((r) => (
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

            <button
              type="button"
              disabled={dashboardLoading}
              onClick={() => void loadDashboard(dashboardRole, true)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:text-[#2E7D32] text-slate-700 cursor-pointer disabled:opacity-50"
            >
              {dashboardLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
            </button>
          </div>

          {dashboardLoading ? (
            <div className="bg-white border border-slate-200 p-8 text-center text-slate-400 text-xs">
              {bi('Loading live analytics...', 'ডাটাবেস থেকে পরিসংখ্যান লোড হচ্ছে...')}
            </div>
          ) : dashboardError ? (
            <div className="bg-rose-50 border border-rose-200 p-4 text-rose-800 text-xs font-medium">
              {dashboardError}
            </div>
          ) : !dashboardData?.metrics ? (
            <div className="bg-white border border-slate-200 p-8 text-center text-slate-400 text-xs">
              {bi('No analytics data available.', 'কোনো পরিসংখ্যান পাওয়া যায়নি।')}
            </div>
          ) : (
            (() => {
              const m = dashboardData.metrics;
              const duesAging = (m.duesAging as Record<string, unknown> | undefined) ?? {};
              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {dashboardRole === 'PRINCIPAL' && (
                      <>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-[#2E7D32]">
                          <span className="text-xs text-slate-500 font-semibold">
                            {bi('Total Students', 'মোট শিক্ষার্থী')}
                          </span>
                          <div className="text-3xl font-extrabold text-[#2E7D32] mt-2">
                            {formatCount(m.totalStudents)}
                          </div>
                        </div>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-slate-700">
                          <span className="text-xs text-slate-500 font-semibold">
                            {bi('Total Teachers', 'মোট শিক্ষক')}
                          </span>
                          <div className="text-3xl font-extrabold text-slate-900 mt-2">
                            {formatCount(m.totalTeachers)}
                          </div>
                        </div>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-[#2E7D32]">
                          <span className="text-xs text-slate-500 font-semibold">
                            {bi('Daily Student Attendance', 'দৈনিক শিক্ষার্থী উপস্থিতি')}
                          </span>
                          <div className="text-3xl font-extrabold text-[#2E7D32] mt-2">
                            {formatPercent(m.dailyAttendancePercentage)}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {bi('Marked today:', 'আজ মার্ক হয়েছে:')}{' '}
                            {formatCount(m.todayStudentAttendanceMarked)}
                          </p>
                        </div>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-sky-600">
                          <span className="text-xs text-slate-500 font-semibold">
                            {bi('Published Exam Pass Rate', 'পরীক্ষায় পাশের হার')}
                          </span>
                          <div className="text-3xl font-extrabold text-sky-700 mt-2">
                            {formatPercent(m.publishedExamPassRate)}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {bi('Published results:', 'প্রকাশিত ফলাফল:')}{' '}
                            {formatCount(m.publishedExamResultsCount)}
                          </p>
                        </div>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-slate-700">
                          <span className="text-xs text-slate-500 font-semibold">
                            {bi('Teacher Attendance Today', 'আজকের শিক্ষক উপস্থিতি')}
                          </span>
                          <div className="text-3xl font-extrabold text-slate-900 mt-2">
                            {formatPercent(m.teacherAttendancePercentage)}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {bi('Marked today:', 'আজ মার্ক হয়েছে:')}{' '}
                            {formatCount(m.todayStaffAttendanceMarked)}
                          </p>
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
                            {formatPoishaTaka(m.monthlyCollectedPoisha)}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {bi('Total collected:', 'মোট আদায়:')}{' '}
                            {formatPoishaTaka(m.totalCollectedPoisha)}
                          </p>
                        </div>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-rose-600">
                          <span className="text-xs text-slate-500 font-semibold">
                            {bi('Total Outstanding Dues', 'মোট বকেয়া ফি')}
                          </span>
                          <div className="text-3xl font-extrabold text-rose-600 mt-2">
                            {formatPoishaTaka(m.totalDuesPoisha)}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {bi('Total invoiced:', 'মোট ইনভয়েস:')}{' '}
                            {formatPoishaTaka(m.totalInvoicedPoisha)}
                          </p>
                        </div>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-sky-600">
                          <span className="text-xs text-slate-500 font-semibold">
                            {bi('Collection Rate', 'আদায়ের হার')}
                          </span>
                          <div className="text-3xl font-extrabold text-sky-700 mt-2">
                            {formatPercent(m.collectionRatePercentage)}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {bi('Invoices:', 'ইনভয়েস সংখ্যা:')} {formatCount(m.invoiceCount)}
                          </p>
                        </div>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-amber-500 sm:col-span-2 lg:col-span-3">
                          <span className="text-xs text-slate-500 font-semibold block mb-2">
                            {bi('Dues Aging Breakdown', 'বকেয়ার মেয়াদ বিভাজন')}
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                            <div className="p-3 bg-slate-50 border border-slate-200">
                              <span className="text-slate-500 block">
                                {bi('0 – 30 Days', '০ – ৩০ দিন')}
                              </span>
                              <span className="text-base font-bold text-slate-900">
                                {formatPoishaTaka(duesAging.bucket0To30Poisha)}
                              </span>
                            </div>
                            <div className="p-3 bg-slate-50 border border-slate-200">
                              <span className="text-slate-500 block">
                                {bi('31 – 60 Days', '৩১ – ৬০ দিন')}
                              </span>
                              <span className="text-base font-bold text-amber-700">
                                {formatPoishaTaka(duesAging.bucket31To60Poisha)}
                              </span>
                            </div>
                            <div className="p-3 bg-slate-50 border border-slate-200">
                              <span className="text-slate-500 block">
                                {bi('60+ Days', '৬০+ দিন')}
                              </span>
                              <span className="text-base font-bold text-rose-700">
                                {formatPoishaTaka(duesAging.bucket60PlusPoisha)}
                              </span>
                            </div>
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
                            {formatCount(m.assignedSectionsCount)}
                          </div>
                        </div>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-[#2E7D32]">
                          <span className="text-xs text-slate-500 font-semibold">
                            {bi('Today Student Attendance', 'আজকের শিক্ষার্থী উপস্থিতি')}
                          </span>
                          <div className="text-3xl font-extrabold text-[#2E7D32] mt-2">
                            {formatPercent(m.studentAttendanceTodayPercentage)}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {bi('Marked today:', 'আজ মার্ক হয়েছে:')}{' '}
                            {formatCount(m.todayAttendanceMarkedCount)}
                          </p>
                        </div>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-sky-600">
                          <span className="text-xs text-slate-500 font-semibold">
                            {bi('Upcoming Exams', 'আসন্ন পরীক্ষা')}
                          </span>
                          <div className="text-3xl font-extrabold text-sky-700 mt-2">
                            {formatCount(m.upcomingExamsCount)}
                          </div>
                        </div>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-amber-500">
                          <span className="text-xs text-slate-500 font-semibold">
                            {bi('Pending Grading Submissions', 'মূল্যায়নের অপেক্ষায় জমা')}
                          </span>
                          <div className="text-3xl font-extrabold text-amber-700 mt-2">
                            {formatCount(m.pendingGradingSubmissionsCount)}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {bi('Graded rate:', 'মূল্যায়ন হার:')}{' '}
                            {formatPercent(m.homeworkSubmissionRatePercentage)}
                          </p>
                        </div>
                      </>
                    )}

                    {dashboardRole === 'OWNER' && (
                      <>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-[#2E7D32]">
                          <span className="text-xs text-slate-500 font-semibold">
                            {bi('Annual Campus Revenue', 'বার্ষিক ক্যাম্পাস আয়')}
                          </span>
                          <div className="text-3xl font-extrabold text-[#2E7D32] mt-2">
                            {formatPoishaTaka(m.totalAnnualRevenuePoisha)}
                          </div>
                        </div>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-sky-600">
                          <span className="text-xs text-slate-500 font-semibold">
                            {bi('Student Retention Rate', 'শিক্ষার্থী ধরে রাখার হার')}
                          </span>
                          <div className="text-3xl font-extrabold text-sky-700 mt-2">
                            {formatPercent(m.studentRetentionRatePercentage)}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {bi('Active / Total:', 'সক্রিয় / মোট:')}{' '}
                            {formatCount(m.activeStudentsCount)} /{' '}
                            {formatCount(m.totalStudentsCount)}
                          </p>
                        </div>
                        <div className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-slate-700">
                          <span className="text-xs text-slate-500 font-semibold">
                            {bi('Total Branches & Attendance', 'মোট শাখা ও উপস্থিতি')}
                          </span>
                          <div className="text-3xl font-extrabold text-slate-900 mt-2">
                            {formatCount(m.totalBranchesCount)}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {bi('Org attendance today:', 'আজকের উপস্থিতি:')}{' '}
                            {formatPercent(m.orgAttendanceRatePercentage)}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* MODAL: IN-PAGE EXPORT VIEWER (PDF / CSV / EXCEL) */}
      {viewingExport && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setViewingExport(null)} />
          <div className="relative bg-white border border-slate-200 shadow-2xl max-w-5xl w-full max-h-[88vh] flex flex-col z-10">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  {datasets.find((d) => d.datasetId === viewingExport.datasetId)?.[
                    locale === 'bn' ? 'nameBn' : 'nameEn'
                  ] ?? viewingExport.datasetId}{' '}
                  ({viewingExport.format})
                </h3>
                {viewingExport.fileName && (
                  <p className="text-[11px] font-mono text-slate-500 truncate">
                    {viewingExport.fileName}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {viewingExport.downloadUrl && (
                  <a
                    href={viewingExport.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold"
                  >
                    {bi('Download', 'ডাউনলোড')}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setViewingExport(null)}
                  className="p-1.5 border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                  aria-label={bi('Close', 'বন্ধ করুন')}
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 bg-white">
              {viewerLoading ? (
                <div className="py-16 text-center text-xs text-slate-500">
                  {bi('Loading file preview...', 'ফাইল লোড হচ্ছে...')}
                </div>
              ) : viewerError ? (
                <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {viewerError}
                </div>
              ) : viewerPdfUrl ? (
                <iframe
                  src={viewerPdfUrl}
                  title={viewingExport.fileName || 'PDF Preview'}
                  className="w-full h-[70vh] border border-slate-200"
                />
              ) : viewerTableRows.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  {bi('No rows found in this export file.', 'এই ফাইলে কোনো ডেটা নেই।')}
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-xs text-left">
                    <tbody className="divide-y divide-slate-100">
                      {viewerTableRows.map((cells, rIdx) => {
                        const isMetaRow = cells.length === 1 && rIdx === 0;
                        const isHeaderRow =
                          rIdx === 1 || (viewerTableRows.length === 1 && rIdx === 0);
                        return (
                          <tr
                            key={rIdx}
                            className={
                              isMetaRow
                                ? 'bg-[#EDF7EE] text-[#2E7D32] font-semibold text-[11px]'
                                : isHeaderRow
                                  ? 'bg-slate-100 text-slate-800 font-bold'
                                  : 'hover:bg-slate-50 text-slate-800'
                            }
                          >
                            {cells.map((val, cIdx) => (
                              <td
                                key={cIdx}
                                colSpan={
                                  isMetaRow ? Math.max(1, viewerTableRows[1]?.length ?? 1) : 1
                                }
                                className="py-2 px-3 whitespace-nowrap border-r border-slate-100 last:border-r-0"
                              >
                                {val || '—'}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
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
