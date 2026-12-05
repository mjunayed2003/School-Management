'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface LibraryBook {
  id: string;
  title: string;
  author?: string;
  isbn?: string;
  ddcCode?: string;
  totalCopies?: number;
  availableCopies?: number;
}

interface LibraryCategory {
  id: string;
  name: string;
}

export default function LibraryDashboardPage() {
  const { bi } = useDashboardI18n();
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [categories, setCategories] = useState<LibraryCategory[]>([]);
  const [membersCount, setMembersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [isbn, setIsbn] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bRes, cRes, mRes] = await Promise.all([
        apiClient.get<LibraryBook[] | { data?: LibraryBook[] }>('/api/v1/library/books'),
        apiClient.get<LibraryCategory[] | { data?: LibraryCategory[] }>(
          '/api/v1/library/categories',
        ),
        apiClient.get<unknown[] | { data?: unknown[]; total?: number }>('/api/v1/library/members'),
      ]);
      setBooks(Array.isArray(bRes) ? bRes : (bRes?.data ?? []));
      setCategories(Array.isArray(cRes) ? cRes : (cRes?.data ?? []));
      setMembersCount(Array.isArray(mRes) ? mRes.length : (mRes?.total ?? mRes?.data?.length ?? 0));
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load library catalog.', 'লাইব্রেরি ক্যাটালগ লোড করা যায়নি।'),
      );
    } finally {
      setLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.post('/api/v1/library/books', {
        title: title.trim(),
        author: author.trim() || 'Unknown',
        isbn: isbn.trim() || undefined,
      });
      setTitle('');
      setAuthor('');
      setIsbn('');
      setSuccess(bi('Book added to catalog.', 'বইটি ক্যাটালগে যোগ হয়েছে।'));
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to add book.', 'বই যোগ করতে ব্যর্থ হয়েছে।'),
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
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi('Library & Book Catalog', 'লাইব্রেরি ও বই ব্যবস্থাপনা')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Manage book titles, accession copies, member quotas, and circulation.',
                'বইয়ের তালিকা, কপি, সদস্য এবং বই ইস্যু-রিটার্ন পরিচালনা করুন।',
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">
              {bi('Total Book Titles', 'মোট বই')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : books.length}
            </p>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">
              {bi('Categories', 'বিভাগ')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : categories.length}
            </p>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">
              {bi('Library Members', 'লাইব্রেরি সদস্য')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : membersCount}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAddBook}
          className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Catalog New Book Title', 'নতুন বই ক্যাটালগ করুন')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={bi('Book Title', 'বইয়ের শিরোনাম')}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder={bi('Author Name', 'লেখকের নাম')}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              type="text"
              value={isbn}
              onChange={(e) => setIsbn(e.target.value)}
              placeholder={bi('ISBN (Optional)', 'আইএসবিএন (ঐচ্ছিক)')}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? bi('Adding...', 'যোগ হচ্ছে...') : bi('Add Book', 'বই যোগ করুন')}
          </button>
        </form>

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
                    <th className="py-2.5 px-3">ISBN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {books.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{b.title}</td>
                      <td className="py-2.5 px-3 text-slate-600">{b.author || '-'}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">{b.isbn || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Can>
  );
}
