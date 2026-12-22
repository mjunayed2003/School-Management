'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Textarea } from '@/components/ui/textarea';
import { apiClient } from '@/lib/api-client';
import { getTenantBaseDomain } from '@/lib/host-config';
import { formatDhakaDateTime, type PlatformApplication } from './types';

interface ApproveApplicationModalProps {
  application: PlatformApplication;
  isOpen: boolean;
  onClose: () => void;
  onApproved: (name: string) => Promise<void>;
  onError: (msg: string) => void;
}

export function ApproveApplicationModal({
  application,
  isOpen,
  onClose,
  onApproved,
  onError,
}: ApproveApplicationModalProps) {
  const [approveSubdomain, setApproveSubdomain] = useState('');
  const [approveNote, setApproveNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const suggested = application.nameEn
        ? application.nameEn
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 30)
        : `school-${application.id.slice(0, 6)}`;
      setApproveSubdomain(suggested);
      setApproveNote('');
    }
  }, [application.id, application.nameEn, isOpen]);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await apiClient.patch(`/api/v1/platform/applications/${application.id}/status`, {
        status: 'APPROVED',
        subdomain: approveSubdomain.trim() || undefined,
        note: approveNote.trim() || 'Approved by Platform Super Admin',
      });
      await onApproved(application.nameBn || application.nameEn);
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { userMessage?: string; message?: string })?.userMessage ||
        (err as { message?: string })?.message ||
        'অনুমোদন প্রক্রিয়া ব্যর্থ হয়েছে।';
      onError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !isSubmitting && onClose()}
      title={`আবেদন অনুমোদন ও প্রতিষ্ঠান সক্রিয়করণ - ${application.nameBn || application.nameEn}`}
    >
      <div className="space-y-4 text-xs">
        <p className="text-slate-600 leading-relaxed font-medium">
          আবেদনটি অনুমোদন করার সাথে সাথে প্রতিষ্ঠানটির জন্য একটি স্বাধীন টেন্যান্ট ও ট্রায়াল স্পেস
          স্বয়ংক্রিয়ভাবে তৈরি হবে। মূল পরিচালকের কাছে আমন্ত্রণ ইমেইল প্রেরিত হবে।
        </p>

        <div className="space-y-3">
          <div>
            <label className="block text-slate-700 font-bold mb-1">
              প্রতিষ্ঠানের প্রস্তাবিত সাবডোমেইন
            </label>
            <div className="flex items-center">
              <Input
                value={approveSubdomain}
                onChange={(e) => setApproveSubdomain(e.target.value)}
                className="font-mono"
                placeholder="subdomain"
              />
              <span className="ml-2 font-mono text-slate-500">.{getTenantBaseDomain()}</span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5">
              কেবলমাত্র ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন অনুমোদিত।
            </p>
          </div>

          <div>
            <label className="block text-slate-700 font-bold mb-1">অভ্যন্তরীণ নোট (ঐচ্ছিক)</label>
            <Textarea
              value={approveNote}
              onChange={(e) => setApproveNote(e.target.value)}
              placeholder="অনুমোদনের বিষয়ে কোনো বিশেষ নির্দেশনা থাকলে লিখুন..."
              rows={2}
            />
          </div>
        </div>

        <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-xl border-slate-200 text-slate-700 font-semibold"
          >
            বাতিল
          </Button>
          <Button
            type="button"
            disabled={isSubmitting}
            onClick={handleSubmit}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
          >
            {isSubmitting ? 'টেন্যান্ট তৈরি হচ্ছে...' : 'অনুমোদন ও টেন্যান্ট তৈরি করুন'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

interface RejectApplicationModalProps {
  application: PlatformApplication;
  isOpen: boolean;
  onClose: () => void;
  onRejected: (name: string) => Promise<void>;
}

export function RejectApplicationModal({
  application,
  isOpen,
  onClose,
  onRejected,
}: RejectApplicationModalProps) {
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRejectReason('');
      setRejectError(null);
    }
  }, [application.id, isOpen]);

  const handleSubmit = async () => {
    if (!rejectReason.trim() || rejectReason.trim().length < 3) {
      setRejectError('অনুগ্রহ করে অন্তত ৩ অক্ষরের একটি স্পষ্ট কারণ উল্লেখ করুন।');
      return;
    }
    setIsSubmitting(true);
    try {
      await apiClient.patch(`/api/v1/platform/applications/${application.id}/status`, {
        status: 'REJECTED',
        rejectionReason: rejectReason.trim(),
      });
      await onRejected(application.nameBn || application.nameEn);
      onClose();
    } catch (err: unknown) {
      setRejectError(
        (err as { userMessage?: string; message?: string })?.userMessage ||
          (err as { message?: string })?.message ||
          'আবেদন বাতিল প্রক্রিয়া ব্যর্থ হয়েছে।',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !isSubmitting && onClose()}
      title={`আবেদন বাতিল - ${application.nameBn || application.nameEn}`}
    >
      <div className="space-y-4 text-xs">
        <p className="text-slate-600 leading-relaxed font-medium">
          আবেদনটি বাতিল করার কারণ উল্লেখ করুন। এই কারণটি অভ্যন্তরীণ অডিট লগে সংরক্ষিত থাকবে।
        </p>

        {rejectError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-semibold">
            {rejectError}
          </div>
        )}

        <div>
          <label className="block text-slate-700 font-bold mb-1">বাতিলের কারণ (বাধ্যতামূলক)</label>
          <Textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="যেমন: প্রয়োজনীয় কাগজপত্র অসম্পূর্ণ অথবা যোগাযোগে সাড়া পাওয়া যায়নি..."
            rows={3}
          />
        </div>

        <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-xl border-slate-200 text-slate-700 font-semibold"
          >
            বাতিল
          </Button>
          <Button
            type="button"
            disabled={isSubmitting}
            onClick={handleSubmit}
            className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
          >
            {isSubmitting ? 'বাতিল করা হচ্ছে...' : 'আবেদন বাতিল নিশ্চিত করুন'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

interface ApplicationDetailsModalProps {
  application: PlatformApplication;
  isOpen: boolean;
  onClose: () => void;
  onNotice: (type: 'success' | 'error', message: string) => void;
}

export function ApplicationDetailsModal({
  application,
  isOpen,
  onClose,
  onNotice,
}: ApplicationDetailsModalProps) {
  const [detailedApp, setDetailedApp] = useState<PlatformApplication>(application);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [newNoteContent, setNewNoteContent] = useState('');
  const [isAddingNote, setIsAddingNote] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setDetailedApp(application);
    setNewNoteContent('');
    setIsLoadingDetails(true);

    apiClient
      .get<PlatformApplication>(`/api/v1/platform/applications/${application.id}`, {
        bypassCache: true,
      })
      .then((full) => {
        if (active && full) {
          setDetailedApp(full);
        }
      })
      .catch(() => {
        // Keep base app info on transient error
      })
      .finally(() => {
        if (active) setIsLoadingDetails(false);
      });

    return () => {
      active = false;
    };
  }, [application, isOpen]);

  const handleAddNote = async () => {
    if (!newNoteContent.trim()) return;
    setIsAddingNote(true);
    try {
      await apiClient.post(`/api/v1/platform/applications/${detailedApp.id}/notes`, {
        content: newNoteContent.trim(),
      });
      setNewNoteContent('');
      const full = await apiClient.get<PlatformApplication>(
        `/api/v1/platform/applications/${detailedApp.id}`,
        { bypassCache: true },
      );
      if (full) {
        setDetailedApp(full);
      }
      onNotice('success', 'নোট সফলভাবে সংরক্ষণ করা হয়েছে।');
    } catch (err: unknown) {
      onNotice(
        'error',
        (err as { userMessage?: string; message?: string })?.userMessage ||
          'নোট সংরক্ষণে সমস্যা হয়েছে।',
      );
    } finally {
      setIsAddingNote(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`আবেদনের বিস্তারিত ও যোগাযোগ - ${detailedApp.nameBn || detailedApp.nameEn}`}
    >
      <div className="space-y-4 text-xs">
        {isLoadingDetails ? (
          <div className="p-8 text-center">
            <p className="text-slate-500 font-medium">এনক্রিপ্টেড যোগাযোগ তথ্য ডিক্রিপ্ট করা হচ্ছে...</p>
          </div>
        ) : (
          <>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
              <h5 className="font-bold text-slate-900 border-b border-slate-200/70 pb-1.5">
                যোগাযোগ ও প্রতিষ্ঠান তথ্য
              </h5>
              <div className="grid grid-cols-2 gap-2 text-slate-700">
                <div>
                  <span className="text-slate-500 block text-[11px]">যোগাযোগকারী:</span>
                  <span className="font-bold">
                    {detailedApp.contactName} ({detailedApp.contactRole})
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">ফোন নম্বর:</span>
                  <span className="font-bold font-mono text-blue-700">
                    {detailedApp.contactPhone || 'ডিক্রিপশন সমর্থিত'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">ইমেইল:</span>
                  <span className="font-bold font-mono text-blue-700">
                    {detailedApp.contactEmail || 'ডিক্রিপশন সমর্থিত'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">আবেদনের সময়:</span>
                  <span className="font-mono">{formatDhakaDateTime(detailedApp.createdAt)}</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h5 className="font-bold text-slate-900">
                অভ্যন্তরীণ নোটসমূহ ({detailedApp.notes?.length || 0})
              </h5>
              {detailedApp.notes && detailedApp.notes.length > 0 ? (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {detailedApp.notes.map((note) => (
                    <div key={note.id} className="p-3 bg-white rounded-xl border border-slate-200">
                      <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                        <span className="font-bold text-slate-700">{note.authorName}</span>
                        <span>{formatDhakaDateTime(note.createdAt, true)}</span>
                      </div>
                      <p className="text-slate-800">{note.content}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 italic">এখনও কোনো নোট যোগ করা হয়নি।</p>
              )}

              <div className="pt-2 flex gap-2">
                <Input
                  placeholder="নতুন নোট লিখুন..."
                  value={newNoteContent}
                  onChange={(e) => setNewNoteContent(e.target.value)}
                  className="text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={isAddingNote || !newNoteContent.trim()}
                  onClick={handleAddNote}
                  className="text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {isAddingNote ? 'যোগ হচ্ছে...' : 'নোট যোগ করুন'}
                </Button>
              </div>
            </div>
          </>
        )}

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="rounded-xl border-slate-200 text-slate-700 font-semibold"
          >
            বন্ধ করুন
          </Button>
        </div>
      </div>
    </Modal>
  );
}
