'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { INPUT_CLASS, LABEL_CLASS, OUTLINE_BTN_CLASS, PRIMARY_BTN_CLASS } from './types';

export interface CreateTemplatePayload {
  code: string;
  language: 'bn' | 'en';
  channel: 'SMS' | 'EMAIL';
  title?: string;
  body: string;
  allowedVariables: string[];
}

interface CreateTemplateModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  bi: (en: string, bn: string) => string;
  onClose: () => void;
  onSubmit: (payload: CreateTemplatePayload) => Promise<boolean>;
}

export function CreateTemplateModal({
  isOpen,
  isSubmitting,
  bi,
  onClose,
  onSubmit,
}: CreateTemplateModalProps) {
  const [tplCode, setTplCode] = useState('');
  const [tplTitle, setTplTitle] = useState('');
  const [tplLang, setTplLang] = useState<'bn' | 'en'>('bn');
  const [tplChannel, setTplChannel] = useState<'SMS' | 'EMAIL'>('SMS');
  const [tplBody, setTplBody] = useState('');
  const [tplVars, setTplVars] = useState('student_name, date');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplCode.trim() || !tplBody.trim()) return;
    const allowedVariables = tplVars
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);

    const ok = await onSubmit({
      code: tplCode.trim().toUpperCase(),
      language: tplLang,
      channel: tplChannel,
      ...(tplTitle.trim() ? { title: tplTitle.trim() } : {}),
      body: tplBody.trim(),
      allowedVariables,
    });
    if (ok) {
      setTplCode('');
      setTplTitle('');
      setTplBody('');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={bi('Create Notification Template', 'নতুন নোটিফিকেশন টেমপ্লেট তৈরি করুন')}
      size="md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="tplCode" className={LABEL_CLASS}>
              {bi('Template Code', 'টেমপ্লেট কোড')}
            </label>
            <input
              id="tplCode"
              required
              value={tplCode}
              onChange={(e) => setTplCode(e.target.value)}
              placeholder="ABSENCE_ALERT"
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="tplTitle" className={LABEL_CLASS}>
              {bi('Template Title (Optional)', 'টেমপ্লেটের শিরোনাম')}
            </label>
            <input
              id="tplTitle"
              value={tplTitle}
              onChange={(e) => setTplTitle(e.target.value)}
              placeholder={bi('Daily Absence Notice', 'দৈনিক অনুপস্থিতি নোটিশ')}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="tplLang" className={LABEL_CLASS}>
              {bi('Language', 'ভাষা')}
            </label>
            <select
              id="tplLang"
              value={tplLang}
              onChange={(e) => setTplLang(e.target.value as 'bn' | 'en')}
              className={INPUT_CLASS}
            >
              <option value="bn">বাংলা (BN)</option>
              <option value="en">English (EN)</option>
            </select>
          </div>
          <div>
            <label htmlFor="tplChannel" className={LABEL_CLASS}>
              {bi('Channel', 'চ্যানেল')}
            </label>
            <select
              id="tplChannel"
              value={tplChannel}
              onChange={(e) => setTplChannel(e.target.value as 'SMS' | 'EMAIL')}
              className={INPUT_CLASS}
            >
              <option value="SMS">SMS</option>
              <option value="EMAIL">EMAIL</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="tplBody" className={LABEL_CLASS}>
            {bi(
              'Message Body (use {{variable}} syntax)',
              'বার্তার মূল অংশ ({{variable}} ব্যবহার করুন)',
            )}
          </label>
          <textarea
            id="tplBody"
            required
            rows={4}
            value={tplBody}
            onChange={(e) => setTplBody(e.target.value)}
            placeholder="Dear Guardian, {{student_name}} was absent on {{date}}."
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="tplVars" className={LABEL_CLASS}>
            {bi('Allowed Variables (comma-separated)', 'অনুমোদিত ভেরিয়েবল (কমা দিয়ে)')}
          </label>
          <input
            id="tplVars"
            value={tplVars}
            onChange={(e) => setTplVars(e.target.value)}
            placeholder="student_name, date"
            className={`${INPUT_CLASS} font-mono`}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
            {bi('Cancel', 'বাতিল')}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className={PRIMARY_BTN_CLASS}
            data-testid="submit-template-btn"
          >
            {isSubmitting
              ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
              : bi('Save Template', 'টেমপ্লেট সংরক্ষণ করুন')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
