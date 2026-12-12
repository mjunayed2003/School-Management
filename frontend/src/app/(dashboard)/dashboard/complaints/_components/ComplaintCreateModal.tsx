'use client';

import React, { useState } from 'react';
import { FileTextIcon, XIcon } from '@/components/ui/icons';
import {
  CATEGORY_OPTIONS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type BiHelper,
  type ComplaintCategory,
  type ComplaintPriority,
  type ComplaintType,
} from './types';

interface Props {
  isOpen: boolean;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    description: string;
    category: ComplaintCategory;
    type: ComplaintType;
    priority: ComplaintPriority;
    isAnonymous: boolean;
  }) => Promise<void>;
  bi: BiHelper;
}

export function ComplaintCreateModal({ isOpen, submitting, onClose, onSubmit, bi }: Props) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('FACILITY');
  const [type, setType] = useState<ComplaintType>('COMPLAINT');
  const [priority, setPriority] = useState<ComplaintPriority>('MEDIUM');
  const [isAnonymous, setIsAnonymous] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    await onSubmit({
      title: title.trim(),
      description: description.trim(),
      category,
      type,
      priority,
      isAnonymous,
    });
    setTitle('');
    setDescription('');
    setIsAnonymous(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={bi('Log Complaint or Suggestion', 'নতুন অভিযোগ বা পরামর্শ জমা দিন')}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-lg bg-white border border-slate-200 rounded-none shadow-lg overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileTextIcon className="w-5 h-5 text-[#2E7D32]" />
            <h2 className="text-base font-bold text-slate-900">
              {bi('Log Complaint or Suggestion', 'নতুন অভিযোগ বা পরামর্শ জমা দিন')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={bi('Close modal', 'বন্ধ করুন')}
            className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Subject / Title *', 'বিষয় / শিরোনাম *')}
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={bi('e.g., Broken classroom fan in Room 204', 'যেমন: রুম ২০৪-এর ফ্যান নষ্ট')}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Type', 'ধরন')}
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ComplaintType)}
                className={INPUT_CLASS}
              >
                <option value="COMPLAINT">COMPLAINT</option>
                <option value="SUGGESTION">SUGGESTION</option>
                <option value="INQUIRY">INQUIRY</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Category', 'ক্যাটাগরি')}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                className={INPUT_CLASS}
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Priority', 'অগ্রাধিকার')}
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                className={INPUT_CLASS}
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Detailed Description *', 'বিস্তারিত বিবরণ *')}
            </label>
            <textarea
              required
              rows={4}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="w-4 h-4 accent-[#2E7D32]"
            />
            {bi('Submit Anonymously (identity stripped)', 'বেনামীভাবে জমা দিন')}
          </label>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className={OUTLINE_BTN_CLASS}
          >
            {bi('Cancel', 'বাতিল')}
          </button>
          <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
            {submitting ? bi('Submitting...', 'জমা হচ্ছে...') : bi('Submit', 'জমা দিন')}
          </button>
        </div>
      </form>
    </div>
  );
}
