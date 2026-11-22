'use client';

import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { usePlatformAuth } from '@/lib/platform/platform-context';

export interface SupportTicketRow {
  id: string;
  ticketNumber: string;
  tenantId: string;
  tenantName: string;
  subject: string;
  category: 'BILLING' | 'ACADEMIC' | 'TECHNICAL' | 'ATTENDANCE' | 'SECURITY';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_CUSTOMER' | 'RESOLVED' | 'CLOSED';
  slaStatus: 'NORMAL' | 'APPROACHING_BREACH' | 'BREACHED';
  slaRemainingText: string;
  createdAt: string;
  lastMessageAt: string;
  assignedAgent: string;
  messages: Array<{
    id: string;
    sender: string;
    role: 'TENANT' | 'SUPPORT_AGENT' | 'SYSTEM';
    body: string;
    sentAt: string;
    isInternalNote?: boolean;
  }>;
}

const CANNED_REPLIES = [
  {
    id: 'c-1',
    title: 'পেমেন্ট গেটওয়ে পুনর্যাচাই সংক্রান্ত',
    text: 'সম্মানিত অ্যাডমিন, আপনার পেমেন্ট গেটওয়ে কনফিগারেশন নিরীক্ষা করা হয়েছে। অনুগ্রহ করে আবার টেস্ট ট্রানজেকশন চালিয়ে ফলাফল জানান।',
  },
  {
    id: 'c-2',
    title: 'ডাটা ইমপোর্ট ফরম্যাট সমাধান',
    text: 'অনুগ্রহ করে আমাদের স্ট্যান্ডার্ড এক্সেল টেমপ্লেট ডাউনলোড করে ইউনিক স্টুডেন্ট আইডি ও রোল নম্বর পূরণ করুন।',
  },
  {
    id: 'c-3',
    title: 'ইম্পারসনেশন সেশন নিরীক্ষা সমাপ্ত',
    text: 'আমরা আপনার অনুমোদিত টিকিটের প্রেক্ষিতে রিড-অনলি মোডে সেটিংস পর্যবেক্ষণ করেছি এবং কাঙ্ক্ষিত সমাধান প্রদান করা হয়েছে।',
  },
];

