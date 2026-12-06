'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export type TicketCategory =
  'BILLING' | 'TECHNICAL' | 'ACCOUNT' | 'ACADEMICS' | 'FEATURE_REQUEST' | 'OTHER';

export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_CUSTOMER' | 'RESOLVED' | 'CLOSED';

export interface TicketMessage {
  id: string;
  senderUserId?: string;
  senderType: 'TENANT_USER' | 'PLATFORM_SUPPORT' | 'SYSTEM';
  content: string;
  createdAt: string;
}

export interface TicketItem {
  id: string;
  ticketNumber: string;
  subject: string;
  description?: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  satisfactionRating?: number | null;
  messages?: TicketMessage[];
}

interface TicketListResponse {
  items?: TicketItem[];
  data?: TicketItem[];
  total?: number;
}

export default function TenantSupportPage() {
  const { locale, bi } = useDashboardI18n();
  const dateLocale = locale === 'bn' ? 'bn-BD' : 'en-US';

  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ en: string; bn: string } | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Conversation modal state
  const [selectedTicket, setSelectedTicket] = useState<TicketItem | null>(null);
  const [isLoadingThread, setIsLoadingThread] = useState(false);
  const [replyText, setReplyText] = useState('');

  // New ticket form state
  const [formSubject, setFormSubject] = useState('');
  const [formCategory, setFormCategory] = useState<TicketCategory>('TECHNICAL');
  const [formPriority, setFormPriority] = useState<TicketPriority>('MEDIUM');
  const [formDescription, setFormDescription] = useState('');

  // Rating modal state
  const [ratingTicket, setRatingTicket] = useState<TicketItem | null>(null);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingFeedback, setRatingFeedback] = useState('');

  const loadTickets = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.get<TicketListResponse | TicketItem[]>(
        '/api/v1/support/tickets?limit=50',
      );
      if (Array.isArray(res)) {
        setTickets(res);
      } else {
        setTickets(res.items ?? res.data ?? []);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to load support tickets.', 'সাপোর্ট টিকিট লোড করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const openTicketConversation = async (ticket: TicketItem) => {
    setSelectedTicket(ticket);
    setIsLoadingThread(true);
    setErrorMessage(null);
    try {
      const details = await apiClient.get<TicketItem>(`/api/v1/support/tickets/${ticket.id}`);
      setSelectedTicket(details);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to load ticket conversation.', 'টিকিটের কথোপকথন লোড করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsLoadingThread(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formSubject.trim().length < 3 || formDescription.trim().length < 10) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const created = await apiClient.post<TicketItem>('/api/v1/support/tickets', {
        subject: formSubject.trim(),
        category: formCategory,
        priority: formPriority,
        description: formDescription.trim(),
      });
      setIsCreateModalOpen(false);
      setFormSubject('');
      setFormDescription('');
      setNotification({
        en: `Ticket #${created.ticketNumber ?? ''} has been opened successfully. Our support team will contact you soon.`,
        bn: `টিকিট #${created.ticketNumber ?? ''} সফলভাবে খোলা হয়েছে। আমাদের সাপোর্ট টিম দ্রুত যোগাযোগ করবে।`,
      });
      await loadTickets();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to submit support ticket.', 'সাপোর্ট টিকিট জমা দিতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.post(`/api/v1/support/tickets/${selectedTicket.id}/messages`, {
        content: replyText.trim(),
      });
      setReplyText('');
      const updated = await apiClient.get<TicketItem>(
        `/api/v1/support/tickets/${selectedTicket.id}`,
      );
      setSelectedTicket(updated);
      setNotification({
        en: 'Your message has been sent to the support team successfully.',
        bn: 'সাপোর্ট টিমের উদ্দেশ্যে আপনার বার্তা সফলভাবে পাঠানো হয়েছে।',
      });
      await loadTickets();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : bi('Failed to send reply.', 'উত্তর পাঠাতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenRating = (ticket: TicketItem) => {
    setRatingTicket(ticket);
    setRatingStars(5);
    setRatingFeedback('');
  };

  const handleSubmitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratingTicket) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.post(`/api/v1/support/tickets/${ratingTicket.id}/rate`, {
        rating: ratingStars,
        ...(ratingFeedback.trim() ? { feedback: ratingFeedback.trim() } : {}),
      });
      setRatingTicket(null);
      setNotification({
        en: 'Thank you for your valuable rating!',
        bn: 'আপনার মূল্যবান মূল্যায়নের জন্য ধন্যবাদ!',
      });
      await loadTickets();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to submit rating.', 'রেটিং দাখিল করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStatusBadge = (status: TicketStatus) => {
    if (status === 'RESOLVED' || status === 'CLOSED') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          {status === 'CLOSED'
            ? bi('Closed', 'বন্ধ (Closed)')
            : bi('Resolved', 'মীমাংসিত (Resolved)')}
        </span>
      );
    }
    if (status === 'IN_PROGRESS') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
          {bi('In Progress', 'চলমান (In Progress)')}
        </span>
      );
    }
    if (status === 'WAITING_ON_CUSTOMER') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
          {bi('Waiting on You', 'আপনার উত্তরের অপেক্ষায়')}
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
        {bi('Open', 'নতুন (Open)')}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/support/tickets" label="Support Tickets API" />

      {/* Header */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {bi('Support Tickets & Technical Assistance', 'সাপোর্ট টিকিট ও প্রযুক্তিগত সহায়তা')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {bi(
              'Create a ticket for any help with software usage, billing, or academic configuration',
              'সফটওয়্যার ব্যবহার, বিলিং বা একাডেমিক কনফিগারেশনে যেকোনো সহায়তার জন্য টিকিট তৈরি করুন',
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadTickets()}
            disabled={isLoading}
            className="text-xs h-9 border-slate-300"
          >
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </Button>
          <Button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-brand-primary text-white font-semibold text-xs"
          >
            {bi('+ New Support Ticket', '+ নতুন সাপোর্ট টিকিট')}
          </Button>
        </div>
      </div>

      {/* Strict PII Warning Banner */}
      <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-start space-x-3 rtl:space-x-reverse">
        <span className="text-lg leading-none">⚠️</span>
        <div>
          <span className="font-bold block text-amber-950">
            {bi(
              'Privacy & Personal Data Protection Warning (Strict Privacy Notice):',
              'গোপনীয়তা ও ব্যক্তিগত ডাটা সুরক্ষা সতর্কতা (Strict Privacy Notice):',
            )}
          </span>
          <p className="mt-0.5 leading-relaxed text-amber-800">
            {bi(
              'Do not include any sensitive personal information of students or guardians (such as National ID number, Birth Registration number, personal mobile number, or health information) in the ticket description. Mention only class, roll, and section to demonstrate the issue.',
              'শিক্ষার্থী বা অভিভাবকের কোনো সংবেদনশীল ব্যক্তিগত তথ্য (যেমন: জাতীয় পরিচয়পত্র নম্বর, জন্ম নিবন্ধন নম্বর, ব্যক্তিগত মোবাইল নম্বর বা স্বাস্থ্য তথ্য) টিকিটের বর্ণনায় উল্লেখ করবেন না। সমস্যা প্রদর্শনের জন্য শুধুমাত্র ক্লাস, রোল ও সেকশন উল্লেখ করুন।',
            )}
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center justify-between">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label={bi('Dismiss error', 'ত্রুটি বন্ধ করুন')}
            className="text-rose-600 hover:text-rose-900 ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {notification && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center justify-between">
          <span>{bi(notification.en, notification.bn)}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            aria-label={bi('Dismiss notification', 'বিজ্ঞপ্তি বন্ধ করুন')}
            className="text-emerald-600 hover:text-emerald-900 ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* Tickets List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            {bi('Your Support Tickets', 'আপনার সাপোর্ট টিকিটসমূহ')}
          </h3>
          <span className="text-xs text-slate-500 font-mono">
            {bi(`Total ${tickets.length}`, `মোট ${tickets.length}টি`)}
          </span>
        </div>

        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {bi('Loading support tickets...', 'সাপোর্ট টিকিট লোড হচ্ছে...')}
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {bi(
                'No support tickets found. Click "+ New Support Ticket" if you need assistance.',
                'কোনো সাপোর্ট টিকিট পাওয়া যায়নি। সহায়তার প্রয়োজন হলে "+ নতুন সাপোর্ট টিকিট" বাটনে ক্লিক করুন।',
              )}
            </div>
          ) : (
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">{bi('Ticket Number', 'টিকিট নম্বর')}</th>
                  <th className="px-4 py-3">{bi('Subject', 'বিষয়')}</th>
                  <th className="px-4 py-3">{bi('Category', 'ক্যাটাগরি')}</th>
                  <th className="px-4 py-3">{bi('Priority', 'অগ্রাধিকার')}</th>
                  <th className="px-4 py-3">{bi('Status', 'অবস্থা')}</th>
                  <th className="px-4 py-3">{bi('Last Updated', 'সর্বশেষ আপডেট')}</th>
                  <th className="px-4 py-3 text-right">{bi('Action', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tickets.map((tkt) => (
                  <tr key={tkt.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-bold text-brand-primary">
                      {tkt.ticketNumber}
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate font-semibold text-slate-800">
                      {tkt.subject}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-slate-100 border border-slate-200 text-slate-700">
                        {tkt.category}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          tkt.priority === 'HIGH' || tkt.priority === 'URGENT'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {tkt.priority}
                      </span>
                    </td>
                    <td className="px-4 py-3">{renderStatusBadge(tkt.status)}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {new Date(tkt.updatedAt || tkt.createdAt).toLocaleString(dateLocale, {
                        timeZone: 'Asia/Dhaka',
                      })}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 rtl:space-x-reverse">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void openTicketConversation(tkt)}
                        className="text-[11px] h-7 border-slate-300"
                      >
                        {bi('Conversation', 'কথোপকথন')}
                      </Button>

                      {(tkt.status === 'RESOLVED' || tkt.status === 'CLOSED') &&
                        !tkt.satisfactionRating && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleOpenRating(tkt)}
                            className="bg-amber-500 hover:bg-amber-600 text-slate-900 text-[11px] h-7 font-bold"
                          >
                            {bi('Rate ⭐', 'রেটিং দিন ⭐')}
                          </Button>
                        )}

                      {tkt.satisfactionRating != null && tkt.satisfactionRating > 0 && (
                        <span className="text-amber-500 font-bold text-xs">
                          {'★'.repeat(tkt.satisfactionRating)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal: Create Ticket */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title={bi('Create New Support Ticket', 'নতুন সাপোর্ট টিকিট তৈরি করুন')}
        size="md"
      >
        <form onSubmit={(e) => void handleCreateTicket(e)} className="space-y-4 text-xs">
          <Input
            id="ticketSubject"
            label={bi('Issue Subject / Title', 'সমস্যার বিষয় / শিরোনাম')}
            required
            minLength={3}
            maxLength={255}
            value={formSubject}
            onChange={(e) => setFormSubject(e.target.value)}
            placeholder={bi(
              'e.g., Mismatch in Accounting grading scale',
              'যেমন: হিসাববিজ্ঞান বিষয়ের গ্রেডিং স্কেলে অমিল',
            )}
            className="text-xs"
          />

          <div className="grid grid-cols-2 gap-4">
            <Select
              id="ticketCat"
              label={bi('Category', 'ক্যাটাগরি')}
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value as TicketCategory)}
              options={[
                { value: 'ACADEMICS', label: bi('Academics & Grading', 'একাডেমিক ও গ্রেডিং') },
                {
                  value: 'BILLING',
                  label: bi('Subscription & Billing', 'সাবস্ক্রিপশন ও বিলিং'),
                },
                {
                  value: 'TECHNICAL',
                  label: bi('Technical & System Bug', 'কারিগরি ও সিস্টেম বাগ'),
                },
                {
                  value: 'ACCOUNT',
                  label: bi('Account, Users & 2FA', 'অ্যাকাউন্ট, ইউজার ও ২এফএ'),
                },
                {
                  value: 'FEATURE_REQUEST',
                  label: bi('Feature Request', 'নতুন ফিচার অনুরোধ'),
                },
                { value: 'OTHER', label: bi('Other', 'অন্যান্য') },
              ]}
              className="text-xs"
            />

            <Select
              id="ticketPriority"
              label={bi('Priority', 'অগ্রাধিকার')}
              value={formPriority}
              onChange={(e) => setFormPriority(e.target.value as TicketPriority)}
              options={[
                { value: 'LOW', label: bi('Low', 'সাধারণ (Low)') },
                { value: 'MEDIUM', label: bi('Medium', 'মধ্যম (Medium)') },
                { value: 'HIGH', label: bi('High', 'উচ্চ (High)') },
                { value: 'URGENT', label: bi('Urgent', 'জরুরি (Urgent)') },
              ]}
              className="text-xs"
            />
          </div>

          <div>
            <label htmlFor="ticketDescription" className="block text-slate-700 mb-1 font-medium">
              {bi(
                'Detailed Problem Description (min 10 chars)',
                'সমস্যার বিস্তারিত বিবরণ (কমপক্ষে ১০ অক্ষর)',
              )}{' '}
              <span className="text-rose-500">*</span>
            </label>
            <Textarea
              id="ticketDescription"
              placeholder={bi(
                'Describe the issue accurately (please do not include personal data)...',
                'সমস্যার নির্ভুল বিবরণ লিখুন (অনুগ্রহ করে কোনো ব্যক্তিগত তথ্য লিখবেন না)...',
              )}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              rows={4}
              minLength={10}
              maxLength={5000}
              required
            />
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCreateModalOpen(false)}
              className="text-slate-600 border-slate-300 text-xs"
            >
              {bi('Cancel', 'বাতিল')}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-brand-primary text-white font-semibold text-xs"
            >
              {isSubmitting
                ? bi('Submitting...', 'দাখিল হচ্ছে...')
                : bi('Submit Ticket', 'টিকিট দাখিল করুন')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Ticket Conversation & Thread */}
      {selectedTicket && (
        <Modal
          isOpen={Boolean(selectedTicket)}
          onClose={() => setSelectedTicket(null)}
          title={bi(
            `Ticket #${selectedTicket.ticketNumber} - ${selectedTicket.subject}`,
            `টিকিট #${selectedTicket.ticketNumber} - ${selectedTicket.subject}`,
          )}
          size="lg"
        >
          <div className="space-y-4 text-xs">
            <div className="space-y-3 max-h-64 overflow-y-auto p-3 bg-slate-50 rounded-xl border border-slate-200">
              {isLoadingThread ? (
                <p className="text-center text-slate-500 py-4">
                  {bi('Loading conversation...', 'কথোপকথন লোড হচ্ছে...')}
                </p>
              ) : (selectedTicket.messages ?? []).length === 0 ? (
                <p className="text-center text-slate-500 py-4">
                  {bi('No messages yet.', 'এখনো কোনো বার্তা নেই।')}
                </p>
              ) : (
                (selectedTicket.messages ?? []).map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-3 rounded-xl space-y-1 ${
                      msg.senderType === 'TENANT_USER'
                        ? 'bg-white border border-slate-200 text-slate-800 mr-8'
                        : 'bg-indigo-50 border border-indigo-200 text-indigo-900 ml-8'
                    }`}
                  >
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="font-bold">
                        {msg.senderType === 'TENANT_USER'
                          ? bi('Institution Staff', 'প্রতিষ্ঠান প্রতিনিধি')
                          : msg.senderType === 'PLATFORM_SUPPORT'
                            ? bi('Platform Support Agent', 'প্ল্যাটফর্ম সাপোর্ট এজেন্ট')
                            : bi('System', 'সিস্টেম')}
                      </span>
                      <span className="font-mono text-slate-400">
                        {new Date(msg.createdAt).toLocaleString(dateLocale, {
                          timeZone: 'Asia/Dhaka',
                        })}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  </div>
                ))
              )}
            </div>

            {selectedTicket.status !== 'CLOSED' && (
              <form
                onSubmit={(e) => void handleSendReply(e)}
                className="space-y-3 pt-2 border-t border-slate-200"
              >
                <div>
                  <label
                    htmlFor="ticketReplyInput"
                    className="block text-slate-700 mb-1 font-medium"
                  >
                    {bi('Write a Reply', 'উত্তর লিখুন')}
                  </label>
                  <Textarea
                    id="ticketReplyInput"
                    placeholder={bi(
                      'Write a reply to the support agent...',
                      'সাপোর্ট এজেন্টের বার্তার উত্তর লিখুন...',
                    )}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    rows={3}
                    required
                  />
                </div>
                <div className="flex justify-end space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedTicket(null)}
                    className="text-slate-600 border-slate-300 text-xs"
                  >
                    {bi('Close', 'বন্ধ করুন')}
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-brand-primary text-white font-semibold text-xs"
                  >
                    {isSubmitting
                      ? bi('Sending...', 'পাঠানো হচ্ছে...')
                      : bi('Send Reply', 'উত্তর পাঠান')}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </Modal>
      )}

      {/* Modal: CSAT Satisfaction Rating */}
      {ratingTicket && (
        <Modal
          isOpen={Boolean(ratingTicket)}
          onClose={() => setRatingTicket(null)}
          title={bi(
            `Support Satisfaction Rating - ${ratingTicket.ticketNumber}`,
            `সাপোর্ট সন্তুষ্টি মূল্যায়ন - ${ratingTicket.ticketNumber}`,
          )}
        >
          <form onSubmit={(e) => void handleSubmitRating(e)} className="space-y-4 text-xs">
            <p className="text-slate-700 leading-relaxed text-center">
              {bi(
                'How satisfied are you with the service provided by our support team?',
                'আমাদের সাপোর্ট টিমের প্রদত্ত সেবায় আপনি কতটা সন্তুষ্ট?',
              )}
            </p>

            <div className="flex justify-center space-x-2 text-2xl py-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingStars(star)}
                  className={`hover:scale-110 transition-transform ${
                    star <= ratingStars ? 'text-amber-400' : 'text-slate-300'
                  }`}
                >
                  ★
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="ratingFeedback" className="block text-slate-700 mb-1 font-medium">
                {bi('Feedback (Optional)', 'মতামত (ঐচ্ছিক)')}
              </label>
              <Textarea
                id="ratingFeedback"
                placeholder={bi(
                  'Write your valuable feedback or suggestions (optional)...',
                  'আপনার মূল্যবান মতামত বা পরামর্শ লিখুন (ঐচ্ছিক)...',
                )}
                value={ratingFeedback}
                onChange={(e) => setRatingFeedback(e.target.value)}
                rows={3}
                maxLength={1000}
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRatingTicket(null)}
                className="text-slate-600 border-slate-300 text-xs"
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold text-xs"
              >
                {isSubmitting
                  ? bi('Submitting...', 'দাখিল হচ্ছে...')
                  : bi('Submit Rating', 'রেটিং দাখিল করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
