'use client';

import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { usePlatformAuth } from '@/lib/platform/platform-context';

export interface TicketRow {
  id: string;
  ticketNumber: string;
  tenantId: string;
  tenantName: string;
  subject: string;
  category: 'BILLING' | 'ACADEMIC' | 'GRADING' | 'TECHNICAL' | 'SECURITY';
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_CUSTOMER' | 'RESOLVED';
  slaBreachStatus: 'OK' | 'WARNING' | 'BREACHED';
  slaRemainingText: string;
  assignedAgent: string;
  createdAt: string;
  messages: Array<{
    id: string;
    sender: string;
    role: 'TENANT' | 'AGENT' | 'SUPER_ADMIN';
    body: string;
    sentAt: string;
    isInternalNote?: boolean | undefined;
  }>;
}

const INITIAL_TICKETS: TicketRow[] = [
  {
    id: 'tkt-4521',
    ticketNumber: 'TKT-2026-04521',
    tenantId: 't-1001',
    tenantName: 'ঢাকা আইডিয়াল মডেল স্কুল',
    subject: 'গ্রেডিং পলিসি সেকশন সি এর ফলাফল গণনায় অমিল',
    category: 'ACADEMIC',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    slaBreachStatus: 'WARNING',
    slaRemainingText: '২৩ মিনিট বাকি',
    assignedAgent: 'শরীফুল হাসান (L2 Support)',
    createdAt: '2026-11-22T08:15:00Z',
    messages: [
      {
        id: 'msg-1',
        sender: 'Principal (Dhaka Ideal)',
        role: 'TENANT',
        body: 'আমাদের নবম শ্রেণির মানবিক শাখার হিসাববিজ্ঞান বিষয়ের মোট জিপিএ গণনায় ২ জন শিক্ষার্থীর জন্য অমিল দেখাচ্ছে। অনুগ্রহ করে যাচাই করুন।',
        sentAt: '2026-11-22T08:15:00Z',
      },
    ],
  },
  {
    id: 'tkt-4520',
    ticketNumber: 'TKT-2026-04520',
    tenantId: 't-1005',
    tenantName: 'নোভা ক্যাডেট একাডেমি',
    subject: 'বকেয়া বিল পরিশোধের রসিদ যাচাই',
    category: 'BILLING',
    priority: 'URGENT',
    status: 'OPEN',
    slaBreachStatus: 'BREACHED',
    slaRemainingText: 'SLA লঙ্ঘিত (+৪০ মিনিট)',
    assignedAgent: 'অনির্ধারিত',
    createdAt: '2026-11-22T06:00:00Z',
    messages: [
      {
        id: 'msg-4',
        sender: 'মেজর (অব.) ইকবাল',
        role: 'TENANT',
        body: 'আমরা ব্যাংক স্লিপ আপলোড করেছি। একাউন্ট স্থগিতাদেশ তুলে নেওয়ার অনুরোধ করছি।',
        sentAt: '2026-11-22T06:00:00Z',
      },
    ],
  },
  {
    id: 'tkt-4522',
    tenantId: 't-1002',
    ticketNumber: 'TKT-2026-04522',
    tenantName: 'দারুল উলুম কামিল মাদ্রাসা',
    subject: 'আরবি হরফে পরীক্ষার নম্বর এন্ট্রি ফন্ট রেন্ডারিং সমস্যা',
    category: 'ACADEMIC',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    slaBreachStatus: 'OK',
    slaRemainingText: '২ ঘণ্টা ৩০ মিনিট অবশিষ্ট',
    assignedAgent: 'Support Team L2',
    createdAt: '2026-11-18T07:15:00Z',
    messages: [
      {
        id: 'msg-2',
        sender: 'Academic In-charge',
        role: 'TENANT',
        body: 'কুরআন ও হাদিস পরীক্ষার মার্কশিট প্রিন্ট করার সময় আরবি ফন্টের হরফগুলো বিচ্ছিন্ন হয়ে আসছে।',
        sentAt: '2026-11-18T07:15:00Z',
      },
      {
        id: 'msg-3',
        sender: 'Support Team L2',
        role: 'AGENT',
        body: 'আমরা ফন্ট রেন্ডারিং সিডিএন পাথ নিরীক্ষা করছি। অতি দ্রুত আপডেট জানানো হবে।',
        sentAt: '2026-11-18T07:45:00Z',
      },
    ],
  },
  {
    id: 'tkt-4523',
    tenantId: 't-1003',
    ticketNumber: 'TKT-2026-04523',
    tenantName: 'সরকারি পলিটেকনিক ইনস্টিটিউট',
    subject: 'অনলাইন সেমিস্টার ফি পেমেন্ট ভেরিফিকেশন কলব্যাক ফেইল',
    category: 'BILLING',
    priority: 'NORMAL',
    status: 'WAITING_ON_CUSTOMER',
    slaBreachStatus: 'OK',
    slaRemainingText: '৬ ঘণ্টা অবশিষ্ট',
    assignedAgent: 'Billing Ops',
    createdAt: '2026-11-17T16:20:00Z',
    messages: [
      {
        id: 'msg-5',
        sender: 'Accounts Officer',
        role: 'TENANT',
        body: 'কয়েকজন শিক্ষার্থীর পেমেন্ট সম্পন্ন হলেও স্ট্যাটাস পেইড হয়নি।',
        sentAt: '2026-11-17T16:20:00Z',
      },
    ],
  },
];

