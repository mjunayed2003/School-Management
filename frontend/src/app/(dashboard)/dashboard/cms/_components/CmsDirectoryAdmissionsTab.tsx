'use client';

import React, { useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  DANGER_BTN_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type CmsAdmissionInfo,
  type CmsStaffProfileItem,
} from './types';

interface CmsDirectoryAdmissionsTabProps {
  staffProfiles: CmsStaffProfileItem[];
  admissionInfo: CmsAdmissionInfo | null;
  submitting: boolean;
  onCreateStaffProfile: (payload: {
    name: string;
    nameBn?: string;
    designation: string;
    designationBn?: string;
    department?: string;
    bio?: string;
    isPublic: boolean;
  }) => Promise<boolean>;
  onUpdateStaffProfile: (
    id: string,
    payload: {
      name: string;
      nameBn?: string;
      designation: string;
      designationBn?: string;
      department?: string;
      bio?: string;
      isPublic: boolean;
    },
  ) => Promise<boolean>;
  onDeleteStaffProfile: (id: string) => Promise<void>;
  onSaveAdmissionInfo: (payload: {
    academicSession: string;
    headline: string;
    headlineBn?: string;
    guidelines: string;
    eligibilityCriteria: string;
    feeStructureOverview?: string;
    applyUrl: string;
    isAdmissionOpen: boolean;
  }) => Promise<boolean>;
  bi: (en: string, bn: string) => string;
}

