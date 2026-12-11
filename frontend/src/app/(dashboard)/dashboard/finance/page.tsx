'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  CheckIcon,
  FileTextIcon,
  LockIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';
import { Input, Select, Modal, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import {
  formatTakaFromPoisha,
  toIntegerPoisha,
  UUID_REGEX,
  type AcademicYearOption,
  type BackendPaymentMethod,
  type CashBookSummaryData,
  type DueListItem,
  type FeePlanOption,
  type FinanceTab,
  type InvoicePreviewStudentRow,
  type PendingAdjustmentItem,
  type StudentOption,
  type UnpaidInvoiceItem,
} from './_components/types';

export default function FinancePage() {
  const { locale, bi } = useDashboardI18n();
  const numberLocale = locale === 'bn' ? 'bn-BD' : 'en-US';
  const [activeTab, setActiveTab] = useState<FinanceTab>('collection');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 1. Payment Collection State
  const [studentSearchInput, setStudentSearchInput] = useState('');
  const [studentResults, setStudentResults] = useState<StudentOption[]>([]);
  const [isSearchingStudents, setIsSearchingStudents] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<StudentOption | null>(null);
  const [studentInvoices, setStudentInvoices] = useState<UnpaidInvoiceItem[]>([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [isLoadingStudentInvoices, setIsLoadingStudentInvoices] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<BackendPaymentMethod>('CASH');
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [collectAmountBDT, setCollectAmountBDT] = useState('');
  const [isCollecting, setIsCollecting] = useState(false);
  const [receiptDetails, setReceiptDetails] = useState<{
    paymentId?: string | undefined;
    receiptNo: string;
    studentName: string;
    amountPoisha: number;
    method: string;
    date: string;
  } | null>(null);

  // 2. Invoice Generation State
  const [academicYears, setAcademicYears] = useState<AcademicYearOption[]>([]);
  const [feePlans, setFeePlans] = useState<FeePlanOption[]>([]);
  const [selectedYearId, setSelectedYearId] = useState('');
  const [selectedFeePlanId, setSelectedFeePlanId] = useState('');
  const [invoicePeriod, setInvoicePeriod] = useState(() => {
    const now = new Date();
    const months = [
      'JAN',
      'FEB',
      'MAR',
      'APR',
      'MAY',
      'JUN',
      'JUL',
      'AUG',
      'SEP',
      'OCT',
      'NOV',
      'DEC',
    ];
    return `${months[now.getMonth()]}-${now.getFullYear()}`;
  });
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
  const [invoicePreviewResult, setInvoicePreviewResult] = useState<{
    generatedCount?: number;
    skippedCount?: number;
    totalAmountPoisha?: number;
    previews?: InvoicePreviewStudentRow[];
  } | null>(null);
  const [showGenerateConfirm, setShowGenerateConfirm] = useState(false);
  const [isGeneratingInvoices, setIsGeneratingInvoices] = useState(false);

  // 3. Due List State
  const [dueList, setDueList] = useState<DueListItem[]>([]);
  const [isLoadingDueList, setIsLoadingDueList] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);

  // 4. Maker-Checker Approvals State
  const [pendingAdjustments, setPendingAdjustments] = useState<PendingAdjustmentItem[]>([]);
  const [isLoadingAdjustments, setIsLoadingAdjustments] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [showNewAdjustmentModal, setShowNewAdjustmentModal] = useState(false);
  const [adjInvoiceId, setAdjInvoiceId] = useState('');
  const [adjStudentId, setAdjStudentId] = useState('');
  const [adjType, setAdjType] = useState<'DISCOUNT_WAIVER' | 'REFUND'>('DISCOUNT_WAIVER');
  const [adjAmountBdt, setAdjAmountBdt] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [isCreatingAdjustment, setIsCreatingAdjustment] = useState(false);
  const [isRunningLateFines, setIsRunningLateFines] = useState(false);

  // 5. Cash-Book Closing State
  const [cashBookDate, setCashBookDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cashBookNotes, setCashBookNotes] = useState('');
  const [cashBookSummary, setCashBookSummary] = useState<CashBookSummaryData | null>(null);
  const [isLoadingCashBook, setIsLoadingCashBook] = useState(false);
  const [showCloseCashBookConfirm, setShowCloseCashBookConfirm] = useState(false);
  const [isClosingCashBook, setIsClosingCashBook] = useState(false);

  // Load initial students + academic years + fee plans
  useEffect(() => {
    let active = true;
    async function loadInitialMetadata() {
      const [studentsRes, yearsRes, plansRes] = await Promise.allSettled([
        apiClient.get<{
          data?: Array<{
            id: string;
            studentCode?: string;
            nameEn?: string;
            nameBn?: string;
            currentRollNumber?: string | number | null;
          }>;
        }>('/api/students?page=1&limit=20'),
        apiClient.get<AcademicYearOption[]>('/api/academic-structure/years'),
        apiClient.get<FeePlanOption[] | { data?: FeePlanOption[] }>('/api/v1/fee-structure/plans'),
      ]);

      if (!active) return;

      if (studentsRes.status === 'fulfilled' && Array.isArray(studentsRes.value?.data)) {
        const mapped = studentsRes.value.data.map((s) => ({
          id: s.id,
          studentCode: s.studentCode || s.id.slice(0, 8),
          nameEn: s.nameEn || s.nameBn || 'Student',
          nameBn: s.nameBn || s.nameEn || 'শিক্ষার্থী',
          roll: s.currentRollNumber,
        }));
        setStudentResults(mapped);
        if (mapped.length > 0) {
          setSelectedStudent((prev) => prev ?? mapped[0]!);
        }
      }

      if (yearsRes.status === 'fulfilled' && Array.isArray(yearsRes.value)) {
        setAcademicYears(yearsRes.value);
        const activeYear =
          yearsRes.value.find((y) => y.isActive || y.status === 'ACTIVE') ?? yearsRes.value[0];
        if (activeYear) setSelectedYearId(activeYear.id);
      }

      if (plansRes.status === 'fulfilled') {
        const list = Array.isArray(plansRes.value) ? plansRes.value : (plansRes.value?.data ?? []);
        setFeePlans(list);
        if (list.length > 0) setSelectedFeePlanId(list[0]!.id);
      }
    }
    void loadInitialMetadata();
    return () => {
      active = false;
    };
  }, []);

  // Search students live
  const handleSearchStudents = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSearchingStudents(true);
    setErrorMessage(null);
    try {
      const qs = new URLSearchParams({ page: '1', limit: '20' });
      if (studentSearchInput.trim()) qs.set('search', studentSearchInput.trim());
      const res = await apiClient.get<{
        data?: Array<{
          id: string;
          studentCode?: string;
          nameEn?: string;
          nameBn?: string;
          currentRollNumber?: string | number | null;
        }>;
      }>(`/api/students?${qs.toString()}`);

      if (res && Array.isArray(res.data)) {
        const mapped = res.data.map((s) => ({
          id: s.id,
          studentCode: s.studentCode || s.id.slice(0, 8),
          nameEn: s.nameEn || s.nameBn || 'Student',
          nameBn: s.nameBn || s.nameEn || 'শিক্ষার্থী',
          roll: s.currentRollNumber,
        }));
        setStudentResults(mapped);
        if (mapped.length > 0) {
          setSelectedStudent(mapped[0]!);
        }
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to search students.', 'শিক্ষার্থী অনুসন্ধান ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSearchingStudents(false);
    }
  };

  // Load selected student's unpaid invoices
  const loadStudentUnpaidInvoices = useCallback(async (studentId: string) => {
    if (!UUID_REGEX.test(studentId)) return;
    setIsLoadingStudentInvoices(true);
    try {
      const res = await apiClient.get<{
        items?: Array<Record<string, unknown>>;
        data?: Array<Record<string, unknown>>;
      }>(`/api/v1/finance/reports/due-list?studentId=${encodeURIComponent(studentId)}&limit=50`);

      const rows = Array.isArray(res?.items) ? res.items : Array.isArray(res?.data) ? res.data : [];
      const mapped: UnpaidInvoiceItem[] = rows.map((inv) => {
        const id = String(inv.invoiceId ?? inv.id ?? '');
        const total = toIntegerPoisha(inv.totalAmountPoisha);
        const paid = toIntegerPoisha(inv.paidAmountPoisha);
        const rawRemaining = inv.remainingDuePoisha ?? inv.balancePoisha;
        const bal =
          rawRemaining !== undefined ? toIntegerPoisha(rawRemaining) : Math.max(0, total - paid);
        return {
          id,
          invoiceNo: String(inv.invoiceNumber ?? id.slice(0, 8)),
          period: String(inv.period ?? '-'),
          dueDate: inv.dueDate ? String(inv.dueDate).slice(0, 10) : undefined,
          totalPoisha: total,
          paidPoisha: paid,
          balancePoisha: bal,
          status: String(inv.status ?? 'ISSUED'),
        };
      });
      setStudentInvoices(mapped);
      if (mapped.length > 0) {
        setSelectedInvoiceId(mapped[0]!.id);
        setCollectAmountBDT(String(Math.floor(mapped[0]!.balancePoisha / 100)));
      } else {
        setSelectedInvoiceId('');
      }
    } catch {
      setStudentInvoices([]);
    } finally {
      setIsLoadingStudentInvoices(false);
    }
  }, []);

  useEffect(() => {
    if (selectedStudent?.id) {
      void loadStudentUnpaidInvoices(selectedStudent.id);
    }
  }, [selectedStudent?.id, loadStudentUnpaidInvoices]);

  // Load Due List tab
  const loadDueList = useCallback(async () => {
    setIsLoadingDueList(true);
    setErrorMessage(null);
    try {
      const qs = new URLSearchParams({ page: '1', limit: '50' });
      if (overdueOnly) qs.set('overdueOnly', 'true');
      const res = await apiClient.get<{
        items?: Array<Record<string, unknown>>;
        data?: Array<Record<string, unknown>>;
      }>(`/api/v1/finance/reports/due-list?${qs.toString()}`);

      const rows = Array.isArray(res?.items) ? res.items : Array.isArray(res?.data) ? res.data : [];
      const nowMs = Date.now();
      setDueList(
        rows.map((r) => {
          const invoiceId = String(r.invoiceId ?? r.id ?? '');
          const studentObj =
            r.student && typeof r.student === 'object'
              ? (r.student as Record<string, unknown>)
              : null;
          const dueRaw = r.dueDate ? String(r.dueDate) : '';
          const dueIso = dueRaw ? dueRaw.slice(0, 10) : '-';
          const overdueDays =
            dueRaw && new Date(dueRaw).getTime() < nowMs
              ? Math.max(
                  0,
                  Math.floor((nowMs - new Date(dueRaw).getTime()) / (24 * 60 * 60 * 1000)),
                )
              : 0;
          const total = toIntegerPoisha(r.totalAmountPoisha);
          const paid = toIntegerPoisha(r.paidAmountPoisha);
          const rawDue = r.remainingDuePoisha ?? r.balancePoisha;
          const duePoisha =
            rawDue !== undefined ? toIntegerPoisha(rawDue) : Math.max(0, total - paid);

          return {
            id: invoiceId,
            invoiceId,
            invoiceNo: String(r.invoiceNumber ?? invoiceId.slice(0, 8)),
            studentId: String(r.studentId ?? ''),
            studentName: String(
              (locale === 'bn'
                ? studentObj?.nameBn || studentObj?.nameEn
                : studentObj?.nameEn || studentObj?.nameBn) ||
                r.studentName ||
                String(r.studentId ?? '').slice(0, 8),
            ),
            period: String(r.period ?? '-'),
            dueDate: dueIso,
            overdueDays,
            duePoisha,
            status: String(r.status ?? 'ISSUED'),
          };
        }),
      );
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load due list.', 'বকেয়া তালিকা লোড ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsLoadingDueList(false);
    }
  }, [overdueOnly, locale, bi]);

  useEffect(() => {
    if (activeTab === 'duelist') {
      void loadDueList();
    }
  }, [activeTab, loadDueList]);

  // Load Maker-Checker Adjustments tab
  const loadPendingAdjustments = useCallback(async () => {
    setIsLoadingAdjustments(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.get<
        Array<{
          id: string;
          type: string;
          invoiceId?: string;
          invoiceNumber?: string;
          amountPoisha?: string | number;
          reason?: string;
          status?: string;
          createdAt?: string;
          requestedById?: string;
          studentName?: string;
          studentCode?: string;
          student?: { nameEn?: string; nameBn?: string };
        }>
      >('/api/v1/finance/adjustments?status=PENDING');

      if (Array.isArray(res)) {
        setPendingAdjustments(
          res.map((a) => ({
            id: a.id,
            type: a.type || 'DISCOUNT_WAIVER',
            invoiceId: a.invoiceId,
            invoiceNumber: a.invoiceNumber,
            studentName:
              a.studentName ||
              (locale === 'bn'
                ? a.student?.nameBn || a.student?.nameEn
                : a.student?.nameEn || a.student?.nameBn) ||
              a.invoiceId?.slice(0, 8) ||
              'Student',
            studentCode: a.studentCode,
            amountPoisha: toIntegerPoisha(a.amountPoisha),
            reason: a.reason || '-',
            requestedBy: a.requestedById?.slice(0, 8) || 'Accountant',
            requestedAt: a.createdAt
              ? new Date(a.createdAt).toLocaleString(numberLocale, { timeZone: 'Asia/Dhaka' })
              : '-',
            status: a.status || 'PENDING',
          })),
        );
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load adjustments.', 'আবেদন তালিকা লোড ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsLoadingAdjustments(false);
    }
  }, [locale, numberLocale, bi]);

  useEffect(() => {
    if (activeTab === 'maker-checker') {
      void loadPendingAdjustments();
    }
  }, [activeTab, loadPendingAdjustments]);

  // Load Cash-Book Summary + Live Daily Collection
  const loadCashBookSummary = useCallback(async () => {
    setIsLoadingCashBook(true);
    setErrorMessage(null);
    try {
      const [summaryRes, dailyRes] = await Promise.allSettled([
        apiClient.get<Record<string, unknown> | null>(
          `/api/v1/finance/cash-book/summary?date=${encodeURIComponent(cashBookDate)}`,
        ),
        apiClient.get<Record<string, unknown>>(
          `/api/v1/finance/reports/daily-collection?date=${encodeURIComponent(cashBookDate)}`,
        ),
      ]);

      const closedRec =
        summaryRes.status === 'fulfilled' &&
        summaryRes.value &&
        typeof summaryRes.value === 'object'
          ? summaryRes.value
          : null;
      const dailyRec =
        dailyRes.status === 'fulfilled' && dailyRes.value && typeof dailyRes.value === 'object'
          ? dailyRes.value
          : null;

      if (closedRec) {
        setCashBookSummary({
          date: cashBookDate,
          totalCashPoisha: toIntegerPoisha(
            closedRec['totalCashPoisha'] ?? closedRec['cashTotalPoisha'],
          ),
          totalBankPoisha: toIntegerPoisha(
            closedRec['totalBankPoisha'] ?? closedRec['bankTotalPoisha'],
          ),
          totalMobilePoisha: toIntegerPoisha(
            closedRec['totalDigitalPoisha'] ??
              closedRec['totalMobilePoisha'] ??
              closedRec['mfsTotalPoisha'],
          ),
          totalCollectedPoisha: toIntegerPoisha(
            closedRec['totalCollectedPoisha'] ??
              closedRec['grandTotalPoisha'] ??
              closedRec['totalAmountPoisha'],
          ),
          transactionCount: Number(closedRec['transactionCount'] ?? closedRec['paymentCount'] ?? 0),
          isClosed: Boolean(closedRec['isClosed'] ?? closedRec['closed']),
        });
      } else if (dailyRec) {
        const byMethod = (dailyRec['byMethod'] as Record<string, unknown> | undefined) ?? {};
        const mobileSum =
          toIntegerPoisha(byMethod['BKASH_MANUAL']) +
          toIntegerPoisha(byMethod['NAGAD_MANUAL']) +
          toIntegerPoisha(byMethod['CARD']) +
          toIntegerPoisha(byMethod['OTHER']);
        setCashBookSummary({
          date: cashBookDate,
          totalCashPoisha: toIntegerPoisha(byMethod['CASH']),
          totalBankPoisha: toIntegerPoisha(byMethod['BANK_TRANSFER']),
          totalMobilePoisha: mobileSum,
          totalCollectedPoisha: toIntegerPoisha(dailyRec['totalCollectedPoisha']),
          transactionCount: Number(dailyRec['totalTransactions'] ?? 0),
          isClosed: Boolean(dailyRec['isDayClosed']),
        });
      } else if (summaryRes.status === 'rejected') {
        const err = summaryRes.reason;
        setErrorMessage(
          err instanceof ApiClientError
            ? err.userMessage
            : bi('Failed to load cash-book summary.', 'ক্যাশ-বুক সারসংক্ষেপ লোড ব্যর্থ হয়েছে।'),
        );
      }
    } finally {
      setIsLoadingCashBook(false);
    }
  }, [cashBookDate, bi]);

  useEffect(() => {
    if (activeTab === 'cashbook') {
      void loadCashBookSummary();
    }
  }, [activeTab, loadCashBookSummary]);

  // Collect Payment
  const handleCollectPayment = async () => {
    if (!selectedStudent) {
      setErrorMessage(
        bi('Please select a student first.', 'অনুগ্রহ করে প্রথমে একজন শিক্ষার্থী নির্বাচন করুন।'),
      );
      return;
    }
    const parsedBdt = Number(collectAmountBDT);
    const amountPoisha = Math.round(parsedBdt * 100);
    if (!Number.isFinite(amountPoisha) || amountPoisha <= 0) {
      setErrorMessage(
        bi('Please enter a valid positive payment amount.', 'সঠিক টাকার পরিমাণ লিখুন।'),
      );
      return;
    }

    if (!selectedInvoiceId || !UUID_REGEX.test(selectedInvoiceId)) {
      setErrorMessage(
        bi(
          'Please select an unpaid invoice first before collecting payment.',
          'পেমেন্ট গ্রহণের আগে অনুগ্রহ করে একটি বকেয়া ইনভয়েস নির্বাচন করুন।',
        ),
      );
      return;
    }

    setIsCollecting(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    setSuccessMessage(null);

    const idempotencyKey = `pay-${selectedStudent.id.slice(0, 8)}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    try {
      const res = await apiClient.post<{
        id?: string;
        receiptNumber?: string;
        receiptNo?: string;
      }>('/api/v1/finance/payments/collect', {
        studentId: selectedStudent.id,
        invoiceId: selectedInvoiceId,
        amountPoisha,
        paymentMethod,
        ...(paymentDate ? { paidAt: new Date(`${paymentDate}T12:00:00.000Z`).toISOString() } : {}),
        ...(paymentReference.trim() ? { referenceNumber: paymentReference.trim() } : {}),
        ...(paymentNotes.trim() ? { notes: paymentNotes.trim() } : {}),
        idempotencyKey,
      });

      const receiptNo =
        res?.receiptNumber || res?.receiptNo || `REC-${Date.now().toString().slice(-6)}`;
      setReceiptDetails({
        paymentId: res?.id,
        receiptNo,
        studentName: locale === 'bn' ? selectedStudent.nameBn : selectedStudent.nameEn,
        amountPoisha,
        method: paymentMethod,
        date: paymentDate || new Date().toISOString().slice(0, 10),
      });
      setSuccessMessage(
        bi(
          `Payment collected successfully! Money Receipt No: ${receiptNo}`,
          `পেমেন্ট সফলভাবে গ্রহণ করা হয়েছে! মানি রসিদ নং: ${receiptNo}`,
        ),
      );
      setPaymentReference('');
      setPaymentNotes('');
      await loadStudentUnpaidInvoices(selectedStudent.id);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        setErrorMessage(bi('Failed to collect payment.', 'পেমেন্ট গ্রহণ করতে ব্যর্থ হয়েছে।'));
      }
    } finally {
      setIsCollecting(false);
    }
  };

  const handleDownloadReceiptPdf = async (paymentId: string, receiptNo: string) => {
    try {
      const res = await fetch(
        `/api/v1/finance/payments/${encodeURIComponent(paymentId)}/receipt-pdf?locale=${locale}`,
        { credentials: 'include' },
      );
      if (!res.ok) {
        setErrorMessage(bi('Failed to download PDF receipt.', 'পিডিএফ রসিদ ডাউনলোড ব্যর্থ হয়েছে।'));
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipt_${receiptNo}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setErrorMessage(bi('Failed to download PDF receipt.', 'পিডিএফ রসিদ ডাউনলোড ব্যর্থ হয়েছে।'));
    }
  };

  // Generate or Preview Bulk Invoices
  const handleRunInvoiceGeneration = async (previewOnly: boolean) => {
    if (!UUID_REGEX.test(selectedYearId) || !UUID_REGEX.test(selectedFeePlanId)) {
      setErrorMessage(
        bi(
          'Please select a valid Academic Year and Fee Plan first.',
          'অনুগ্রহ করে শিক্ষাবর্ষ ও ফি প্ল্যান নির্বাচন করুন।',
        ),
      );
      return;
    }

    setIsGeneratingInvoices(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await apiClient.post<{
        generatedCount?: number;
        skippedCount?: number;
        totalAmountPoisha?: string | number;
        totalNetPoisha?: string | number;
        previews?: InvoicePreviewStudentRow[];
      }>('/api/v1/finance/invoices/generate', {
        academicYearId: selectedYearId,
        feePlanId: selectedFeePlanId,
        period: invoicePeriod.trim().replace(/[^A-Za-z0-9_-]/g, '-'),
        issueDate,
        dueDate,
        previewOnly,
      });

      const previews = Array.isArray(res?.previews) ? res.previews : undefined;
      const computedGenerated =
        res?.generatedCount ?? (previews ? previews.filter((p) => p.willCreate).length : 0);
      const computedSkipped =
        res?.skippedCount ?? (previews ? previews.length - computedGenerated : 0);
      const computedTotal =
        res?.totalAmountPoisha !== undefined
          ? toIntegerPoisha(res.totalAmountPoisha)
          : res?.totalNetPoisha !== undefined
            ? toIntegerPoisha(res.totalNetPoisha)
            : previews
              ? previews
                  .filter((p) => p.willCreate)
                  .reduce((sum, p) => sum + toIntegerPoisha(p.netAmountPoisha), 0)
              : 0;

      setInvoicePreviewResult({
        generatedCount: computedGenerated,
        skippedCount: computedSkipped,
        totalAmountPoisha: computedTotal,
        ...(previews ? { previews } : {}),
      });

      if (!previewOnly) {
        setShowGenerateConfirm(false);
        setSuccessMessage(
          bi(
            `Generated ${computedGenerated} invoice(s) for ${invoicePeriod} (${computedSkipped} skipped).`,
            `${invoicePeriod} মেয়াদের ${computedGenerated} টি ইনভয়েস জেনারেট হয়েছে।`,
          ),
        );
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        setErrorMessage(bi('Failed to generate invoices.', 'ইনভয়েস জেনারেশন ব্যর্থ হয়েছে।'));
      }
    } finally {
      setIsGeneratingInvoices(false);
    }
  };

  // Maker-Checker Review
  const handleReviewAdjustment = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setReviewingId(id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await apiClient.post(`/api/v1/finance/adjustments/${id}/review`, { status });
      setPendingAdjustments((prev) => prev.filter((item) => item.id !== id));
      setSuccessMessage(
        bi(
          `Adjustment request ${status === 'APPROVED' ? 'approved' : 'rejected'} successfully.`,
          `আবেদনটি সফলভাবে ${status === 'APPROVED' ? 'অনুমোদিত' : 'বাতিল'} করা হয়েছে।`,
        ),
      );
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        setErrorMessage(bi('Failed to review adjustment.', 'আবেদন পর্যালোচনা ব্যর্থ হয়েছে।'));
      }
    } finally {
      setReviewingId(null);
    }
  };

  // Create New Waiver / Refund Request
  const handleCreateAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountPoisha = Math.round(Number(adjAmountBdt) * 100);
    if (
      !UUID_REGEX.test(adjInvoiceId) ||
      !UUID_REGEX.test(adjStudentId) ||
      amountPoisha <= 0 ||
      adjReason.trim().length < 5
    ) {
      setErrorMessage(
        bi(
          'Please provide a valid Student, Invoice, positive amount, and reason (min 5 characters).',
          'সঠিক শিক্ষার্থী, ইনভয়েস, টাকার পরিমাণ ও অন্তত ৫ অক্ষরের কারণ লিখুন।',
        ),
      );
      return;
    }
    setIsCreatingAdjustment(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/finance/adjustments', {
        invoiceId: adjInvoiceId,
        studentId: adjStudentId,
        type: adjType,
        amountPoisha,
        reason: adjReason.trim(),
      });
      setShowNewAdjustmentModal(false);
      setAdjAmountBdt('');
      setAdjReason('');
      setSuccessMessage(
        bi(
          'Adjustment request submitted for checker approval.',
          'মওকুফ/রিফান্ড আবেদন অনুমোদনের জন্য জমা দেওয়া হয়েছে।',
        ),
      );
      await loadPendingAdjustments();
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        setErrorMessage(bi('Failed to submit adjustment.', 'আবেদন জমা ব্যর্থ হয়েছে।'));
      }
    } finally {
      setIsCreatingAdjustment(false);
    }
  };

  // Run Late Fines Job
  const handleRunLateFines = async () => {
    setIsRunningLateFines(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/finance/jobs/late-fines', {});
      setSuccessMessage(
        bi(
          'Late fines job executed for overdue invoices.',
          'মেয়াদোত্তীর্ণ ইনভয়েসগুলোর বিলম্ব জরিমানা হালনাগাদ হয়েছে।',
        ),
      );
      await loadDueList();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to execute late fines job.', 'জরিমানা প্রক্রিয়া ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsRunningLateFines(false);
    }
  };

  // Cash-Book Close
  const handleConfirmCloseCashBook = async () => {
    setIsClosingCashBook(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await apiClient.post('/api/v1/finance/cash-book/close', {
        date: cashBookDate,
        ...(cashBookNotes.trim() ? { notes: cashBookNotes.trim() } : {}),
      });
      setShowCloseCashBookConfirm(false);
      setSuccessMessage(
        bi(
          `Cash-book for ${cashBookDate} closed successfully. Immutable day-end ledger is sealed.`,
          `${cashBookDate} তারিখের ক্যাশ-বুক সফলভাবে ক্লোজ করা হয়েছে।`,
        ),
      );
      await loadCashBookSummary();
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        setErrorMessage(bi('Failed to close cash-book.', 'ক্যাশ-বুক ক্লোজ ব্যর্থ হয়েছে।'));
      }
    } finally {
      setIsClosingCashBook(false);
    }
  };

  return (
    <Can
      permission="invoice.read"
      fallback={
        <div className="p-8 text-center bg-white rounded-none border border-slate-200 max-w-2xl mx-auto">
          <p className="text-rose-600 font-bold text-base">
            {bi('Access Restricted', 'প্রবেশাধিকার সংরক্ষিত')}
          </p>
          <p className="text-slate-500 text-xs mt-1">
            {bi(
              'Your account does not have permission (invoice.read) to view accounting and financial information.',
              'আপনার অ্যাকাউন্টে হিসাব ও আর্থিক তথ্য দেখার অনুমতি (invoice.read) নেই।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-5 max-w-7xl mx-auto">
        {/* Boxed Header & Tabs (PeopleDesk Green) */}
        <div className="bg-white rounded-none border border-slate-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                {bi('Accounts, Fee Collection & Ledger', 'হিসাব, ফি কালেকশন ও লেজার')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {bi(
                  'Fee collection receipts, bulk invoice generation, due list, maker-checker approvals & cash-book closing',
                  'ফি কালেকশন রসিদ, ইনভয়েস জেনারেশন, বকেয়া তালিকা, অনুমোদন ও ক্যাশ-বুক সমাপনী',
                )}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-[#C8E6C9] bg-[#EDF7EE] text-[#2E7D32] text-xs font-semibold shrink-0">
              <ShieldCheckIcon className="w-3.5 h-3.5" />
              <span>{bi('Immutable Ledger', 'অপরিবর্তনীয় লেজার')}</span>
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-slate-200 pt-3">
            {[
              { id: 'collection' as const, en: 'Payment Collection', bn: 'ফি কালেকশন' },
              { id: 'invoicing' as const, en: 'Invoice Generation', bn: 'ইনভয়েস জেনারেশন' },
              { id: 'duelist' as const, en: 'Due List', bn: 'বকেয়া তালিকা' },
              {
                id: 'maker-checker' as const,
                en: 'Maker-Checker Approvals',
                bn: 'মওকুফ ও রিফান্ড অনুমোদন',
              },
              { id: 'cashbook' as const, en: 'Cash-Book Closing', bn: 'ক্যাশ-বুক সমাপনী' },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setSuccessMessage(null);
                    setActiveTab(tab.id);
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-none border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#C8E6C9]'
                  }`}
                >
                  {bi(tab.en, tab.bn)}
                </button>
              );
            })}
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-3.5 rounded-none bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start justify-between gap-2"
          >
            <div className="flex items-start gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{errorMessage}</p>
                {errorRequestId && (
                  <p className="text-[11px] font-mono text-rose-600 mt-0.5">
                    {bi('Request ID:', 'অনুরোধ আইডি:')} {errorRequestId}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {successMessage && (
          <div className="p-3.5 rounded-none bg-[#EDF7EE] border border-[#C8E6C9] text-[#2E7D32] text-xs font-medium flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMessage(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Tab 1: Payment Collection */}
        {activeTab === 'collection' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-none border border-slate-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 space-y-4">
              <form onSubmit={(e) => void handleSearchStudents(e)} className="flex gap-2">
                <div className="flex-1">
                  <Input
                    placeholder={bi(
                      'Search student by name, ID or roll...',
                      'শিক্ষার্থীর নাম, আইডি বা রোল দিয়ে খুঁজুন...',
                    )}
                    value={studentSearchInput}
                    onChange={(e) => setStudentSearchInput(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSearchingStudents}
                  className="px-4 py-2 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#2E7D32] rounded-none text-slate-700 disabled:opacity-50 cursor-pointer"
                >
                  {isSearchingStudents ? bi('Searching...', 'খোঁজা হচ্ছে...') : bi('Search', 'খুঁজুন')}
                </button>
              </form>

              {studentResults.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    {bi('Select Student', 'শিক্ষার্থী নির্বাচন করুন')}
                  </label>
                  <select
                    value={selectedStudent?.id || ''}
                    onChange={(e) => {
                      const found = studentResults.find((s) => s.id === e.target.value) || null;
                      setSelectedStudent(found);
                    }}
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs bg-white"
                  >
                    {studentResults.map((s) => (
                      <option key={s.id} value={s.id}>
                        {locale === 'bn' ? s.nameBn : s.nameEn} ({s.studentCode})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {bi('Unpaid Invoices', 'বকেয়া ইনভয়েসসমূহ')}
                </h2>
                {isLoadingStudentInvoices ? (
                  <p className="text-xs text-slate-400 py-4">
                    {bi('Loading invoices...', 'ইনভয়েস লোড হচ্ছে...')}
                  </p>
                ) : studentInvoices.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 border border-dashed border-slate-200 px-3">
                    {bi(
                      'No unpaid invoices found for this student. Generate invoices in the Invoice Generation tab first.',
                      'এই শিক্ষার্থীর কোনো বকেয়া ইনভয়েস নেই। ইনভয়েস জেনারেশন ট্যাব থেকে আগে ইনভয়েস জেনারেট করুন।',
                    )}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {studentInvoices.map((inv) => (
                      <label
                        key={inv.id}
                        className={`flex items-center justify-between p-3 rounded-none border cursor-pointer text-xs ${
                          selectedInvoiceId === inv.id
                            ? 'border-[#2E7D32] bg-[#EDF7EE]'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="selectedInvoice"
                            checked={selectedInvoiceId === inv.id}
                            className="accent-[#2E7D32]"
                            onChange={() => {
                              setSelectedInvoiceId(inv.id);
                              setCollectAmountBDT(String(Math.floor(inv.balancePoisha / 100)));
                            }}
                          />
                          <div>
                            <p className="font-bold text-slate-900">
                              {inv.invoiceNo} · {inv.period}
                            </p>
                            <p className="text-slate-500">
                              {inv.status}
                              {inv.dueDate ? ` · ${bi('Due:', 'শেষ তারিখ:')} ${inv.dueDate}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-rose-700">
                          {formatTakaFromPoisha(inv.balancePoisha, numberLocale)}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-none border border-slate-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 space-y-4">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Collect Payment & Issue Receipt', 'ফি সংগ্রহ ও রসিদ তৈরি')}
              </h2>

              <Input
                label={bi('Amount to Collect (BDT)', 'গ্রহণের পরিমাণ (টাকা)')}
                type="number"
                min="1"
                value={collectAmountBDT}
                onChange={(e) => setCollectAmountBDT(e.target.value)}
                placeholder="1500"
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Payment Date', 'পেমেন্টের তারিখ')}
                </label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3 py-2 border rounded-none text-xs border-slate-300 text-slate-900 bg-white"
                />
              </div>

              <Select
                label={bi('Payment Method', 'পেমেন্ট মাধ্যম')}
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as BackendPaymentMethod)}
                options={[
                  { value: 'CASH', label: bi('Cash Counter', 'নগদ (Cash)') },
                  { value: 'BKASH_MANUAL', label: bi('bKash', 'বিকাশ (bKash)') },
                  { value: 'NAGAD_MANUAL', label: bi('Nagad', 'নগদ মোবাইল (Nagad)') },
                  { value: 'BANK_TRANSFER', label: bi('Bank Transfer', 'ব্যাংক ট্রান্সফার') },
                  { value: 'CARD', label: bi('Card POS', 'কার্ড (Card)') },
                ]}
              />

              <Input
                label={bi(
                  'Transaction / Reference No. (Optional)',
                  'ট্রানজেকশন / রেফারেন্স নং (ঐচ্ছিক)',
                )}
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="TRX-..."
              />

              <Input
                label={bi('Remarks (Optional)', 'মন্তব্য (ঐচ্ছিক)')}
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
              />

              <Can permission="payment.collect">
                <button
                  type="button"
                  disabled={isCollecting}
                  onClick={() => void handleCollectPayment()}
                  className="w-full py-2.5 px-4 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none disabled:opacity-50 cursor-pointer"
                >
                  {isCollecting
                    ? bi('Collecting...', 'সংগ্রহ হচ্ছে...')
                    : bi('Collect Fee & Generate Receipt', 'ফি সংগ্রহ ও রসিদ তৈরি')}
                </button>
              </Can>
            </div>
          </div>
        )}

        {/* Tab 2: Bulk Invoice Generation */}
        {activeTab === 'invoicing' && (
          <Can
            permission="invoice.generate"
            fallback={
              <div className="p-6 bg-white border border-slate-200 rounded-none text-xs text-slate-500">
                {bi(
                  'You do not have permission to generate invoices.',
                  'ইনভয়েস জেনারেট করার অনুমতি নেই।',
                )}
              </div>
            }
          >
            <div className="bg-white rounded-none border border-slate-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 space-y-4 max-w-4xl">
              <h2 className="text-base font-bold text-slate-900">
                {bi('Monthly / Term Bulk Invoice Generator', 'মাসিক / টার্ম বাল্ক ইনভয়েস জেনারেশন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label={bi('Academic Year', 'শিক্ষাবর্ষ')}
                  value={selectedYearId}
                  onChange={(e) => setSelectedYearId(e.target.value)}
                  options={
                    academicYears.length > 0
                      ? academicYears.map((y) => ({ value: y.id, label: y.name }))
                      : [{ value: '', label: bi('No academic years found', 'কোনো শিক্ষাবর্ষ নেই') }]
                  }
                />
                <Select
                  label={bi('Fee Plan', 'ফি প্ল্যান')}
                  value={selectedFeePlanId}
                  onChange={(e) => setSelectedFeePlanId(e.target.value)}
                  options={
                    feePlans.length > 0
                      ? feePlans.map((p) => ({
                          value: p.id,
                          label: locale === 'bn' ? p.nameBn || p.name : p.name,
                        }))
                      : [
                          {
                            value: '',
                            label: bi('No fee plans configured yet', 'কোনো ফি প্ল্যান নেই'),
                          },
                        ]
                  }
                />
                <Input
                  label={bi('Billing Period (e.g. DEC-2026)', 'বিলিং মেয়াদ (যেমন DEC-2026)')}
                  value={invoicePeriod}
                  onChange={(e) => setInvoicePeriod(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Issue Date', 'ইস্যু তারিখ')}
                    </label>
                    <input
                      type="date"
                      value={issueDate}
                      onChange={(e) => setIssueDate(e.target.value)}
                      className="w-full px-3 py-2 border rounded-none text-xs border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Due Date', 'শেষ তারিখ')}
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-3 py-2 border rounded-none text-xs border-slate-300"
                    />
                  </div>
                </div>
              </div>

              {invoicePreviewResult && (
                <div className="space-y-3">
                  <div className="p-4 rounded-none bg-slate-50 border border-slate-200 text-xs flex flex-wrap gap-6">
                    <div>
                      <span className="text-slate-500 block">
                        {bi('Invoices to Generate', 'ইনভয়েস সংখ্যা')}
                      </span>
                      <strong className="text-base text-slate-900">
                        {invoicePreviewResult.generatedCount ?? 0}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">
                        {bi('Skipped (Already Billed)', 'বাদ (আগেই তৈরি)')}
                      </span>
                      <strong className="text-base text-amber-700">
                        {invoicePreviewResult.skippedCount ?? 0}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">
                        {bi('Total Billed Amount', 'মোট বিল')}
                      </span>
                      <strong className="text-base text-[#2E7D32] font-mono">
                        {formatTakaFromPoisha(
                          invoicePreviewResult.totalAmountPoisha ?? 0,
                          numberLocale,
                        )}
                      </strong>
                    </div>
                  </div>

                  {invoicePreviewResult.previews && invoicePreviewResult.previews.length > 0 && (
                    <div className="overflow-x-auto border border-slate-200 max-h-60 overflow-y-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 border-b text-[11px] font-bold uppercase text-slate-600">
                          <tr>
                            <th className="py-2 px-3">{bi('Code', 'কোড')}</th>
                            <th className="py-2 px-3">{bi('Student', 'শিক্ষার্থী')}</th>
                            <th className="py-2 px-3">{bi('Net Amount', 'বিল')}</th>
                            <th className="py-2 px-3">{bi('Status', 'অবস্থা')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {invoicePreviewResult.previews.map((p) => (
                            <tr key={p.studentId}>
                              <td className="py-1.5 px-3 font-mono">{p.studentCode}</td>
                              <td className="py-1.5 px-3">{p.studentName}</td>
                              <td className="py-1.5 px-3 font-mono">
                                {formatTakaFromPoisha(
                                  toIntegerPoisha(p.netAmountPoisha),
                                  numberLocale,
                                )}
                              </td>
                              <td className="py-1.5 px-3">
                                {p.willCreate ? (
                                  <span className="text-[#2E7D32] font-semibold">
                                    {bi('WILL CREATE', 'তৈরি হবে')}
                                  </span>
                                ) : (
                                  <span className="text-slate-500">
                                    {p.skipReason || bi('SKIPPED', 'বাদ')}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={isGeneratingInvoices}
                  onClick={() => void handleRunInvoiceGeneration(true)}
                  className="px-4 py-2 text-xs font-semibold border border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE] hover:bg-[#2E7D32] hover:text-white rounded-none disabled:opacity-50 cursor-pointer"
                >
                  {bi('Dry-Run Preview', 'প্রিভিউ দেখুন')}
                </button>
                <button
                  type="button"
                  disabled={isGeneratingInvoices}
                  onClick={() => setShowGenerateConfirm(true)}
                  className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none disabled:opacity-50 cursor-pointer"
                >
                  {bi('Generate & Post Invoices', 'ইনভয়েস জেনারেট করুন')}
                </button>
              </div>
            </div>
          </Can>
        )}

        {/* Tab 3: Live Due List */}
        {activeTab === 'duelist' && (
          <div className="bg-white rounded-none border border-slate-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                {bi('Student Fee Due List', 'বকেয়া ফি তালিকা')}
              </h2>
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={overdueOnly}
                    className="accent-[#2E7D32]"
                    onChange={(e) => setOverdueOnly(e.target.checked)}
                  />
                  {bi('Overdue only', 'শুধু মেয়াদোত্তীর্ণ')}
                </label>
                <button
                  type="button"
                  disabled={isRunningLateFines}
                  onClick={() => void handleRunLateFines()}
                  className="px-3 py-1.5 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 rounded-none text-slate-700 disabled:opacity-50 cursor-pointer"
                >
                  {bi('Apply Late Fines', 'বিলম্ব জরিমানা প্রয়োগ')}
                </button>
                <button
                  type="button"
                  onClick={() => void loadDueList()}
                  className="px-3 py-1.5 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:text-[#2E7D32] rounded-none text-slate-700 cursor-pointer"
                >
                  {bi('Refresh', 'রিফ্রেশ')}
                </button>
              </div>
            </div>

            {isLoadingDueList ? (
              <p className="py-8 text-center text-xs text-slate-400">
                {bi('Loading due list...', 'বকেয়া তালিকা লোড হচ্ছে...')}
              </p>
            ) : dueList.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200">
                {bi('No unpaid or overdue invoices found.', 'কোনো বকেয়া ইনভয়েস পাওয়া যায়নি।')}
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-700 border-b">
                    <tr>
                      <th className="py-2.5 px-3">{bi('Invoice', 'ইনভয়েস')}</th>
                      <th className="py-2.5 px-3">{bi('Student', 'শিক্ষার্থী')}</th>
                      <th className="py-2.5 px-3">{bi('Period', 'মেয়াদ')}</th>
                      <th className="py-2.5 px-3">{bi('Due Date', 'শেষ তারিখ')}</th>
                      <th className="py-2.5 px-3 text-right">{bi('Balance Due', 'বকেয়া')}</th>
                      <th className="py-2.5 px-3 text-center">{bi('Action', 'কার্যক্রম')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dueList.map((item) => (
                      <tr key={item.id} className="hover:bg-[#EDF7EE]/40">
                        <td className="py-2.5 px-3 font-mono font-semibold text-[#2E7D32]">
                          {item.invoiceNo}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {item.studentName}
                        </td>
                        <td className="py-2.5 px-3">{item.period}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {item.dueDate}
                          {item.overdueDays > 0 && (
                            <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded-none border border-rose-200 bg-rose-50 text-rose-700 font-semibold">
                              +{item.overdueDays}d
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-700">
                          {formatTakaFromPoisha(item.duePoisha, numberLocale)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              const found = studentResults.find((s) => s.id === item.studentId);
                              setSelectedStudent(
                                found ?? {
                                  id: item.studentId,
                                  studentCode: item.studentId.slice(0, 8),
                                  nameEn: item.studentName,
                                  nameBn: item.studentName,
                                },
                              );
                              setSelectedInvoiceId(item.invoiceId);
                              setCollectAmountBDT(String(Math.floor(item.duePoisha / 100)));
                              setActiveTab('collection');
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold border border-[#C8E6C9] bg-[#EDF7EE] text-[#2E7D32] hover:bg-[#2E7D32] hover:text-white rounded-none cursor-pointer"
                          >
                            {bi('Collect', 'সংগ্রহ')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Maker-Checker Adjustments */}
        {activeTab === 'maker-checker' && (
          <Can
            permission="payment.approve"
            fallback={
              <div className="p-6 bg-white border border-slate-200 rounded-none text-xs text-slate-500">
                {bi('You do not have permission to approve adjustments.', 'অনুমোদনের অনুমতি নেই।')}
              </div>
            }
          >
            <div className="bg-white rounded-none border border-slate-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {bi(
                    'Pending Waiver & Refund Approvals (Maker-Checker)',
                    'মওকুফ ও রিফান্ড অনুমোদন তালিকা',
                  )}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedStudent) setAdjStudentId(selectedStudent.id);
                      if (selectedInvoiceId) setAdjInvoiceId(selectedInvoiceId);
                      setShowNewAdjustmentModal(true);
                    }}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none cursor-pointer"
                  >
                    + {bi('Request Waiver / Refund', 'নতুন মওকুফ / রিফান্ড আবেদন')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadPendingAdjustments()}
                    className="px-3 py-1.5 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 rounded-none text-slate-700 cursor-pointer"
                  >
                    {bi('Refresh', 'রিফ্রেশ')}
                  </button>
                </div>
              </div>

              {isLoadingAdjustments ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  {bi('Loading...', 'লোড হচ্ছে...')}
                </p>
              ) : pendingAdjustments.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200">
                  {bi(
                    'No pending waiver or refund requests.',
                    'অপেক্ষমাণ কোনো মওকুফ বা রিফান্ড আবেদন নেই।',
                  )}
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200">
                  {pendingAdjustments.map((adj) => (
                    <div
                      key={adj.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-none border border-amber-200 text-[10px] font-bold bg-amber-50 text-amber-800">
                            {adj.type}
                          </span>
                          <span className="font-bold text-slate-900 text-sm">
                            {adj.studentName}
                          </span>
                          {adj.invoiceNumber && (
                            <span className="text-[11px] font-mono text-slate-500">
                              ({adj.invoiceNumber})
                            </span>
                          )}
                          <span className="font-mono font-bold text-[#2E7D32] text-sm">
                            {formatTakaFromPoisha(adj.amountPoisha, numberLocale)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{adj.reason}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {bi('Requested at:', 'আবেদনের সময়:')} {adj.requestedAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={reviewingId === adj.id}
                          onClick={() => void handleReviewAdjustment(adj.id, 'APPROVED')}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                        >
                          <CheckIcon className="w-3.5 h-3.5" />
                          <span>{bi('Approve', 'অনুমোদন')}</span>
                        </button>
                        <button
                          type="button"
                          disabled={reviewingId === adj.id}
                          onClick={() => void handleReviewAdjustment(adj.id, 'REJECTED')}
                          className="px-3 py-1.5 text-xs font-semibold border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 rounded-none disabled:opacity-50 cursor-pointer"
                        >
                          {bi('Reject', 'বাতিল')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Can>
        )}

        {/* Tab 5: Cash-Book Closing */}
        {activeTab === 'cashbook' && (
          <div className="bg-white rounded-none border border-slate-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {bi('Daily Cash-Book Reconciliation & Closing', 'দৈনিক ক্যাশ-বুক সমাপনী')}
                </h2>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Review live daily collections by channel before sealing the immutable day-end cash book.',
                    'দিনের শেষে মোট আদায় যাচাই করে ক্যাশ-বুক ক্লোজ করুন।',
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={cashBookDate}
                  onChange={(e) => setCashBookDate(e.target.value)}
                  className="px-3 py-2 border rounded-none text-xs border-slate-300"
                />
                <button
                  type="button"
                  onClick={() => void loadCashBookSummary()}
                  className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:text-[#2E7D32] rounded-none text-slate-700 cursor-pointer"
                >
                  {bi('Refresh', 'রিফ্রেশ')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-none bg-slate-50 border border-slate-200">
                <p className="text-[11px] uppercase font-bold text-slate-500">
                  {bi('Total Collected', 'মোট আদায়')}
                </p>
                <p className="text-xl font-bold font-mono text-[#2E7D32] mt-1">
                  {isLoadingCashBook
                    ? '...'
                    : formatTakaFromPoisha(
                        cashBookSummary?.totalCollectedPoisha ?? 0,
                        numberLocale,
                      )}
                </p>
              </div>
              <div className="p-4 rounded-none bg-slate-50 border border-slate-200">
                <p className="text-[11px] uppercase font-bold text-slate-500">
                  {bi('Cash Counter', 'নগদ কাউন্টার')}
                </p>
                <p className="text-xl font-bold font-mono text-slate-900 mt-1">
                  {isLoadingCashBook
                    ? '...'
                    : formatTakaFromPoisha(cashBookSummary?.totalCashPoisha ?? 0, numberLocale)}
                </p>
              </div>
              <div className="p-4 rounded-none bg-slate-50 border border-slate-200">
                <p className="text-[11px] uppercase font-bold text-slate-500">
                  {bi('Bank / Digital MFS', 'ব্যাংক / বিকাশ-নগদ')}
                </p>
                <p className="text-xl font-bold font-mono text-slate-900 mt-1">
                  {isLoadingCashBook
                    ? '...'
                    : formatTakaFromPoisha(
                        (cashBookSummary?.totalBankPoisha ?? 0) +
                          (cashBookSummary?.totalMobilePoisha ?? 0),
                        numberLocale,
                      )}
                </p>
              </div>
              <div className="p-4 rounded-none bg-slate-50 border border-slate-200">
                <p className="text-[11px] uppercase font-bold text-slate-500">
                  {bi('Status', 'অবস্থা')}
                </p>
                <p className="text-sm font-bold mt-1.5 flex items-center gap-1.5">
                  {cashBookSummary?.isClosed ? (
                    <span className="text-[#2E7D32] inline-flex items-center gap-1.5">
                      <LockIcon className="w-4 h-4" />
                      <span>{bi('Closed & Sealed', 'ক্লোজড')}</span>
                    </span>
                  ) : (
                    <span className="text-amber-700 inline-flex items-center gap-1.5">
                      <CheckCircleIcon className="w-4 h-4" />
                      <span>
                        {bi(
                          `Open (${cashBookSummary?.transactionCount ?? 0} txns)`,
                          `খোলা (${cashBookSummary?.transactionCount ?? 0} টি লেনদেন)`,
                        )}
                      </span>
                    </span>
                  )}
                </p>
              </div>
            </div>

            {!cashBookSummary?.isClosed && (
              <div className="flex flex-col sm:flex-row gap-3 items-end pt-3 border-t border-slate-100">
                <div className="flex-1 w-full">
                  <Input
                    label={bi('Closing Notes (Optional)', 'সমাপনী মন্তব্য (ঐচ্ছিক)')}
                    value={cashBookNotes}
                    onChange={(e) => setCashBookNotes(e.target.value)}
                  />
                </div>
                <Can permission="payment.collect">
                  <button
                    type="button"
                    disabled={isClosingCashBook}
                    onClick={() => setShowCloseCashBookConfirm(true)}
                    className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {bi('Close Cash-Book', 'ক্যাশ-বুক ক্লোজ করুন')}
                  </button>
                </Can>
              </div>
            )}
          </div>
        )}

        {/* New Waiver / Refund Request Modal */}
        <Modal
          isOpen={showNewAdjustmentModal}
          onClose={() => setShowNewAdjustmentModal(false)}
          title={bi('Request Waiver or Refund', 'মওকুফ বা রিফান্ডের আবেদন')}
          size="md"
        >
          <form onSubmit={(e) => void handleCreateAdjustment(e)} className="space-y-3">
            <Select
              label={bi('Adjustment Type', 'ধরন')}
              value={adjType}
              onChange={(e) => setAdjType(e.target.value as 'DISCOUNT_WAIVER' | 'REFUND')}
              options={[
                { value: 'DISCOUNT_WAIVER', label: bi('Discount / Waiver', 'মওকুফ (Waiver)') },
                { value: 'REFUND', label: bi('Refund', 'ফেরত (Refund)') },
              ]}
            />
            {studentResults.length > 0 ? (
              <Select
                label={bi('Select Student', 'শিক্ষার্থী নির্বাচন')}
                value={adjStudentId}
                onChange={(e) => setAdjStudentId(e.target.value)}
                options={[
                  { value: '', label: bi('-- Select Student --', '-- শিক্ষার্থী নির্বাচন --') },
                  ...studentResults.map((s) => ({
                    value: s.id,
                    label: `${locale === 'bn' ? s.nameBn : s.nameEn} (${s.studentCode})`,
                  })),
                ]}
              />
            ) : (
              <Input
                label={bi('Student UUID', 'শিক্ষার্থীর আইডি (UUID)')}
                value={adjStudentId}
                onChange={(e) => setAdjStudentId(e.target.value)}
                required
              />
            )}
            <Input
              label={bi('Invoice UUID', 'ইনভয়েস আইডি (UUID)')}
              value={adjInvoiceId}
              onChange={(e) => setAdjInvoiceId(e.target.value)}
              required
            />
            <Input
              label={bi('Amount (BDT)', 'টাকার পরিমাণ')}
              type="number"
              min="1"
              value={adjAmountBdt}
              onChange={(e) => setAdjAmountBdt(e.target.value)}
              required
            />
            <Input
              label={bi('Audit Reason (min 5 chars)', 'কারণ (কমপক্ষে ৫ অক্ষর)')}
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewAdjustmentModal(false)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 bg-white text-slate-700 rounded-none cursor-pointer"
              >
                {bi('Cancel', 'বাতিল')}
              </button>
              <button
                type="submit"
                disabled={isCreatingAdjustment}
                className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none disabled:opacity-50 cursor-pointer"
              >
                {isCreatingAdjustment
                  ? bi('Submitting...', 'জমা হচ্ছে...')
                  : bi('Submit Request', 'আবেদন জমা দিন')}
              </button>
            </div>
          </form>
        </Modal>

        {/* Money Receipt Modal */}
        <Modal
          isOpen={Boolean(receiptDetails)}
          onClose={() => setReceiptDetails(null)}
          title={bi('Official Money Receipt', 'অফিশিয়াল মানি রসিদ')}
          size="md"
        >
          {receiptDetails && (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-none bg-[#EDF7EE] border border-[#C8E6C9] space-y-1.5">
                <p className="font-bold text-[#2E7D32] text-sm">
                  {bi('Receipt No:', 'রসিদ নং:')}{' '}
                  <span className="font-mono">{receiptDetails.receiptNo}</span>
                </p>
                <p>
                  {bi('Student:', 'শিক্ষার্থী:')} <strong>{receiptDetails.studentName}</strong>
                </p>
                <p>
                  {bi('Amount Paid:', 'পরিশোধিত টাকা:')}{' '}
                  <strong className="font-mono">
                    {formatTakaFromPoisha(receiptDetails.amountPoisha, numberLocale)}
                  </strong>
                </p>
                <p>
                  {bi('Method:', 'মাধ্যম:')} {receiptDetails.method} · {bi('Date:', 'তারিখ:')}{' '}
                  {receiptDetails.date}
                </p>
              </div>
              <div className="flex justify-end gap-2">
                {receiptDetails.paymentId && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleDownloadReceiptPdf(
                        receiptDetails.paymentId!,
                        receiptDetails.receiptNo,
                      )
                    }
                    className="px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileTextIcon className="w-3.5 h-3.5" />
                    <span>{bi('Download PDF Receipt', 'পিডিএফ রসিদ ডাউনলোড')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReceiptDetails(null)}
                  className="px-4 py-2 text-xs font-semibold border border-slate-300 bg-white text-slate-700 rounded-none cursor-pointer"
                >
                  {bi('Close', 'বন্ধ করুন')}
                </button>
              </div>
            </div>
          )}
        </Modal>

        {/* Confirm Bulk Invoice Generation */}
        <ConfirmDialog
          isOpen={showGenerateConfirm}
          onCancel={() => setShowGenerateConfirm(false)}
          onConfirm={() => void handleRunInvoiceGeneration(false)}
          title={bi('Confirm Bulk Invoice Generation', 'বাল্ক ইনভয়েস জেনারেশন নিশ্চিতকরণ')}
          message={bi(
            `Generate and post official fee invoices for period ${invoicePeriod}? This action is audited.`,
            `${invoicePeriod} মেয়াদের জন্য সকল শিক্ষার্থীর ইনভয়েস তৈরি করতে চান?`,
          )}
          confirmLabel={bi('Generate Invoices', 'জেনারেট করুন')}
          isLoading={isGeneratingInvoices}
        />

        {/* Confirm Cash-Book Close */}
        <ConfirmDialog
          isOpen={showCloseCashBookConfirm}
          onCancel={() => setShowCloseCashBookConfirm(false)}
          onConfirm={() => void handleConfirmCloseCashBook()}
          title={bi('Confirm Cash-Book Closing', 'ক্যাশ-বুক ক্লোজ নিশ্চিতকরণ')}
          message={bi(
            `Once closed, no further cash edits can be made for ${cashBookDate}. Proceed?`,
            `${cashBookDate} তারিখের ক্যাশ-বুক ক্লোজ করলে আর পরিবর্তন করা যাবে না। নিশ্চিত?`,
          )}
          confirmLabel={bi('Close Cash-Book', 'ক্লোজ করুন')}
          isLoading={isClosingCashBook}
        />
      </div>
    </Can>
  );
}
