'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type LibraryTab = 'catalog' | 'members' | 'circulation' | 'rules';

interface LibraryCategory {
  id: string;
  name: string;
  code?: string;
  description?: string | null;
}

interface LibraryCopy {
  id: string;
  barcode?: string;
  accessionNumber?: string;
  status: string;
}

interface LibraryBook {
  id: string;
  title: string;
  author?: string;
  isbn?: string | null;
  language?: string;
  category?: { id?: string; name?: string } | null;
  shelfLocation?: string | null;
  priceMinorUnits?: number;
  copies?: LibraryCopy[];
  _count?: { copies?: number };
}

interface LibraryMember {
  id: string;
  memberType: string;
  cardNumber?: string;
  status?: string;
  maxBooksAllowed?: number;
  issueDurationDays?: number;
  student?: { nameEn?: string; nameBn?: string; studentCode?: string } | null;
  teacher?: { nameEn?: string; nameBn?: string } | null;
}

interface LibraryIssue {
  id: string;
  status: string;
  issuedAt?: string;
  dueDate?: string;
  returnedAt?: string | null;
  fineMinorUnits?: number;
  copy?: { barcode?: string; book?: { title?: string } };
  member?: {
    cardNumber?: string;
    student?: { nameEn?: string; nameBn?: string } | null;
    teacher?: { nameEn?: string; nameBn?: string } | null;
  };
}

interface PersonOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  studentCode?: string;
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

