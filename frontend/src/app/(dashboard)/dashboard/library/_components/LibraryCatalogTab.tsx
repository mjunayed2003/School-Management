'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { EditIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import {
  formatBdt,
  type CopyConditionValue,
  type CopyStatusValue,
  type LibraryBook,
  type LibraryCategory,
  type LibraryCopy,
} from './types';

interface LibraryCatalogTabProps {
  books: LibraryBook[];
  categories: LibraryCategory[];
  loading: boolean;
  submitting: boolean;
  searchQuery: string;
  selectedCategoryId: string;
  selectedLanguage: string;
  onSearchQueryChange: (val: string) => void;
  onCategoryFilterChange: (val: string) => void;
  onLanguageFilterChange: (val: string) => void;
  onApplyFilters: () => void;
  onCreateCategory: (payload: {
    name: string;
    code: string;
    description?: string;
  }) => Promise<boolean>;
  onAddBook: (payload: {
    title: string;
    titleBn?: string;
    author: string;
    categoryId: string;
    language: 'BANGLA' | 'ENGLISH' | 'ARABIC' | 'OTHER';
    priceMinorUnits: number;
    isbn?: string;
    shelfLocation?: string;
    callNumber?: string;
  }) => Promise<boolean>;
  onAddCopies: (bookId: string, count: number) => Promise<void>;
  onNotify: (type: 'success' | 'error', msg: string) => void;
  onRefresh: () => Promise<void>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function LibraryCatalogTab({
  books,
  categories,
  loading,
  submitting,
  searchQuery,
  selectedCategoryId,
  selectedLanguage,
  onSearchQueryChange,
  onCategoryFilterChange,
  onLanguageFilterChange,
  onApplyFilters,
  onCreateCategory,
  onAddBook,
  onAddCopies,
  onNotify,
  onRefresh,
  bi,
}: LibraryCatalogTabProps) {
  const [catName, setCatName] = useState('');
  const [catCode, setCatCode] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const [bookTitle, setBookTitle] = useState('');
  const [bookTitleBn, setBookTitleBn] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookCategoryId, setBookCategoryId] = useState('');
  const [bookLanguage, setBookLanguage] = useState<'BANGLA' | 'ENGLISH' | 'ARABIC' | 'OTHER'>(
    'BANGLA',
  );
  const [bookPriceBdt, setBookPriceBdt] = useState('250');
  const [bookIsbn, setBookIsbn] = useState('');
  const [bookShelf, setBookShelf] = useState('');
  const [addingCopiesFor, setAddingCopiesFor] = useState<string | null>(null);
  const [copyCounts, setCopyCounts] = useState<Record<string, string>>({});

  // Copy inspection modal state
  const [inspectBook, setInspectBook] = useState<LibraryBook | null>(null);
  const [inspectCopies, setInspectCopies] = useState<LibraryCopy[]>([]);
  const [loadingCopies, setLoadingCopies] = useState(false);
  const [updatingCopyId, setUpdatingCopyId] = useState<string | null>(null);

  const effectiveCategoryId = bookCategoryId || categories[0]?.id || '';

