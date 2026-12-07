'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';

type BackendCategory =
  | 'ACADEMIC'
  | 'FACILITY'
  | 'TRANSPORT'
  | 'DISCIPLINE'
  | 'FINANCIAL'
  | 'BULLYING'
  | 'HARASSMENT'
  | 'OTHER';

type BackendType = 'COMPLAINT' | 'SUGGESTION' | 'INQUIRY';
type ComplaintStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

interface SubmitComplaintResponse {
  id: string;
  trackingCode: string;
  status: ComplaintStatus;
}

interface PublicStatusResponse {
  trackingCode: string;
  category: string;
  type: BackendType;
  status: ComplaintStatus;
  title: string;
  resolutionSummary: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

interface ComplaintListItem {
  id: string;
  trackingCode: string;
  category: string;
  type: BackendType;
  status: ComplaintStatus;
  isAnonymous: boolean;
  title: string;
  resolutionSummary: string | null;
  dueDate: string | null;
  createdAt: string;
}

interface ComplaintTrackingResult {
  code: string;
  title: string;
  category: string;
  submittedAt: string;
  status: ComplaintStatus;
  slaDeadline?: string;
  isAnonymous?: boolean;
  publicResolution?: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  ACADEMIC: 'একাডেমিক ও পাঠদান সংক্রান্ত',
  FACILITY: 'শ্রেণিকক্ষ, পানি, ওয়াশরুম ও পরিকাঠামো',
  DISCIPLINE: 'শৃঙ্খলা, হয়রানি বা বুলিং অভিযোগ',
  FINANCIAL: 'ফি ও আর্থিক হিসাব সংক্রান্ত',
  TRANSPORT: 'পরিবহন সংক্রান্ত',
  BULLYING: 'বুলিং অভিযোগ',
  HARASSMENT: 'হয়রানি অভিযোগ',
  OTHER: 'অন্যান্য / ক্যান্টিন / ছাত্রাবাস / পরামর্শ',
};

function formatDhakaDate(isoDate?: string | null): string {
  if (!isoDate) return 'নির্ধারিত নয়';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'নির্ধারিত নয়';
  return date.toLocaleDateString('bn-BD', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('ফাইল পড়া সম্ভব হয়নি।'));
      }
    };
    reader.onerror = () => reject(new Error('ফাইল পড়া সম্ভব হয়নি।'));
    reader.readAsDataURL(file);
  });
}

