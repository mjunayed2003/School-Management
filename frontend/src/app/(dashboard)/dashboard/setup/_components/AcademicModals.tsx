'use client';

import React, { useEffect, useState } from 'react';
import { ConfirmDialog } from '@/components/ui/index';
import { XIcon } from '@/components/ui/icons';
import {
  DANGER_BTN_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  getLevelDisplayName,
  type BiHelper,
  type Level,
  type SectionItem,
  type ShiftItem,
  type Subject,
  type TemplateCode,
} from './types';

interface Props {
  locale: string;
  levels: Level[];
  shifts: ShiftItem[];
  // Apply template dialog
  showApplyTemplateDialog: boolean;
  selectedTemplate: TemplateCode;
  isApplyingTemplate: boolean;
  onCancelApplyTemplate: () => void;
  onConfirmApplyTemplate: () => Promise<void>;
  // Plan upgrade request modal
  showPlanRequestModal: boolean;
  onClosePlanRequest: () => void;
  onSubmitPlanRequest: (reason: string) => Promise<void>;
  isSubmittingPlanRequest: boolean;
  // Subject add/edit/delete
  showAddSubjectModal: boolean;
  onCloseAddSubject: () => void;
  onCreateSubject: (payload: {
    nameBn: string;
    nameEn: string;
    code: string;
    levelIds: string[];
  }) => Promise<void>;
  editingSubject: {
    id: string;
    nameBn: string;
    nameEn: string;
    code: string;
    levelIds: string[];
  } | null;
  onCloseEditSubject: () => void;
  onSaveSubject: (payload: {
    id: string;
    nameBn: string;
    nameEn: string;
    code: string;
    levelIds: string[];
  }) => Promise<void>;
  deletingSubject: Subject | null;
  onCancelDeleteSubject: () => void;
  onConfirmDeleteSubject: (id: string) => Promise<void>;
  // Level add/edit
  showAddLevelModal: boolean;
  onCloseAddLevel: () => void;
  onCreateLevel: (payload: { nameBn: string; name: string; code: string }) => Promise<void>;
  editingLevel: { id: string; nameBn: string; name: string; code: string } | null;
  onCloseEditLevel: () => void;
  onSaveLevel: (payload: { id: string; nameBn: string; name: string }) => Promise<void>;
  // Section modal
  managingSectionLevel: Level | null;
  currentLevelSections: SectionItem[];
  isLoadingSections: boolean;
  onCloseSectionModal: () => void;
  onCreateSection: (payload: { name: string; capacity: number; shiftId: string }) => Promise<void>;
  onDeleteSection: (sectionId: string) => Promise<void>;
  submitting: boolean;
  bi: BiHelper;
}

