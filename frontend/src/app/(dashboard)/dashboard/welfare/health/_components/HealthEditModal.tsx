'use client';

import React, { useState } from 'react';
import { LockIcon, XIcon } from '@/components/ui/icons';
import {
  BLOOD_GROUP_OPTIONS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type BiHelper,
  type FullHealthRecordForm,
} from './types';

interface Props {
  initialRecord: FullHealthRecordForm;
  submitting: boolean;
  onClose: () => void;
  onSave: (form: FullHealthRecordForm) => Promise<void>;
  bi: BiHelper;
}

export function HealthEditModal({ initialRecord, submitting, onClose, onSave, bi }: Props) {
  const [form, setForm] = useState<FullHealthRecordForm>(initialRecord);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(form);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={bi(
        `Edit Health Record: ${form.studentName}`,
        `স্বাস্থ্য রেকর্ড সম্পাদন: ${form.studentName}`,
      )}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-none p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {bi(
                `Edit Health Record: ${form.studentName}`,
                `স্বাস্থ্য রেকর্ড সম্পাদন: ${form.studentName}`,
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Clinical fields are encrypted with AES-256-GCM before storage.',
                'সকল ক্লিনিক্যাল তথ্য ডাটাবেজে AES-256-GCM দ্বারা এনক্রিপ্ট থাকে।',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="health-blood-group"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {bi('Blood Group', 'রক্তের গ্রুপ')}
              </label>
              <select
                id="health-blood-group"
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                className={INPUT_CLASS}
              >
                <option value="">{bi('-- Select Blood Group --', '-- নির্বাচন করুন --')}</option>
                {BLOOD_GROUP_OPTIONS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="health-contact-name"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {bi('Emergency Contact Name', 'জরুরি যোগাযোগের নাম')}
              </label>
              <input
                id="health-contact-name"
                type="text"
                maxLength={150}
                value={form.emergencyContactName}
                onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="health-contact-phone"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {bi('Emergency Phone Number', 'জরুরি ফোন নম্বর')}
              </label>
              <input
                id="health-contact-phone"
                type="text"
                maxLength={50}
                placeholder="017XXXXXXXX"
                value={form.emergencyContactPhone}
                onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="health-contact-relation"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {bi('Relationship', 'সম্পর্ক')}
              </label>
              <input
                id="health-contact-relation"
                type="text"
                maxLength={50}
                placeholder={bi('Father / Mother / Guardian', 'পিতা / মাতা / অভিভাবক')}
                value={form.emergencyContactRelation}
                onChange={(e) => setForm({ ...form, emergencyContactRelation: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="health-allergies"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Allergy Information (Encrypted)', 'এলার্জি সংক্রান্ত তথ্য (এনক্রিপ্টেড)')}
            </label>
            <textarea
              id="health-allergies"
              rows={2}
              maxLength={1000}
              value={form.allergies}
              onChange={(e) => setForm({ ...form, allergies: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="health-chronic"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Chronic Conditions (Encrypted)', 'দীর্ঘমেয়াদী রোগসমূহ (এনক্রিপ্টেড)')}
            </label>
            <textarea
              id="health-chronic"
              rows={2}
              maxLength={1000}
              value={form.chronicConditions}
              onChange={(e) => setForm({ ...form, chronicConditions: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="health-medications"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Regular or Required Medications', 'নিয়মিত বা প্রয়োজনীয় ওষুধ')}
            </label>
            <textarea
              id="health-medications"
              rows={2}
              maxLength={1000}
              value={form.medications}
              onChange={(e) => setForm({ ...form, medications: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="health-vaccinations"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Vaccination Records (Encrypted)', 'টিকাদান রেকর্ড (এনক্রিপ্টেড)')}
            </label>
            <textarea
              id="health-vaccinations"
              rows={2}
              maxLength={2000}
              value={form.vaccinationRecords}
              onChange={(e) => setForm({ ...form, vaccinationRecords: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="health-disabilities"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Disabilities / Special Needs', 'বিশেষ চাহিদা / প্রতিবন্ধকতা')}
            </label>
            <textarea
              id="health-disabilities"
              rows={2}
              maxLength={1000}
              value={form.disabilitiesSpecialNeeds}
              onChange={(e) => setForm({ ...form, disabilitiesSpecialNeeds: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="health-doctor"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Primary Physician & Clinic', 'প্রাথমিক চিকিৎসক ও ক্লিনিক')}
            </label>
            <input
              id="health-doctor"
              type="text"
              maxLength={1000}
              value={form.doctorInfo}
              onChange={(e) => setForm({ ...form, doctorInfo: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
              {bi('Cancel', 'বাতিল')}
            </button>
            <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
              <LockIcon className="w-3.5 h-3.5" />
              {submitting
                ? bi('Encrypting & Saving...', 'এনক্রিপ্ট ও সংরক্ষণ হচ্ছে...')
                : bi('Encrypt & Save', 'এনক্রিপ্ট ও সংরক্ষণ করুন')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