export function CmsDirectoryAdmissionsTab({
  staffProfiles,
  admissionInfo,
  submitting,
  onCreateStaffProfile,
  onUpdateStaffProfile,
  onDeleteStaffProfile,
  onSaveAdmissionInfo,
  bi,
}: CmsDirectoryAdmissionsTabProps) {
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [stName, setStName] = useState('');
  const [stNameBn, setStNameBn] = useState('');
  const [stDesignation, setStDesignation] = useState('');
  const [stDesignationBn, setStDesignationBn] = useState('');
  const [stDepartment, setStDepartment] = useState('');
  const [stBio, setStBio] = useState('');
  const [stIsPublic, setStIsPublic] = useState(true);

  const [admSession, setAdmSession] = useState(admissionInfo?.academicSession || '');
  const [admHeadline, setAdmHeadline] = useState(admissionInfo?.headline || '');
  const [admHeadlineBn, setAdmHeadlineBn] = useState(admissionInfo?.headlineBn || '');
  const [admGuidelines, setAdmGuidelines] = useState(admissionInfo?.guidelines || '');
  const [admEligibility, setAdmEligibility] = useState(admissionInfo?.eligibilityCriteria || '');
  const [admFeeOverview, setAdmFeeOverview] = useState(admissionInfo?.feeStructureOverview || '');
  const [admApplyUrl, setAdmApplyUrl] = useState(admissionInfo?.applyUrl || '/admissions');
  const [admIsOpen, setAdmIsOpen] = useState(admissionInfo?.isAdmissionOpen ?? true);

  useEffect(() => {
    if (!admissionInfo) return;
    setAdmSession(admissionInfo.academicSession || '');
    setAdmHeadline(admissionInfo.headline || '');
    setAdmHeadlineBn(admissionInfo.headlineBn || '');
    setAdmGuidelines(admissionInfo.guidelines || '');
    setAdmEligibility(admissionInfo.eligibilityCriteria || '');
    setAdmFeeOverview(admissionInfo.feeStructureOverview || '');
    setAdmApplyUrl(admissionInfo.applyUrl || '/admissions');
    setAdmIsOpen(admissionInfo.isAdmissionOpen ?? true);
  }, [admissionInfo]);

  const resetStaffForm = () => {
    setEditingStaffId(null);
    setStName('');
    setStNameBn('');
    setStDesignation('');
    setStDesignationBn('');
    setStDepartment('');
    setStBio('');
    setStIsPublic(true);
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stName.trim() || !stDesignation.trim()) return;
    const payload = {
      name: stName.trim(),
      ...(stNameBn.trim() ? { nameBn: stNameBn.trim() } : {}),
      designation: stDesignation.trim(),
      ...(stDesignationBn.trim() ? { designationBn: stDesignationBn.trim() } : {}),
      ...(stDepartment.trim() ? { department: stDepartment.trim() } : {}),
      ...(stBio.trim() ? { bio: stBio.trim() } : {}),
      isPublic: stIsPublic,
    };
    const ok = editingStaffId
      ? await onUpdateStaffProfile(editingStaffId, payload)
      : await onCreateStaffProfile(payload);
    if (ok) resetStaffForm();
  };

  const handleAdmissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !admSession.trim() ||
      !admHeadline.trim() ||
      !admGuidelines.trim() ||
      !admEligibility.trim()
    ) {
      return;
    }
    await onSaveAdmissionInfo({
      academicSession: admSession.trim(),
      headline: admHeadline.trim(),
      ...(admHeadlineBn.trim() ? { headlineBn: admHeadlineBn.trim() } : {}),
      guidelines: admGuidelines.trim(),
      eligibilityCriteria: admEligibility.trim(),
      ...(admFeeOverview.trim() ? { feeStructureOverview: admFeeOverview.trim() } : {}),
      applyUrl: admApplyUrl.trim() || '/admissions',
      isAdmissionOpen: admIsOpen,
    });
  };

  return (
    <div className="space-y-6">
      {/* Staff Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Can anyPermissions={['cms.edit', 'cms.manage']}>
          <form
            onSubmit={(e) => void handleStaffSubmit(e)}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {editingStaffId
                  ? bi('Edit Public Staff Profile', 'স্টাফ প্রোফাইল সম্পাদনা')
                  : bi('Add Public Staff Profile', 'পাবলিক স্টাফ প্রোফাইল যোগ করুন')}
              </h2>
              {editingStaffId && (
                <button type="button" onClick={resetStaffForm} className={OUTLINE_BTN_CLASS}>
                  {bi('Cancel', 'বাতিল')}
                </button>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Full Name *', 'পূর্ণ নাম *')}
              </label>
              <input
                type="text"
                required
                value={stName}
                onChange={(e) => setStName(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Name (Bangla)', 'নাম (বাংলা)')}
              </label>
              <input
                type="text"
                value={stNameBn}
                onChange={(e) => setStNameBn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Designation *', 'পদবি *')}
                </label>
                <input
                  type="text"
                  required
                  value={stDesignation}
                  onChange={(e) => setStDesignation(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Department', 'বিভাগ')}
                </label>
                <input
                  type="text"
                  value={stDepartment}
                  onChange={(e) => setStDepartment(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Short Bio (Public only)', 'সংক্ষিপ্ত পরিচিতি')}
              </label>
              <textarea
                rows={2}
                value={stBio}
                onChange={(e) => setStBio(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={stIsPublic}
                onChange={(e) => setStIsPublic(e.target.checked)}
                className="accent-[#2E7D32]"
              />
              <span>{bi('Show on public website directory', 'পাবলিক ওয়েবসাইটে দেখান')}</span>
            </label>

            <button type="submit" disabled={submitting} className={`w-full ${PRIMARY_BTN_CLASS}`}>
              {editingStaffId
                ? bi('Update Profile', 'আপডেট করুন')
                : bi('Save Profile', 'সংরক্ষণ করুন')}
            </button>
          </form>
        </Can>

        <div className="lg:col-span-2 bg-white p-5 rounded-none border border-slate-200 space-y-3">
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">
              {bi(
                `Public Staff Directory (${staffProfiles.length})`,
                `পাবলিক স্টাফ ডিরেক্টরি (${staffProfiles.length})`,
              )}
            </h2>
            <p className="text-[11px] text-slate-500">
              {bi(
                'Zero private phone, NID, or salary data is exposed publicly.',
                'ব্যক্তিগত ফোন, এনআইডি বা বেতনের তথ্য কখনো পাবলিক হয় না।',
              )}
            </p>
          </div>

          {staffProfiles.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200">
              {bi('No staff profiles added to CMS yet.', 'এখনও কোনো স্টাফ প্রোফাইল যোগ হয়নি।')}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {staffProfiles.map((s) => (
                <div
                  key={s.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {s.name}
                      {s.nameBn ? ` (${s.nameBn})` : ''}
                    </p>
                    <p className="text-xs text-slate-500">
                      {s.designation}
                      {s.department ? ` • ${s.department}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 border text-[10px] font-semibold rounded-none ${
                        s.isPublic
                          ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                          : 'bg-slate-100 text-slate-500 border-slate-300'
                      }`}
                    >
                      {s.isPublic ? bi('PUBLIC', 'পাবলিক') : bi('HIDDEN', 'লুকানো')}
                    </span>
                    <Can anyPermissions={['cms.edit', 'cms.manage']}>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStaffId(s.id);
                          setStName(s.name);
                          setStNameBn(s.nameBn || '');
                          setStDesignation(s.designation);
                          setStDesignationBn(s.designationBn || '');
                          setStDepartment(s.department || '');
                          setStBio(s.bio || '');
                          setStIsPublic(s.isPublic);
                        }}
                        className="px-2.5 py-1 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                      >
                        {bi('Edit', 'সম্পাদনা')}
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void onDeleteStaffProfile(s.id)}
                        className={DANGER_BTN_CLASS}
                      >
                        {bi('Delete', 'মুছুন')}
                      </button>
                    </Can>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Admission Info */}
      <Can anyPermissions={['cms.edit', 'cms.manage']}>
        <form
          onSubmit={(e) => void handleAdmissionSubmit(e)}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Public Admission Information', 'পাবলিক ভর্তি তথ্য ও নির্দেশিকা')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Academic Session *', 'শিক্ষাবর্ষ *')}
              </label>
              <input
                type="text"
                required
                value={admSession}
                onChange={(e) => setAdmSession(e.target.value)}
                placeholder="2026"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Admission Headline *', 'ভর্তি শিরোনাম *')}
              </label>
              <input
                type="text"
                required
                value={admHeadline}
                onChange={(e) => setAdmHeadline(e.target.value)}
                placeholder="Admissions Open 2026"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Headline (Bangla)', 'ভর্তি শিরোনাম (বাংলা)')}
              </label>
              <input
                type="text"
                value={admHeadlineBn}
                onChange={(e) => setAdmHeadlineBn(e.target.value)}
                placeholder="ভর্তি চলছে ২০২৬"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Apply URL', 'আবেদন লিংক')}
              </label>
              <input
                type="text"
                value={admApplyUrl}
                onChange={(e) => setAdmApplyUrl(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Admission Guidelines *', 'ভর্তি নির্দেশিকা *')}
              </label>
              <textarea
                rows={3}
                required
                value={admGuidelines}
                onChange={(e) => setAdmGuidelines(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Eligibility Criteria *', 'যোগ্যতা ও শর্তাবলি *')}
              </label>
              <textarea
                rows={3}
                required
                value={admEligibility}
                onChange={(e) => setAdmEligibility(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Fee Overview (Optional)', 'ফি সংক্রান্ত তথ্য (ঐচ্ছিক)')}
              </label>
              <input
                type="text"
                value={admFeeOverview}
                onChange={(e) => setAdmFeeOverview(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={admIsOpen}
                onChange={(e) => setAdmIsOpen(e.target.checked)}
                className="accent-[#2E7D32]"
              />
              <span>{bi('Admissions Currently Open', 'ভর্তি আবেদন চলমান')}</span>
            </label>
          </div>

          <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
            {bi('Save Admission Info', 'ভর্তি তথ্য সংরক্ষণ করুন')}
          </button>
        </form>
      </Can>
    </div>
  );
}
