'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { INPUT_CLASS, LABEL_CLASS, OUTLINE_BTN_CLASS, PRIMARY_BTN_CLASS } from './types';

export interface InviteUserPayload {
  email: string;
  phone?: string;
  role: string;
}

interface InviteUserModalProps {
  isOpen: boolean;
  isInviting: boolean;
  bi: (en: string, bn: string) => string;
  onClose: () => void;
  onSubmit: (payload: InviteUserPayload) => Promise<boolean>;
}

export function InviteUserModal({
  isOpen,
  isInviting,
  bi,
  onClose,
  onSubmit,
}: InviteUserModalProps) {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('TEACHER');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onSubmit({
      email: email.trim(),
      ...(phone.trim() ? { phone: phone.trim() } : {}),
      role,
    });
    if (ok) {
      setEmail('');
      setPhone('');
      setRole('TEACHER');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={bi('Invite New Staff or Teacher', 'নতুন স্টাফ বা শিক্ষককে আমন্ত্রণ জানান')}
      size="md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 text-xs">
        <div>
          <label htmlFor="inviteEmail" className={LABEL_CLASS}>
            {bi('Email Address', 'ইমেইল ঠিকানা')}
          </label>
          <input
            id="inviteEmail"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="staff@school.edu.bd"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="invitePhone" className={LABEL_CLASS}>
            {bi('Mobile Number (Optional)', 'মোবাইল নম্বর (ঐচ্ছিক)')}
          </label>
          <input
            id="invitePhone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="017XXXXXXXX"
            className={`${INPUT_CLASS} font-mono`}
          />
        </div>
        <div>
          <label htmlFor="inviteRole" className={LABEL_CLASS}>
            {bi('Assigned Role', 'বরাদ্দকৃত ভূমিকা (Role)')}
          </label>
          <select
            id="inviteRole"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="TEACHER">{bi('Teacher', 'শিক্ষক (Teacher)')}</option>
            <option value="CLASS_TEACHER">
              {bi('Class Teacher', 'শ্রেণি শিক্ষক (Class Teacher)')}
            </option>
            <option value="ACCOUNTANT">
              {bi('Accountant (Mandatory 2FA)', 'হিসাবরক্ষক (Accountant - Mandatory 2FA)')}
            </option>
            <option value="LIBRARIAN">{bi('Librarian', 'গ্রন্থাগারিক (Librarian)')}</option>
          </select>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
            {bi('Cancel', 'বাতিল')}
          </button>
          <button
            type="submit"
            disabled={isInviting}
            className={PRIMARY_BTN_CLASS}
            data-testid="submit-invite-user-btn"
          >
            {isInviting
              ? bi('Sending...', 'পাঠানো হচ্ছে...')
              : bi('Send Invitation', 'আমন্ত্রণপত্র পাঠান')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