  const submitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim() || !catCode.trim()) return;
    const ok = await onCreateCategory({
      name: catName.trim(),
      code: catCode.trim().toUpperCase(),
      ...(catDesc.trim() ? { description: catDesc.trim() } : {}),
    });
    if (ok) {
      setCatName('');
      setCatCode('');
      setCatDesc('');
    }
  };

  const submitBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookTitle.trim() || !bookAuthor.trim() || !effectiveCategoryId) return;
    const ok = await onAddBook({
      title: bookTitle.trim(),
      ...(bookTitleBn.trim() ? { titleBn: bookTitleBn.trim() } : {}),
      author: bookAuthor.trim(),
      categoryId: effectiveCategoryId,
      language: bookLanguage,
      priceMinorUnits: Math.max(0, Math.round((Number(bookPriceBdt) || 0) * 100)),
      ...(bookIsbn.trim() ? { isbn: bookIsbn.trim() } : {}),
      ...(bookShelf.trim() ? { shelfLocation: bookShelf.trim() } : {}),
    });
    if (ok) {
      setBookTitle('');
      setBookTitleBn('');
      setBookAuthor('');
      setBookIsbn('');
      setBookShelf('');
    }
  };

  const handleQuickAddCopies = async (bookId: string) => {
    const raw = Number(copyCounts[bookId] ?? 3);
    const count = Math.min(200, Math.max(1, Number.isFinite(raw) ? raw : 1));
    setAddingCopiesFor(bookId);
    try {
      await onAddCopies(bookId, count);
    } finally {
      setAddingCopiesFor(null);
    }
  };

  const openCopyInspector = async (book: LibraryBook) => {
    setInspectBook(book);
    setLoadingCopies(true);
    try {
      const detail = await apiClient.get<LibraryBook>(`/api/v1/library/books/${book.id}`);
      setInspectCopies(detail?.copies ?? []);
    } catch (err) {
      onNotify(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load copy details.', 'কপির তথ্য লোড ব্যর্থ হয়েছে।'),
      );
      setInspectCopies([]);
    } finally {
      setLoadingCopies(false);
    }
  };

  const handleUpdateCopyStatus = async (
    copyId: string,
    status: CopyStatusValue,
    condition?: CopyConditionValue,
  ) => {
    setUpdatingCopyId(copyId);
    try {
      await apiClient.patch(`/api/v1/library/copies/${copyId}/status`, {
        status,
        ...(condition ? { condition } : {}),
      });
      setInspectCopies((prev) => prev.map((c) => (c.id === copyId ? { ...c, status } : c)));
      onNotify('success', bi('Copy status updated.', 'কপির অবস্থা আপডেট হয়েছে।'));
      await onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to update copy status.', 'কপির অবস্থা আপডেট ব্যর্থ হয়েছে।'),
      );
    } finally {
      setUpdatingCopyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['library.manage']}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Create Category */}
          <form
            onSubmit={submitCategory}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Create Book Category', 'বইয়ের বিভাগ তৈরি করুন')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi('Classify books by subject or shelf.', 'বিষয় অনুযায়ী বই শ্রেণিবদ্ধ করুন।')}
              </p>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Category Name *', 'বিভাগের নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder={bi('e.g. Science, Islamic Studies', 'যেমন: বিজ্ঞান, ইসলামিক স্টাডিজ')}
                  className={INPUT_CLASS}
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
                  className={INPUT_CLASS}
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
                  placeholder={bi('Shelf or department notes', 'শেলফ বা বিভাগ সংক্রান্ত তথ্য')}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {bi('Save Category', 'বিভাগ সংরক্ষণ করুন')}
            </button>
          </form>

          {/* Add Book */}
          <form
            onSubmit={submitBook}
            className="lg:col-span-2 bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add Book to Catalog', 'ক্যাটালগে নতুন বই যোগ করুন')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Register a book title, language, price, and shelf location.',
                  'বইয়ের শিরোনাম, ভাষা, মূল্য ও শেলফ অবস্থান সংরক্ষণ করুন।',
                )}
              </p>
            </div>
            {categories.length === 0 && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-none p-3">
                {bi(
                  'Create at least one category on the left before adding a book.',
                  'বই যোগ করার আগে বাম পাশ থেকে অন্তত একটি বিভাগ তৈরি করুন।',
                )}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Book Title (English) *', 'বইয়ের শিরোনাম (ইংরেজি) *')}
                </label>
                <input
                  type="text"
                  required
                  value={bookTitle}
                  onChange={(e) => setBookTitle(e.target.value)}
                  placeholder={bi('e.g. Physics Class 9-10', 'যেমন: Physics Class 9-10')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Book Title (Bangla)', 'বইয়ের শিরোনাম (বাংলা)')}
                </label>
                <input
                  type="text"
                  value={bookTitleBn}
                  onChange={(e) => setBookTitleBn(e.target.value)}
                  placeholder="যেমন: পদার্থবিজ্ঞান"
                  className={INPUT_CLASS}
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
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Category *', 'বিভাগ *')}
                </label>
                <select
                  required
                  value={effectiveCategoryId}
                  onChange={(e) => setBookCategoryId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {categories.length === 0 ? (
                    <option value="">{bi('Create category first', 'আগে বিভাগ তৈরি করুন')}</option>
                  ) : (
                    categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code})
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
                  className={INPUT_CLASS}
                >
                  <option value="BANGLA">Bangla</option>
                  <option value="ENGLISH">English</option>
                  <option value="ARABIC">Arabic</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Replacement Price (BDT) *', 'মূল্য (টাকা) *')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={bookPriceBdt}
                  onChange={(e) => setBookPriceBdt(e.target.value)}
                  className={INPUT_CLASS}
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
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Shelf / Rack Location (Optional)', 'শেলফ অবস্থান (ঐচ্ছিক)')}
                </label>
                <input
                  type="text"
                  value={bookShelf}
                  onChange={(e) => setBookShelf(e.target.value)}
                  placeholder="Rack A - Row 2"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting || !effectiveCategoryId}
              className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {submitting ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Add Book Title', 'বই যোগ করুন')}
            </button>
          </form>
        </div>
      </Can>

      {/* Catalog Search & Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(`Book Catalog (${books.length})`, `বইয়ের তালিকা (${books.length})`)}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onApplyFilters();
                }
              }}
              placeholder={bi('Search title, author, ISBN...', 'বই, লেখক বা ISBN খুঁজুন...')}
              className="px-3 py-1.5 rounded-none border border-slate-300 text-xs w-56 focus:outline-none focus:border-[#2E7D32]"
            />
            <select
              value={selectedCategoryId}
              onChange={(e) => onCategoryFilterChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Categories', 'সব বিভাগ')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={selectedLanguage}
              onChange={(e) => onLanguageFilterChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Languages', 'সব ভাষা')}</option>
              <option value="BANGLA">Bangla</option>
              <option value="ENGLISH">English</option>
              <option value="ARABIC">Arabic</option>
              <option value="OTHER">Other</option>
            </select>
            <button
              type="button"
              onClick={onApplyFilters}
              className="px-3 py-1.5 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold cursor-pointer"
            >
              {bi('Search', 'খুঁজুন')}
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-slate-500 py-6">{bi('Loading catalog...', 'লোড হচ্ছে...')}</p>
        ) : books.length === 0 ? (
          <p className="text-xs text-slate-500 py-6">
            {bi('No books found matching current filters.', 'কোনো বই পাওয়া যায়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Title', 'শিরোনাম')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Category', 'বিভাগ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Author', 'লেখক')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Language', 'ভাষা')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Price', 'মূল্য')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Availability', 'উপলব্ধ কপি')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">
                    {bi('Actions', 'অ্যাকশন')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {books.map((b) => {
                  const total = b.totalCopies ?? b._count?.copies ?? b.copies?.length ?? 0;
                  const avail = b.availableCopies ?? total;
                  return (
                    <tr key={b.id} className="hover:bg-[#EDF7EE]/40">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{b.title}</div>
                        {b.titleBn && <div className="text-[11px] text-slate-500">{b.titleBn}</div>}
                        {b.isbn && (
                          <div className="text-[11px] text-slate-500 font-mono">ISBN: {b.isbn}</div>
                        )}
                        {b.shelfLocation && (
                          <div className="text-[11px] text-slate-500">
                            {bi('Shelf', 'শেলফ')}: {b.shelfLocation}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{b.category?.name || '-'}</td>
                      <td className="py-2.5 px-3 text-slate-700">{b.author || '-'}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-none bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-700">
                          {b.language || '-'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-800">
                        {formatBdt(b.priceMinorUnits ?? b.price)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-none text-[11px] font-semibold border ${
                            avail > 0
                              ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {avail} / {total}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openCopyInspector(b)}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-none border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1"
                          >
                            <EditIcon className="w-3 h-3" />
                            {bi('Copies', 'কপি দেখুন')}
                          </button>
                          <Can anyPermissions={['library.manage']}>
                            <input
                              type="number"
                              min="1"
                              max="200"
                              aria-label={bi('Copy count', 'কপি সংখ্যা')}
                              value={copyCounts[b.id] ?? '3'}
                              onChange={(e) =>
                                setCopyCounts((prev) => ({ ...prev, [b.id]: e.target.value }))
                              }
                              className="w-12 px-1.5 py-1 text-[11px] rounded-none border border-slate-300 text-center"
                            />
                            <button
                              type="button"
                              disabled={addingCopiesFor === b.id}
                              onClick={() => void handleQuickAddCopies(b.id)}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white disabled:opacity-50 cursor-pointer"
                            >
                              {addingCopiesFor === b.id
                                ? bi('Adding...', 'যোগ হচ্ছে...')
                                : bi('Add Copies', 'কপি যোগ')}
                            </button>
                          </Can>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Copy Status Modal */}
      {inspectBook && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-none w-full max-w-2xl max-h-[85vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {inspectBook.title} — {bi('Physical Copies', 'ভৌত কপি তালিকা')}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {bi(
                    'Inspect copy barcodes or update damaged / maintenance status.',
                    'বারকোড দেখুন এবং নষ্ট বা মেইনটেন্যান্স অবস্থা আপডেট করুন।',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectBook(null)}
                className="p-1 rounded-none border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto">
              {loadingCopies ? (
                <p className="text-xs text-slate-500">{bi('Loading copies...', 'লোড হচ্ছে...')}</p>
              ) : inspectCopies.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi(
                    'No physical copies registered for this title yet.',
                    'এই বইয়ের কোনো কপি নেই।',
                  )}
                </p>
              ) : (
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-50 border-y border-slate-200 text-slate-700">
                    <tr>
                      <th className="py-2 px-3">{bi('Barcode', 'বারকোড')}</th>
                      <th className="py-2 px-3">{bi('Condition', 'অবস্থা')}</th>
                      <th className="py-2 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                      <th className="py-2 px-3 text-right">
                        {bi('Update Status', 'স্ট্যাটাস পরিবর্তন')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inspectCopies.map((copy) => (
                      <tr key={copy.id}>
                        <td className="py-2 px-3 font-mono text-slate-800">{copy.barcode}</td>
                        <td className="py-2 px-3 text-slate-600">{copy.condition || 'GOOD'}</td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-none border border-slate-200 bg-slate-50 text-[10px] font-semibold">
                            {copy.status}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <Can anyPermissions={['library.manage']}>
                            <select
                              aria-label={`Status for ${copy.barcode}`}
                              disabled={updatingCopyId === copy.id || copy.status === 'ISSUED'}
                              value={copy.status}
                              onChange={(e) =>
                                void handleUpdateCopyStatus(
                                  copy.id,
                                  e.target.value as CopyStatusValue,
                                )
                              }
                              className="px-2 py-1 rounded-none border border-slate-300 text-xs bg-white disabled:opacity-50"
                            >
                              <option value="AVAILABLE">AVAILABLE</option>
                              <option value="RESERVED">RESERVED</option>
                              <option value="UNDER_MAINTENANCE">UNDER_MAINTENANCE</option>
                              <option value="DAMAGED">DAMAGED</option>
                              <option value="LOST">LOST</option>
                              {copy.status === 'ISSUED' && <option value="ISSUED">ISSUED</option>}
                            </select>
                          </Can>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
