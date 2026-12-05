'use client';

import React, { useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface TicketItem {
  id: string;
  ticketNumber: string;
  subject: string;
  category: 'BILLING' | 'ACADEMIC' | 'TECHNICAL' | 'ATTENDANCE' | 'SECURITY';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_CUSTOMER' | 'RESOLVED' | 'CLOSED';
  createdAt: string;
  lastReplyAt: string;
  rating?: number;
  messages: Array<{
    id: string;
    sender: string;
    role: 'TENANT' | 'SUPPORT_AGENT';
    body: string;
    sentAt: string;
  }>;
}

export default function TenantSupportPage() {
  const { locale, bi } = useDashboardI18n();

  const defaultTickets = useMemo<TicketItem[]>(
    () => [
      {
        id: 'tkt-1',
        ticketNumber: 'TKT-2026-04521',
        subject: bi(
          'Result calculation mismatch in Grading Policy Section C',
          'গ্রেডিং পলিসি সেকশন সি এর ফলাফল গণনায় অমিল',
        ),
        category: 'ACADEMIC',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        createdAt: '2026-11-22T08:15:00Z',
        lastReplyAt: '2026-11-22T08:30:00Z',
        messages: [
          {
            id: 'm-1',
            sender: bi('Abu Bakr (Principal)', 'আবু বকর (অধ্যক্ষ)'),
            role: 'TENANT',
            body: bi(
              'Total GPA calculation for Accounting in Class 9 Humanities shows a mismatch for 2 students. Please verify.',
              'আমাদের নবম শ্রেণির মানবিক শাখার হিসাববিজ্ঞান বিষয়ের মোট জিপিএ গণনায় ২ জন শিক্ষার্থীর জন্য অমিল দেখাচ্ছে। অনুগ্রহ করে যাচাই করুন।',
            ),
            sentAt: '2026-11-22T08:15:00Z',
          },
          {
            id: 'm-2',
            sender: bi('Shariful Hasan (Support Specialist)', 'শরীফুল হাসান (সাপোর্ট স্পেশালিস্ট)'),
            role: 'SUPPORT_AGENT',
            body: bi(
              'Your ticket has been received. We are auditing your configuration and will provide an update shortly.',
              'আপনার টিকিটটি গ্রহণ করা হয়েছে। আমরা আপনার কনফিগারেশন নিরীক্ষা করছি। শীঘ্রই আপডেট জানানো হবে।',
            ),
            sentAt: '2026-11-22T08:30:00Z',
          },
        ],
      },
      {
        id: 'tkt-2',
        ticketNumber: 'TKT-2026-04102',
        subject: bi('New teacher invitation link reset', 'নতুন শিক্ষক আমন্ত্রণ লিংক রিসেট'),
        category: 'TECHNICAL',
        priority: 'LOW',
        status: 'RESOLVED',
        createdAt: '2026-11-18T10:00:00Z',
        lastReplyAt: '2026-11-18T11:20:00Z',
        rating: 5,
        messages: [
          {
            id: 'm-3',
            sender: bi('Abu Bakr (Principal)', 'আবু বকর (অধ্যক্ষ)'),
            role: 'TENANT',
            body: bi(
              'The invitation link for our English lecturer has expired.',
              'আমাদের ইংরেজি প্রভাষক মহোদয়ের আমন্ত্রণ লিংকটির মেয়াদ শেষ হয়ে গেছে।',
            ),
            sentAt: '2026-11-18T10:00:00Z',
          },
          {
            id: 'm-4',
            sender: bi('Tania Sultana (Support)', 'তানিয়া সুলতানা (সাপোর্ট)'),
            role: 'SUPPORT_AGENT',
            body: bi(
              'A new activation link has been resent to the email address.',
              'নতুন অ্যাক্টিভেশন লিংক ইমেইলে পুনঃপ্রেরণ করা হয়েছে।',
            ),
            sentAt: '2026-11-18T11:20:00Z',
          },
        ],
      },
    ],
    [bi],
  );

  const [customTickets, setCustomTickets] = useState<TicketItem[]>([]);
  const [ticketOverrides, setTicketOverrides] = useState<
    Record<
      string,
      {
        status?: TicketItem['status'];
        lastReplyAt?: string;
        rating?: number;
        addedMessages?: TicketItem['messages'];
      }
    >
  >({});

  const tickets = useMemo(
    () =>
      [...customTickets, ...defaultTickets].map((t) => {
        const ov = ticketOverrides[t.id];
        if (!ov) return t;
        return {
          ...t,
          status: ov.status ?? t.status,
          lastReplyAt: ov.lastReplyAt ?? t.lastReplyAt,
          ...(ov.rating !== undefined ? { rating: ov.rating } : {}),
          messages: [...t.messages, ...(ov.addedMessages ?? [])],
        };
      }),
    [customTickets, defaultTickets, ticketOverrides],
  );

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId],
  );
  const [replyText, setReplyText] = useState('');
  const [notification, setNotification] = useState<{ en: string; bn: string } | null>(null);

  // New ticket form state
  const [formSubject, setFormSubject] = useState('');
  const [formCategory, setFormCategory] = useState<
    'BILLING' | 'ACADEMIC' | 'TECHNICAL' | 'ATTENDANCE' | 'SECURITY'
  >('TECHNICAL');
  const [formPriority, setFormPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM');
  const [formDescription, setFormDescription] = useState('');

  // Rating modal state
  const [isRatingModalOpen, setIsRatingModalOpen] = useState(false);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingFeedback, setRatingFeedback] = useState('');

  const dateLocale = locale === 'bn' ? 'bn-BD' : 'en-US';

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSubject.trim() || !formDescription.trim()) return;

    const newTicket: TicketItem = {
      id: `tkt-${Date.now()}`,
      ticketNumber: `TKT-2026-${Math.floor(10000 + Math.random() * 90000)}`,
      subject: formSubject.trim(),
      category: formCategory,
      priority: formPriority,
      status: 'OPEN',
      createdAt: new Date().toISOString(),
      lastReplyAt: new Date().toISOString(),
      messages: [
        {
          id: `m-${Date.now()}`,
          sender: bi('You (Principal / Admin)', 'আপনি (অধ্যক্ষ / অ্যাডমিন)'),
          role: 'TENANT',
          body: formDescription.trim(),
          sentAt: new Date().toISOString(),
        },
      ],
    };

    setCustomTickets((prev) => [newTicket, ...prev]);
    setIsCreateModalOpen(false);
    // Reset form
    setFormSubject('');
    setFormDescription('');
    setNotification({
      en: `Ticket #${newTicket.ticketNumber} has been opened successfully. Our support team will contact you soon.`,
      bn: `টিকিট #${newTicket.ticketNumber} সফলভাবে খোলা হয়েছে। আমাদের সাপোর্ট টিম দ্রুত যোগাযোগ করবে।`,
    });
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;

    const nowIso = new Date().toISOString();
    const newMsg = {
      id: `m-${Date.now()}`,
      sender: bi('You (Principal / Admin)', 'আপনি (অধ্যক্ষ / অ্যাডমিন)'),
      role: 'TENANT' as const,
      body: replyText.trim(),
      sentAt: nowIso,
    };

    setTicketOverrides((prev) => {
      const existing = prev[selectedTicket.id] ?? {};
      return {
        ...prev,
        [selectedTicket.id]: {
          ...existing,
          lastReplyAt: nowIso,
          status: 'IN_PROGRESS',
          addedMessages: [...(existing.addedMessages ?? []), newMsg],
        },
      };
    });
    setReplyText('');
    setNotification({
      en: 'Your message has been sent to the support team successfully.',
      bn: 'সাপোর্ট টিমের উদ্দেশ্যে আপনার বার্তা সফলভাবে পাঠানো হয়েছে।',
    });
  };

  const handleOpenRating = (ticket: TicketItem) => {
    setSelectedTicketId(ticket.id);
    setRatingStars(5);
    setRatingFeedback('');
    setIsRatingModalOpen(true);
  };

  const handleSubmitRating = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;

    setTicketOverrides((prev) => ({
      ...prev,
      [selectedTicket.id]: {
        ...(prev[selectedTicket.id] ?? {}),
        rating: ratingStars,
      },
    }));
    setIsRatingModalOpen(false);
    setNotification({
      en: 'Thank you for your valuable rating!',
      bn: 'আপনার মূল্যবান মূল্যায়নের জন্য ধন্যবাদ!',
    });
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
        <div>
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

      {notification && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center justify-between">
          <span>{bi(notification.en, notification.bn)}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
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
            {bi('Your Open Tickets', 'আপনার খোলা টিকিটসমূহ')}
          </h3>
          <span className="text-xs text-slate-500 font-mono">
            {bi(`Total ${tickets.length}`, `মোট ${tickets.length}টি`)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">{bi('Ticket Number', 'টিকিট নম্বর')}</th>
                <th className="px-4 py-3">{bi('Subject', 'বিষয়')}</th>
                <th className="px-4 py-3">{bi('Category', 'ক্যাটাগরি')}</th>
                <th className="px-4 py-3">{bi('Priority', 'অগ্রাধিকার')}</th>
                <th className="px-4 py-3">{bi('Status', 'অবস্থা')}</th>
                <th className="px-4 py-3">{bi('Last Reply', 'সর্বশেষ উত্তর')}</th>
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
                  <td className="px-4 py-3">
                    {tkt.status === 'RESOLVED' && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {bi('Resolved', 'মীমাংসিত (Resolved)')}
                      </span>
                    )}
                    {tkt.status === 'IN_PROGRESS' && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {bi('In Progress', 'চলমান (In Progress)')}
                      </span>
                    )}
                    {tkt.status === 'OPEN' && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        {bi('Open', 'নতুন (Open)')}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">
                    {new Date(tkt.lastReplyAt).toLocaleString(dateLocale, {
                      timeZone: 'Asia/Dhaka',
                    })}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 rtl:space-x-reverse">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedTicketId(tkt.id)}
                      className="text-[11px] h-7 border-slate-300"
                    >
                      {bi('Conversation', 'কথোপকথন')}
                    </Button>

                    {tkt.status === 'RESOLVED' && !tkt.rating && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleOpenRating(tkt)}
                        className="bg-amber-500 hover:bg-amber-600 text-slate-900 text-[11px] h-7 font-bold"
                      >
                        {bi('Rate ⭐', 'রেটিং দিন ⭐')}
                      </Button>
                    )}

                    {tkt.rating && (
                      <span className="text-amber-500 font-bold text-xs">
                        {'★'.repeat(tkt.rating)}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create Ticket */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title={bi('Create New Support Ticket', 'নতুন সাপোর্ট টিকিট তৈরি করুন')}
        size="md"
      >
        <form onSubmit={handleCreateTicket} className="space-y-4 text-xs">
          <Input
            id="ticketSubject"
            label={bi('Issue Subject / Title', 'সমস্যার বিষয় / শিরোনাম')}
            required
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
              onChange={(e) => setFormCategory(e.target.value as typeof formCategory)}
              options={[
                { value: 'ACADEMIC', label: bi('Academic & Grading', 'একাডেমিক ও গ্রেডিং') },
                {
                  value: 'BILLING',
                  label: bi('Subscription & Billing', 'সাবস্ক্রিপশন ও বিলিং'),
                },
                {
                  value: 'TECHNICAL',
                  label: bi('Technical & System Bug', 'কারিগরি ও সিস্টেম বাগ'),
                },
                {
                  value: 'ATTENDANCE',
                  label: bi('Attendance & Devices', 'উপস্থিতি ও ডিভাইস'),
                },
                { value: 'SECURITY', label: bi('Security & 2FA', 'নিরাপত্তা ও ২এফএ') },
              ]}
              className="text-xs"
            />

            <Select
              id="ticketPriority"
              label={bi('Priority', 'অগ্রাধিকার')}
              value={formPriority}
              onChange={(e) => setFormPriority(e.target.value as typeof formPriority)}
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
            <label className="block text-slate-700 mb-1 font-medium">
              {bi('Detailed Problem Description', 'সমস্যার বিস্তারিত বিবরণ')}{' '}
              <span className="text-rose-500">*</span>
            </label>
            <Textarea
              placeholder={bi(
                'Describe the issue accurately (please do not include personal data)...',
                'সমস্যার নির্ভুল বিবরণ লিখুন (অনুগ্রহ করে কোনো ব্যক্তিগত তথ্য লিখবেন না)...',
              )}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              rows={4}
              required
            />
          </div>

          <div>
            <label className="block text-slate-700 mb-1 font-medium">
              {bi('Screenshot or Attachment (Optional)', 'স্ক্রিনশট বা সংযুক্তি (ঐচ্ছিক)')}
            </label>
            <Input type="file" accept="image/*,application/pdf" className="text-xs" />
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
            <Button type="submit" className="bg-brand-primary text-white font-semibold text-xs">
              {bi('Submit Ticket', 'টিকিট দাখিল করুন')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Ticket Conversation & Thread */}
      {selectedTicket && !isRatingModalOpen && (
        <Modal
          isOpen={Boolean(selectedTicket)}
          onClose={() => setSelectedTicketId(null)}
          title={bi(
            `Ticket #${selectedTicket.ticketNumber} - ${selectedTicket.subject}`,
            `টিকিট #${selectedTicket.ticketNumber} - ${selectedTicket.subject}`,
          )}
          size="lg"
        >
          <div className="space-y-4 text-xs">
            <div className="space-y-3 max-h-64 overflow-y-auto p-3 bg-slate-50 rounded-xl border border-slate-200">
              {selectedTicket.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3 rounded-xl space-y-1 ${
                    msg.role === 'TENANT'
                      ? 'bg-white border border-slate-200 text-slate-800 mr-8'
                      : 'bg-indigo-50 border border-indigo-200 text-indigo-900 ml-8'
                  }`}
                >
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="font-bold">{msg.sender}</span>
                    <span className="font-mono text-slate-400">
                      {new Date(msg.sentAt).toLocaleTimeString(dateLocale)}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed">{msg.body}</p>
                </div>
              ))}
            </div>

            {selectedTicket.status !== 'RESOLVED' && selectedTicket.status !== 'CLOSED' && (
              <form onSubmit={handleSendReply} className="space-y-3 pt-2 border-t border-slate-200">
                <Textarea
                  placeholder={bi(
                    'Write a reply to the support agent...',
                    'সাপোর্ট এজেন্টের বার্তার উত্তর লিখুন...',
                  )}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={3}
                  required
                />
                <div className="flex justify-end space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedTicketId(null)}
                    className="text-slate-600 border-slate-300 text-xs"
                  >
                    {bi('Close', 'বন্ধ করুন')}
                  </Button>
                  <Button
                    type="submit"
                    className="bg-brand-primary text-white font-semibold text-xs"
                  >
                    {bi('Send Reply', 'উত্তর পাঠান')}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </Modal>
      )}

      {/* Modal: CSAT Satisfaction Rating */}
      {selectedTicket && isRatingModalOpen && (
        <Modal
          isOpen={isRatingModalOpen}
          onClose={() => setIsRatingModalOpen(false)}
          title={bi(
            `Support Satisfaction Rating - ${selectedTicket.ticketNumber}`,
            `সাপোর্ট সন্তুষ্টি মূল্যায়ন - ${selectedTicket.ticketNumber}`,
          )}
        >
          <form onSubmit={handleSubmitRating} className="space-y-4 text-xs">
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

            <Textarea
              placeholder={bi(
                'Write your valuable feedback or suggestions (optional)...',
                'আপনার মূল্যবান মতামত বা পরামর্শ লিখুন (ঐচ্ছিক)...',
              )}
              value={ratingFeedback}
              onChange={(e) => setRatingFeedback(e.target.value)}
              rows={3}
            />

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsRatingModalOpen(false)}
                className="text-slate-600 border-slate-300 text-xs"
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button
                type="submit"
                className="bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold text-xs"
              >
                {bi('Submit Rating', 'রেটিং দাখিল করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