const CANNED_REPLIES = [
  {
    id: 'can-1',
    title: 'গ্রেডিং পলিসি নিরীক্ষা সূচনা',
    text: 'আমরা আপনার প্রতিষ্ঠানের গ্রেডিং কনফিগারেশন রুলস অডিট করে দেখছি। অনুগ্রহ করে কিছু সময় অপেক্ষা করুন।',
  },
  {
    id: 'can-2',
    title: 'পেমেন্ট গেটওয়ে স্টেটাস চেক',
    text: 'আপনার উল্লেখিত ট্রানজেকশনসমূহ ব্যাংক ও গেটওয়ে এপিআই কলব্যাক অ্যান্ডপয়েন্টে পুনরায় ভেরিফাই করা হচ্ছে।',
  },
  {
    id: 'can-3',
    title: 'ইম্পারসনেশন সেশন আরম্ভ অবহিতকরণ',
    text: 'সমস্যাটি সরাসরি অনুসন্ধানের সুবিধার্থে সাপোর্ট প্রোটোকল অনুযায়ী একটি নিরাপদ নিরীক্ষা ইম্পারসনেশন সেশন আরম্ভ করা হচ্ছে।',
  },
];

export default function PlatformSupportQueuePage() {
  const { startImpersonation } = usePlatformAuth();
  const [tickets, setTickets] = useState<TicketRow[]>(INITIAL_TICKETS);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Active Ticket Thread
  const [selectedTicket, setSelectedTicket] = useState<TicketRow | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
      const matchesSearch =
        search === '' ||
        t.ticketNumber.toLowerCase().includes(search.toLowerCase()) ||
        t.tenantName.toLowerCase().includes(search.toLowerCase()) ||
        t.subject.toLowerCase().includes(search.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [tickets, statusFilter, search]);

  const handleLaunchTicketImpersonation = async (ticket: TicketRow) => {
    const reason = `সাপোর্ট টিকিট #${ticket.ticketNumber} অনুসন্ধান: ${ticket.subject}`;
    await startImpersonation({
      tenantId: ticket.tenantId,
      tenantName: ticket.tenantName,
      reason,
      durationMinutes: 15,
      isReadOnly: true,
    });
    setNotification(
      `টিকিট #${ticket.ticketNumber} (${ticket.tenantName})-এর প্রেক্ষিতে ১৫ মিনিটের নিরাপদ ইম্পারসনেশন সেশন শুরু হয়েছে। অডিট লগ সংরক্ষিত।`,
    );
  };

  const handleApplyCanned = (text: string) => {
    setReplyText((prev) => (prev ? `${prev}\n\n${text}` : text));
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;

    const newMessage = {
      id: `msg-${Date.now()}`,
      sender: isInternalNote ? 'Super Admin (Internal Note)' : 'Md. Junayed (Super Admin)',
      role: 'SUPER_ADMIN' as const,
      body: replyText.trim(),
      sentAt: new Date().toISOString(),
      isInternalNote,
    };

    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== selectedTicket.id) return t;
        return {
          ...t,
          status: isInternalNote ? t.status : 'WAITING_ON_CUSTOMER',
          messages: [...t.messages, newMessage],
        };
      }),
    );

    setSelectedTicket((prev) =>
      prev ? { ...prev, messages: [...prev.messages, newMessage] } : null,
    );
    setReplyText('');
    setIsInternalNote(false);
    setNotification('বার্তা সফলভাবে যোগ করা হয়েছে।');
  };

  const getSlaBadge = (ticket: TicketRow) => {
    switch (ticket.slaBreachStatus) {
      case 'OK':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
            ✓ {ticket.slaRemainingText}
          </span>
        );
      case 'WARNING':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200 animate-pulse">
            ⚠️ {ticket.slaRemainingText}
          </span>
        );
      case 'BREACHED':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200 font-mono">
            🚨 {ticket.slaRemainingText}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-amber-900 text-[11px] font-semibold tracking-wide mb-2">
            <span>🎧</span>
            <span>CUSTOMER SUPPORT &amp; SLA</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            সাপোর্ট কিউ ও এসএলএ ট্র্যাকার
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            শিক্ষাপ্রতিষ্ঠানের সমস্যা সমাধান, এসএলএ ব্রিচ মনিটরিং ও টিকিট-লিঙ্কড ইম্পারসনেশন
          </p>
        </div>
        <div className="flex items-center space-x-2 text-xs">
          <span className="text-slate-500 font-medium">জরুরি টিকিট:</span>
          <span className="px-3 py-1 bg-rose-50 text-rose-700 rounded-full border border-rose-200 font-black font-mono">
            {tickets.filter((t) => t.priority === 'URGENT').length} টি
          </span>
        </div>
      </div>

      {notification && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl text-emerald-900 text-xs font-semibold shadow-sm flex items-center justify-between">
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-emerald-700 hover:text-emerald-900 ml-3 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="w-full sm:w-72">
          <Input
            placeholder="টিকিট নম্বর, প্রতিষ্ঠান বা বিষয় দিয়ে খুঁজুন..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 text-xs rounded-xl"
          />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {['ALL', 'OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                statusFilter === st
                  ? 'bg-[#fce5b8] text-slate-900 border border-[#f3ce8e] shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              }`}
            >
              {st === 'ALL' && 'সকল'}
              {st === 'OPEN' && 'নতুন (Open)'}
              {st === 'IN_PROGRESS' && 'চলমান'}
              {st === 'WAITING_ON_CUSTOMER' && 'গ্রাহকের অপেক্ষায়'}
              {st === 'RESOLVED' && 'মীমাংসিত'}
            </button>
          ))}
        </div>
      </div>

      {/* Tickets Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-[#fcfaf6] border-b border-slate-200/80 text-slate-700 uppercase text-[11px] font-bold">
              <tr>
                <th className="px-5 py-3.5">টিকিট নম্বর ও প্রতিষ্ঠান</th>
                <th className="px-5 py-3.5">বিষয়</th>
                <th className="px-5 py-3.5">ক্যাটাগরি</th>
                <th className="px-5 py-3.5">অগ্রাধিকার</th>
                <th className="px-5 py-3.5">এসএলএ স্থিতি</th>
                <th className="px-5 py-3.5">দায়িত্বপ্রাপ্ত এজেন্ট</th>
                <th className="px-5 py-3.5 text-right">ইম্পারসনেশন / উত্তর</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTickets.map((tkt) => (
                <tr key={tkt.id} className="hover:bg-amber-50/30 transition-colors">
                  <td className="px-5 py-4">
                    <span className="font-mono font-bold text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/70 text-xs">
                      {tkt.ticketNumber}
                    </span>
                    <p className="font-bold text-slate-900 mt-1">{tkt.tenantName}</p>
                  </td>
                  <td className="px-5 py-4 max-w-xs truncate text-slate-800 font-semibold">
                    {tkt.subject}
                  </td>
                  <td className="px-5 py-4">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-slate-100 border border-slate-200 text-slate-700 font-medium">
                      {tkt.category}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        tkt.priority === 'URGENT'
                          ? 'bg-rose-50 text-rose-800 border border-rose-200'
                          : tkt.priority === 'HIGH'
                            ? 'bg-amber-50 text-amber-900 border border-amber-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {tkt.priority}
                    </span>
                  </td>
                  <td className="px-5 py-4">{getSlaBadge(tkt)}</td>
                  <td className="px-5 py-4 text-slate-600 font-mono text-[11px] font-medium">
                    {tkt.assignedAgent}
                  </td>
                  <td className="px-5 py-4 text-right space-x-2 rtl:space-x-reverse">
                    <button
                      type="button"
                      data-testid={`ticket-impersonate-btn-${tkt.id}`}
                      onClick={() => handleLaunchTicketImpersonation(tkt)}
                      className="px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold text-[11px] shadow-xs transition-colors"
                    >
                      🛡️ ইম্পারসনেট
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedTicket(tkt)}
                      className="px-3 py-1.5 rounded-xl bg-[#fce5b8] hover:bg-[#f6d99f] text-slate-900 font-bold text-[11px] border border-[#f3ce8e] shadow-xs transition-colors"
                    >
                      উত্তর দিন
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ticket Details & Thread Modal */}
      {selectedTicket && (
        <Modal
          isOpen={Boolean(selectedTicket)}
          onClose={() => setSelectedTicket(null)}
          title={`টিকিট #${selectedTicket.ticketNumber} - ${selectedTicket.subject}`}
          size="lg"
        >
          <div className="space-y-4 text-xs">
            {/* Ticket Meta Header */}
            <div className="p-4 bg-[#fcfaf6] rounded-2xl border border-amber-100 flex flex-wrap justify-between items-center gap-2">
              <div>
                <span className="text-slate-500 font-medium">প্রতিষ্ঠান: </span>
                <span className="text-slate-900 font-bold">{selectedTicket.tenantName}</span>
              </div>
              <div className="flex items-center space-x-2">
                <span>{getSlaBadge(selectedTicket)}</span>
                <button
                  type="button"
                  onClick={() => handleLaunchTicketImpersonation(selectedTicket)}
                  className="px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 font-bold text-[10px]"
                >
                  ইম্পারসনেট সেশন
                </button>
              </div>
            </div>

            {/* Messages Thread */}
            <div className="space-y-3 max-h-64 overflow-y-auto p-4 bg-slate-50/70 rounded-2xl border border-slate-200">
              {selectedTicket.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3.5 rounded-xl space-y-1 ${
                    msg.isInternalNote
                      ? 'bg-amber-50/90 border border-amber-200 text-amber-950'
                      : msg.role === 'TENANT'
                        ? 'bg-white border border-slate-200 text-slate-800 shadow-xs'
                        : 'bg-[#faf6ee] border border-amber-200/70 text-slate-900 shadow-xs'
                  }`}
                >
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="font-bold flex items-center space-x-1.5">
                      <span>{msg.sender}</span>
                      {msg.isInternalNote && (
                        <span className="bg-amber-400 text-slate-950 px-1.5 py-0.2 rounded font-black">
                          INTERNAL NOTE
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-slate-500">
                      {new Date(msg.sentAt).toLocaleTimeString('bn-BD')}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed">{msg.body}</p>
                </div>
              ))}
            </div>

            {/* Canned Replies */}
            <div className="space-y-1">
              <span className="text-[11px] text-slate-500 font-bold">
                প্রস্তুতকৃত উত্তর (Canned Replies):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {CANNED_REPLIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleApplyCanned(c.text)}
                    className="px-2.5 py-1 bg-white hover:bg-amber-50 text-slate-700 hover:text-slate-900 rounded-lg text-[10px] border border-slate-200 font-medium transition-colors"
                  >
                    + {c.title}
                  </button>
                ))}
              </div>
            </div>

            {/* Reply Input Form */}
            <form onSubmit={handleSendReply} className="space-y-3 pt-2 border-t border-slate-100">
              <div>
                <Textarea
                  placeholder="গ্রাহকের কাছে উত্তর লিখুন অথবা অভ্যন্তরীণ নোট প্রদান করুন..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={3}
                  required
                  className="bg-slate-50 border-slate-200 text-slate-900 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center space-x-2 text-amber-900 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isInternalNote}
                    onChange={(e) => setIsInternalNote(e.target.checked)}
                    className="rounded border-slate-300 text-amber-500 focus:ring-amber-400"
                  />
                  <span>অভ্যন্তরীণ গোপন নোট হিসেবে চিহ্নিত করুন (গ্রাহক দেখতে পাবে না)</span>
                </label>

                <div className="space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedTicket(null)}
                    className="rounded-xl border-slate-300 text-slate-700 font-bold hover:bg-slate-50 text-xs"
                  >
                    বন্ধ করুন
                  </Button>
                  <button
                    type="submit"
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold shadow-xs transition-all ${
                      isInternalNote
                        ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                        : 'bg-[#fce5b8] hover:bg-[#f6d99f] text-slate-900 border border-[#f3ce8e]'
                    }`}
                  >
                    {isInternalNote ? 'নোট সংরক্ষণ করুন' : 'উত্তর প্রেরণ করুন'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}
