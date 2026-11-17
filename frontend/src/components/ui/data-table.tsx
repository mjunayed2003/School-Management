'use client';

import React from 'react';
import clsx from 'clsx';
import { Skeleton } from './skeleton.js';
import { EmptyState } from './empty-state.js';
import { toBengaliDigits } from '../../lib/i18n/formatters.js';

export interface Column<T> {
  key: string;
  header: string;
  sortable?: boolean | undefined;
  className?: string | undefined;
  render?: ((row: T, index: number) => React.ReactNode) | undefined;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  onPageChange: (newPage: number) => void;
  sortColumn?: string | undefined;
  sortOrder?: ('asc' | 'desc') | undefined;
  onSortChange?: ((column: string, order: 'asc' | 'desc') => void) | undefined;
  isLoading?: boolean | undefined;
  emptyMessage?: string | undefined;
  caption?: string | undefined;
  className?: string | undefined;
}

export function DataTable<T extends object>({
  columns,
  data,
  totalCount,
  page,
  pageSize,
  onPageChange,
  sortColumn,
  sortOrder,
  onSortChange,
  isLoading = false,
  emptyMessage = 'কোনো তথ্য পাওয়া যায়নি',
  caption = 'তথ্য তালিকা',
  className,
}: DataTableProps<T>) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const hasPrevious = page > 1;
  const hasNext = page < totalPages;

  const handleHeaderClick = (column: Column<T>) => {
    if (!column.sortable || !onSortChange) return;
    const isCurrent = sortColumn === column.key;
    const nextOrder = isCurrent && sortOrder === 'asc' ? 'desc' : 'asc';
    onSortChange(column.key, nextOrder);
  };

  const startRecord = (page - 1) * pageSize + 1;
  const endRecord = Math.min(page * pageSize, totalCount);

  return (
    <div className={clsx('w-full space-y-3', className)}>
      <div className="overflow-x-auto border border-slate-200 rounded-xl shadow-sm bg-white">
        <table className="w-full text-left text-sm text-slate-600">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700 uppercase tracking-wider">
            <tr>
              {columns.map((column) => {
                const isSorted = sortColumn === column.key;
                const ariaSort = isSorted
                  ? sortOrder === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : undefined;

                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={ariaSort}
                    onClick={() => handleHeaderClick(column)}
                    className={clsx(
                      'px-5 py-3.5',
                      column.sortable &&
                        'cursor-pointer select-none hover:bg-slate-100/80 transition-colors',
                      column.className,
                    )}
                  >
                    <div className="inline-flex items-center space-x-1.5 rtl:space-x-reverse">
                      <span>{column.header}</span>
                      {column.sortable && (
                        <span className="text-slate-400">
                          {isSorted ? (
                            sortOrder === 'asc' ? (
                              '▲'
                            ) : (
                              '▼'
                            )
                          ) : (
                            <span className="opacity-30">▲▼</span>
                          )}
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              // Loading skeletons
              Array.from({ length: Math.min(pageSize, 5) }).map((_, rIdx) => (
                <tr key={`skeleton-row-${rIdx}`}>
                  {columns.map((col) => (
                    <td key={`skeleton-col-${col.key}`} className="px-5 py-4">
                      <Skeleton variant="text" height={16} />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              // Empty State
              <tr>
                <td colSpan={columns.length} className="px-5 py-10">
                  <EmptyState title={emptyMessage} />
                </td>
              </tr>
            ) : (
              // Real data rows
              data.map((row, rIdx) => {
                const record = row as Record<string, unknown>;
                const rowKey = typeof record.id === 'string' ? record.id : `data-row-${rIdx}`;
                return (
                  <tr key={rowKey} className="hover:bg-slate-50/70 transition-colors">
                    {columns.map((col) => (
                      <td key={`cell-${col.key}`} className={clsx('px-5 py-3.5', col.className)}>
                        {col.render
                          ? col.render(row, rIdx)
                          : ((record[col.key] as React.ReactNode) ?? '—')}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-1 py-1 text-xs text-slate-500">
        <div>
          {totalCount > 0 ? (
            <span>
              প্রদর্শন হচ্ছে {toBengaliDigits(startRecord)} - {toBengaliDigits(endRecord)}, সর্বমোট{' '}
              {toBengaliDigits(totalCount)} টির মধ্যে
            </span>
          ) : (
            <span>কোনো রেকর্ড নেই</span>
          )}
        </div>

        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <button
            type="button"
            disabled={!hasPrevious || isLoading}
            onClick={() => onPageChange(page - 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium text-slate-700"
          >
            পূর্ববর্তী
          </button>
          <span className="px-2 font-medium text-slate-700">
            পৃষ্ঠা {toBengaliDigits(page)} / {toBengaliDigits(totalPages)}
          </span>
          <button
            type="button"
            disabled={!hasNext || isLoading}
            onClick={() => onPageChange(page + 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium text-slate-700"
          >
            পরবর্তী
          </button>
        </div>
      </div>
    </div>
  );
}