const INITIAL_TICKETS: SupportTicketRow[] = [
  {
    id: 'tkt-4521',
    ticketNumber: 'TKT-2026-04521',
    tenantId: 't-1001',
    tenantName: 'ঢাকা আইডিয়াল মডেল স্কুল',
    subject: 'গ্রেডিং পলিসি সেকশন সি এর ফলাফল গণনায় অমিল',
    category: 'ACADEMIC',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    slaStatus: 'APPROACHING_BREACH',
    slaRemainingText: '২৩ মিনিট বাকি',
    createdAt: '2026-11-22T08:15:00Z',
    lastMessageAt: '2026-11-22T08:30:00Z',
    assignedAgent: 'শরীফুল হাসান (L2 Support)',
    messages: [
      {
        id: 'm-1',
        sender: 'আবু বকর (অধ্যক্ষ)',
        role: 'TENANT',
        body: 'আমাদের নবম শ্রেণির মানবিক শাখার হিসাববিজ্ঞান বিষয়ের মোট জিপিএ গণনায় ২ জন শিক্ষার্থীর জন্য অমিল দেখাচ্ছে। অনুগ্রহ করে যাচাই করুন।',
        sentAt: '2026-11-22T08:15:00Z',
      },
      {
        id: 'm-2',
        sender: 'শরীফুল হাসান',
        role: 'SUPPORT_AGENT',
        isInternalNote: true,
        body: 'ইন্টারনাল নোট: গ্রেডিং ইঞ্জিন স্কেল v2 তে মানবিক শাখার অপশনাল সাবজেক্ট ওয়েটেজ ঠিক আছে কিনা ইম্পারসনেশন দিয়ে চেক করতে হবে।',
        sentAt: '2026-11-22T08:20:00Z',
      },
    ],
  },
  {
    id: 'tkt-4522',
    ticketNumber: 'TKT-2026-04522',
    tenantId: 't-1002',
    tenantName: 'দারুল উলুম কামিল মাদ্রাসা',
    subject: 'এসএমএস মাস্কিং আইডি সক্রিয়করণ বিলম্ব',
    category: 'TECHNICAL',
    priority: 'MEDIUM',
    status: 'OPEN',
    slaStatus: 'NORMAL',
    slaRemainingText: '২ ঘণ্টা ৪৫ মিনিট বাকি',
    createdAt: '2026-11-22T09:00:00Z',
    lastMessageAt: '2026-11-22T09:00:00Z',
    assignedAgent: 'তানিয়া সুলতানা',
    messages: [
      {
        id: 'm-3',
        sender: 'মাওলানা মাহমুদ (অ্যাডমিন)',
        role: 'TENANT',
        body: 'বিটিআরসি অনুমোদনের পর আমাদের প্রেরক আইডি MADRASA এখনও টেস্ট এসএমএস সেন্ড করতে পারছে না।',
        sentAt: '2026-11-22T09:00:00Z',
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
    slaStatus: 'BREACHED',
    slaRemainingText: 'SLA লঙ্ঘিত (+৪০ মিনিট)',
    createdAt: '2026-11-22T06:00:00Z',
    lastMessageAt: '2026-11-22T06:00:00Z',
    assignedAgent: 'অনির্ধারিত',
    messages: [
      {
        id: 'm-4',
        sender: 'মেজর (অব.) ইকবাল',
        role: 'TENANT',
        body: 'আমরা ব্যাংক স্লিপ আপলোড করেছি। একাউন্ট স্থগিতাদেশ তুলে নেওয়ার অনুরোধ করছি।',
        sentAt: '2026-11-22T06:00:00Z',
      },
    ],
  },
];

export default function PlatformSupportQueuePage() {
  const { startImpersonation } = usePlatformAuth();
  const [tickets, setTickets] = useState<SupportTicketRow[]>(INITIAL_TICKETS);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Selected Ticket Drawer / Modal
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketRow | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      const matchStatus = statusFilter === 'ALL' || t.status === statusFilter;
      const matchPriority = priorityFilter === 'ALL' || t.priority === priorityFilter;
      const matchSearch =
        search === '' ||
        t.ticketNumber.toLowerCase().includes(search.toLowerCase()) ||
        t.tenantName.toLowerCase().includes(search.toLowerCase()) ||
        t.subject.toLowerCase().includes(search.toLowerCase());
      return matchStatus && matchPriority && matchSearch;
    });
  }, [tickets, statusFilter, priorityFilter, search]);

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;

    const newMessage = {
      id: `m-${Date.now()}`,
      sender: 'সাপোর্ট স্পেশালিস্ট (Platform)',
      role: 'SUPPORT_AGENT' as const,
      body: replyText,
      sentAt: new Date().toISOString(),
      isInternalNote,
    };

    const updated = {
      ...selectedTicket,
      lastMessageAt: new Date().toISOString(),
      status: isInternalNote ? selectedTicket.status : ('WAITING_ON_CUSTOMER' as const),
      messages: [...selectedTicket.messages, newMessage],
    };

    setTickets((prev) => prev.map((t) => (t.id === selectedTicket.id ? updated : t)));
    setSelectedTicket(updated);
    setReplyText('');
    setNotification(
      isInternalNote
        ? 'অভ্যন্তরীণ গোপন নোট যুক্ত হয়েছে (গ্রাহক দেখতে পাবে না)।'
        : 'গ্রাহককে উত্তর পাঠানো হয়েছে।',
    );
  };

  const handleApplyCanned = (text: string) => {
    setReplyText(text);
  };

  const handleLaunchTicketImpersonation = (ticket: SupportTicketRow) => {
    startImpersonation({
      tenantId: ticket.tenantId,
      tenantName: ticket.tenantName,
      reason: `টিকিট #${ticket.ticketNumber}: ${ticket.subject}`,
      durationMinutes: 15,
      isReadOnly: true,
    });
    setNotification(
      `${ticket.tenantName}-এর জন্য টিকিট-লিঙ্কড রিড-অনলি ইম্পারসনেশন সেশন আরম্ভ করা হয়েছে।`,
    );
  };

  const getSlaBadge = (ticket: SupportTicketRow) => {
    switch (ticket.slaStatus) {
      case 'NORMAL':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
            ✓ {ticket.slaRemainingText}
          </span>
        );
      case 'APPROACHING_BREACH':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800 animate-pulse">
            ⚠️ {ticket.slaRemainingText}
          </span>
        );
      case 'BREACHED':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-950 text-rose-300 border border-rose-800 font-mono">
            🚨 {ticket.slaRemainingText}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">সাপোর্ট কিউ ও এসএলএ ট্র্যাকার</h2>
          <p className="text-xs text-slate-400 mt-1">
            শিক্ষাপ্রতিষ্ঠানের সমস্যা সমাধান, এসএলএ ব্রিচ মনিটরিং ও টিকিট-লিঙ্কড ইম্পারসনেশন
          </p>
        </div>
        <div className="flex items-center space-x-2 text-xs">
          <span className="text-slate-400">জরুরি টিকিট:</span>
          <span className="px-2.5 py-0.5 bg-rose-950 text-rose-300 rounded border border-rose-800 font-bold font-mono">
            {tickets.filter((t) => t.priority === 'URGENT').length} টি
          </span>
        </div>
      </div>

      {notification && (
        <div className="p-4 bg-emerald-950/60 border border-emerald-800/80 rounded-xl text-emerald-200 text-xs flex items-center justify-between">
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-emerald-400 hover:text-white ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="w-full sm:w-72">
          <Input
            placeholder="টিকিট নম্বর, প্রতিষ্ঠান বা বিষয় দিয়ে খুঁজুন..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {['ALL', 'OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                  : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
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
      <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-900 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">টিকিট নম্বর ও প্রতিষ্ঠান</th>
                <th className="px-4 py-3">বিষয়</th>
                <th className="px-4 py-3">ক্যাটাগরি</th>
                <th className="px-4 py-3">অগ্রাধিকার</th>
                <th className="px-4 py-3">এসএলএ স্থিতি</th>
                <th className="px-4 py-3">দায়িত্বপ্রাপ্ত এজেন্ট</th>
                <th className="px-4 py-3 text-right">ইম্পারসনেশন / উত্তর</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredTickets.map((tkt) => (
                <tr key={tkt.id} className="hover:bg-slate-900/40">
                  <td className="px-4 py-3">
                    <span className="font-mono font-bold text-indigo-400">{tkt.ticketNumber}</span>
                    <p className="font-semibold text-white mt-0.5">{tkt.tenantName}</p>
                  </td>
                  <td className="px-4 py-3 max-w-xs truncate text-slate-200 font-medium">
                    {tkt.subject}
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded text-[10px] bg-slate-900 border border-slate-800 text-slate-300">
                      {tkt.category}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        tkt.priority === 'URGENT'
                          ? 'bg-rose-950 text-rose-300 border border-rose-800'
                          : tkt.priority === 'HIGH'
                            ? 'bg-amber-950 text-amber-300 border border-amber-800'
                            : 'bg-slate-900 text-slate-300 border border-slate-800'
                      }`}
                    >
                      {tkt.priority}
                    </span>
                  </td>
                  <td className="px-4 py-3">{getSlaBadge(tkt)}</td>
                  <td className="px-4 py-3 text-slate-400 font-mono text-[11px]">
                    {tkt.assignedAgent}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 rtl:space-x-reverse">
                    <Button
                      type="button"
                      variant="outline"
                      data-testid={`ticket-impersonate-btn-${tkt.id}`}
                      onClick={() => handleLaunchTicketImpersonation(tkt)}
                      className="text-[11px] h-7 border-indigo-800 hover:bg-indigo-950 text-indigo-300 font-semibold"
                    >
                      🛡️ ইম্পারসনেট (টিকিট লিঙ্কড)
                    </Button>
                    <Button
                      type="button"
                      onClick={() => setSelectedTicket(tkt)}
                      className="bg-slate-800 hover:bg-slate-700 text-white text-[11px] h-7"
                    >
                      উত্তর দিন
                    </Button>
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
            <div className="p-3 bg-slate-900 rounded-lg flex flex-wrap justify-between items-center gap-2">
              <div>
                <span className="text-slate-400">প্রতিষ্ঠান: </span>
                <span className="text-white font-bold">{selectedTicket.tenantName}</span>
              </div>
              <div className="flex items-center space-x-2">
                <span>{getSlaBadge(selectedTicket)}</span>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleLaunchTicketImpersonation(selectedTicket)}
                  className="text-[10px] h-6 border-indigo-800 text-indigo-300"
                >
                  ইম্পারসনেট সেশন
                </Button>
              </div>
            </div>

            {/* Messages Thread */}
            <div className="space-y-3 max-h-64 overflow-y-auto p-3 bg-slate-950 rounded-xl border border-slate-800">
              {selectedTicket.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3 rounded-xl space-y-1 ${
                    msg.isInternalNote
                      ? 'bg-amber-950/30 border border-amber-900/50 text-amber-200'
                      : msg.role === 'TENANT'
                        ? 'bg-slate-900 border border-slate-800 text-slate-200'
                        : 'bg-indigo-950/40 border border-indigo-900/50 text-indigo-200'
                  }`}
                >
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="font-bold flex items-center space-x-1">
                      <span>{msg.sender}</span>
                      {msg.isInternalNote && (
                        <span className="bg-amber-500 text-slate-950 px-1 rounded font-bold">
                          INTERNAL NOTE
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-slate-400">
                      {new Date(msg.sentAt).toLocaleTimeString('bn-BD')}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed">{msg.body}</p>
                </div>
              ))}
            </div>

            {/* Canned Replies */}
            <div className="space-y-1">
              <span className="text-[11px] text-slate-400 font-medium">প্রস্তুতকৃত উত্তর (Canned Replies):</span>
              <div className="flex flex-wrap gap-1.5">
                {CANNED_REPLIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleApplyCanned(c.text)}
                    className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white rounded text-[10px] border border-slate-800"
                  >
                    + {c.title}
                  </button>
                ))}
              </div>
            </div>

            {/* Reply Input Form */}
            <form onSubmit={handleSendReply} className="space-y-3 pt-2 border-t border-slate-800">
              <div>
                <Textarea
                  placeholder="গ্রাহকের কাছে উত্তর লিখুন অথবা অভ্যন্তরীণ নোট প্রদান করুন..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={3}
                  required
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center space-x-2 text-amber-300 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isInternalNote}
                    onChange={(e) => setIsInternalNote(e.target.checked)}
                    className="rounded border-slate-700 text-amber-500 focus:ring-amber-500"
                  />
                  <span>অভ্যন্তরীণ গোপন নোট হিসেবে চিহ্নিত করুন (গ্রাহক দেখতে পাবে না)</span>
                </label>

                <div className="space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedTicket(null)}
                    className="text-slate-300 border-slate-700 text-xs"
                  >
                    বন্ধ করুন
                  </Button>
                  <Button
                    type="submit"
                    className={`${
                      isInternalNote
                        ? 'bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white font-semibold'
                    } text-xs`}
                  >
                    {isInternalNote ? 'নোট সংরক্ষণ করুন' : 'উত্তর প্রেরণ করুন'}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}
