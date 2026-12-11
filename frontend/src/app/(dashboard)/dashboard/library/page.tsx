'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { LibraryCatalogTab } from './_components/LibraryCatalogTab';
import { LibraryCirculationTab } from './_components/LibraryCirculationTab';
import { LibraryMembersTab } from './_components/LibraryMembersTab';
import { LibraryRulesTab } from './_components/LibraryRulesTab';
import { LibrarySummaryCards } from './_components/LibrarySummaryCards';
import {
  extractArray,
  extractPaginated,
  toMinorUnitsNumber,
  type LibraryBook,
  type LibraryCategory,
  type LibraryCopy,
  type LibraryIssue,
  type LibraryMember,
  type LibraryTab,
  type PersonOption,
  type StockTakingReport,
} from './_components/types';

export default function LibraryDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<LibraryTab>('catalog');

  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [totalBooksCount, setTotalBooksCount] = useState(0);
  const [categories, setCategories] = useState<LibraryCategory[]>([]);
  const [members, setMembers] = useState<LibraryMember[]>([]);
  const [totalMembersCount, setTotalMembersCount] = useState(0);
  const [issues, setIssues] = useState<LibraryIssue[]>([]);
  const [students, setStudents] = useState<PersonOption[]>([]);
  const [teachers, setTeachers] = useState<PersonOption[]>([]);
  const [stockReport, setStockReport] = useState<StockTakingReport | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [bookSearchInput, setBookSearchInput] = useState('');
  const [bookCategoryFilter, setBookCategoryFilter] = useState('');
  const [bookLanguageFilter, setBookLanguageFilter] = useState('');
  const [appliedBookQuery, setAppliedBookQuery] = useState('');

  const [memberSearchInput, setMemberSearchInput] = useState('');
  const [memberTypeFilter, setMemberTypeFilter] = useState('');
  const [appliedMemberQuery, setAppliedMemberQuery] = useState('');

  const [issueSearchInput, setIssueSearchInput] = useState('');
  const [issueStatusFilter, setIssueStatusFilter] = useState('');
  const [appliedIssueQuery, setAppliedIssueQuery] = useState('');

  // Circulation book/copy selection
  const [selectedIssueBookId, setSelectedIssueBookId] = useState('');
  const [availableCopies, setAvailableCopies] = useState<LibraryCopy[]>([]);
  const [busyIssueId, setBusyIssueId] = useState<string | null>(null);

  // Fine Rules
  const [dailyFineBdt, setDailyFineBdt] = useState('5');
  const [gracePeriodDays, setGracePeriodDays] = useState('0');
  const [lostFeeBdt, setLostFeeBdt] = useState('100');

  const showMessage = useCallback((type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  }, []);

  const errMsg = useCallback(
    (err: unknown, fallback: string) =>
      err instanceof ApiClientError ? err.userMessage : fallback,
    [],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    const bookParams = new URLSearchParams({ limit: '50' });
    if (appliedBookQuery.trim()) bookParams.set('q', appliedBookQuery.trim());
    if (bookCategoryFilter) bookParams.set('categoryId', bookCategoryFilter);
    if (bookLanguageFilter) bookParams.set('language', bookLanguageFilter);

    const memberParams = new URLSearchParams({ limit: '50' });
    if (appliedMemberQuery.trim()) memberParams.set('q', appliedMemberQuery.trim());
    if (memberTypeFilter) memberParams.set('memberType', memberTypeFilter);

    const issueParams = new URLSearchParams({ limit: '50' });
    if (appliedIssueQuery.trim()) issueParams.set('q', appliedIssueQuery.trim());
    if (issueStatusFilter) issueParams.set('status', issueStatusFilter);

    try {
      const [bRes, cRes, mRes, iRes, stRes, tcRes, ruleRes, repRes] = await Promise.allSettled([
        apiClient.get<unknown>(`/api/v1/library/books?${bookParams.toString()}`),
        apiClient.get<unknown>('/api/v1/library/categories'),
        apiClient.get<unknown>(`/api/v1/library/members?${memberParams.toString()}`),
        apiClient.get<unknown>(`/api/v1/library/circulation/issues?${issueParams.toString()}`),
        apiClient.get<unknown>('/api/v1/students?limit=100'),
        apiClient.get<unknown>('/api/v1/teachers?limit=100'),
        apiClient.get<Record<string, unknown>>('/api/v1/library/rules/fines'),
        apiClient.get<StockTakingReport>('/api/v1/library/reports/stock-taking'),
      ]);

      if (bRes.status === 'fulfilled') {
        const parsed = extractPaginated<LibraryBook>(bRes.value);
        setBooks(parsed.items);
        setTotalBooksCount(parsed.total);
        if (parsed.items.length > 0 && !selectedIssueBookId) {
          setSelectedIssueBookId(parsed.items[0]!.id);
        }
      } else {
        setBooks([]);
      }

      if (cRes.status === 'fulfilled') {
        setCategories(extractArray<LibraryCategory>(cRes.value));
      }

      if (mRes.status === 'fulfilled') {
        const parsed = extractPaginated<LibraryMember>(mRes.value);
        setMembers(parsed.items);
        setTotalMembersCount(parsed.total);
      }

      if (iRes.status === 'fulfilled') {
        setIssues(extractArray<LibraryIssue>(iRes.value));
      }

      if (stRes.status === 'fulfilled') {
        setStudents(extractArray<PersonOption>(stRes.value));
      }

      if (tcRes.status === 'fulfilled') {
        setTeachers(extractArray<PersonOption>(tcRes.value));
      }

      if (ruleRes.status === 'fulfilled' && ruleRes.value) {
        const r = ruleRes.value;
        const daily = toMinorUnitsNumber(r.dailyFineMinorUnits as number | string | undefined);
        const lostFee = toMinorUnitsNumber(
          (r.lostProcessingFeeMinorUnits ?? r.lostProcessingFee) as number | string | undefined,
        );
        setDailyFineBdt(String(daily / 100));
        if (typeof r.gracePeriodDays === 'number') {
          setGracePeriodDays(String(r.gracePeriodDays));
        }
        setLostFeeBdt(String(lostFee / 100));
      }

      if (repRes.status === 'fulfilled' && repRes.value) {
        setStockReport(repRes.value);
      }
    } finally {
      setLoading(false);
    }
  }, [
    appliedBookQuery,
    appliedIssueQuery,
    appliedMemberQuery,
    bookCategoryFilter,
    bookLanguageFilter,
    issueStatusFilter,
    memberTypeFilter,
    selectedIssueBookId,
  ]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const effectiveIssueBookId = selectedIssueBookId || books[0]?.id || '';

  const loadBookAvailableCopies = useCallback(async (bookId: string) => {
    if (!bookId) {
      setAvailableCopies([]);
      return;
    }
    try {
      const detail = await apiClient.get<LibraryBook>(`/api/v1/library/books/${bookId}`);
      const avail = (detail?.copies ?? []).filter((c) => c.status === 'AVAILABLE');
      setAvailableCopies(avail);
    } catch {
      setAvailableCopies([]);
    }
  }, []);

  useEffect(() => {
    if (activeTab !== 'circulation' || !effectiveIssueBookId) return;
    void loadBookAvailableCopies(effectiveIssueBookId);
  }, [activeTab, effectiveIssueBookId, loadBookAvailableCopies]);

  const handleCreateCategory = async (payload: {
    name: string;
    code: string;
    description?: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/library/categories', payload);
      showMessage('success', bi('Category created successfully.', 'বিভাগ সফলভাবে তৈরি হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to create category.', 'বিভাগ তৈরি ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddBook = async (payload: {
    title: string;
    titleBn?: string;
    author: string;
    categoryId: string;
    language: 'BANGLA' | 'ENGLISH' | 'ARABIC' | 'OTHER';
    priceMinorUnits: number;
    isbn?: string;
    shelfLocation?: string;
    callNumber?: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/library/books', payload);
      showMessage('success', bi('Book added to catalog.', 'বইটি ক্যাটালগে যোগ হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to add book.', 'বই যোগ করতে ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddCopies = async (bookId: string, count: number) => {
    try {
      await apiClient.post(`/api/v1/library/books/${bookId}/copies`, {
        numberOfCopies: count,
      });
      showMessage(
        'success',
        bi(`Added ${count} physical copies.`, `${count}টি নতুন কপি যোগ করা হয়েছে।`),
      );
      await loadData();
      if (effectiveIssueBookId === bookId) {
        await loadBookAvailableCopies(bookId);
      }
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to add copies.', 'কপি যোগ ব্যর্থ হয়েছে।')));
    }
  };

  const handleRegisterMember = async (payload: {
    memberType: 'STUDENT' | 'STAFF';
    studentId?: string;
    teacherId?: string;
    maxBooksAllowed: number;
    issueDurationDays: number;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/library/members', payload);
      showMessage('success', bi('Library member registered.', 'লাইব্রেরি সদস্য নিবন্ধিত হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to register member.', 'সদস্য নিবন্ধন ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueBook = async (payload: { memberId: string; copyId: string }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/library/circulation/issue', payload);
      showMessage('success', bi('Book issued successfully.', 'বই সফলভাবে ইস্যু করা হয়েছে।'));
      await Promise.all([loadData(), loadBookAvailableCopies(effectiveIssueBookId)]);
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to issue book.', 'বই ইস্যু ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const runIssueAction = async (
    issueId: string,
    endpoint: 'return' | 'renew' | 'lost',
    successMsg: string,
    fallbackErr: string,
  ) => {
    setBusyIssueId(issueId);
    try {
      await apiClient.post(`/api/v1/library/circulation/${endpoint}`, { issueId });
      showMessage('success', successMsg);
      await Promise.all([loadData(), loadBookAvailableCopies(effectiveIssueBookId)]);
    } catch (err) {
      showMessage('error', errMsg(err, fallbackErr));
    } finally {
      setBusyIssueId(null);
    }
  };

  const handleSettleFine = async (issueId: string, action: 'PAY' | 'WAIVE') => {
    setBusyIssueId(issueId);
    try {
      await apiClient.post('/api/v1/library/circulation/settle-fine', { issueId, action });
      showMessage(
        'success',
        action === 'PAY'
          ? bi('Fine collected and settled.', 'জরিমানা আদায় ও নিষ্পত্তি হয়েছে।')
          : bi('Fine waived successfully.', 'জরিমানা মওকুফ করা হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to settle fine.', 'জরিমানা নিষ্পত্তি ব্যর্থ হয়েছে।')),
      );
    } finally {
      setBusyIssueId(null);
    }
  };

  const handleSaveFineRules = async (payload: {
    dailyFineMinorUnits: number;
    gracePeriodDays: number;
    lostProcessingFeeMinorUnits: number;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/library/rules/fines', payload);
      showMessage('success', bi('Fine rules saved successfully.', 'জরিমানার নিয়ম সংরক্ষিত হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to save fine rules.', 'জরিমানার নিয়ম সংরক্ষণ ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const activeIssuedCount = issues.filter((i) => i.status === 'ISSUED').length;

  return (
    <Can
      anyPermissions={['library.read', 'library.manage', 'library.circulate']}
      fallback={
        <div className="p-6 bg-white rounded-none border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Library.', 'লাইব্রেরি দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header Bar */}
        <div className="bg-white rounded-none border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi('Library & Book Catalog', 'লাইব্রেরি ও বই ব্যবস্থাপনা')}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Manage categories, book titles, barcoded copies, library members, circulation, and fine rules.',
                'বিভাগ, বইয়ের তালিকা, বারকোড কপি, সদস্য, বই ইস্যু-ফেরত ও জরিমানার নিয়ম পরিচালনা করুন।',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-4 py-2 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer self-start sm:self-auto"
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {/* KPI Cards */}
        <LibrarySummaryCards
          loading={loading}
          totalBooks={totalBooksCount}
          totalCategories={categories.length}
          totalMembers={totalMembersCount}
          activeIssuedCount={activeIssuedCount}
          stockReport={stockReport}
          bi={bi}
        />

        {/* Notifications */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 rounded-none p-3.5 flex items-center justify-between gap-2 text-xs text-rose-800">
            <span className="inline-flex items-center gap-2 font-medium">
              <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-rose-700 hover:text-rose-900 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {success && (
          <div className="bg-[#EDF7EE] border border-[#2E7D32]/30 rounded-none p-3.5 flex items-center justify-between gap-2 text-xs text-[#2E7D32]">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              {success}
            </span>
            <button
              type="button"
              onClick={() => setSuccess(null)}
              className="text-[#2E7D32] hover:opacity-80 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* PeopleDesk Tab Switcher */}
        <div className="bg-white rounded-none border border-slate-200 px-3 flex overflow-x-auto gap-1">
          {(
            [
              { id: 'catalog', label: bi('Categories & Catalog', 'বিভাগ ও বই ক্যাটালগ') },
              { id: 'members', label: bi('Library Members', 'লাইব্রেরি সদস্য') },
              { id: 'circulation', label: bi('Issue & Return', 'বই ইস্যু ও ফেরত') },
              { id: 'rules', label: bi('Fine Rules & Stock Report', 'জরিমানার নিয়ম ও স্টক রিপোর্ট') },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 rounded-none transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Active Section */}
        {activeTab === 'catalog' && (
          <LibraryCatalogTab
            books={books}
            categories={categories}
            loading={loading}
            submitting={submitting}
            searchQuery={bookSearchInput}
            selectedCategoryId={bookCategoryFilter}
            selectedLanguage={bookLanguageFilter}
            onSearchQueryChange={setBookSearchInput}
            onCategoryFilterChange={(val) => setBookCategoryFilter(val)}
            onLanguageFilterChange={(val) => setBookLanguageFilter(val)}
            onApplyFilters={() => setAppliedBookQuery(bookSearchInput)}
            onCreateCategory={handleCreateCategory}
            onAddBook={handleAddBook}
            onAddCopies={handleAddCopies}
            onNotify={showMessage}
            onRefresh={loadData}
            bi={bi}
          />
        )}

        {activeTab === 'members' && (
          <LibraryMembersTab
            members={members}
            students={students}
            teachers={teachers}
            loading={loading}
            submitting={submitting}
            searchQuery={memberSearchInput}
            memberTypeFilter={memberTypeFilter}
            onSearchQueryChange={setMemberSearchInput}
            onMemberTypeFilterChange={(val) => setMemberTypeFilter(val)}
            onApplyFilters={() => setAppliedMemberQuery(memberSearchInput)}
            onRegisterMember={handleRegisterMember}
            bi={bi}
          />
        )}

        {activeTab === 'circulation' && (
          <LibraryCirculationTab
            books={books}
            members={members}
            issues={issues}
            availableCopies={availableCopies}
            selectedBookId={effectiveIssueBookId}
            onSelectBookId={setSelectedIssueBookId}
            searchQuery={issueSearchInput}
            statusFilter={issueStatusFilter}
            onSearchQueryChange={setIssueSearchInput}
            onStatusFilterChange={(val) => setIssueStatusFilter(val)}
            onApplyFilters={() => setAppliedIssueQuery(issueSearchInput)}
            loading={loading}
            submitting={submitting}
            busyIssueId={busyIssueId}
            onIssueBook={handleIssueBook}
            onReturnBook={(id) =>
              runIssueAction(
                id,
                'return',
                bi('Book returned successfully.', 'বই সফলভাবে ফেরত নেওয়া হয়েছে।'),
                bi('Failed to return book.', 'বই ফেরত নিতে ব্যর্থ হয়েছে।'),
              )
            }
            onRenewBook={(id) =>
              runIssueAction(
                id,
                'renew',
                bi('Book renewed successfully.', 'বইয়ের মেয়াদ বাড়ানো হয়েছে।'),
                bi('Failed to renew book.', 'বইয়ের মেয়াদ বাড়াতে ব্যর্থ হয়েছে।'),
              )
            }
            onReportLost={(id) =>
              runIssueAction(
                id,
                'lost',
                bi(
                  'Book marked as lost and charge assessed.',
                  'বইটি হারানো ঘোষণা ও চার্জ নির্ধারিত হয়েছে।',
                ),
                bi('Failed to mark book as lost.', 'হারানো ঘোষণা ব্যর্থ হয়েছে।'),
              )
            }
            onSettleFine={handleSettleFine}
            bi={bi}
          />
        )}

        {activeTab === 'rules' && (
          <LibraryRulesTab
            dailyFineBdt={dailyFineBdt}
            gracePeriodDays={gracePeriodDays}
            lostFeeBdt={lostFeeBdt}
            stockReport={stockReport}
            submitting={submitting}
            onSaveFineRules={handleSaveFineRules}
            bi={bi}
          />
        )}
      </div>
    </Can>
  );
}
