'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type FinanceTab = 'collection' | 'invoicing' | 'duelist' | 'maker-checker' | 'cashbook';
type BackendPaymentMethod =
  'CASH' | 'BANK_TRANSFER' | 'BKASH_MANUAL' | 'NAGAD_MANUAL' | 'CARD' | 'OTHER';

interface StudentOption {
  id: string;
  studentCode: string;
  nameEn: string;
  nameBn: string;
  roll?: string | number | null | undefined;
}

interface UnpaidInvoiceItem {
  id: string;
  invoiceNo: string;
  period: string;
  dueDate?: string | undefined;
  totalPoisha: number;
  paidPoisha: number;
  balancePoisha: number;
  status: string;
}

interface DueListItem {
  id: string;
  invoiceId: string;
  invoiceNo: string;
  studentId: string;
  studentName: string;
  period: string;
  dueDate: string;
  overdueDays: number;
  duePoisha: number;
  status: string;
}

interface PendingAdjustmentItem {
  id: string;
  type: 'DISCOUNT_WAIVER' | 'REFUND' | string;
  invoiceId?: string | undefined;
  studentName: string;
  amountPoisha: number;
  reason: string;
  requestedBy: string;
  requestedAt: string;
  status: string;
}

interface AcademicYearOption {
  id: string;
  name: string;
  isActive?: boolean;
  status?: string;
}

interface FeePlanOption {
  id: string;
  name: string;
  nameBn?: string;
}

interface CashBookSummaryData {
  date: string;
  totalCashPoisha: number;
  totalBankPoisha: number;
  totalMobilePoisha: number;
  totalCollectedPoisha: number;
  transactionCount: number;
  isClosed: boolean;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toIntegerPoisha(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.trunc(raw);
  if (typeof raw === 'string' && /^-?\d+$/.test(raw.trim())) return Number(raw.trim());
  return 0;
}

function formatTakaFromPoisha(poisha: number, numberLocale: string): string {
  const safe = Number.isFinite(poisha) ? Math.trunc(poisha) : 0;
  const taka = Math.floor(safe / 100);
  const rem = Math.abs(safe % 100);
  if (rem === 0) {
    return `৳ ${taka.toLocaleString(numberLocale)}`;
  }
  return `৳ ${taka.toLocaleString(numberLocale)}.${String(rem).padStart(2, '0')}`;
}

export default function FinancePage() {
  const { locale, bi } = useDashboardI18n();
  const numberLocale = locale === 'bn' ? 'bn-BD' : 'en-US';
  const [activeTab, setActiveTab] = useState<FinanceTab>('collection');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 1. Payment Collection State (Live Student Search & Unpaid Invoices)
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

  // 2. Invoice Generation State (Live Academic Years & Fee Plans)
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
  } | null>(null);
  const [showGenerateConfirm, setShowGenerateConfirm] = useState(false);
  const [isGeneratingInvoices, setIsGeneratingInvoices] = useState(false);