export function AcademicModals({
  locale,
  levels,
  shifts,
  showApplyTemplateDialog,
  selectedTemplate,
  isApplyingTemplate,
  onCancelApplyTemplate,
  onConfirmApplyTemplate,
  showPlanRequestModal,
  onClosePlanRequest,
  onSubmitPlanRequest,
  isSubmittingPlanRequest,
  showAddSubjectModal,
  onCloseAddSubject,
  onCreateSubject,
  editingSubject,
  onCloseEditSubject,
  onSaveSubject,
  deletingSubject,
  onCancelDeleteSubject,
  onConfirmDeleteSubject,
  showAddLevelModal,
  onCloseAddLevel,
  onCreateLevel,
  editingLevel,
  onCloseEditLevel,
  onSaveLevel,
  managingSectionLevel,
  currentLevelSections,
  isLoadingSections,
  onCloseSectionModal,
  onCreateSection,
  onDeleteSection,
  submitting,
  bi,
}: Props) {
  const [planReason, setPlanReason] = useState('');

  const [newSub, setNewSub] = useState({
    nameBn: '',
    nameEn: '',
    code: '',
    levelIds: [] as string[],
  });
  const [editSub, setEditSub] = useState(editingSubject);

  const [newLvl, setNewLvl] = useState({ nameBn: '', name: '', code: '' });
  const [editLvl, setEditLvl] = useState(editingLevel);

  const [secForm, setSecForm] = useState({ name: '', capacity: 40, shiftId: '' });

  useEffect(() => {
    setEditSub(editingSubject);
  }, [editingSubject]);

  useEffect(() => {
    setEditLvl(editingLevel);
  }, [editingLevel]);

  useEffect(() => {
    if (managingSectionLevel) {
      setSecForm({ name: '', capacity: 40, shiftId: shifts[0]?.id || '' });
    }
  }, [managingSectionLevel, shifts]);

  const toggleLevelSelection = (ids: string[], levelId: string) =>
    ids.includes(levelId) ? ids.filter((id) => id !== levelId) : [...ids, levelId];

  return (
    <>
      <ConfirmDialog
        isOpen={showApplyTemplateDialog}
        title={bi('Confirm Curriculum Template Application', 'কারিকুলাম টেমপ্লেট প্রয়োগ নিশ্চিত করুন')}
        message={bi(
          `Apply the "${selectedTemplate}" curriculum template? Existing levels and subjects will be preserved while missing template entries are added.`,
          `"${selectedTemplate}" টেমপ্লেট প্রয়োগ করতে চান? বিদ্যমান শ্রেণি ও বিষয় অক্ষুণ্ণ রেখে নতুন কাঠামো যুক্ত হবে।`,
        )}
        confirmLabel={bi('Apply Template', 'প্রয়োগ করুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive={false}
        isLoading={isApplyingTemplate}
        onCancel={onCancelApplyTemplate}
        onConfirm={() => void onConfirmApplyTemplate()}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingSubject)}
        title={bi('Delete Subject', 'বিষয় মুছুন')}
        message={bi(
          `Delete subject "${deletingSubject?.nameEn || deletingSubject?.nameBn || ''}"?`,
          `আপনি কি "${deletingSubject?.nameBn || ''}" বিষয়টি মুছে ফেলতে চান?`,
        )}
        confirmLabel={bi('Delete', 'মুছুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive
        isLoading={submitting}
        onCancel={onCancelDeleteSubject}
        onConfirm={() => {
          if (deletingSubject) {
            void onConfirmDeleteSubject(deletingSubject.id);
          }
        }}
      />

      {/* Plan Upgrade Request Modal */}
      {showPlanRequestModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onSubmitPlanRequest(planReason).then(() => setPlanReason(''));
            }}
            className="w-full max-w-md bg-white border border-slate-200 rounded-none p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Request Plan Upgrade', 'প্ল্যান আপগ্রেড অনুরোধ')} ({selectedTemplate})
              </h3>
              <button
                type="button"
                onClick={onClosePlanRequest}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Reason / Campus Note', 'কারণ / মন্তব্য')}
              </label>
              <textarea
                rows={3}
                value={planReason}
                onChange={(e) => setPlanReason(e.target.value)}
                placeholder={bi(
                  'Describe the requested academic tracks or capacity...',
                  'প্রয়োজনীয় বিবরণ লিখুন...',
                )}
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClosePlanRequest} className={OUTLINE_BTN_CLASS}>
                {bi('Cancel', 'বাতিল')}
              </button>
              <button
                type="submit"
                disabled={isSubmittingPlanRequest}
                className={PRIMARY_BTN_CLASS}
              >
                {isSubmittingPlanRequest
                  ? bi('Sending...', 'পাঠানো হচ্ছে...')
                  : bi('Submit Request', 'অনুরোধ পাঠান')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Level Modal */}
      {showAddLevelModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onCreateLevel(newLvl).then(() => setNewLvl({ nameBn: '', name: '', code: '' }));
            }}
            className="w-full max-w-md bg-white border border-slate-200 rounded-none p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Add New Class / Level', 'নতুন শ্রেণি যুক্ত করুন')}
              </h3>
              <button
                type="button"
                onClick={onCloseAddLevel}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Class Name (Bangla) *', 'শ্রেণির নাম (বাংলা) *')}
                </label>
                <input
                  type="text"
                  required
                  value={newLvl.nameBn}
                  onChange={(e) => setNewLvl({ ...newLvl, nameBn: e.target.value })}
                  placeholder="যেমন: ৬ষ্ঠ শ্রেণি"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Class Name (English) *', 'শ্রেণির নাম (ইংরেজি) *')}
                </label>
                <input
                  type="text"
                  required
                  value={newLvl.name}
                  onChange={(e) => setNewLvl({ ...newLvl, name: e.target.value })}
                  placeholder="e.g. Class 6"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Level Code *', 'কোড *')}
                </label>
                <input
                  type="text"
                  required
                  value={newLvl.code}
                  onChange={(e) => setNewLvl({ ...newLvl, code: e.target.value })}
                  placeholder="CLS-06"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onCloseAddLevel} className={OUTLINE_BTN_CLASS}>
                {bi('Cancel', 'বাতিল')}
              </button>
              <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                {submitting ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Create Class', 'তৈরি করুন')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Level Modal */}
      {editLvl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onSaveLevel({ id: editLvl.id, nameBn: editLvl.nameBn, name: editLvl.name });
            }}
            className="w-full max-w-md bg-white border border-slate-200 rounded-none p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Edit Class', 'শ্রেণি সম্পাদনা')} ({editLvl.code})
              </h3>
              <button
                type="button"
                onClick={onCloseEditLevel}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Class Name (Bangla)', 'বাংলা নাম')}
                </label>
                <input
                  type="text"
                  required
                  value={editLvl.nameBn}
                  onChange={(e) => setEditLvl({ ...editLvl, nameBn: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Class Name (English)', 'ইংরেজি নাম')}
                </label>
                <input
                  type="text"
                  required
                  value={editLvl.name}
                  onChange={(e) => setEditLvl({ ...editLvl, name: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onCloseEditLevel} className={OUTLINE_BTN_CLASS}>
                {bi('Cancel', 'বাতিল')}
              </button>
              <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                {submitting ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Save', 'সংরক্ষণ')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Subject Modal */}
      {showAddSubjectModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onCreateSubject(newSub).then(() =>
                setNewSub({ nameBn: '', nameEn: '', code: '', levelIds: [] }),
              );
            }}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-none p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Add Subject', 'নতুন বিষয় যুক্ত করুন')}
              </h3>
              <button
                type="button"
                onClick={onCloseAddSubject}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Code *', 'কোড *')}
                </label>
                <input
                  type="text"
                  required
                  value={newSub.code}
                  onChange={(e) => setNewSub({ ...newSub, code: e.target.value })}
                  placeholder="CLS-06-BNG"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Name (BN) *', 'বাংলা নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={newSub.nameBn}
                  onChange={(e) => setNewSub({ ...newSub, nameBn: e.target.value })}
                  placeholder="বাংলা"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Name (EN) *', 'ইংরেজি নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={newSub.nameEn}
                  onChange={(e) => setNewSub({ ...newSub, nameEn: e.target.value })}
                  placeholder="Bangla"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-1.5">
                {bi('Assign to Classes:', 'শ্রেণি নির্বাচন করুন:')}
              </p>
              <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-2 border border-slate-200 bg-slate-50">
                {levels.map((lvl) => (
                  <label
                    key={lvl.id}
                    className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={newSub.levelIds.includes(lvl.id)}
                      onChange={() =>
                        setNewSub({
                          ...newSub,
                          levelIds: toggleLevelSelection(newSub.levelIds, lvl.id),
                        })
                      }
                      className="accent-[#2E7D32]"
                    />
                    {getLevelDisplayName(lvl, locale)}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onCloseAddSubject} className={OUTLINE_BTN_CLASS}>
                {bi('Cancel', 'বাতিল')}
              </button>
              <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                {submitting ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Save Subject', 'সংরক্ষণ')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Subject Modal */}
      {editSub && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onSaveSubject(editSub);
            }}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-none p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Edit Subject', 'বিষয় সম্পাদনা')} ({editSub.code})
              </h3>
              <button
                type="button"
                onClick={onCloseEditSubject}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Name (BN) *', 'বাংলা নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={editSub.nameBn}
                  onChange={(e) => setEditSub({ ...editSub, nameBn: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Name (EN) *', 'ইংরেজি নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={editSub.nameEn}
                  onChange={(e) => setEditSub({ ...editSub, nameEn: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-1.5">
                {bi('Classes:', 'শ্রেণিসমূহ:')}
              </p>
              <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-2 border border-slate-200 bg-slate-50">
                {levels.map((lvl) => (
                  <label
                    key={lvl.id}
                    className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={editSub.levelIds.includes(lvl.id)}
                      onChange={() =>
                        setEditSub({
                          ...editSub,
                          levelIds: toggleLevelSelection(editSub.levelIds, lvl.id),
                        })
                      }
                      className="accent-[#2E7D32]"
                    />
                    {getLevelDisplayName(lvl, locale)}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onCloseEditSubject} className={OUTLINE_BTN_CLASS}>
                {bi('Cancel', 'বাতিল')}
              </button>
              <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                {submitting ? bi('Updating...', 'আপডেট হচ্ছে...') : bi('Update Subject', 'সংরক্ষণ')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manage Sections Modal */}
      {managingSectionLevel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-none p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Sections for', 'শাখা পরিচালনা:')}{' '}
                {getLevelDisplayName(managingSectionLevel, locale)}
              </h3>
              <button
                type="button"
                onClick={onCloseSectionModal}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            {isLoadingSections ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                {bi('Loading sections...', 'শাখা লোড হচ্ছে...')}
              </p>
            ) : currentLevelSections.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center border border-slate-200 bg-slate-50">
                {bi('No sections created for this class yet.', 'এই শ্রেণির কোনো শাখা তৈরি করা নেই।')}
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 max-h-48 overflow-y-auto">
                {currentLevelSections.map((sec) => (
                  <div key={sec.id} className="p-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-900">{sec.name}</span>{' '}
                      <span className="text-slate-500">
                        • {bi('Capacity:', 'আসন:')} {sec.capacity}
                        {sec.shift?.name ? ` • ${sec.shift.name}` : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void onDeleteSection(sec.id)}
                      className={DANGER_BTN_CLASS}
                    >
                      <XIcon className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void onCreateSection(secForm).then(() =>
                  setSecForm((prev) => ({ ...prev, name: '' })),
                );
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3 border-t border-slate-200 items-end"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Section Name *', 'শাখার নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={secForm.name}
                  onChange={(e) => setSecForm({ ...secForm, name: e.target.value })}
                  placeholder="Section A"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Capacity', 'আসন সংখ্যা')}
                </label>
                <input
                  type="number"
                  min={5}
                  max={200}
                  value={secForm.capacity}
                  onChange={(e) => setSecForm({ ...secForm, capacity: Number(e.target.value) })}
                  className={INPUT_CLASS}
                />
              </div>
              <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                {submitting ? bi('Adding...', 'যুক্ত হচ্ছে...') : bi('+ Add Section', '+ যুক্ত করুন')}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
