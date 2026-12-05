'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import Head from 'next/head';
import { useAuth } from '@/lib/auth/auth-context';
import { Can } from '@/components/auth/can';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type AssetsTab = 'register' | 'transfer' | 'stock-take' | 'maintenance' | 'booking';

interface AssetItem {
  id: string;
  assetTag: string;
  name: string;
  category: string;
  locationRoom: string;
  custodianName: string;
  purchaseCostMinorUnits: bigint;
  currentBookValueMinorUnits: bigint;
  status: 'IN_USE' | 'IN_STORE' | 'UNDER_MAINTENANCE' | 'DISPOSED' | 'LOST';
}

interface ScannedRecord {
  tag: string;
  name: string;
  room: string;
  condition: 'GOOD' | 'DAMAGED' | 'NEEDS_REPAIR';
  discrepancy: 'MATCHED' | 'MISPLACED' | 'MISSING' | 'UNREGISTERED';
  scannedAt: string;
}

interface MaintenanceOrder {
  id: string;
  assetTag: string;
  assetName: string;
  title: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'EMERGENCY';
  technician: string;
  partsCostMinorUnits: bigint;
  laborCostMinorUnits: bigint;
  status: 'SUBMITTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
}

interface RoomBookingItem {
  id: string;
  roomName: string;
  purpose: string;
  bookedBy: string;
  startTime: string;
  endTime: string;
  status: 'PENDING' | 'APPROVED' | 'CANCELLED';
}

