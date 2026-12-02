'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface ChildWithConsent {
  id: string;
  name: string;
  roll: number;
  hasConsent: boolean;
  consentDate?: string;
}

export interface UploadAlbumData {
  title: string;
  caption?: string;
  mediaDate: string;
  taggedStudentIds: string[];
  file: File | null;
}

export interface KgAlbumUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: UploadAlbumData) => Promise<void> | void;
  students?: ChildWithConsent[];
}

export function KgAlbumUploadModal({
  isOpen,
  onClose,
  onSubmit,
  students,
}: KgAlbumUploadModalProps) {
  const { bi } = useDashboardI18n();

  const resolvedStudents: ChildWithConsent[] = students ?? [
    {
      id: 'stu-1',
      name: bi('Afrin Jahan Mehjabin', 'আফরিন জাহান মেহজাবিন'),
      roll: 1,
      hasConsent: true,
      consentDate: '2025-01-10',
    },
    {
      id: 'stu-2',
      name: bi('Tahmid Hasan Arham', 'তাহমিদ হাসান আরহাম'),
      roll: 2,
      hasConsent: false,
    }, // NO CONSENT -> BLOCKED
    {
      id: 'stu-3',
      name: bi('Sumaiya Akter', 'সুমাইয়া আক্তার'),
      roll: 3,
      hasConsent: true,
      consentDate: '2025-01-12',
    },
    {
      id: 'stu-4',
      name: bi('Junaid Islam Siam', 'জুনাইদ ইসলাম সিয়াম'),
      roll: 4,
      hasConsent: false,
    }, // NO CONSENT -> BLOCKED
  ];

  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [mediaDate, setMediaDate] = useState(new Date().toISOString().split('T')[0] ?? '');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }

    // Security validation: file size limit 25MB
    const MAX_SIZE_BYTES = 25 * 1024 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      setFileError(
        bi(
          'File size must be within 25 MB.',
          'ফাইলের আকার সর্বোচ্চ ২৫ মেগাবাইটের মধ্যে হতে হবে।',
        ),
      );
      setSelectedFile(null);
      return;
    }

    // Allowed mime types
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4'];
    if (!allowedMimes.includes(file.type)) {
      setFileError(
        bi(
          'Only JPEG, PNG, WEBP images or MP4 videos can be uploaded.',
          'শুধুমাত্র JPEG, PNG, WEBP ছবি অথবা MP4 ভিডিও আপলোড করা যাবে।',
        ),
      );
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  const handleToggleStudent = (student: ChildWithConsent) => {
    // ENFORCE STRICT CONSENT BLOCK
    if (!student.hasConsent) {
      alert(
        bi(
          `Security Alert: ${student.name}'s guardian has not granted media sharing consent. Tagging this child is strictly prohibited.`,
          `নিরাপত্তা সতর্কতা: ${student.name}-এর অভিভাবক ছবি প্রকাশের সম্মতি দেননি। এই শিশুকে ট্যাগ করা সম্পূর্ণ নিষিদ্ধ।`,
        ),
      );
      return;
    }

    setSelectedStudentIds((prev) =>
      prev.includes(student.id) ? prev.filter((id) => id !== student.id) : [...prev, student.id],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!selectedFile) {
      setFileError(
        bi(
          'Please select a photo or video file.',
          'অনুগ্রহ করে একটি ছবি বা ভিডিও ফাইল নির্বাচন করুন।',
        ),
      );
      return;
    }

    if (selectedStudentIds.length === 0) {
      setSubmitError(
        bi(
          'Please tag at least one child present in the photo (with consent).',
          'অনুগ্রহ করে ছবিতে উপস্থিত অন্তত একজন শিশুকে ট্যাগ করুন (যাদের সম্মতি রয়েছে)।',
        ),
      );
      return;
    }

    // Extra sanity check: ensure no non-consented student is present
    const nonConsentedFound = selectedStudentIds.find((id) => {
      const s = resolvedStudents.find((item) => item.id === id);
      return s && !s.hasConsent;
    });

    if (nonConsentedFound) {
      setSubmitError(
        bi(
          'A student without consent was tagged. Please update the selection.',
          'অসম্মতিপ্রাপ্ত শিক্ষার্থীকে ট্যাগ করা হয়েছে। দয়া করে তালিকা সংশোধন করুন।',
        ),
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        title,
        caption,
        mediaDate,
        taggedStudentIds: selectedStudentIds,
        file: selectedFile,
      });
      onClose();
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : bi('Failed to upload album.', 'অ্যালবাম আপলোড করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={bi(
        'Class Album Media Upload & Consent Verification',
        'ক্লাস অ্যালবাম ছবি আপলোড ও সম্মতি যাচাই (Media Upload & Consent)',
      )}
      description={bi(
        'Privacy is top priority when sharing KG student photos. Tagging non-consented students is strictly prohibited.',
        'কেজি শিক্ষার্থীদের ছবি শেয়ারিংয়ে গোপনীয়তা সর্বোচ্চ অগ্রাধিকার। সম্মতিহীন শিক্ষার্থীকে ট্যাগ করা নিষিদ্ধ।',
      )}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {submitError && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-lg text-sm">
            {submitError}
          </div>
        )}

        {/* Strict Media Privacy Notice */}
        <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-lg text-xs space-y-1">
          <p className="font-bold flex items-center gap-1">
            {bi(
              '🔒 Child Privacy & Consent Enforcement Policy:',
              '🔒 শিশু মিডিয়া সুরক্ষা নীতিমালা (Child Privacy & Consent Enforcement):',
            )}
          </p>
          <ul className="list-disc list-inside space-y-0.5 text-amber-800">
            <li>
              {bi(
                'No child photo may be tagged without written or digital guardian consent.',
                'অভিভাবকের লিখিত/ডিজিটাল সম্মতি ছাড়া কোনো শিশুর ছবি সিস্টেমে ট্যাগ করা যাবে না।',
              )}
            </li>
            <li>
              {bi(
                'Children without guardian consent are marked in red and blocked from tagging.',
                'যেসব শিশুর অভিভাবক সম্মতি দেননি, তাদের লাল চিহ্নিত ও ট্যাগিং ব্লক করা হয়েছে।',
              )}
            </li>
            <li>
              {bi(
                'Guardians can only view tagged photos of their own child (via temporary signed URLs).',
                'অভিভাবক কেবলমাত্র নিজের ট্যাগকৃত সন্তানের ছবিই দেখতে পারবেন (স্বাক্ষরিত সাময়িক ইউআরএল দ্বারা)।',
              )}
            </li>
          </ul>
        </div>

        {/* Title and Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Input
              label={bi('Album Title / Event', 'অ্যালবামের শিরোনাম / ইভেন্ট')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={bi(
                'e.g., Playgroup Fruit Festival & Alphabet Fair',
                'যেমন: প্লে-গ্রুপের ফল উৎসব ও বর্ণমালার মেলা',
              )}
              required
            />
          </div>
          <div>
            <Input
              label={bi('Date', 'তারিখ')}
              type="date"
              value={mediaDate}
              onChange={(e) => setMediaDate(e.target.value)}
              required
            />
          </div>
        </div>

        {/* File selection with client security validation */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {bi('Photo or Video File (Max 25 MB)', 'ছবি বা ভিডিও ফাইল (সর্বোচ্চ ২৫ এমবি)')}
          </label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4"
            onChange={handleFileChange}
            className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 border border-slate-200 rounded-lg p-1.5"
            required
          />
          {fileError && <p className="text-rose-600 text-xs mt-1 font-medium">{fileError}</p>}
          {selectedFile && !fileError && (
            <p className="text-emerald-700 text-xs mt-1 font-medium">
              {bi('✓ Selected file:', '✓ নির্বাচিত ফাইল:')} {selectedFile.name} (
              {(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
            </p>
          )}
        </div>

        {/* Caption */}
        <div>
          <Textarea
            label={bi('Caption / Description (Optional)', 'ক্যাপশন / বিবরণ (ঐচ্ছিক)')}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={2}
            placeholder={bi(
              'Children are happily learning alphabets and fruits through colors...',
              'শিশুরা রঙের মাধ্যমে আনন্দের সাথে বর্ণমালা ও ফলের পরিচয় শিখছে...',
            )}
          />
        </div>

        {/* Tagged Children Selection with Consent Verification Indicator */}
        <div>
          <div className="flex justify-between items-center mb-1.5">
            <label className="text-xs font-bold text-slate-800">
              {bi(
                'Tag Children Present in Photo (With Consent):',
                'ছবিতে উপস্থিত শিক্ষার্থী ট্যাগ করুন (Tag Children With Consent):',
              )}
            </label>
            <span className="text-[11px] text-slate-500">
              {bi(
                `Selected: ${selectedStudentIds.length}`,
                `নির্বাচিত: ${selectedStudentIds.length} জন`,
              )}
            </span>
          </div>

          <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 bg-white">
            {resolvedStudents.map((student) => {
              const isChecked = selectedStudentIds.includes(student.id);
              return (
                <div
                  key={student.id}
                  className={`flex items-center justify-between p-2.5 transition ${
                    !student.hasConsent
                      ? 'bg-rose-50/60 opacity-80 cursor-not-allowed'
                      : isChecked
                        ? 'bg-blue-50/70'
                        : 'hover:bg-slate-50 cursor-pointer'
                  }`}
                  onClick={() => handleToggleStudent(student)}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      data-testid={`tag-student-${student.id}`}
                      checked={isChecked}
                      disabled={!student.hasConsent}
                      onChange={() => {}} // handled by parent div click
                      className={`h-4 w-4 rounded border-slate-300 ${
                        !student.hasConsent
                          ? 'opacity-40 cursor-not-allowed text-slate-400'
                          : 'text-blue-600 focus:ring-blue-500 cursor-pointer'
                      }`}
                    />
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        {bi(`Roll ${student.roll}`, `রোল ${student.roll}`)} - {student.name}
                      </p>
                      {student.hasConsent ? (
                        <p className="text-[11px] text-emerald-700 font-medium">
                          {bi(
                            `✓ Guardian consented (${student.consentDate || 'Active'})`,
                            `✓ অভিভাবক সম্মতি দিয়েছেন (${student.consentDate || 'সক্রিয়'})`,
                          )}
                        </p>
                      ) : (
                        <p
                          data-testid={`consent-blocked-${student.id}`}
                          className="text-[11px] text-rose-700 font-bold"
                        >
                          {bi(
                            '⛔ No photo sharing consent (Guardian Declined) — Tagging Prohibited',
                            '⛔ ছবি প্রকাশের সম্মতি নেই (অভিভাবক অসম্মতি) — ট্যাগিং নিষিদ্ধ',
                          )}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    {student.hasConsent ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                        {bi('Consent Active', 'সম্মতি সক্রিয়')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-rose-200 text-rose-900 border border-rose-300">
                        {bi('Tag Blocked', 'ট্যাগ ব্লকড')}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Modal Buttons */}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            {bi('Cancel', 'বাতিল')}
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            {bi('Complete Album Upload', 'অ্যালবাম আপলোড সম্পন্ন করুন')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