  // 3. Due List State (Live from GET /api/v1/finance/reports/due-list)
  const [dueList, setDueList] = useState<DueListItem[]>([]);
  const [isLoadingDueList, setIsLoadingDueList] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);

  // 4. Maker-Checker Approvals State (Live from GET/POST /api/v1/finance/adjustments)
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

  // 5. Cash-Book Closing State (Live from GET/POST /api/v1/finance/cash-book/*)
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
        if (mapped.length > 0 && !selectedStudent) {
          setSelectedStudent(mapped[0]!);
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
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      }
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
        items?: Array<{
          id: string;
          invoiceNumber?: string;
          period?: string;
          dueDate?: string;
          totalAmountPoisha?: string | number;
          paidAmountPoisha?: string | number;
          balancePoisha?: string | number;
          status?: string;
        }>;
        data?: Array<{
          id: string;
          invoiceNumber?: string;
          period?: string;
          dueDate?: string;
          totalAmountPoisha?: string | number;
          paidAmountPoisha?: string | number;
          balancePoisha?: string | number;
          status?: string;
        }>;
      }>(`/api/v1/finance/reports/due-list?studentId=${encodeURIComponent(studentId)}&limit=50`);

      const rows = Array.isArray(res?.items) ? res.items : Array.isArray(res?.data) ? res.data : [];
      const mapped: UnpaidInvoiceItem[] = rows.map((inv) => {
        const total = toIntegerPoisha(inv.totalAmountPoisha);
        const paid = toIntegerPoisha(inv.paidAmountPoisha);
        const bal =
          inv.balancePoisha !== undefined
            ? toIntegerPoisha(inv.balancePoisha)
            : Math.max(0, total - paid);
        return {
          id: inv.id,
          invoiceNo: inv.invoiceNumber || inv.id.slice(0, 8),
          period: inv.period || '-',
          dueDate: inv.dueDate ? String(inv.dueDate).slice(0, 10) : undefined,
          totalPoisha: total,
          paidPoisha: paid,
          balancePoisha: bal,
          status: inv.status || 'UNPAID',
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
        items?: Array<{
          id: string;
          invoiceNumber?: string;
          studentId: string;
          student?: { nameEn?: string; nameBn?: string };
          studentName?: string;
          period?: string;
          dueDate?: string;
          balancePoisha?: string | number;
          totalAmountPoisha?: string | number;
          paidAmountPoisha?: string | number;
          status?: string;
        }>;
        data?: Array<{
          id: string;
          invoiceNumber?: string;
          studentId: string;
          student?: { nameEn?: string; nameBn?: string };
          studentName?: string;
          period?: string;
          dueDate?: string;
          balancePoisha?: string | number;
          totalAmountPoisha?: string | number;
          paidAmountPoisha?: string | number;
          status?: string;
        }>;
      }>(`/api/v1/finance/reports/due-list?${qs.toString()}`);

      const rows = Array.isArray(res?.items) ? res.items : Array.isArray(res?.data) ? res.data : [];
      const nowMs = Date.now();
      setDueList(
        rows.map((r) => {
          const dueIso = r.dueDate ? String(r.dueDate).slice(0, 10) : '-';
          const overdueDays =
            r.dueDate && new Date(r.dueDate).getTime() < nowMs
              ? Math.floor((nowMs - new Date(r.dueDate).getTime()) / (24 * 60 * 60 * 1000))
              : 0;
          const total = toIntegerPoisha(r.totalAmountPoisha);
          const paid = toIntegerPoisha(r.paidAmountPoisha);
          const duePoisha =
            r.balancePoisha !== undefined
              ? toIntegerPoisha(r.balancePoisha)
              : Math.max(0, total - paid);

          return {
            id: r.id,
            invoiceId: r.id,
            invoiceNo: r.invoiceNumber || r.id.slice(0, 8),
            studentId: r.studentId,
            studentName:
              (locale === 'bn'
                ? r.student?.nameBn || r.student?.nameEn
                : r.student?.nameEn || r.student?.nameBn) ||
              r.studentName ||
              r.studentId.slice(0, 8),
            period: r.period || '-',
            dueDate: dueIso,
            overdueDays,
            duePoisha,
            status: r.status || 'UNPAID',
          };
        }),
      );
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      }
    } finally {
      setIsLoadingDueList(false);
    }
  }, [overdueOnly, locale]);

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
          amountPoisha?: string | number;
          reason?: string;
          status?: string;
          createdAt?: string;
          requestedById?: string;
          student?: { nameEn?: string; nameBn?: string };
        }>
      >('/api/v1/finance/adjustments?status=PENDING');

      if (Array.isArray(res)) {
        setPendingAdjustments(
          res.map((a) => ({
            id: a.id,
            type: a.type || 'DISCOUNT_WAIVER',
            invoiceId: a.invoiceId,
            studentName:
              (locale === 'bn'
                ? a.student?.nameBn || a.student?.nameEn
                : a.student?.nameEn || a.student?.nameBn) ||
              a.invoiceId?.slice(0, 8) ||
              'Student',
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
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      }
    } finally {
      setIsLoadingAdjustments(false);
    }
  }, [locale, numberLocale]);

  useEffect(() => {
    if (activeTab === 'maker-checker') {
      void loadPendingAdjustments();
    }
  }, [activeTab, loadPendingAdjustments]);

  // Load Cash-Book Summary tab
  const loadCashBookSummary = useCallback(async () => {
    setIsLoadingCashBook(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.get<Record<string, unknown>>(
        `/api/v1/finance/cash-book/summary?date=${encodeURIComponent(cashBookDate)}`,
      );
      if (res && typeof res === 'object') {
        setCashBookSummary({
          date: cashBookDate,
          totalCashPoisha: toIntegerPoisha(res['totalCashPoisha'] ?? res['cashTotalPoisha']),
          totalBankPoisha: toIntegerPoisha(res['totalBankPoisha'] ?? res['bankTotalPoisha']),
          totalMobilePoisha: toIntegerPoisha(res['totalMobilePoisha'] ?? res['mfsTotalPoisha']),
          totalCollectedPoisha: toIntegerPoisha(
            res['totalCollectedPoisha'] ?? res['grandTotalPoisha'] ?? res['totalAmountPoisha'],
          ),
          transactionCount: Number(res['transactionCount'] ?? res['paymentCount'] ?? 0),
          isClosed: Boolean(res['isClosed'] ?? res['closed']),
        });
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      }
    } finally {
      setIsLoadingCashBook(false);
    }
  }, [cashBookDate]);

  useEffect(() => {
    if (activeTab === 'cashbook') {
      void loadCashBookSummary();
    }
  }, [activeTab, loadCashBookSummary]);

  // Collect Payment (Live POST /api/v1/finance/payments/collect)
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
        ...(selectedInvoiceId && UUID_REGEX.test(selectedInvoiceId)
          ? { invoiceId: selectedInvoiceId }
          : {}),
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
        date: new Date().toISOString().slice(0, 10),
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

  // Generate or Preview Bulk Invoices (Live POST /api/v1/finance/invoices/generate)
  const handleRunInvoiceGeneration = async (previewOnly: boolean) => {
    if (!UUID_REGEX.test(selectedYearId) || !UUID_REGEX.test(selectedFeePlanId)) {
      setErrorMessage(
        bi(
          'Please select a valid Academic Year and Fee Plan first (configure Fee Plans in Setup if empty).',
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
      }>('/api/v1/finance/invoices/generate', {
        academicYearId: selectedYearId,
        feePlanId: selectedFeePlanId,
        period: invoicePeriod.trim().replace(/[^A-Za-z0-9_-]/g, '-'),
        issueDate,
        dueDate,
        previewOnly,
      });

      setInvoicePreviewResult({
        generatedCount: res?.generatedCount ?? 0,
        skippedCount: res?.skippedCount ?? 0,
        totalAmountPoisha: toIntegerPoisha(res?.totalAmountPoisha),
      });

      if (!previewOnly) {
        setShowGenerateConfirm(false);
        setSuccessMessage(
          bi(
            `Generated ${res?.generatedCount ?? 0} invoice(s) for ${invoicePeriod} (${res?.skippedCount ?? 0} skipped).`,
            `${invoicePeriod} মেয়াদের ${res?.generatedCount ?? 0} টি ইনভয়েস জেনারেট হয়েছে।`,
          ),
        );
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      }
    } finally {
      setIsGeneratingInvoices(false);
    }
  };

  // Maker-Checker Review (Live POST /api/v1/finance/adjustments/:id/review)
  const handleReviewAdjustment = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setReviewingId(id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await apiClient.post(`/api/v1/finance/adjustments/${id}/review`, {
        status,
      });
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
      }
    } finally {
      setReviewingId(null);
    }
  };

  // Create New Waiver / Refund Request (Live POST /api/v1/finance/adjustments)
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
          'Please provide a valid Invoice, Student, positive amount, and reason (min 5 characters).',
          'সঠিক ইনভয়েস, শিক্ষার্থী, টাকার পরিমাণ ও অন্তত ৫ অক্ষরের কারণ লিখুন।',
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
      }
    } finally {
      setIsCreatingAdjustment(false);
    }
  };

  // Run Late Fines Job (Live POST /api/v1/finance/jobs/late-fines)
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
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      }
    } finally {
      setIsRunningLateFines(false);
    }
  };

  // Cash-Book Close (Live POST /api/v1/finance/cash-book/close)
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
      }
    } finally {
      setIsClosingCashBook(false);
    }
  };

  return (
    <Can
      permission="invoice.read"
      fallback={
        <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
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
      <div className="space-y-6">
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
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium">
            {successMessage}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar space-x-2 rtl:space-x-reverse pb-1">
          {[
            {
              id: 'collection' as const,
              en: 'Payment Collection',
              bn: 'ফি কালেকশন (Payment Collection)',
            },
            {
              id: 'invoicing' as const,
              en: 'Invoice Generation',
              bn: 'ইনভয়েস জেনারেশন (Invoice Preview)',
            },
            { id: 'duelist' as const, en: 'Due List', bn: 'বকেয়া তালিকা (Due List)' },
            {
              id: 'maker-checker' as const,
              en: 'Maker-Checker Approvals',
              bn: 'মওকুফ ও রিফান্ড অনুমোদন',
            },
            { id: 'cashbook' as const, en: 'Cash-Book Closing', bn: 'ক্যাশ-বুক সমাপনী' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setErrorMessage(null);
                setSuccessMessage(null);
                setActiveTab(tab.id);
              }}
              className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
                activeTab === tab.id
                  ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {bi(tab.en, tab.bn)}
            </button>
          ))}
        </div>

        {/* Tab 1: Payment Collection */}
        {activeTab === 'collection' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Live Student Search & Unpaid Invoices */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <form onSubmit={handleSearchStudents} className="flex gap-2">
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
                <Button type="submit" variant="outline" isLoading={isSearchingStudents}>
                  {bi('Search', 'খুঁজুন')}
                </Button>
              </form>

              {studentResults.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">
                    {bi('Select Student', 'শিক্ষার্থী নির্বাচন করুন')}
                  </label>
                  <select
                    value={selectedStudent?.id || ''}
                    onChange={(e) => {
                      const found = studentResults.find((s) => s.id === e.target.value) || null;
                      setSelectedStudent(found);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {studentResults.map((s) => (
                      <option key={s.id} value={s.id}>
                        {locale === 'bn' ? s.nameBn : s.nameEn} ({s.studentCode})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {bi('Unpaid Invoices', 'বকেয়া ইনভয়েসসমূহ')}
                </h2>
                {isLoadingStudentInvoices ? (
                  <p className="text-xs text-slate-400 py-4">
                    {bi('Loading invoices...', 'ইনভয়েস লোড হচ্ছে...')}
                  </p>
                ) : studentInvoices.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    {bi(
                      'No unpaid invoices found for this student. You can still collect an advance/general payment or generate invoices in the Invoice Generation tab.',
                      'এই শিক্ষার্থীর কোনো বকেয়া ইনভয়েস নেই। আপনি অগ্রিম পেমেন্ট গ্রহণ করতে পারেন অথবা ইনভয়েস জেনারেট করতে পারেন।',
                    )}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {studentInvoices.map((inv) => (
                      <label
                        key={inv.id}
                        className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer text-xs ${
                          selectedInvoiceId === inv.id
                            ? 'border-brand-primary bg-emerald-50/40'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="selectedInvoice"
                            checked={selectedInvoiceId === inv.id}
                            onChange={() => {
                              setSelectedInvoiceId(inv.id);
                              setCollectAmountBDT(String(Math.floor(inv.balancePoisha / 100)));
                            }}
                          />
                          <div>
                            <p className="font-bold text-slate-900">
                              {inv.invoiceNo} • {inv.period}
                            </p>
                            <p className="text-slate-500">
                              {bi('Status:', 'অবস্থা:')} {inv.status}
                              {inv.dueDate ? ` • ${bi('Due:', 'শেষ তারিখ:')} ${inv.dueDate}` : ''}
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

            {/* Right: Collect Payment Form */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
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
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  {bi('Payment Date', 'পেমেন্টের তারিখ')}
                </label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg shadow-sm text-sm border-slate-300 text-slate-900 bg-white"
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
                <Button
                  type="button"
                  variant="primary"
                  className="w-full"
                  isLoading={isCollecting}
                  onClick={() => void handleCollectPayment()}
                >
                  {bi('Collect Fee & Generate Receipt', 'ফি সংগ্রহ ও রসিদ তৈরি')}
                </Button>
              </Can>
            </div>
          </div>
        )}

        {/* Tab 2: Bulk Invoice Generation */}
        {activeTab === 'invoicing' && (
          <Can
            permission="invoice.generate"
            fallback={
              <p className="text-xs text-slate-500">
                {bi(
                  'You do not have permission to generate invoices.',
                  'ইনভয়েস জেনারেট করার অনুমতি নেই।',
                )}
              </p>
            }
          >
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 max-w-3xl">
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
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      {bi('Issue Date', 'ইস্যু তারিখ')}
                    </label>
                    <input
                      type="date"
                      value={issueDate}
                      onChange={(e) => setIssueDate(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-sm border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      {bi('Due Date', 'শেষ তারিখ')}
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-sm border-slate-300"
                    />
                  </div>
                </div>
              </div>

              {invoicePreviewResult && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap gap-6">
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
                    <strong className="text-base text-emerald-700">
                      {formatTakaFromPoisha(
                        invoicePreviewResult.totalAmountPoisha ?? 0,
                        numberLocale,
                      )}
                    </strong>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  isLoading={isGeneratingInvoices}
                  onClick={() => void handleRunInvoiceGeneration(true)}
                >
                  {bi('Dry-Run Preview', 'প্রিভিউ দেখুন')}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  isLoading={isGeneratingInvoices}
                  onClick={() => setShowGenerateConfirm(true)}
                >
                  {bi('Generate & Post Invoices', 'ইনভয়েস জেনারেট করুন')}
                </Button>
              </div>
            </div>
          </Can>
        )}

        {/* Tab 3: Live Due List */}
        {activeTab === 'duelist' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                {bi('Student Fee Due List', 'বকেয়া ফি তালিকা')}
              </h2>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={overdueOnly}
                    onChange={(e) => setOverdueOnly(e.target.checked)}
                  />
                  {bi('Overdue only', 'শুধু মেয়াদোত্তীর্ণ')}
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  isLoading={isRunningLateFines}
                  onClick={() => void handleRunLateFines()}
                >
                  {bi('Apply Late Fines', 'বিলম্ব জরিমানা প্রয়োগ')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void loadDueList()}
                >
                  {bi('Refresh', 'রিফ্রেশ')}
                </Button>
              </div>
            </div>

            {isLoadingDueList ? (
              <p className="py-8 text-center text-xs text-slate-400">
                {bi('Loading due list...', 'বকেয়া তালিকা লোড হচ্ছে...')}
              </p>
            ) : dueList.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                {bi('No unpaid or overdue invoices found.', 'কোনো বকেয়া ইনভয়েস পাওয়া যায়নি।')}
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="bg-slate-50 text-slate-700 border-b">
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
                      <tr key={item.id}>
                        <td className="py-2.5 px-3 font-mono font-semibold text-indigo-700">
                          {item.invoiceNo}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {item.studentName}
                        </td>
                        <td className="py-2.5 px-3">{item.period}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {item.dueDate}
                          {item.overdueDays > 0 && (
                            <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold">
                              +{item.overdueDays}d
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-700">
                          {formatTakaFromPoisha(item.duePoisha, numberLocale)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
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
                          >
                            {bi('Collect', 'সংগ্রহ')}
                          </Button>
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
              <p className="text-xs text-slate-500">
                {bi('You do not have permission to approve adjustments.', 'অনুমোদনের অনুমতি নেই।')}
              </p>
            }
          >
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {bi(
                    'Pending Waiver & Refund Approvals (Maker-Checker)',
                    'মওকুফ ও রিফান্ড অনুমোদন তালিকা',
                  )}
                </h2>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      if (selectedStudent) setAdjStudentId(selectedStudent.id);
                      if (selectedInvoiceId) setAdjInvoiceId(selectedInvoiceId);
                      setShowNewAdjustmentModal(true);
                    }}
                  >
                    + {bi('Request Waiver / Refund', 'নতুন মওকুফ / রিফান্ড আবেদন')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void loadPendingAdjustments()}
                  >
                    {bi('Refresh', 'রিফ্রেশ')}
                  </Button>
                </div>
              </div>

              {isLoadingAdjustments ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  {bi('Loading...', 'লোড হচ্ছে...')}
                </p>
              ) : pendingAdjustments.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  {bi(
                    'No pending waiver or refund requests.',
                    'অপেক্ষমাণ কোনো মওকুফ বা রিফান্ড আবেদন নেই।',
                  )}
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {pendingAdjustments.map((adj) => (
                    <div
                      key={adj.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                            {adj.type}
                          </span>
                          <span className="font-bold text-slate-900 text-sm">
                            {adj.studentName}
                          </span>
                          <span className="font-mono font-bold text-emerald-700 text-sm">
                            {formatTakaFromPoisha(adj.amountPoisha, numberLocale)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{adj.reason}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {bi('Requested at:', 'আবেদনের সময়:')} {adj.requestedAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          isLoading={reviewingId === adj.id}
                          onClick={() => void handleReviewAdjustment(adj.id, 'APPROVED')}
                        >
                          {bi('Approve', 'অনুমোদন')}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="text-rose-600"
                          isLoading={reviewingId === adj.id}
                          onClick={() => void handleReviewAdjustment(adj.id, 'REJECTED')}
                        >
                          {bi('Reject', 'বাতিল')}
                        </Button>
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
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {bi('Daily Cash-Book Reconciliation & Closing', 'দৈনিক ক্যাশ-বুক সমাপনী')}
                </h2>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Review total collections by channel before sealing the day-end cash book.',
                    'দিনের শেষে মোট আদায় যাচাই করে ক্যাশ-বুক ক্লোজ করুন।',
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={cashBookDate}
                  onChange={(e) => setCashBookDate(e.target.value)}
                  className="px-3 py-2 border rounded-lg text-sm border-slate-300"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void loadCashBookSummary()}
                >
                  {bi('Refresh', 'রিফ্রেশ')}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">{bi('Total Collected', 'মোট আদায়')}</p>
                <p className="text-xl font-bold font-mono text-emerald-700 mt-1">
                  {isLoadingCashBook
                    ? '...'
                    : formatTakaFromPoisha(
                        cashBookSummary?.totalCollectedPoisha ?? 0,
                        numberLocale,
                      )}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">{bi('Cash Counter', 'নগদ কাউন্টার')}</p>
                <p className="text-xl font-bold font-mono text-slate-900 mt-1">
                  {isLoadingCashBook
                    ? '...'
                    : formatTakaFromPoisha(cashBookSummary?.totalCashPoisha ?? 0, numberLocale)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">{bi('Bank / MFS', 'ব্যাংক / বিকাশ-নগদ')}</p>
                <p className="text-xl font-bold font-mono text-indigo-700 mt-1">
                  {isLoadingCashBook
                    ? '...'
                    : formatTakaFromPoisha(
                        (cashBookSummary?.totalBankPoisha ?? 0) +
                          (cashBookSummary?.totalMobilePoisha ?? 0),
                        numberLocale,
                      )}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">{bi('Status', 'অবস্থা')}</p>
                <p className="text-base font-bold mt-1">
                  {cashBookSummary?.isClosed ? (
                    <span className="text-emerald-700">🔒 {bi('Closed', 'ক্লোজড')}</span>
                  ) : (
                    <span className="text-amber-700">🔓 {bi('Open', 'খোলা')}</span>
                  )}
                </p>
              </div>
            </div>

            {!cashBookSummary?.isClosed && (
              <div className="flex flex-col sm:flex-row gap-3 items-end pt-2 border-t border-slate-100">
                <div className="flex-1 w-full">
                  <Input
                    label={bi('Closing Notes (Optional)', 'সমাপনী মন্তব্য (ঐচ্ছিক)')}
                    value={cashBookNotes}
                    onChange={(e) => setCashBookNotes(e.target.value)}
                  />
                </div>
                <Can permission="payment.collect">
                  <Button
                    type="button"
                    variant="primary"
                    isLoading={isClosingCashBook}
                    onClick={() => setShowCloseCashBookConfirm(true)}
                  >
                    {bi('Close Cash-Book', 'ক্যাশ-বুক ক্লোজ করুন')}
                  </Button>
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
          <form onSubmit={handleCreateAdjustment} className="space-y-3">
            <Select
              label={bi('Adjustment Type', 'ধরন')}
              value={adjType}
              onChange={(e) => setAdjType(e.target.value as 'DISCOUNT_WAIVER' | 'REFUND')}
              options={[
                { value: 'DISCOUNT_WAIVER', label: bi('Discount / Waiver', 'মওকুফ (Waiver)') },
                { value: 'REFUND', label: bi('Refund', 'ফেরত (Refund)') },
              ]}
            />
            <Input
              label={bi('Student UUID', 'শিক্ষার্থীর আইডি (UUID)')}
              value={adjStudentId}
              onChange={(e) => setAdjStudentId(e.target.value)}
              required
            />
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
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowNewAdjustmentModal(false)}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isCreatingAdjustment}>
                {bi('Submit Request', 'আবেদন জমা দিন')}
              </Button>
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
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                <p className="font-bold text-emerald-900 text-sm">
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
                  {bi('Method:', 'মাধ্যম:')} {receiptDetails.method} • {bi('Date:', 'তারিখ:')}{' '}
                  {receiptDetails.date}
                </p>
              </div>
              <div className="flex justify-end gap-2">
                {receiptDetails.paymentId && (
                  <a
                    href={`/api/v1/finance/payments/${receiptDetails.paymentId}/receipt-pdf?locale=${locale}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-lg bg-brand-primary text-white font-semibold"
                  >
                    {bi('Download PDF Receipt', 'পিডিএফ রসিদ ডাউনলোড')}
                  </a>
                )}
                <Button type="button" variant="outline" onClick={() => setReceiptDetails(null)}>
                  {bi('Close', 'বন্ধ করুন')}
                </Button>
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