export default function PortalComplaintsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'SUBMIT' | 'TRACK'>('SUBMIT');

  // Form State
  const [categoryOption, setCategoryOption] = useState('ACADEMIC');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [generatedReceipt, setGeneratedReceipt] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Tracking State
  const [trackCodeInput, setTrackCodeInput] = useState('');
  const [trackResult, setTrackResult] = useState<ComplaintTrackingResult | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [isTracking, setIsTracking] = useState(false);

  // User's own non-anonymous complaints
  const [myComplaints, setMyComplaints] = useState<ComplaintListItem[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const loadMyComplaints = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const res = await apiClient.get<{ data?: ComplaintListItem[] } | ComplaintListItem[]>(
        '/api/v1/complaints?limit=20',
      );
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      setMyComplaints(list);
    } catch {
      // Non-fatal: tracking by code still works independently
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'TRACK') {
      void loadMyComplaints();
    }
  }, [activeTab, loadMyComplaints]);

  const mapCategoryAndType = (option: string): { category: BackendCategory; type: BackendType } => {
    switch (option) {
      case 'ACADEMIC':
        return { category: 'ACADEMIC', type: 'COMPLAINT' };
      case 'FACILITY':
        return { category: 'FACILITY', type: 'COMPLAINT' };
      case 'DISCIPLINE':
        return { category: 'DISCIPLINE', type: 'COMPLAINT' };
      case 'FINANCIAL':
        return { category: 'FINANCIAL', type: 'COMPLAINT' };
      case 'SUGGESTION':
        return { category: 'OTHER', type: 'SUGGESTION' };
      default:
        return { category: 'OTHER', type: 'COMPLAINT' };
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);
    setGeneratedReceipt(null);

    try {
      const { category, type } = mapCategoryAndType(categoryOption);
      const payload: {
        title: string;
        description: string;
        category: BackendCategory;
        type: BackendType;
        isAnonymous: boolean;
        attachments?: Array<{
          fileName: string;
          mimeType: string;
          base64Payload: string;
          fileSizeBytes: number;
        }>;
      } = {
        title: title.trim(),
        description: description.trim(),
        category,
        type,
        isAnonymous,
      };

      if (attachment) {
        const base64Payload = await readFileAsBase64(attachment);
        payload.attachments = [
          {
            fileName: attachment.name,
            mimeType: attachment.type || 'application/octet-stream',
            base64Payload,
            fileSizeBytes: attachment.size,
          },
        ];
      }

      const res = await apiClient.post<SubmitComplaintResponse>('/api/v1/complaints', payload);
      setGeneratedReceipt(res.trackingCode);

      // Reset form
      setTitle('');
      setDescription('');
      setAttachment(null);
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.userMessage
          : 'অভিযোগ বা পরামর্শ দাখিল করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTrackQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackResult(null);

    const code = trackCodeInput.trim().toUpperCase();
    if (!code) return;

    setIsTracking(true);
    try {
      if (user?.tenantId) {
        const statusRes = await apiClient.get<PublicStatusResponse>(
          `/api/v1/complaints/public/status/${encodeURIComponent(code)}?tenantId=${encodeURIComponent(user.tenantId)}`,
        );
        setTrackResult({
          code: statusRes.trackingCode,
          title: statusRes.title,
          category: CATEGORY_LABELS[statusRes.category] || statusRes.category,
          submittedAt: formatDhakaDate(statusRes.createdAt),
          status: statusRes.status,
          ...(statusRes.resolutionSummary ? { publicResolution: statusRes.resolutionSummary } : {}),
        });
      } else {
        const listRes = await apiClient.get<{ data?: ComplaintListItem[] } | ComplaintListItem[]>(
          `/api/v1/complaints?search=${encodeURIComponent(code)}&limit=10`,
        );
        const list = Array.isArray(listRes)
          ? listRes
          : Array.isArray(listRes?.data)
            ? listRes.data
            : [];
        const matched = list.find((item) => item.trackingCode.toUpperCase() === code);
        if (!matched) {
          setTrackError('প্রদত্ত ট্র্যাকিং কোড দিয়ে কোনো অভিযোগ বা পরামর্শ খুঁজে পাওয়া যায়নি।');
        } else {
          setTrackResult({
            code: matched.trackingCode,
            title: matched.title,
            category: CATEGORY_LABELS[matched.category] || matched.category,
            submittedAt: formatDhakaDate(matched.createdAt),
            status: matched.status,
            isAnonymous: matched.isAnonymous,
            ...(matched.dueDate ? { slaDeadline: formatDhakaDate(matched.dueDate) } : {}),
            ...(matched.resolutionSummary ? { publicResolution: matched.resolutionSummary } : {}),
          });
        }
      }
    } catch (err) {
      const message =
        err instanceof ApiClientError && err.status === 404
          ? 'প্রদত্ত ট্র্যাকিং কোড দিয়ে কোনো অভিযোগ বা পরামর্শ খুঁজে পাওয়া যায়নি।'
          : err instanceof ApiClientError
            ? err.userMessage
            : 'ট্র্যাকিং তথ্য অনুসন্ধান করা যায়নি।';
      setTrackError(message);
    } finally {
      setIsTracking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          অভিযোগ ও পরামর্শ প্রতিকার সেল
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          ক্যাম্পাসের সার্বিক পরিবেশ উন্নয়ন ও যে কোনো সমস্যার সমাধানে সম্পূর্ণ গোপনীয়তা বজায় রেখে মতামত
          জানান
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center space-x-2 rtl:space-x-reverse border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('SUBMIT')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
            activeTab === 'SUBMIT'
              ? 'bg-brand-primary text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          নতুন অভিযোগ / পরামর্শ দাখিল
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('TRACK')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
            activeTab === 'TRACK'
              ? 'bg-brand-primary text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          রসিদ কোড দিয়ে স্ট্যাটাস ট্র্যাকিং
        </button>
      </div>

      {/* Tab 1: Submit */}
      {activeTab === 'SUBMIT' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-5 max-w-2xl">
          {submitError && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl font-medium"
            >
              ✕ {submitError}
            </div>
          )}

          {generatedReceipt && (
            <div className="p-4 bg-emerald-50 border-2 border-emerald-500 rounded-xl space-y-2">
              <h2 className="text-sm font-bold text-emerald-900">
                ✓ আপনার আবেদনটি সফলভাবে দাখিল হয়েছে!
              </h2>
              <p className="text-xs text-emerald-800">
                আপনার গোপনীয় ট্র্যাকিং রসিদ কোড:{' '}
                <strong className="text-base font-mono font-bold bg-white px-2 py-0.5 rounded border border-emerald-300">
                  {generatedReceipt}
                </strong>
              </p>
              <p className="text-[11px] text-emerald-700">
                এই কোডটি সংরক্ষণ করুন। পরবর্তীতে &ldquo;রসিদ কোড দিয়ে স্ট্যাটাস ট্র্যাকিং&rdquo; ট্যাব থেকে
                অগ্রগতির অবস্থা জানতে পারবেন।
              </p>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                বিষয় বা ক্যাটাগরি *
              </label>
              <select
                value={categoryOption}
                onChange={(e) => setCategoryOption(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="ACADEMIC">একাডেমিক ও পাঠদান সংক্রান্ত</option>
                <option value="FACILITY">শ্রেণিকক্ষ, পানি, ওয়াশরুম ও পরিকাঠামো</option>
                <option value="DISCIPLINE">শৃঙ্খলা, হয়রানি বা বুলিং অভিযোগ</option>
                <option value="FINANCIAL">ফি ও আর্থিক হিসাব সংক্রান্ত</option>
                <option value="OTHER">খাবার, ক্যান্টিন বা ছাত্রাবাস</option>
                <option value="SUGGESTION">ক্যাম্পাস উন্নয়নের সাধারণ পরামর্শ</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                শিরোনাম বা সারসংক্ষেপ *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="সংক্ষেপে অভিযোগ বা পরামর্শের মূল কথা লিখুন..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                বিস্তারিত বিবরণ *
              </label>
              <textarea
                rows={5}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="ঘটনাক্রম, স্থান, সময় ও বিস্তারিত তথ্য বিশদভাবে লিখুন..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                সংযুক্ত প্রমাণক (ঐচ্ছিক, PDF/JPG/PNG)
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setAttachment(e.target.files[0]);
                  } else {
                    setAttachment(null);
                  }
                }}
                className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700"
              />
            </div>

            {/* Anonymous Toggle */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="h-4 w-4 text-brand-primary rounded"
                />
                <span className="text-xs font-bold text-slate-800">
                  সম্পূর্ণ বেনামে (Anonymous) দাখিল করতে চাই
                </span>
              </label>
              <p className="text-[11px] text-slate-500 pl-6">
                বেনামে দাখিল করলে আপনার কোনো নাম, রোল বা অ্যাকাউন্ট বিবরণ ডাটাবেজে রেকর্ড করা হবে না।
                তদন্তকারী কেবল রসিদ কোড ও আপনার জমা দেওয়া বিবরণ দেখতে পাবেন।
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-brand-primary text-white rounded-xl text-xs sm:text-sm font-semibold hover:bg-brand-primary/90 disabled:opacity-50 transition-all shadow-xs"
              >
                {isSubmitting ? 'দাখিল হচ্ছে...' : 'আবেদন দাখিল করুন'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 2: Tracking */}
      {activeTab === 'TRACK' && (
        <div className="space-y-5 max-w-2xl">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-5">
            <form onSubmit={(e) => void handleTrackQuery(e)} className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                আপনার অভিযোগের গোপন ট্র্যাকিং কোড দিন
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={trackCodeInput}
                  onChange={(e) => setTrackCodeInput(e.target.value)}
                  placeholder="CMP-XXXXXXXXXXXXXXXX"
                  className="flex-1 px-4 py-2 border border-slate-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-brand-primary"
                />
                <button
                  type="submit"
                  disabled={isTracking || !trackCodeInput.trim()}
                  className="px-5 py-2 bg-slate-900 text-white rounded-xl text-xs sm:text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  {isTracking ? 'খোঁজা হচ্ছে...' : 'অনুসন্ধান'}
                </button>
              </div>
            </form>

            {trackError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl font-medium">
                ✕ {trackError}
              </div>
            )}

            {trackResult && (
              <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="font-mono font-bold text-sm text-slate-900">
                    {trackResult.code}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      trackResult.status === 'RESOLVED' || trackResult.status === 'CLOSED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : trackResult.status === 'IN_PROGRESS'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {trackResult.status === 'RESOLVED'
                      ? 'নিষ্পত্তি হয়েছে'
                      : trackResult.status === 'CLOSED'
                        ? 'বন্ধ'
                        : trackResult.status === 'IN_PROGRESS'
                          ? 'তদন্ত প্রক্রিয়াধীন'
                          : 'অপেক্ষমাণ'}
                  </span>
                </div>

                <p className="font-bold text-slate-800">{trackResult.title}</p>

                <div className="grid grid-cols-2 gap-2 text-slate-600">
                  <p>
                    <strong>ক্যাটাগরি:</strong> {trackResult.category}
                  </p>
                  <p>
                    <strong>দাখিলের তারিখ:</strong> {trackResult.submittedAt}
                  </p>
                  {trackResult.isAnonymous !== undefined && (
                    <p>
                      <strong>ধরণ:</strong>{' '}
                      {trackResult.isAnonymous ? 'বেনামী (Anonymous)' : 'চিহ্নিত'}
                    </p>
                  )}
                  {trackResult.slaDeadline && (
                    <p>
                      <strong>SLA সময়সীমা:</strong> {trackResult.slaDeadline}
                    </p>
                  )}
                </div>

                {trackResult.publicResolution && (
                  <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-1 mt-2">
                    <span className="font-bold text-slate-800">কর্তৃপক্ষের সমাধান / সিদ্ধান্ত:</span>
                    <p className="text-slate-700 leading-relaxed">{trackResult.publicResolution}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Own submitted non-anonymous complaints */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">আপনার দাখিলকৃত আবেদনসমূহ</h2>
            {isLoadingHistory ? (
              <p className="text-xs text-slate-400">লোড হচ্ছে...</p>
            ) : myComplaints.length === 0 ? (
              <p className="text-xs text-slate-400">
                আপনার অ্যাকাউন্ট থেকে চিহ্নিত কোনো আবেদন এখনো পাওয়া যায়নি। বেনামী আবেদনের জন্য উপরের
                ট্র্যাকিং কোড ব্যবহার করুন।
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {myComplaints.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-800">{item.title}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {item.trackingCode} • {formatDhakaDate(item.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTrackCodeInput(item.trackingCode);
                        setTrackError(null);
                        setTrackResult({
                          code: item.trackingCode,
                          title: item.title,
                          category: CATEGORY_LABELS[item.category] || item.category,
                          submittedAt: formatDhakaDate(item.createdAt),
                          status: item.status,
                          isAnonymous: item.isAnonymous,
                          ...(item.dueDate ? { slaDeadline: formatDhakaDate(item.dueDate) } : {}),
                          ...(item.resolutionSummary
                            ? { publicResolution: item.resolutionSummary }
                            : {}),
                        });
                      }}
                      className="px-3 py-1 border border-slate-200 rounded-lg text-slate-700 font-semibold hover:bg-slate-50 whitespace-nowrap"
                    >
                      বিস্তারিত
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
