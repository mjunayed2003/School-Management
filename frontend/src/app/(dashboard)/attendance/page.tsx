'use client';

import React, { useState } from 'react';
import { DataTable, type Column } from '../../../components/ui/data-table.js';
import { Button } from '../../../components/ui/button.js';

interface AttendanceRecord {
  id: string;
  studentName: string;
  rollNo: string;
  className: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE';
  date: string;
}

const SAMPLE_ATTENDANCE: AttendanceRecord[] = [
  {
    id: '1',
    studentName: 'আব্দুল্লাহ আল মামুন',
    rollNo: '০১',
    className: 'দশম শ্রেণি',
    status: 'PRESENT',
    date: '১৭ নভেম্বর ২০২৬',
  },
  {
    id: '2',
    studentName: 'ফাতেমা আক্তার',
    rollNo: '০২',
    className: 'দশম শ্রেণি',
    status: 'PRESENT',
    date: '১৭ নভেম্বর ২০২৬',
  },
  {
    id: '3',
    studentName: 'মোঃ তানভীর হাসান',
    rollNo: '০৩',
    className: 'দশম শ্রেণি',
    status: 'ABSENT',
    date: '১৭ নভেম্বর ২০২৬',
  },
  {
    id: '4',
    studentName: 'নুসরাত জাহান',
    rollNo: '০৪',
    className: 'দশম শ্রেণি',
    status: 'LATE',
    date: '১৭ নভেম্বর ২০২৬',
  },
];

export default function AttendanceDashboardPage() {
  const [data] = useState<AttendanceRecord[]>(SAMPLE_ATTENDANCE);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  const columns: Column<AttendanceRecord>[] = [
    { key: 'rollNo', header: 'রোল', sortable: true },
    { key: 'studentName', header: 'শিক্ষার্থীর নাম', sortable: true },
    { key: 'className', header: 'শ্রেণি' },
    { key: 'date', header: 'তারিখ' },
    {
      key: 'status',
      header: 'উপস্থিতির অবস্থা',
      render: (row) => {
        if (row.status === 'PRESENT') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
              উপস্থিত
            </span>
          );
        }
        if (row.status === 'ABSENT') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-rose-100 text-rose-800">
              অনুপস্থিত
            </span>
          );
        }
        return (
          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
            বিলম্বিত
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">শিক্ষার্থী উপস্থিতি</h2>
          <p className="text-xs text-slate-500 mt-0.5">আজকের শ্রেণির উপস্থিতি তালিকা ও রেকর্ড</p>
        </div>
        <Button variant="primary" size="sm">
          উপস্থিতি নিন (QR স্ক্যান)
        </Button>
      </div>

      <DataTable<AttendanceRecord>
        columns={columns}
        data={data}
        totalCount={data.length}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
      />
    </div>
  );
}
