'use client';

import React, { useState } from 'react';
import { LockIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  todayInDhakaIso,
  type BiHelper,
  type DisciplineSeverity,
  type IncidentType,
  type StudentOption,
} from './types';

interface Props {
  students: StudentOption[];
  submitting: boolean;
  onCancel: () => void;
  onCreate: (payload: {
    studentId: string;
    incidentDate: string;
    incidentType: IncidentType;
    severity: DisciplineSeverity;
    title: string;
    description: string;
    actionTaken: string;
    followUp?: string;
    internalNotes?: string;
    notifyGuardian: boolean;
  }) => Promise<boolean>;
  bi: BiHelper;
}

export function DisciplineEntryTab({ students, submitting, onCancel, onCreate, bi }: Props) {
  const [studentId, setStudentId] = useState('');
  const [incidentDate, setIncidentDate] = useState(() => todayInDhakaIso());
  const [incidentType, setIncidentType] = useState<IncidentType>('DISRUPTION');
  const [severity, setSeverity] = useState<DisciplineSeverity>('MEDIUM');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [notifyGuardian, setNotifyGuardian] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await onCreate({
      studentId,
      incidentDate,
      incidentType,
      severity,
      title: title.trim(),
      description: description.trim(),
      actionTaken: actionTaken.trim(),
      ...(followUp.trim() ? { followUp: followUp.trim() } : {}),
      ...(internalNotes.trim() ? { internalNotes: internalNotes.trim() } : {}),
      notifyGuardian,
    });
    if (created) {
      setStudentId('');
      setTitle('');
      setDescription('');
      setActionTaken('');
      setFollowUp('');
      setInternalNotes('');
    }
  };

  return (
    <div className={`${CARD_CLASS} p-5 space-y-5`}>
      <div className="border-b border-slate-200 pb-3">
        <h2 className="text-sm font-bold text-slate-900">
          {bi('New Disciplinary Incident Entry Form', 'নতুন শৃঙ্খলাভঙ্গ ঘটনা এন্ট্রি ফরম')}
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          {bi(
            'Descriptions and internal notes are encrypted with AES-256-GCM before storage.',
            'ঘটনার বিবরণ ও অভ্যন্তরীণ নোটসমূহ ডাটাবেজে AES-256-GCM দ্বারা এনক্রিপ্ট হয়ে সংরক্ষিত হবে।',
          )}
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="discipline-student-select"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
            </label>
            <select
              id="discipline-student-select"
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">{bi('-- Choose Student --', '-- শিক্ষার্থী নির্বাচন করুন --')}</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {`${s.nameBn || s.nameEn || 'Student'}${s.studentCode ? ` (${s.studentCode})` : ''}`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="discipline-date-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Incident Date *', 'ঘটনার তারিখ *')}
            </label>
            <input
              id="discipline-date-input"
              type="date"
              required
              value={incidentDate}
              onChange={(e) => setIncidentDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="discipline-type-select"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Incident Type *', 'ঘটনার প্রকার *')}
            </label>
            <select
              id="discipline-type-select"
              value={incidentType}
              onChange={(e) => setIncidentType(e.target.value as IncidentType)}
              className={INPUT_CLASS}
            >
              <option value="FIGHTING">{bi('Fighting', 'মারামারি (FIGHTING)')}</option>
              <option value="BULLYING">{bi('Bullying / Verbal Abuse', 'বুলিং বা কটূক্তি')}</option>
              <option value="DISRUPTION">{bi('Classroom Disruption', 'শ্রেণিকক্ষে বিশৃঙ্খলা')}</option>
              <option value="ACADEMIC_DISHONESTY">
                {bi('Academic Dishonesty', 'পরীক্ষায় অসদুপায়')}
              </option>
              <option value="VANDALISM">{bi('Vandalism', 'সম্পত্তি ক্ষতি')}</option>
              <option value="INSUBORDINATION">{bi('Insubordination', 'অবাধ্যতা')}</option>
              <option value="HARASSMENT">{bi('Harassment', 'হয়রানি')}</option>
              <option value="SUBSTANCE">{bi('Substance Violation', 'নিষিদ্ধ দ্রব্য')}</option>
              <option value="ATTENDANCE_BREACH">
                {bi('Attendance Breach', 'সমাবেশ বা উপস্থিতি ভঙ্গ')}
              </option>
              <option value="OTHER">{bi('Other', 'অন্যান্য')}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="discipline-severity-select"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Severity *', 'তীব্রতা *')}
            </label>
            <select
              id="discipline-severity-select"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as DisciplineSeverity)}
              className={INPUT_CLASS}
            >
              <option value="LOW">{bi('Low', 'সাধারণ (LOW)')}</option>
              <option value="MEDIUM">{bi('Medium', 'মাঝারি (MEDIUM)')}</option>
              <option value="HIGH">{bi('High', 'উচ্চ (HIGH)')}</option>
              <option value="CRITICAL">{bi('Critical', 'জরুরি (CRITICAL)')}</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="discipline-title-input"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            {bi('Incident Subject / Title *', 'ঘটনার শিরোনাম *')}
          </label>
          <input
            id="discipline-title-input"
            type="text"
            required
            minLength={3}
            maxLength={255}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={bi(
              'e.g., Rule violation in library during break',
              'যেমন: টিফিনের সময় লাইব্রেরিতে নিয়মভঙ্গ',
            )}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor="discipline-desc-input"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            {bi(
              'Detailed Incident Description (Encrypted at rest) *',
              'বিস্তারিত বিবরণ (এনক্রিপ্টেড সংরক্ষিত হবে) *',
            )}
          </label>
          <textarea
            id="discipline-desc-input"
            required
            minLength={5}
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={bi(
              'Objective description of what happened (min 5 characters)...',
              'ঘটনাটির স্পষ্ট ও নিরপেক্ষ বর্ণনা দিন (কমপক্ষে ৫ অক্ষর)...',
            )}
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="discipline-action-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Action Taken *', 'গৃহীত পদক্ষেপ *')}
            </label>
            <textarea
              id="discipline-action-input"
              required
              minLength={3}
              rows={3}
              value={actionTaken}
              onChange={(e) => setActionTaken(e.target.value)}
              placeholder={bi(
                'e.g., Verbal counseling & guardian call',
                'যেমন: সতর্কবার্তা ও অভিভাবককে জানানো',
              )}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="discipline-followup-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Follow-up Plan (Optional)', 'ফলো-আপ পরিকল্পনা')}
            </label>
            <textarea
              id="discipline-followup-input"
              rows={3}
              maxLength={1000}
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              placeholder={bi('e.g., Review behavior in 7 days', 'যেমন: ৭ দিন পর পর্যালোচনা')}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="discipline-internal-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi(
                'Internal Staff Notes (Hidden from student/guardian)',
                'অভ্যন্তরীণ স্টাফ নোট (শিক্ষার্থী/অভিভাবক দেখবেন না)',
              )}
            </label>
            <textarea
              id="discipline-internal-input"
              rows={3}
              maxLength={2000}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder={bi(
                'Confidential staff evaluation...',
                'শিক্ষক ও প্রশাসনের গোপনীয় পর্যবেক্ষণ...',
              )}
              className={`${INPUT_CLASS} border-amber-300 bg-amber-50/40`}
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={notifyGuardian}
            onChange={(e) => setNotifyGuardian(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[#2E7D32]"
          />
          <span>
            {bi(
              'Share generic notification with linked guardian (notification omits sensitive incident descriptions and internal notes).',
              'অভিভাবককে সাধারণ নোটিফিকেশন পাঠান (বিবরণ ও অভ্যন্তরীণ নোট ছাড়াই শুধু স্কুলে যোগাযোগের বার্তা)।',
            )}
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
          <button type="button" onClick={onCancel} className={OUTLINE_BTN_CLASS}>
            {bi('Cancel', 'বাতিল')}
          </button>
          <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
            <LockIcon className="w-3.5 h-3.5" />
            {submitting
              ? bi('Encrypting & Saving...', 'এনক্রিপ্ট ও সেভ হচ্ছে...')
              : bi('Encrypt & Save', 'এনক্রিপ্ট ও সেভ করুন')}
          </button>
        </div>
      </form>
    </div>
  );
}