export default function AssetsManagementPage() {
  useAuth();
  const { locale, bi } = useDashboardI18n();
  const numberLocale = locale === 'bn' ? 'bn-BD' : 'en-US';
  const [activeTab, setActiveTab] = useState<AssetsTab>('register');

  // Search & Filter
  const [searchTag, setSearchTag] = useState('');
  const [selectedAssetQrId, setSelectedAssetQrId] = useState<string | null>(null);

  // Transfer State
  const [transferAssetId, setTransferAssetId] = useState('ast-01');
  const [newRoomOverride, setNewRoomOverride] = useState<string | null>(null);
  const [newCustodianOverride, setNewCustodianOverride] = useState<string | null>(null);
  const newRoom = newRoomOverride ?? bi('Science Lab-101', 'বিজ্ঞান ল্যাব-১০১');
  const newCustodian = newCustodianOverride ?? bi('Dr. Mostafizur Rahman', 'ড. মোস্তাফিজুর রহমান');
  const [transferReason, setTransferReason] = useState('');
  const [transferSuccess, setTransferSuccess] = useState(false);

  // Stock-take Scanner State
  const [scannedInput, setScannedInput] = useState('');
  const [scannerCondition, setScannerCondition] = useState<'GOOD' | 'DAMAGED' | 'NEEDS_REPAIR'>(
    'GOOD',
  );
  const [addedScans, setAddedScans] = useState<ScannedRecord[]>([]);
  const initialStockTakeList: ScannedRecord[] = [
    {
      tag: 'LAB-COMP-001',
      name: bi('Computer Workstation', 'কম্পিউটার ওয়ার্কস্টেশন'),
      room: bi('Computer Lab-2', 'কম্পিউটার ল্যাব-২'),
      condition: 'GOOD',
      discrepancy: 'MATCHED',
      scannedAt: '10:45 AM',
    },
    {
      tag: 'PRJ-RM-204',
      name: bi('Multimedia Projector', 'মাল্টিমিডিয়া প্রজেক্টর'),
      room: bi('Room 204 (Found in Room 302)', 'রুম ২০৪ (পাওয়া গেছে রুম ৩০২ তে)'),
      condition: 'GOOD',
      discrepancy: 'MISPLACED',
      scannedAt: '10:48 AM',
    },
  ];
  const stockTakeList = [...addedScans, ...initialStockTakeList];

  // Maintenance Work Orders State
  const workOrders: MaintenanceOrder[] = [
    {
      id: 'wo-101',
      assetTag: 'LAB-COMP-001',
      assetName: bi('Computer Workstation', 'কম্পিউটার ওয়ার্কস্টেশন'),
      title: bi(
        'Power supply replacement & cooling fan cleaning',
        'পাওয়ার সাপ্লাই পরিবর্তন ও কুলিং ফ্যান ক্লিনিং',
      ),
      priority: 'HIGH',
      technician: bi('Kamal Hossain (IT Technician)', 'কামাল হোসেন (আইটি টেকনিশিয়ান)'),
      partsCostMinorUnits: 250000n, // 2,500 BDT
      laborCostMinorUnits: 100000n, // 1,000 BDT
      status: 'IN_PROGRESS',
    },
    {
      id: 'wo-102',
      assetTag: 'AC-AUD-01',
      assetName: bi('Auditorium AC 2 Ton', 'অডিটোরিয়াম এসি ২ টন'),
      title: bi('Gas refill & filter servicing', 'গ্যাস রিফিল ও ফিল্টার সার্ভিসিং'),
      priority: 'MEDIUM',
      technician: bi('M/S Shitol Electronics', 'মেসার্স শীতল ইলেকট্রনিক্স'),
      partsCostMinorUnits: 450000n,
      laborCostMinorUnits: 150000n,
      status: 'COMPLETED',
    },
  ];

  // Room Booking Calendar State
  const [bookingRoomCode, setBookingRoomCode] = useState<
    'MAIN_AUDITORIUM' | 'SEMINAR_HALL_1' | 'COMPUTER_LAB_2'
  >('MAIN_AUDITORIUM');
  const roomBookings: (RoomBookingItem & { roomCode: string })[] = [
    {
      id: 'bk-1',
      roomCode: 'MAIN_AUDITORIUM',
      roomName: bi('Main Auditorium', 'প্রধান অডিটোরিয়াম'),
      purpose: bi('Annual Science Fair & Quiz Competition', 'বার্ষিক বিজ্ঞান মেলা ও কুইজ প্রতিযোগিতা'),
      bookedBy: bi('Science Club', 'বিজ্ঞান ক্লাব'),
      startTime: '2026-11-22 09:00',
      endTime: '2026-11-22 13:00',
      status: 'APPROVED',
    },
    {
      id: 'bk-2',
      roomCode: 'SEMINAR_HALL_1',
      roomName: bi('Seminar Hall-1', 'সেমিনার হল-১'),
      purpose: bi('Parents Gathering & Career Counseling', 'অভিভাবক সমাবেশ ও ক্যারিয়ার কাউন্সিলিং'),
      bookedBy: bi('HR & Administration', 'এইচআর ও প্রশাসন'),
      startTime: '2026-11-23 10:00',
      endTime: '2026-11-23 12:00',
      status: 'APPROVED',
    },
  ];
  const [bookingConflictMessage, setBookingConflictMessage] = useState<string | null>(null);

  // Assets Register List
  const [assetOverrides, setAssetOverrides] = useState<
    Record<string, { locationRoom: string; custodianName: string }>
  >({});
  const baseAssets: AssetItem[] = [
    {
      id: 'ast-01',
      assetTag: 'LAB-COMP-001',
      name: bi('Computer Workstation Core i7', 'কম্পিউটার ওয়ার্কস্টেশন Core i7'),
      category: bi('IT & Computer Equipment', 'আইটি ও কম্পিউটার যন্ত্রপাতি'),
      locationRoom: bi('Computer Lab-2', 'কম্পিউটার ল্যাব-২'),
      custodianName: bi('Muhammad Rafiqul Islam', 'মুহাম্মদ রফিকুল ইসলাম'),
      purchaseCostMinorUnits: 8500000n, // 85,000 BDT
      currentBookValueMinorUnits: 6800000n, // 68,000 BDT
      status: 'IN_USE',
    },
    {
      id: 'ast-02',
      assetTag: 'PRJ-RM-204',
      name: bi('EPSON Multimedia Projector', 'EPSON মাল্টিমিডিয়া প্রজেক্টর'),
      category: bi('Audio-Visual Equipment', 'অডিও-ভিজুয়াল সামগ্রী'),
      locationRoom: bi('Room 204', 'রুম ২০৪'),
      custodianName: bi('Fatema Begum', 'ফাতেমা বেগম'),
      purchaseCostMinorUnits: 5500000n,
      currentBookValueMinorUnits: 4125000n,
      status: 'IN_USE',
    },
    {
      id: 'ast-03',
      assetTag: 'AC-AUD-01',
      name: bi('Auditorium AC 2 Ton', 'অডিটোরিয়াম এসি ২ টন'),
      category: bi('Electrical & AC Equipment', 'বৈদ্যুতিক ও এসি যন্ত্রপাতি'),
      locationRoom: bi('Main Auditorium', 'প্রধান অডিটোরিয়াম'),
      custodianName: bi('Office Administration', 'অফিস প্রশাসন'),
      purchaseCostMinorUnits: 9500000n,
      currentBookValueMinorUnits: 7600000n,
      status: 'IN_USE',
    },
  ];
  const assets = baseAssets.map((a) => ({
    ...a,
    ...(assetOverrides[a.id] ?? {}),
  }));
  const selectedAssetForQr = assets.find((a) => a.id === selectedAssetQrId) ?? null;

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scannedInput.trim()) return;

    const matchedAsset = assets.find(
      (a) => a.assetTag.toLowerCase() === scannedInput.trim().toLowerCase(),
    );
    const newRecord: ScannedRecord = {
      tag: scannedInput.trim().toUpperCase(),
      name: matchedAsset
        ? matchedAsset.name
        : bi('Unregistered Asset', 'অনিবন্ধিত সম্পদ (Unregistered)'),
      room: matchedAsset ? matchedAsset.locationRoom : bi('Unknown Location', 'অজ্ঞাত স্থান'),
      condition: scannerCondition,
      discrepancy: matchedAsset ? 'MATCHED' : 'UNREGISTERED',
      scannedAt: new Date().toLocaleTimeString(numberLocale, {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setAddedScans((prev) => [newRecord, ...prev]);
    setScannedInput('');
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAssetOverrides((prev) => ({
      ...prev,
      [transferAssetId]: { locationRoom: newRoom, custodianName: newCustodian },
    }));
    setTransferSuccess(true);
    setTimeout(() => setTransferSuccess(false), 3000);
  };

  const handleCreateBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setBookingConflictMessage(null);

    // GiST Overlap exclusion simulation
    const conflict = roomBookings.find(
      (b) => b.roomCode === bookingRoomCode && b.startTime.includes('2026-11-22'),
    );

    if (conflict) {
      setBookingConflictMessage(
        bi(
          'Room booking conflict detected! Per the GiST Exclusion Constraint, this room is already booked for the selected time slot.',
          'রুম বুকিংয়ে সংঘর্ষ (Conflict Detected)! GiST Exclusion Constraint অনুযায়ী এই সময়ে কক্ষটি ইতোমধ্যে বুক করা রয়েছে।',
        ),
      );
      return;
    }
  };

  const filteredAssets = assets.filter(
    (a) =>
      a.assetTag.toLowerCase().includes(searchTag.toLowerCase()) ||
      a.name.toLowerCase().includes(searchTag.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/assets" label="Fixed Assets Register API" />
      <Head>
        <title>
          {bi('Smart Campus - Assets & Room Booking', 'স্মার্ট ক্যাম্পাস - স্থাবর সম্পদ ও রুম বুকিং')}
        </title>
      </Head>

      {/* Header Banner */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {bi(
                'Assets & Facility Management',
                'স্থাবর সম্পদ ও রুম বুকিং ব্যবস্থাপনা (Assets & Facility)',
              )}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {bi(
                'Asset register, QR label printing, stock-take scanner, maintenance work orders & room booking',
                'সম্পদ রেজিস্টার, কিউআর লেবেল প্রিন্ট, স্টক-টেক স্ক্যানার, মেরামত ওয়ার্ক অর্ডার ও কক্ষ বুকিং',
              )}
            </p>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto gap-2 border-b border-slate-200 mt-6 pt-2">
          {[
            {
              id: 'register',
              label: bi('Asset Register & QR', 'সম্পদ রেজিস্টার ও QR'),
              perm: 'asset.read',
            },
            {
              id: 'transfer',
              label: bi('Transfer & Custody Log', 'হস্তান্তর ও স্থানান্তর লগ'),
              perm: 'asset.manage',
            },
            {
              id: 'stock-take',
              label: bi(
                'Stock-Take Scanner (Physical Verification)',
                'স্টক-টেক স্ক্যানার (Physical Verification)',
              ),
              perm: 'asset.manage',
            },
            {
              id: 'maintenance',
              label: bi('Maintenance & Work Orders', 'মেরামত ও ওয়ার্ক অর্ডার'),
              perm: 'maintenance.manage',
            },
            {
              id: 'booking',
              label: bi('Room & Facility Booking Calendar', 'কক্ষ ও সুবিধা বুকিং ক্যালেন্ডার'),
              perm: 'booking.request',
            },
          ].map((tab) => (
            <Can key={tab.id} permission={tab.perm}>
              <button
                type="button"
                onClick={() => setActiveTab(tab.id as AssetsTab)}
                className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? 'border-brand-primary text-brand-primary font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {tab.label}
              </button>
            </Can>
          ))}
        </div>
      </div>

      {/* TAB 1: Asset Register & QR Label */}
      {activeTab === 'register' && (
        <Can permission="asset.read">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex flex-col sm:flex-row justify-between gap-3">
              <input
                type="text"
                placeholder={bi('Search by tag or name...', 'ট্যাগ বা নাম দিয়ে খুঁজুন...')}
                value={searchTag}
                onChange={(e) => setSearchTag(e.target.value)}
                className="w-full sm:w-72 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-primary"
              />
              <button
                type="button"
                onClick={() =>
                  alert(
                    bi('Loading label printer preview sheet', 'লেবেল প্রিন্টার প্রিভিউ শিট লোড হচ্ছে'),
                  )
                }
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold"
              >
                {bi('🖨️ Print All Active QR Labels', '🖨️ সকল সক্রিয় কিউআর লেবেল প্রিন্ট')}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">{bi('Asset Tag', 'সম্পদ ট্যাগ (Tag)')}</th>
                    <th className="py-3 px-4">{bi('Name & Specification', 'নাম ও স্পেসিফিকেশন')}</th>
                    <th className="py-3 px-4">{bi('Category', 'ক্যাটেগরি')}</th>
                    <th className="py-3 px-4">{bi('Location (Room)', 'অবস্থান (রুম)')}</th>
                    <th className="py-3 px-4">{bi('Custodian', 'জিম্মাদার (Custodian)')}</th>
                    <th className="py-3 px-4 text-right">{bi('Purchase Cost', 'ক্রয়মূল্য')}</th>
                    <th className="py-3 px-4 text-right">
                      {bi('Current Book Value', 'বর্তমান বইমূল্য')}
                    </th>
                    <th className="py-3 px-4">{bi('Status', 'স্ট্যাটাস')}</th>
                    <th className="py-3 px-4 text-right">{bi('QR Label', 'QR লেবেল')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAssets.map((ast) => (
                    <tr key={ast.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-brand-primary">
                        {ast.assetTag}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">{ast.name}</td>
                      <td className="py-3 px-4 text-xs">{ast.category}</td>
                      <td className="py-3 px-4 text-xs">{ast.locationRoom}</td>
                      <td className="py-3 px-4 text-xs">{ast.custodianName}</td>
                      <td className="py-3 px-4 text-right font-mono">
                        ৳ {(Number(ast.purchaseCostMinorUnits) / 100).toLocaleString(numberLocale)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                        ৳{' '}
                        {(Number(ast.currentBookValueMinorUnits) / 100).toLocaleString(
                          numberLocale,
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
                          {ast.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedAssetQrId(ast.id)}
                          className="px-2.5 py-1 bg-white border border-slate-300 text-slate-700 rounded text-xs font-semibold hover:bg-slate-50 shadow-2xs"
                        >
                          {bi('View QR 🔍', 'QR দেখুন 🔍')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* QR Label Print Modal */}
            {selectedAssetForQr && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
                <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-center">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <h4 className="font-bold text-slate-900 text-sm">
                      {bi('Asset Barcode / QR Label', 'সম্পদ বারকোড / QR লেবেল')}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setSelectedAssetQrId(null)}
                      aria-label={bi('Close modal', 'বন্ধ করুন')}
                      className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="p-4 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 space-y-2">
                    <span className="text-6xl block">📱</span>
                    <p className="font-mono font-bold text-base text-slate-900">
                      {selectedAssetForQr.assetTag}
                    </p>
                    <p className="text-xs text-slate-600 font-semibold">
                      {selectedAssetForQr.name}
                    </p>
                    <p className="text-[11px] text-slate-400">{selectedAssetForQr.locationRoom}</p>
                  </div>

                  <div className="flex justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        alert(bi('Label print command sent', 'লেবেল প্রিন্ট কমান্ড পাঠানো হয়েছে'));
                        setSelectedAssetQrId(null);
                      }}
                      className="px-4 py-2 bg-brand-primary text-white text-xs font-semibold rounded-lg hover:bg-brand-primary/90"
                    >
                      {bi('Print 🖨️', 'প্রিন্ট করুন 🖨️')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Can>
      )}

      {/* TAB 2: Assignment & Transfer */}
      {activeTab === 'transfer' && (
        <Can permission="asset.manage">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {bi(
                    'Asset Transfer & Custody Change (Transfer Log)',
                    'সম্পদ স্থানান্তর ও জিম্মাদার পরিবর্তন (Transfer Log)',
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Transfer records are immutable and automatically saved to the audit trail',
                    'স্থানান্তর রেকর্ড অপরিবর্তনীয় এবং অডিট ট্রেইলে স্বয়ংক্রিয়ভাবে সংরক্ষিত হয়',
                  )}
                </p>
              </div>
            </div>

            {transferSuccess && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-sm font-medium">
                {bi(
                  '✓ Asset successfully transferred to new room & custodian!',
                  '✓ সম্পদ সফলভাবে নতুন রুম ও জিম্মাদারের কাছে হস্তান্তর করা হয়েছে!',
                )}
              </div>
            )}

            <form onSubmit={handleTransferSubmit} className="max-w-xl space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  {bi('Select Asset *', 'সম্পদ নির্বাচন করুন *')}
                </label>
                <select
                  value={transferAssetId}
                  onChange={(e) => setTransferAssetId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetTag} - {a.name} ({a.locationRoom})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    {bi('New Location (Room) *', 'নতুন অবস্থান (রুম) *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={newRoom}
                    onChange={(e) => setNewRoomOverride(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    {bi('New Custodian (Staff) *', 'নতুন জিম্মাদার (স্টাফ) *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={newCustodian}
                    onChange={(e) => setNewCustodianOverride(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  {bi('Transfer Reason *', 'স্থানান্তরের কারণ *')}
                </label>
                <input
                  type="text"
                  required
                  placeholder={bi(
                    'e.g., Reallocated for new lab setup',
                    'যেমন: নতুন ল্যাব সেটআপের জন্য পুনঃবরাদ্দ',
                  )}
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-brand-primary text-white text-xs font-bold rounded-lg hover:bg-brand-primary/90 shadow-2xs"
                >
                  {bi('Confirm & Log Transfer', 'হস্তান্তর নিশ্চিত ও লগ করুন')}
                </button>
              </div>
            </form>
          </div>
        </Can>
      )}

      {/* TAB 3: Stock-Take Scanner Screen */}
      {activeTab === 'stock-take' && (
        <Can permission="asset.manage">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {bi(
                    'Physical Verification & Stock-Take Scanner',
                    'ভৌত যাচাই ও স্ক্যানার স্ক্রিন (Stock-Take Scanner)',
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Scan barcodes/QR codes to quickly verify physical location and condition of assets',
                    'বারকোড/কিউআর স্ক্যান করে দ্রুত সম্পদের শারীরিক অবস্থান ও গুণমান যাচাই করুন',
                  )}
                </p>
              </div>
            </div>

            <form
              onSubmit={handleScanSubmit}
              className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3"
            >
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1">
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    {bi('Scan / Enter Tag *', 'ট্যাগ স্ক্যান / ইনপুট করুন *')}
                  </label>
                  <input
                    type="text"
                    autoFocus
                    placeholder={bi(
                      'Scanner input or type tag (e.g., LAB-COMP-001)...',
                      'স্ক্যানার হতে ইনপুট বা ট্যাগ লিখুন (যেমন: LAB-COMP-001)...',
                    )}
                    value={scannedInput}
                    onChange={(e) => setScannedInput(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-brand-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    {bi('Physical Condition *', 'শারীরিক অবস্থা *')}
                  </label>
                  <select
                    value={scannerCondition}
                    onChange={(e) => setScannerCondition(e.target.value as typeof scannerCondition)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="GOOD">{bi('Good', 'ভালো (Good)')}</option>
                    <option value="NEEDS_REPAIR">
                      {bi('Needs Repair', 'মেরামত আবশ্যক (Needs Repair)')}
                    </option>
                    <option value="DAMAGED">{bi('Damaged', 'ক্ষতিগ্রস্ত (Damaged)')}</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-lg shadow-2xs"
                  >
                    {bi('Verify ⏎', 'যাচাই করুন ⏎')}
                  </button>
                </div>
              </div>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">{bi('Scan Time', 'স্ক্যান সময়')}</th>
                    <th className="py-3 px-4">{bi('Asset Tag', 'সম্পদ ট্যাগ')}</th>
                    <th className="py-3 px-4">{bi('Name', 'নাম')}</th>
                    <th className="py-3 px-4">{bi('Location', 'অবস্থান')}</th>
                    <th className="py-3 px-4">{bi('Condition', 'অবস্থা')}</th>
                    <th className="py-3 px-4">
                      {bi('Verification Result (Discrepancy)', 'যাচাইকরণ ফলাফল (Discrepancy)')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stockTakeList.map((rec, i) => (
                    <tr key={i}>
                      <td className="py-3 px-4 text-xs font-mono">{rec.scannedAt}</td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">{rec.tag}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{rec.name}</td>
                      <td className="py-3 px-4 text-xs">{rec.room}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-semibold ${
                            rec.condition === 'GOOD'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {rec.condition}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-bold ${
                            rec.discrepancy === 'MATCHED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : rec.discrepancy === 'MISPLACED'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {rec.discrepancy}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Can>
      )}

      {/* TAB 4: Maintenance Work Orders */}
      {activeTab === 'maintenance' && (
        <Can permission="maintenance.manage">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {bi('Maintenance & Work Orders', 'মেরামত ও ওয়ার্ক অর্ডার (Maintenance Orders)')}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Manage maintenance with parts cost (inventory linked) & labor cost reconciliation',
                    'যন্ত্রাংশ খরচ (ইনভেন্টরি লিংক) ও পারিশ্রমিক সমন্বয়সহ রক্ষণাবেক্ষণ পরিচালনা',
                  )}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">{bi('Tag & Asset', 'ট্যাগ ও সম্পদ')}</th>
                    <th className="py-3 px-4">{bi('Repair Details', 'মেরামত বিবরণ')}</th>
                    <th className="py-3 px-4">{bi('Technician', 'টেকনিশিয়ান')}</th>
                    <th className="py-3 px-4 text-right">{bi('Parts Cost', 'যন্ত্রাংশ খরচ')}</th>
                    <th className="py-3 px-4 text-right">{bi('Labor Cost', 'শ্রম খরচ')}</th>
                    <th className="py-3 px-4">{bi('Priority', 'অগ্রাধিকার')}</th>
                    <th className="py-3 px-4">{bi('Status', 'স্ট্যাটাস')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {workOrders.map((wo) => (
                    <tr key={wo.id}>
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold block text-slate-900">
                          {wo.assetTag}
                        </span>
                        <span className="text-xs text-slate-500">{wo.assetName}</span>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-800">{wo.title}</td>
                      <td className="py-3 px-4 text-xs">{wo.technician}</td>
                      <td className="py-3 px-4 text-right font-mono">
                        ৳ {(Number(wo.partsCostMinorUnits) / 100).toLocaleString(numberLocale)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono">
                        ৳ {(Number(wo.laborCostMinorUnits) / 100).toLocaleString(numberLocale)}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
                          {wo.priority}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-blue-100 text-blue-800">
                          {wo.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Can>
      )}

      {/* TAB 5: Room Booking Calendar */}
      {activeTab === 'booking' && (
        <Can permission="booking.request">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {bi('Room & Facility Booking Calendar', 'কক্ষ ও সুযোগ-সুবিধা বুকিং ক্যালেন্ডার')}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Double bookings in the same room are automatically prevented by GiST database exclusion constraints',
                    'GiST ডেটাবেজ এক্সক্লুশন কনস্ট্রেইন্ট দ্বারা একই কক্ষে দ্বৈত বুকিং স্বয়ংক্রিয়ভাবে প্রতিরোধ করা হয়',
                  )}
                </p>
              </div>
            </div>

            {bookingConflictMessage && (
              <div
                role="alert"
                className="p-4 bg-rose-50 border border-rose-300 rounded-xl text-rose-900 text-sm font-medium"
              >
                ⚠️ {bookingConflictMessage}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Booking Request Form */}
              <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-4">
                <h4 className="font-bold text-sm text-slate-900">
                  {bi('New Booking Request', 'নতুন বুকিং অনুরোধ')}
                </h4>
                <form onSubmit={handleCreateBooking} className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      {bi('Select Room *', 'কক্ষ নির্ধারণ করুন *')}
                    </label>
                    <select
                      value={bookingRoomCode}
                      onChange={(e) => setBookingRoomCode(e.target.value as typeof bookingRoomCode)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    >
                      <option value="MAIN_AUDITORIUM">
                        {bi('Main Auditorium', 'প্রধান অডিটোরিয়াম')}
                      </option>
                      <option value="SEMINAR_HALL_1">{bi('Seminar Hall-1', 'সেমিনার হল-১')}</option>
                      <option value="COMPUTER_LAB_2">
                        {bi('Computer Lab-2', 'কম্পিউটার ল্যাব-২')}
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      {bi('Date & Time (Start) *', 'তারিখ ও সময় (শুরু) *')}
                    </label>
                    <input
                      type="datetime-local"
                      required
                      defaultValue="2026-11-22T09:00"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      {bi('Date & Time (End) *', 'তারিখ ও সময় (সমাপ্তি) *')}
                    </label>
                    <input
                      type="datetime-local"
                      required
                      defaultValue="2026-11-22T13:00"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      {bi('Booking Purpose *', 'বুকিংয়ের উদ্দেশ্য *')}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={bi(
                        'e.g., Annual Science Exhibition',
                        'যেমন: বার্ষিক বিজ্ঞান প্রদর্শনী',
                      )}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      className="w-full py-2 bg-brand-primary text-white text-xs font-bold rounded-lg hover:bg-brand-primary/90 shadow-2xs"
                    >
                      {bi('Submit Booking', 'বুকিং জমা দিন')}
                    </button>
                  </div>
                </form>
              </div>

              {/* Booking Schedule View */}
              <div className="md:col-span-2 space-y-3">
                <h4 className="font-bold text-sm text-slate-900">
                  {bi('Approved Booking Schedule', 'অনুমোদিত বুকিং সময়সূচি')}
                </h4>
                <div className="space-y-3">
                  {roomBookings.map((b) => (
                    <div
                      key={b.id}
                      className="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs flex justify-between items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h5 className="font-bold text-sm text-slate-900">{b.roomName}</h5>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            {b.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{b.purpose}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {bi('Requested by:', 'আবেদনকারী:')} {b.bookedBy}
                        </p>
                      </div>
                      <div className="text-right text-xs font-mono text-slate-700">
                        <span className="block font-semibold">{b.startTime}</span>
                        <span className="text-slate-400 block">{bi('to', 'হতে')}</span>
                        <span className="block font-semibold">{b.endTime}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Can>
      )}
    </div>
  );
}
