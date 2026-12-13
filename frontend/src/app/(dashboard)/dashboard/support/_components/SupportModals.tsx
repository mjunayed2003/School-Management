'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { XIcon } from '@/components/ui/icons';
import {
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  formatDateTimeDhaka,
  type TicketCategory,
  type TicketItem,
  type TicketPriority,
} from './types';

interface CreateTicketModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  bi: (en: string, bn: string) => string;
  onClose: () => void;
  onCreateTicket: (payload: {
    subject: string;
    category: TicketCategory;
    priority: TicketPriority;
    description: string;
  }) => Promise<void>;
}

export function CreateTicketModal({
  isOpen,
  isSubmitting,
  bi,
  onClose,
  onCreateTicket,
}: CreateTicketModalProps) {
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<TicketCategory>('TECHNICAL');
  const [priority, setPriority] = useState<TicketPriority>('MEDIUM');
  const [description, setDescription] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 3 || description.trim().length < 10) return;
    await onCreateTicket({
      subject: subject.trim(),
      category,
      priority,
      description: description.trim(),
    });
    setSubject('');
    setDescription('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-none shadow-xl">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            {bi('Create New Support Ticket', 'নতুন সাপোর্ট টিকিট তৈরি করুন')}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 space-y-3.5 text-xs">
          <div>
            <label htmlFor="ticketSubject" className="block font-semibold text-slate-700 mb-1">
              {bi('Issue Subject / Title', 'সমস্যার বিষয় / শিরোনাম')} *
            </label>
            <input
              id="ticketSubject"
              type="text"
              required
              minLength={3}
              maxLength={255}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={bi(
                'e.g., Mismatch in Accounting grading scale',
                'যেমন: হিসাববিজ্ঞান বিষয়ের গ্রেডিং স্কেলে অমিল',
              )}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ticketCat" className="block font-semibold text-slate-700 mb-1">
                {bi('Category', 'ক্যাটাগরি')}
              </label>
              <select
                id="ticketCat"
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
                className={INPUT_CLASS}
              >
                <option value="ACADEMICS">{bi('Academics & Grading', 'একাডেমিক ও গ্রেডিং')}</option>
                <option value="BILLING">
                  {bi('Subscription & Billing', 'সাবস্ক্রিপশন ও বিলিং')}
                </option>
                <option value="TECHNICAL">
                  {bi('Technical & System Bug', 'কারিগরি ও সিস্টেম বাগ')}
                </option>
                <option value="ACCOUNT">
                  {bi('Account, Users & 2FA', 'অ্যাকাউন্ট, ইউজার ও ২এফএ')}
                </option>
                <option value="FEATURE_REQUEST">{bi('Feature Request', 'নতুন ফিচার অনুরোধ')}</option>
                <option value="OTHER">{bi('Other', 'অন্যান্য')}</option>
              </select>
            </div>

            <div>
              <label htmlFor="ticketPriority" className="block font-semibold text-slate-700 mb-1">
                {bi('Priority', 'অগ্রাধিকার')}
              </label>
              <select
                id="ticketPriority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className={INPUT_CLASS}
              >
                <option value="LOW">{bi('Low', 'সাধারণ (Low)')}</option>
                <option value="MEDIUM">{bi('Medium', 'মধ্যম (Medium)')}</option>
                <option value="HIGH">{bi('High', 'উচ্চ (High)')}</option>
                <option value="URGENT">{bi('Urgent', 'জরুরি (Urgent)')}</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ticketDescription" className="block font-semibold text-slate-700 mb-1">
              {bi(
                'Detailed Problem Description (min 10 chars)',
                'সমস্যার বিস্তারিত বিবরণ (কমপক্ষে ১০ অক্ষর)',
              )}{' '}
              <span className="text-red-600">*</span>
            </label>
            <textarea
              id="ticketDescription"
              required
              minLength={10}
              maxLength={5000}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={bi(
                'Describe the issue accurately (please do not include personal data)...',
                'সমস্যার নির্ভুল বিবরণ লিখুন (অনুগ্রহ করে কোনো ব্যক্তিগত তথ্য লিখবেন না)...',
              )}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
              {bi('Cancel', 'বাতিল')}
            </button>
            <button type="submit" disabled={isSubmitting} className={PRIMARY_BTN_CLASS}>
              {isSubmitting
                ? bi('Submitting...', 'দাখিল হচ্ছে...')
                : bi('Submit Ticket', 'টিকিট দাখিল করুন')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConversationModalProps {
  ticket: TicketItem | null;
  isLoadingThread: boolean;
  isSubmitting: boolean;
  bi: (en: string, bn: string) => string;
  onClose: () => void;
  onSendReply: (ticketId: string, content: string) => Promise<void>;
}

export function ConversationModal({
  ticket,
  isLoadingThread,
  isSubmitting,
  bi,
  onClose,
  onSendReply,
}: ConversationModalProps) {
  const [replyText, setReplyText] = useState('');

  if (!ticket) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    await onSendReply(ticket.id, replyText.trim());
    setReplyText('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-none shadow-xl">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            {bi(
              `Ticket #${ticket.ticketNumber} - ${ticket.subject}`,
              `টিকিট #${ticket.ticketNumber} - ${ticket.subject}`,
            )}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs">
          <div className="space-y-3 max-h-72 overflow-y-auto p-3 bg-slate-50 border border-slate-200">
            {isLoadingThread ? (
              <p className="text-center text-slate-500 py-4">
                {bi('Loading conversation...', 'কথোপকথন লোড হচ্ছে...')}
              </p>
            ) : (ticket.messages ?? []).length === 0 ? (
              <p className="text-center text-slate-500 py-4">
                {bi('No messages yet.', 'এখনো কোনো বার্তা নেই।')}
              </p>
            ) : (
              (ticket.messages ?? []).map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3 border space-y-1 ${
                    msg.senderType === 'TENANT_USER'
                      ? 'bg-white border-slate-200 text-slate-800 mr-8'
                      : 'bg-[#EDF7EE] border-[#2E7D32]/30 text-slate-900 ml-8'
                  }`}
                >
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="font-bold text-[#2E7D32]">
                      {msg.senderType === 'TENANT_USER'
                        ? bi('Institution Staff', 'প্রতিষ্ঠান প্রতিনিধি')
                        : msg.senderType === 'PLATFORM_SUPPORT'
                          ? bi('Platform Support Agent', 'প্ল্যাটফর্ম সাপোর্ট এজেন্ট')
                          : bi('System', 'সিস্টেম')}
                    </span>
                    <span className="font-mono text-slate-400">
                      {formatDateTimeDhaka(msg.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                </div>
              ))
            )}
          </div>

          {ticket.status !== 'CLOSED' ? (
            <Can permission="support.create">
              <form
                onSubmit={(e) => void handleSubmit(e)}
                className="space-y-3 pt-2 border-t border-slate-200"
              >
                <div>
                  <label
                    htmlFor="ticketReplyInput"
                    className="block text-slate-700 mb-1 font-semibold"
                  >
                    {bi('Write a Reply', 'উত্তর লিখুন')}
                  </label>
                  <textarea
                    id="ticketReplyInput"
                    placeholder={bi(
                      'Write a reply to the support agent...',
                      'সাপোর্ট এজেন্টের বার্তার উত্তর লিখুন...',
                    )}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    rows={3}
                    required
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
                    {bi('Close', 'বন্ধ করুন')}
                  </button>
                  <button type="submit" disabled={isSubmitting} className={PRIMARY_BTN_CLASS}>
                    {isSubmitting
                      ? bi('Sending...', 'পাঠানো হচ্ছে...')
                      : bi('Send Reply', 'উত্তর পাঠান')}
                  </button>
                </div>
              </form>
            </Can>
          ) : (
            <div className="flex justify-end">
              <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
                {bi('Close', 'বন্ধ করুন')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface RatingModalProps {
  ticket: TicketItem | null;
  isSubmitting: boolean;
  bi: (en: string, bn: string) => string;
  onClose: () => void;
  onSubmitRating: (ticketId: string, rating: number, feedback?: string) => Promise<void>;
}

export function RatingModal({
  ticket,
  isSubmitting,
  bi,
  onClose,
  onSubmitRating,
}: RatingModalProps) {
  const [stars, setStars] = useState(5);
  const [feedback, setFeedback] = useState('');

  if (!ticket) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmitRating(ticket.id, stars, feedback.trim() || undefined);
    setFeedback('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-none shadow-xl">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            {bi(
              `Support Satisfaction Rating - ${ticket.ticketNumber}`,
              `সাপোর্ট সন্তুষ্টি মূল্যায়ন - ${ticket.ticketNumber}`,
            )}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 space-y-4 text-xs">
          <p className="text-slate-700 leading-relaxed text-center">
            {bi(
              'How satisfied are you with the service provided by our support team?',
              'আমাদের সাপোর্ট টিমের প্রদত্ত সেবায় আপনি কতটা সন্তুষ্ট?',
            )}
          </p>

          <div className="flex justify-center gap-2 py-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`${star} star rating`}
                onClick={() => setStars(star)}
                className={`px-2.5 py-1.5 text-sm font-bold border ${
                  star <= stars
                    ? 'bg-amber-100 border-amber-400 text-amber-800'
                    : 'bg-white border-slate-200 text-slate-400'
                }`}
              >
                {star} ★
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="ratingFeedback" className="block font-semibold text-slate-700 mb-1">
              {bi('Feedback (Optional)', 'মতামত (ঐচ্ছিক)')}
            </label>
            <textarea
              id="ratingFeedback"
              placeholder={bi(
                'Write your valuable feedback or suggestions (optional)...',
                'আপনার মূল্যবান মতামত বা পরামর্শ লিখুন (ঐচ্ছিক)...',
              )}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows={3}
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
              {bi('Cancel', 'বাতিল')}
            </button>
            <button type="submit" disabled={isSubmitting} className={PRIMARY_BTN_CLASS}>
              {isSubmitting
                ? bi('Submitting...', 'দাখিল হচ্ছে...')
                : bi('Submit Rating', 'রেটিং দাখিল করুন')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