function formatBdt(poisha: number | undefined): string {
  const safe = typeof poisha === 'number' && Number.isFinite(poisha) ? poisha : 0;
  return `৳ ${(safe / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function LibraryDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<LibraryTab>('catalog');

  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [categories, setCategories] = useState<LibraryCategory[]>([]);
  const [members, setMembers] = useState<LibraryMember[]>([]);
  const [issues, setIssues] = useState<LibraryIssue[]>([]);
  const [students, setStudents] = useState<PersonOption[]>([]);
  const [teachers, setTeachers] = useState<PersonOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Category Form
  const [catName, setCatName] = useState('');
  const [catCode, setCatCode] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Book Form (matches CreateLibraryBookDto)
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookCategoryId, setBookCategoryId] = useState('');
  const [bookLanguage, setBookLanguage] = useState<'BANGLA' | 'ENGLISH' | 'ARABIC' | 'OTHER'>(
    'BANGLA',
  );
  const [bookPriceBdt, setBookPriceBdt] = useState('250');
  const [bookIsbn, setBookIsbn] = useState('');
  const [bookShelf, setBookShelf] = useState('');
  const [addingCopiesFor, setAddingCopiesFor] = useState<string | null>(null);

  // Member Form
  const [memberType, setMemberType] = useState<'STUDENT' | 'STAFF'>('STUDENT');
  const [memberStudentId, setMemberStudentId] = useState('');
  const [memberTeacherId, setMemberTeacherId] = useState('');
  const [memberMaxBooks, setMemberMaxBooks] = useState('3');
  const [memberDurationDays, setMemberDurationDays] = useState('14');

  // Circulation (Issue) Form
  const [issueMemberId, setIssueMemberId] = useState('');
  const [issueBookId, setIssueBookId] = useState('');
  const [availableCopies, setAvailableCopies] = useState<LibraryCopy[]>([]);
  const [issueCopyId, setIssueCopyId] = useState('');
  const [busyIssueId, setBusyIssueId] = useState<string | null>(null);

  // Fine Rules Form
  const [dailyFineBdt, setDailyFineBdt] = useState('5');
  const [gracePeriodDays, setGracePeriodDays] = useState('2');
  const [lostFeeBdt, setLostFeeBdt] = useState('100');

  const showMessage = (type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bRes, cRes, mRes, iRes, stRes, tcRes, ruleRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/library/books'),
        apiClient.get<unknown>('/api/v1/library/categories'),
        apiClient.get<unknown>('/api/v1/library/members'),
        apiClient.get<unknown>('/api/v1/library/circulation/issues'),
        apiClient.get<unknown>('/api/v1/students?limit=100'),
        apiClient.get<unknown>('/api/v1/teachers?limit=100'),
        apiClient.get<Record<string, unknown>>('/api/v1/library/rules/fines'),
      ]);

      if (bRes.status === 'fulfilled') {
        const list = extractArray<LibraryBook>(bRes.value);
        setBooks(list);
        if (list.length > 0 && !issueBookId) setIssueBookId(list[0]!.id);
      }
      if (cRes.status === 'fulfilled') {
        const list = extractArray<LibraryCategory>(cRes.value);
        setCategories(list);
        if (list.length > 0 && !bookCategoryId) setBookCategoryId(list[0]!.id);
      }
      if (mRes.status === 'fulfilled') {
        const list = extractArray<LibraryMember>(mRes.value);
        setMembers(list);
        if (list.length > 0 && !issueMemberId) setIssueMemberId(list[0]!.id);
      }
      if (iRes.status === 'fulfilled') setIssues(extractArray<LibraryIssue>(iRes.value));
      if (stRes.status === 'fulfilled') {
        const list = extractArray<PersonOption>(stRes.value);
        setStudents(list);
        if (list.length > 0 && !memberStudentId) setMemberStudentId(list[0]!.id);
      }
      if (tcRes.status === 'fulfilled') {
        const list = extractArray<PersonOption>(tcRes.value);
        setTeachers(list);
        if (list.length > 0 && !memberTeacherId) setMemberTeacherId(list[0]!.id);
      }
      if (ruleRes.status === 'fulfilled' && ruleRes.value) {
        const r = ruleRes.value;
        if (typeof r.dailyFineMinorUnits === 'number') {
          setDailyFineBdt(String(r.dailyFineMinorUnits / 100));
        }
        if (typeof r.gracePeriodDays === 'number') {
          setGracePeriodDays(String(r.gracePeriodDays));
        }
        if (typeof r.lostProcessingFeeMinorUnits === 'number') {
          setLostFeeBdt(String(r.lostProcessingFeeMinorUnits / 100));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [bookCategoryId, issueBookId, issueMemberId, memberStudentId, memberTeacherId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Load copies for selected book in Circulation tab
  useEffect(() => {
    if (activeTab !== 'circulation' || !issueBookId) return;
    let active = true;
    async function fetchBookCopies() {
      try {
        const detail = await apiClient.get<LibraryBook>(`/api/v1/library/books/${issueBookId}`);
        if (!active) return;
        const avail = (detail?.copies ?? []).filter((c) => c.status === 'AVAILABLE');
        setAvailableCopies(avail);
        setIssueCopyId(avail[0]?.id ?? '');
      } catch {
        if (!active) return;
        setAvailableCopies([]);
        setIssueCopyId('');
      }
    }
    void fetchBookCopies();
    return () => {
      active = false;
    };
  }, [activeTab, issueBookId]);

  // 1. Create Category
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim() || !catCode.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/library/categories', {
        name: catName.trim(),
        code: catCode.trim().toUpperCase(),
        ...(catDesc.trim() ? { description: catDesc.trim() } : {}),
      });
      setCatName('');
      setCatCode('');
      setCatDesc('');
      showMessage('success', bi('Category created successfully.', 'ক্যাটাগরি সফলভাবে তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create category.', 'ক্যাটাগরি তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Add Book (matches CreateLibraryBookDto)
  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookTitle.trim() || !bookAuthor.trim() || !bookCategoryId) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/library/books', {
        title: bookTitle.trim(),
        author: bookAuthor.trim(),
        categoryId: bookCategoryId,
        language: bookLanguage,
        priceMinorUnits: Math.round((Number(bookPriceBdt) || 0) * 100),
        ...(bookIsbn.trim() ? { isbn: bookIsbn.trim() } : {}),
        ...(bookShelf.trim() ? { shelfLocation: bookShelf.trim() } : {}),
      });
      setBookTitle('');
      setBookAuthor('');
      setBookIsbn('');
      setBookShelf('');
      showMessage('success', bi('Book added to catalog.', 'বইটি ক্যাটালগে যোগ হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to add book.', 'বই যোগ করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Add physical copies to a book
  const handleAddCopies = async (bookId: string, count = 3) => {
    setAddingCopiesFor(bookId);
    try {
      await apiClient.post(`/api/v1/library/books/${bookId}/copies`, {
        numberOfCopies: count,
      });
      showMessage(
        'success',
        bi(`Added ${count} physical copies.`, `${count}টি নতুন কপি যোগ করা হয়েছে।`),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to add copies.', 'কপি যোগ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setAddingCopiesFor(null);
    }
  };

  // 3. Register Library Member
  const handleRegisterMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/library/members', {
        memberType,
        ...(memberType === 'STUDENT' && memberStudentId ? { studentId: memberStudentId } : {}),
        ...(memberType === 'STAFF' && memberTeacherId ? { teacherId: memberTeacherId } : {}),
        maxBooksAllowed: Math.max(1, Number(memberMaxBooks) || 3),
        issueDurationDays: Math.max(1, Number(memberDurationDays) || 14),
      });
      showMessage('success', bi('Library member registered.', 'লাইব্রেরি সদস্য নিবন্ধিত হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to register member.', 'সদস্য নিবন্ধন ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Issue Book
  const handleIssueBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueMemberId || !issueCopyId) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/library/circulation/issue', {
        memberId: issueMemberId,
        copyId: issueCopyId,
      });
      showMessage('success', bi('Book issued successfully.', 'বই সফলভাবে ইস্যু করা হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to issue book.', 'বই ইস্যু ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturnOrRenew = async (issueId: string, action: 'return' | 'renew') => {
    setBusyIssueId(issueId);
    try {
      await apiClient.post(`/api/v1/library/circulation/${action}`, { issueId });
      showMessage(
        'success',
        action === 'return'
          ? bi('Book returned successfully.', 'বই সফলভাবে ফেরত নেওয়া হয়েছে।')
          : bi('Book renewed successfully.', 'বইয়ের মেয়াদ বাড়ানো হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi(`Failed to ${action} book.`, `বই ${action} ব্যর্থ হয়েছে।`),
      );
    } finally {
      setBusyIssueId(null);
    }
  };

  // 5. Save Fine Rules
  const handleSaveFineRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/library/rules/fines', {
        dailyFineMinorUnits: Math.round((Number(dailyFineBdt) || 0) * 100),
        gracePeriodDays: Math.max(0, Number(gracePeriodDays) || 0),
        lostProcessingFeeMinorUnits: Math.round((Number(lostFeeBdt) || 0) * 100),
      });
      showMessage('success', bi('Fine rules saved successfully.', 'জরিমানার নিয়ম সংরক্ষিত হয়েছে।'));
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to save fine rules.', 'জরিমানার নিয়ম সংরক্ষণ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['library.read', 'library.manage', 'library.circulate']}
      fallback={
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Library.', 'লাইব্রেরি দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header & KPIs */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                {bi('Library & Book Catalog', 'লাইব্রেরি ও বই ব্যবস্থাপনা')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {bi(
                  'Manage categories, book titles, physical copies, members, issue/return circulation, and fine rules.',
                  'বিভাগ, বইয়ের তালিকা, কপি, সদস্য, বই ইস্যু-রিটার্ন এবং জরিমানার নিয়ম পরিচালনা করুন।',
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              {bi('Refresh', 'রিফ্রেশ')}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Total Book Titles', 'মোট বই')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : books.length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Categories', 'বিভাগ')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : categories.length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Library Members', 'লাইব্রেরি সদস্য')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : members.length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Issued Books', 'ইস্যুকৃত বই')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : issues.filter((i) => i.status === 'ISSUED').length}
              </p>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pt-2">
            {(
              [
                { id: 'catalog', label: bi('1. Categories & Books', '১. বিভাগ ও বই ক্যাটালগ') },
                { id: 'members', label: bi('2. Library Members', '২. লাইব্রেরি সদস্য') },
                { id: 'circulation', label: bi('3. Issue & Return', '৩. বই ইস্যু ও ফেরত') },
                { id: 'rules', label: bi('4. Fine Rules', '৪. জরিমানার নিয়ম') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-emerald-600 text-emerald-700 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}
        {success && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {success}
          </div>
        )}

        {/* TAB 1: CATEGORIES & BOOKS */}
        {activeTab === 'catalog' && (
          <div className="space-y-6">
            {/* Step 1: Create Category */}
            <form
              onSubmit={handleCreateCategory}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Step 1: Create Book Category', 'ধাপ ১: বইয়ের বিভাগ (Category) তৈরি করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Category Name *', 'বিভাগের নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder={bi('e.g. Science, Literature, Islamic', 'যেমন: বিজ্ঞান, সাহিত্য')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Category Code *', 'বিভাগের কোড *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={catCode}
                    onChange={(e) => setCatCode(e.target.value)}
                    placeholder="SCI-01"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Description (Optional)', 'বিবরণ (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    placeholder={bi('Optional notes', 'ঐচ্ছিক বিবরণ')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('+ Save Category', '+ বিভাগ সংরক্ষণ করুন')}
              </button>
            </form>

            {/* Step 2: Catalog Book */}
            <form
              onSubmit={handleAddBook}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Step 2: Catalog New Book Title', 'ধাপ ২: নতুন বই ক্যাটালগ করুন')}
              </h2>
              {categories.length === 0 && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
                  {bi(
                    'Create at least one Category above before adding a book.',
                    'বই যোগ করার আগে উপরে অন্তত একটি বিভাগ (Category) তৈরি করুন।',
                  )}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Book Title *', 'বইয়ের শিরোনাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={bookTitle}
                    onChange={(e) => setBookTitle(e.target.value)}
                    placeholder={bi('e.g. Physics Class 9-10', 'যেমন: পদার্থবিজ্ঞান ৯ম-১০ম')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Author Name *', 'লেখকের নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={bookAuthor}
                    onChange={(e) => setBookAuthor(e.target.value)}
                    placeholder={bi('e.g. NCTB / Author', 'যেমন: এনসিটিবি / লেখক')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Category *', 'বিভাগ *')}
                  </label>
                  <select
                    required
                    value={bookCategoryId}
                    onChange={(e) => setBookCategoryId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {categories.length === 0 ? (
                      <option value="">{bi('Create category first', 'আগে বিভাগ তৈরি করুন')}</option>
                    ) : (
                      categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.code ? `(${c.code})` : ''}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Language *', 'ভাষা *')}
                  </label>
                  <select
                    value={bookLanguage}
                    onChange={(e) => setBookLanguage(e.target.value as typeof bookLanguage)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="BANGLA">Bangla</option>
                    <option value="ENGLISH">English</option>
                    <option value="ARABIC">Arabic</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Book Price (BDT) *', 'বইয়ের মূল্য (টাকা) *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={bookPriceBdt}
                    onChange={(e) => setBookPriceBdt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('ISBN (Optional)', 'আইএসবিএন (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={bookIsbn}
                    onChange={(e) => setBookIsbn(e.target.value)}
                    placeholder="978-984-..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Shelf Location (Optional)', 'শেলফ অবস্থান (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={bookShelf}
                    onChange={(e) => setBookShelf(e.target.value)}
                    placeholder="Rack A - Row 2"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting || !bookCategoryId}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {submitting ? bi('Adding...', 'যোগ হচ্ছে...') : bi('Add Book', 'বই যোগ করুন')}
              </button>
            </form>

            {/* Book Catalog Table */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Book Catalog', 'বইয়ের তালিকা')}
              </h2>
              {loading ? (
                <p className="text-xs text-slate-400">{bi('Loading...', 'লোড হচ্ছে...')}</p>
              ) : books.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No books cataloged yet.', 'এখনও কোনো বই ক্যাটালগ করা হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Title', 'শিরোনাম')}</th>
                        <th className="py-2.5 px-3">{bi('Author', 'লেখক')}</th>
                        <th className="py-2.5 px-3">{bi('Language', 'ভাষা')}</th>
                        <th className="py-2.5 px-3">{bi('Price', 'মূল্য')}</th>
                        <th className="py-2.5 px-3">{bi('Copies', 'কপি')}</th>
                        <th className="py-2.5 px-3 text-right">{bi('Action', 'অ্যাকশন')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {books.map((b) => (
                        <tr key={b.id}>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {b.title}
                            {b.isbn && (
                              <div className="text-[11px] text-slate-500">ISBN: {b.isbn}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{b.author || '-'}</td>
                          <td className="py-2.5 px-3">{b.language || '-'}</td>
                          <td className="py-2.5 px-3">{formatBdt(b.priceMinorUnits)}</td>
                          <td className="py-2.5 px-3 font-semibold">
                            {b.copies?.length ?? b._count?.copies ?? 0}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              disabled={addingCopiesFor === b.id}
                              onClick={() => void handleAddCopies(b.id, 3)}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                            >
                              {addingCopiesFor === b.id
                                ? bi('Adding...', 'যোগ হচ্ছে...')
                                : bi('+ Add 3 Copies', '+ ৩টি কপি যোগ করুন')}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: MEMBERS */}
        {activeTab === 'members' && (
          <div className="space-y-6">
            <form
              onSubmit={handleRegisterMember}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Register Library Member', 'নতুন লাইব্রেরি সদস্য নিবন্ধন করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Member Type *', 'সদস্যের ধরন *')}
                  </label>
                  <select
                    value={memberType}
                    onChange={(e) => setMemberType(e.target.value as 'STUDENT' | 'STAFF')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="STUDENT">{bi('Student', 'শিক্ষার্থী')}</option>
                    <option value="STAFF">{bi('Teacher / Staff', 'শিক্ষক / স্টাফ')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {memberType === 'STUDENT'
                      ? bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')
                      : bi('Select Teacher *', 'শিক্ষক নির্বাচন করুন *')}
                  </label>
                  {memberType === 'STUDENT' ? (
                    <select
                      required
                      value={memberStudentId}
                      onChange={(e) => setMemberStudentId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      {students.length === 0 ? (
                        <option value="">{bi('No students found', 'কোনো শিক্ষার্থী নেই')}</option>
                      ) : (
                        students.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nameEn || s.nameBn} {s.studentCode ? `(${s.studentCode})` : ''}
                          </option>
                        ))
                      )}
                    </select>
                  ) : (
                    <select
                      required
                      value={memberTeacherId}
                      onChange={(e) => setMemberTeacherId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      {teachers.length === 0 ? (
                        <option value="">{bi('No teachers found', 'কোনো শিক্ষক নেই')}</option>
                      ) : (
                        teachers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.nameEn || t.nameBn}
                          </option>
                        ))
                      )}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Max Books Allowed', 'সর্বোচ্চ বইয়ের কোটা')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={memberMaxBooks}
                    onChange={(e) => setMemberMaxBooks(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Loan Duration (Days)', 'ইস্যু মেয়াদ (দিন)')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={memberDurationDays}
                    onChange={(e) => setMemberDurationDays(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('Register Member', 'সদস্য নিবন্ধন করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Registered Library Members', 'নিবন্ধিত লাইব্রেরি সদস্য তালিকা')}
              </h2>
              {members.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No members registered yet.', 'এখনও কোনো সদস্য নিবন্ধিত হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Card No', 'কার্ড নং')}</th>
                        <th className="py-2.5 px-3">{bi('Name', 'নাম')}</th>
                        <th className="py-2.5 px-3">{bi('Type', 'ধরন')}</th>
                        <th className="py-2.5 px-3">{bi('Quota', 'কোটা')}</th>
                        <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {members.map((m) => (
                        <tr key={m.id}>
                          <td className="py-2.5 px-3 font-mono">
                            {m.cardNumber || m.id.slice(0, 8)}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {m.student?.nameEn ||
                              m.student?.nameBn ||
                              m.teacher?.nameEn ||
                              m.teacher?.nameBn ||
                              '-'}
                          </td>
                          <td className="py-2.5 px-3">{m.memberType}</td>
                          <td className="py-2.5 px-3">
                            {m.maxBooksAllowed ?? 3} {bi('books', 'বই')} /{' '}
                            {m.issueDurationDays ?? 14} {bi('days', 'দিন')}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                              {m.status ?? 'ACTIVE'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: CIRCULATION (ISSUE / RETURN) */}
        {activeTab === 'circulation' && (
          <div className="space-y-6">
            <form
              onSubmit={handleIssueBook}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Issue Book to Member', 'সদস্যকে বই ইস্যু করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Select Member *', 'সদস্য নির্বাচন করুন *')}
                  </label>
                  <select
                    required
                    value={issueMemberId}
                    onChange={(e) => setIssueMemberId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {members.length === 0 ? (
                      <option value="">
                        {bi('Register a member first', 'আগে সদস্য নিবন্ধন করুন')}
                      </option>
                    ) : (
                      members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.cardNumber || m.id.slice(0, 8)} —{' '}
                          {m.student?.nameEn || m.teacher?.nameEn || m.memberType}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Select Book *', 'বই নির্বাচন করুন *')}
                  </label>
                  <select
                    required
                    value={issueBookId}
                    onChange={(e) => setIssueBookId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {books.length === 0 ? (
                      <option value="">{bi('Add a book first', 'আগে বই যোগ করুন')}</option>
                    ) : (
                      books.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.title}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Available Copy Barcode *', 'উপলব্ধ কপি বারকোড *')}
                  </label>
                  <select
                    required
                    value={issueCopyId}
                    onChange={(e) => setIssueCopyId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {availableCopies.length === 0 ? (
                      <option value="">
                        {bi(
                          'No available copies (add copies in Tab 1)',
                          'কোনো কপি নেই (ট্যাব ১-এ কপি যোগ করুন)',
                        )}
                      </option>
                    ) : (
                      availableCopies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.barcode || c.accessionNumber || c.id.slice(0, 8)}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting || !issueMemberId || !issueCopyId}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('Issue Book', 'বই ইস্যু করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Book Circulation History', 'বই ইস্যু ও ফেরতের তালিকা')}
              </h2>
              {issues.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No books issued yet.', 'এখনও কোনো বই ইস্যু করা হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Book', 'বই')}</th>
                        <th className="py-2.5 px-3">{bi('Member', 'সদস্য')}</th>
                        <th className="py-2.5 px-3">{bi('Due Date', 'ফেরতের তারিখ')}</th>
                        <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                        <th className="py-2.5 px-3 text-right">{bi('Action', 'অ্যাকশন')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {issues.map((iss) => (
                        <tr key={iss.id}>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {iss.copy?.book?.title || '-'}
                            {iss.copy?.barcode && (
                              <div className="text-[11px] font-mono text-slate-500">
                                {iss.copy.barcode}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            {iss.member?.student?.nameEn ||
                              iss.member?.teacher?.nameEn ||
                              iss.member?.cardNumber ||
                              '-'}
                          </td>
                          <td className="py-2.5 px-3">
                            {iss.dueDate ? String(iss.dueDate).split('T')[0] : '-'}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                              {iss.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right space-x-2">
                            {iss.status === 'ISSUED' && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyIssueId === iss.id}
                                  onClick={() => void handleReturnOrRenew(iss.id, 'return')}
                                  className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                >
                                  {bi('Return', 'ফেরত নিন')}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyIssueId === iss.id}
                                  onClick={() => void handleReturnOrRenew(iss.id, 'renew')}
                                  className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
                                >
                                  {bi('Renew', 'নবায়ন')}
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: FINE RULES */}
        {activeTab === 'rules' && (
          <form
            onSubmit={handleSaveFineRule}
            className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
          >
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Library Late Fine & Lost Book Rules', 'বিলম্ব জরিমানা ও হারানো বইয়ের নিয়ম')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Daily Late Fine (BDT)', 'দৈনিক বিলম্ব জরিমানা (টাকা)')}
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={dailyFineBdt}
                  onChange={(e) => setDailyFineBdt(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Grace Period (Days)', 'ছাড়ের দিন (Grace Period)')}
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={gracePeriodDays}
                  onChange={(e) => setGracePeriodDays(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Lost Book Processing Fee (BDT)', 'হারানো বইয়ের প্রসেসিং ফি (টাকা)')}
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={lostFeeBdt}
                  onChange={(e) => setLostFeeBdt(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
            >
              {bi('Save Fine Rules', 'নিয়ম সংরক্ষণ করুন')}
            </button>
          </form>
        )}
      </div>
    </Can>
  );
}
