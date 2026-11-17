'use client';

import React, { useState } from 'react';
import { DataTable, type Column } from '../../../components/ui/data-table.js';
import { Button } from '../../../components/ui/button.js';
import { formatBDT } from '../../../lib/i18n/formatters.js';

interface InvoiceRow {
  id: string;
  invoiceNo: string;
  studentName: string;
  amountMinorUnits: number;
  dueDate: string;
  status: 'PAID' | 'UNPAID' | 'PARTIALLY_PAID';
}

const SAMPLE_INVOICES: InvoiceRow[] = [
  {
    id: 'inv-1',
    invoiceNo: 'INV-2026-001',
    studentName: 'আব্দুল্লাহ আল মামুন',
    amountMinorUnits: 250000,
    dueDate: '২৫ নভেম্বর ২০২৬',
    status: 'PAID',
  },
  {
    id: 'inv-2',
    invoiceNo: 'INV-2026-002',
    studentName: 'ফাতেমা আক্তার',
    amountMinorUnits: 250000,
    dueDate: '২৫ নভেম্বর ২০২৬',
    status: 'UNPAID',
  },
  {
    id: 'inv-3',
    invoiceNo: 'INV-2026-003',
    studentName: 'মোঃ তানভীর হাসান',
    amountMinorUnits: 150000,
    dueDate: '২৫ নভেম্বর ২০২৬',
    status: 'PARTIALLY_PAID',
  },
];

export default function FinanceDashboardPage() {
  const [data] = useState<InvoiceRow[]>(SAMPLE_INVOICES);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  const columns: Column<InvoiceRow>[] = [
    { key: 'invoiceNo', header: 'ইনভয়েস নং', sortable: true },
    { key: 'studentName', header: 'শিক্ষার্থী', sortable: true },
    {
      key: 'amountMinorUnits',
      header: 'টাকার পরিমাণ',
      render: (row) => formatBDT(row.amountMinorUnits),
    },
    { key: 'dueDate', header: 'পরিশোধের শেষ তারিখ' },
    {
      key: 'status',
      header: 'অবস্থা',
      render: (row) => {
        if (row.status === 'PAID') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
              পরিশোধিত
            </span>
          );
        }
        if (row.status === 'UNPAID') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-rose-100 text-rose-800">
              অপরিশোধিত
            </span>
          );
        }
        return (
          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
            আংশিক
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">ফি ও ইনভয়েস তালিকা</h2>
          <p className="text-xs text-slate-500 mt-0.5">শিক্ষার্থীদের ফি সংগ্রহ ও লেনদেন পর্যবেক্ষণ</p>
        </div>
        <Button variant="primary" size="sm">
          + নতুন ইনভয়েস তৈরি
        </Button>
      </div>

      <DataTable<InvoiceRow>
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
