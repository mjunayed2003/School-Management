'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Can } from '@/components/auth/can';
import { HijriDateToggle } from '@/components/madrasa/hijri-date-toggle';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface HostelBuilding {
  id: string;
  name: string;
  code?: string;
  genderType?: string;
  totalFloors?: number;
}

interface HostelVisitorRecord {
  id: string;
  visitorName: string;
  relation: string;
  studentId: string;
  checkInTime?: string;
  checkOutTime?: string | null;
  createdAt?: string;
}

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
  }
  return [];
}

export default function MadrasaHostelPage() {
  const { locale, bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'buildings' | 'visitors'>('buildings');
  const [buildings, setBuildings] = useState<HostelBuilding[]>([]);
  const [visitors, setVisitors] = useState<HostelVisitorRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [newBuildingName, setNewBuildingName] = useState('');
  const [newBuildingCode, setNewBuildingCode] = useState('');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [bRes, vRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/madrasa/hostel/buildings'),
        apiClient.get<unknown>('/api/v1/madrasa/hostel/visitors'),
      ]);

      if (bRes.status === 'fulfilled') {
        setBuildings(extractList<HostelBuilding>(bRes.value));
      } else {
        setBuildings([]);
      }

      if (vRes.status === 'fulfilled') {
        setVisitors(extractList<HostelVisitorRecord>(vRes.value));
      } else {
        setVisitors([]);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBuildingName.trim()) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/madrasa/hostel/buildings', {
        name: newBuildingName.trim(),
        ...(newBuildingCode.trim() ? { code: newBuildingCode.trim().toUpperCase() } : {}),
      });
      setNewBuildingName('');
      setNewBuildingCode('');
      setSuccessMessage(bi('Hostel building added successfully.', 'হোস্টেল ভবন সফলভাবে যুক্ত হয়েছে।'));
      await loadData();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to add hostel building.', 'হোস্টেল ভবন যোগ করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCheckoutVisitor = async (visitorId: string) => {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await apiClient.post(`/api/v1/madrasa/hostel/visitors/${visitorId}/checkout`, {});
      await loadData();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to check out visitor.', 'ভিজিটর চেক-আউট করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Can
      anyPermissions={['madrasa.hostel.read', 'madrasa.hostel.manage', 'academic.read']}
      fallback={
        <div className="p-6 text-rose-600">
          {bi(
            'Unauthorized access. Madrasa Hostel permission is required.',
            'অননুমোদিত অ্যাক্সেস। মাদ্রাসা হোস্টেল পারমিশন প্রয়োজন।',
          )}
        </div>
      }
    >
      <div className="space-y-6">
        <LiveApiSyncBadge endpoint="/api/v1/madrasa/hostel/buildings" label="Madrasa Hostel API" />

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
              <Link href="/dashboard/madrasa" className="hover:underline">
                {bi('Madrasa Hub', 'মাদ্রাসা হাব')}
              </Link>
              <span>/</span>
              <span>{bi('Residential Hostel', 'আবাসিক হোস্টেল')}</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi('Residential Madrasa Hostel & Boarding', 'আবাসিক মাদ্রাসা হোস্টেল ও বোর্ডিং')}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <HijriDateToggle />
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadData()}
              disabled={isLoading}
            >
              {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
            </Button>
          </div>
        </div>

        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            ⚠️ {errorMessage}
          </div>
        )}
        {successMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
            ✅ {successMessage}
          </div>
        )}

        <div className="flex gap-2 border-b border-slate-200 pb-2">
          <Button
            size="sm"
            variant={activeTab === 'buildings' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('buildings')}
          >
            {bi(`Buildings & Rooms (${buildings.length})`, `ভবন ও কক্ষ (${buildings.length})`)}
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'visitors' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('visitors')}
          >
            {bi(`Hostel Visitors (${visitors.length})`, `হোস্টেল ভিজিটর (${visitors.length})`)}
          </Button>
        </div>

        {activeTab === 'buildings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Registered Hostel Buildings', 'নিবন্ধিত হোস্টেল ভবনসমূহ')}
              </h2>
              {buildings.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  {bi('No hostel buildings configured yet.', 'এখনো কোনো হোস্টেল ভবন যোগ করা হয়নি।')}
                </p>
              ) : (
                <div className="space-y-2">
                  {buildings.map((b) => (
                    <div
                      key={b.id}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center text-xs"
                    >
                      <span className="font-bold text-slate-900">{b.name}</span>
                      <span className="font-mono text-slate-500">
                        {b.code || b.genderType || 'HOSTEL'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => void handleAddBuilding(e)}
              className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3 text-xs"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add Hostel Building', 'নতুন হোস্টেল ভবন যোগ করুন')}
              </h2>
              <Input
                label={bi('Building Name *', 'ভবনের নাম *')}
                value={newBuildingName}
                onChange={(e) => setNewBuildingName(e.target.value)}
                placeholder={bi('e.g., Darul Iqama Block A', 'যেমন: দারুল ইকামা ব্লক-এ')}
                required
              />
              <Input
                label={bi('Building Code (Optional)', 'ভবন কোড (ঐচ্ছিক)')}
                value={newBuildingCode}
                onChange={(e) => setNewBuildingCode(e.target.value)}
                placeholder="e.g. DI-A"
              />
              <Button type="submit" variant="primary" disabled={isSaving}>
                {isSaving
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Building', 'ভবন সংরক্ষণ করুন')}
              </Button>
            </form>
          </div>
        )}

        {activeTab === 'visitors' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex justify-between items-center">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Hostel Visitor Log', 'হোস্টেল ভিজিটর লগ')}
              </h2>
              <span className="text-xs font-mono text-slate-500">
                {bi(`Total ${visitors.length}`, `মোট ${visitors.length}টি`)}
              </span>
            </div>
            <div className="overflow-x-auto">
              {visitors.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-500">
                  {bi('No hostel visitors logged yet.', 'এখনো কোনো হোস্টেল ভিজিটর লগ নেই।')}
                </p>
              ) : (
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-3">{bi('Visitor Name', 'ভিজিটরের নাম')}</th>
                      <th className="px-4 py-3">{bi('Relation', 'সম্পর্ক')}</th>
                      <th className="px-4 py-3">{bi('Check-in', 'প্রবেশ')}</th>
                      <th className="px-4 py-3">{bi('Check-out', 'প্রস্থান')}</th>
                      <th className="px-4 py-3 text-right">{bi('Action', 'অ্যাকশন')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visitors.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-semibold text-slate-900">{v.visitorName}</td>
                        <td className="px-4 py-3">{v.relation}</td>
                        <td className="px-4 py-3 font-mono">
                          {v.checkInTime || v.createdAt
                            ? new Date(v.checkInTime || v.createdAt!).toLocaleString(
                                locale === 'bn' ? 'bn-BD' : 'en-US',
                                { timeZone: 'Asia/Dhaka' },
                              )
                            : '—'}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {v.checkOutTime
                            ? new Date(v.checkOutTime).toLocaleString(
                                locale === 'bn' ? 'bn-BD' : 'en-US',
                                { timeZone: 'Asia/Dhaka' },
                              )
                            : bi('Inside Hostel', 'হোস্টেলে আছেন')}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {!v.checkOutTime && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isSaving}
                              onClick={() => void handleCheckoutVisitor(v.id)}
                            >
                              {bi('Check Out', 'চেক-আউট')}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>
    </Can>
  );
}
