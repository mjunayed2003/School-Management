'use client';

import React, { useState } from 'react';
import { XIcon } from '@/components/ui/icons';
import {
  formatTimeShort,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type StaffOption,
  type VisitorBadgeDetail,
  type VisitorIdTypeValue,
  type VisitorLogItem,
} from './types';

interface WalkInModalProps {
  isOpen: boolean;
  submitting: boolean;
  staffList: StaffOption[];
  onClose: () => void;
  onSubmit: (payload: {
    visitorName: string;
    phone: string;
    purpose: string;
    hostUserId?: string;
    hostDepartment?: string;
    idType?: VisitorIdTypeValue;
    idNumber?: string;
    scheduledArrival?: string;
    notes?: string;
  }) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

function getStaffLabel(s: StaffOption): string {
  const name = s.metadata?.fullName || s.fullName || s.name || s.employeeId || 'Staff';
  return s.department ? `${name} — ${s.department}` : name;
}

export function VisitorWalkInModal({
  isOpen,
  submitting,
  staffList,
  onClose,
  onSubmit,
  bi,
}: WalkInModalProps) {
  const [visitorName, setVisitorName] = useState('');
  const [phone, setPhone] = useState('');
  const [purpose, setPurpose] = useState('');
  const [hostUserId, setHostUserId] = useState('');
  const [hostDepartment, setHostDepartment] = useState('');
  const [idType, setIdType] = useState<VisitorIdTypeValue>('NID');
  const [idNumber, setIdNumber] = useState('');
  const [scheduledArrival, setScheduledArrival] = useState('');
  const [notes, setNotes] = useState('');

  if (!isOpen) return null;

  const staffWithUserId = staffList.filter((s) => Boolean(s.userId));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitorName.trim() || !phone.trim() || !purpose.trim()) return;
    await onSubmit({
      visitorName: visitorName.trim(),
      phone: phone.trim(),
      purpose: purpose.trim(),
      ...(hostUserId ? { hostUserId } : {}),
      ...(hostDepartment.trim() ? { hostDepartment: hostDepartment.trim() } : {}),
      ...(idNumber.trim() ? { idType, idNumber: idNumber.trim() } : {}),
      ...(scheduledArrival ? { scheduledArrival: new Date(scheduledArrival).toISOString() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Register New Visitor', 'নতুন দর্শনার্থী নিবন্ধন')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label={bi('Close', 'বন্ধ করুন')}
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div>
            <label
              htmlFor="vis-name"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {bi('Visitor Name *', 'দর্শনার্থীর নাম *')}
            </label>
            <input
              id="vis-name"
              type="text"
              required
              value={visitorName}
              onChange={(e) => setVisitorName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="vis-phone"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {bi('Mobile Number (11 digits) *', 'মোবাইল নম্বর (১১ ডিজিট) *')}
              </label>
              <input
                id="vis-phone"
                type="text"
                required
                placeholder="017XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label
                htmlFor="vis-purpose"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {bi('Purpose of Visit *', 'সাক্ষাতের উদ্দেশ্য *')}
              </label>
              <input
                id="vis-purpose"
                type="text"
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="vis-host-dept"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {bi('Host / Department *', 'যার সাথে সাক্ষাৎ করবেন (হোস্ট) *')}
              </label>
              <input
                id="vis-host-dept"
                type="text"
                placeholder={bi('e.g., Principal Office', 'যেমন: অধ্যক্ষের কার্যালয়')}
                value={hostDepartment}
                onChange={(e) => setHostDepartment(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            {staffWithUserId.length > 0 && (
              <div>
                <label
                  htmlFor="vis-host-user"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  {bi('Host Staff Member', 'হোস্ট স্টাফ (ঐচ্ছিক)')}
                </label>
                <select
                  id="vis-host-user"
                  value={hostUserId}
                  onChange={(e) => setHostUserId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">{bi('Current Gate/Admin User', 'বর্তমান ইউজার')}</option>
                  {staffWithUserId.map((s) => (
                    <option key={s.id} value={s.userId!}>
                      {getStaffLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="vis-id-type"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {bi('ID Type', 'পরিচয়পত্রের ধরন')}
              </label>
              <select
                id="vis-id-type"
                value={idType}
                onChange={(e) => setIdType(e.target.value as VisitorIdTypeValue)}
                className={INPUT_CLASS}
              >
                <option value="NID">NID</option>
                <option value="PASSPORT">PASSPORT</option>
                <option value="DRIVING_LICENSE">DRIVING_LICENSE</option>
                <option value="BIRTH_REGISTRATION">BIRTH_REGISTRATION</option>
                <option value="OTHER">OTHER</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="vis-id-num"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {bi('ID Number (Encrypted)', 'আইডি নম্বর (এনক্রিপ্টেড)')}
              </label>
              <input
                id="vis-id-num"
                type="text"
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="vis-arrival"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {bi('Scheduled Arrival (Optional)', 'নির্ধারিত আগমন (ঐচ্ছিক)')}
              </label>
              <input
                id="vis-arrival"
                type="datetime-local"
                value={scheduledArrival}
                onChange={(e) => setScheduledArrival(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label
                htmlFor="vis-notes"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {bi('Gate Notes', 'মন্তব্য')}
              </label>
              <input
                id="vis-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
              {bi('Cancel', 'বাতিল')}
            </button>
            <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
              {submitting
                ? bi('Registering...', 'নিবন্ধন হচ্ছে...')
                : bi('Complete Registration', 'নিবন্ধন সম্পন্ন করুন')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CheckInModalProps {
  target: VisitorLogItem | null;
  badgeNumber: string;
  photoConsent: boolean;
  submitting: boolean;
  onBadgeNumberChange: (val: string) => void;
  onPhotoConsentChange: (val: boolean) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

export function VisitorCheckInModal({
  target,
  badgeNumber,
  photoConsent,
  submitting,
  onBadgeNumberChange,
  onPhotoConsentChange,
  onClose,
  onSubmit,
  bi,
}: CheckInModalProps) {
  if (!target) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Gate Check-In & Badge Allocation', 'গেটে দর্শনার্থী প্রবেশ ও ব্যাজ বরাদ্দ')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label={bi('Close', 'বন্ধ করুন')}
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
          <div className="bg-[#EDF7EE]/60 border border-[#2E7D32]/20 p-3 text-xs">
            <p className="font-bold text-slate-900">{target.visitorName}</p>
            <p className="font-mono text-slate-600">{target.phone}</p>
            <p className="text-slate-600 mt-0.5">{target.purpose}</p>
          </div>

          <div>
            <label
              htmlFor="checkin-badge-num"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {bi('Badge Number', 'ব্যাজ নম্বর')}
            </label>
            <input
              id="checkin-badge-num"
              type="text"
              required
              value={badgeNumber}
              onChange={(e) => onBadgeNumberChange(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={photoConsent}
              onChange={(e) => onPhotoConsentChange(e.target.checked)}
              className="w-4 h-4 accent-[#2E7D32]"
            />
            <span>
              {bi(
                'Visitor gave consent for gate photo log',
                'গেট ফটো লগের জন্য দর্শনার্থী সম্মতি দিয়েছেন',
              )}
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
              {bi('Cancel', 'বাতিল')}
            </button>
            <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
              {bi('Confirm Check-In', 'প্রবেশ নিশ্চিত করুন')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface BadgeModalProps {
  badge: VisitorBadgeDetail | null;
  onClose: () => void;
  bi: (en: string, bn: string) => string;
}

export function VisitorBadgeModal({ badge, onClose, bi }: BadgeModalProps) {
  if (!badge) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-sm w-full p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-bold text-slate-900">
            {bi('Campus Visitor Gate Pass', 'ক্যাম্পাস দর্শনার্থী গেট পাস')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label={bi('Close', 'বন্ধ করুন')}
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="border border-dashed border-[#2E7D32]/40 bg-[#EDF7EE]/50 p-4 text-center space-y-1.5">
          <p className="font-mono text-lg font-bold text-[#2E7D32]">{badge.badgeNumber}</p>
          <p className="text-sm font-bold text-slate-900">{badge.visitorName}</p>
          <p className="text-xs text-slate-600">{badge.purpose}</p>
          {badge.hostName && (
            <p className="text-[11px] text-slate-600">
              {bi('Host:', 'হোস্ট:')} {badge.hostName}
            </p>
          )}
          <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-200/80 space-y-0.5">
            <p>
              {bi('Checked In:', 'প্রবেশ:')} {formatTimeShort(badge.checkedInAt)}
            </p>
            <p>
              {bi('Valid Date:', 'তারিখ:')} {badge.validDate}
            </p>
            <p className="font-mono text-[10px] text-slate-400">
              TOKEN: {badge.badgeToken.slice(0, 16)}
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
            {bi('Close', 'বন্ধ করুন')}
          </button>
          <button type="button" onClick={() => window.print()} className={PRIMARY_BTN_CLASS}>
            {bi('Print Pass', 'পাস প্রিন্ট করুন')}
          </button>
        </div>
      </div>
    </div>
  );
}
