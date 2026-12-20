'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { usePlatformAuth } from '@/lib/platform/platform-context';
import { apiClient } from '@/lib/api-client';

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

export default function PlatformSupportQueuePage() {
  const { startImpersonation } = usePlatformAuth();
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Active Ticket Thread
  const [selectedTicket, setSelectedTicket] = useState<TicketRow | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);
  const [cannedReplies, setCannedReplies] = useState<
    Array<{ id: string; title: string; text: string }>
  >([]);

  // Load live support ticket queue and canned replies from backend
  useEffect(() => {
    let isMounted = true;
    async function loadSupportData() {
      const [ticketsRes, cannedRes] = await Promise.allSettled([
        apiClient.get<{
          items?: Array<{
            id: string;
            ticketNumber: string;
            tenantId: string;
            tenant?: { name?: string; nameBn?: string };
            subject: string;
            category: string;
            priority: string;
            status: string;
            isSlaBreached?: boolean;
            slaDueAt?: string | null;
            assignedAgentId?: string | null;
            createdAt: string;
            messages?: Array<{
              id: string;
              senderName?: string;
              senderRole?: string;
              body: string;
              createdAt: string;
              isInternalNote?: boolean;
            }>;
          }>;
        }>('/api/v1/platform/support/tickets?limit=50', { skipAuthRefresh: true }),
        apiClient.get<Array<{ id: string; title: string; body: string }>>(
          '/api/v1/platform/support/canned-replies',
          { skipAuthRefresh: true },
        ),
      ]);

      if (
        isMounted &&
        ticketsRes.status === 'fulfilled' &&
        Array.isArray(ticketsRes.value?.items)
      ) {
        setTickets(
          ticketsRes.value.items.map((t) => ({
            id: t.id,
            ticketNumber: t.ticketNumber,
            tenantId: t.tenantId,
            tenantName: t.tenant?.nameBn || t.tenant?.name || t.tenantId,
            subject: t.subject,
            category: (['BILLING', 'ACADEMIC', 'GRADING', 'TECHNICAL', 'SECURITY'].includes(
              t.category,
            )
              ? t.category
              : 'TECHNICAL') as TicketRow['category'],
            priority: (['LOW', 'NORMAL', 'HIGH', 'URGENT'].includes(t.priority)
              ? t.priority
              : 'NORMAL') as TicketRow['priority'],
            status: (['OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED'].includes(t.status)
              ? t.status
              : 'OPEN') as TicketRow['status'],
            slaBreachStatus: t.isSlaBreached ? 'BREACHED' : 'OK',
            slaRemainingText: t.isSlaBreached ? 'SLA লঙ্ঘিত' : 'SLA সক্রিয়',
            assignedAgent: t.assignedAgentId || 'অনির্ধারিত',
            createdAt: t.createdAt,
            messages: (t.messages ?? []).map((m) => ({
              id: m.id,
              sender: m.senderName || m.senderRole || 'User',
              role:
                m.senderRole === 'SUPER_ADMIN'
                  ? 'SUPER_ADMIN'
                  : m.senderRole === 'AGENT'
                    ? 'AGENT'
                    : 'TENANT',
              body: m.body,
              sentAt: m.createdAt,
              isInternalNote: m.isInternalNote,
            })),
          })),
        );
      }

      if (isMounted && cannedRes.status === 'fulfilled' && Array.isArray(cannedRes.value)) {
        setCannedReplies(
          cannedRes.value.map((c) => ({
            id: c.id,
            title: c.title,
            text: c.body,
          })),
        );
      }
    }
    void loadSupportData();
    return () => {
      isMounted = false;
    };
  }, []);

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
    await apiClient
      .post(`/api/v1/platform/support/tickets/${ticket.id}/impersonate`, {
        reason,
        durationMinutes: 15,
      })
      .catch(() => null);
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

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;

    const trimmedBody = replyText.trim();
    try {
      await apiClient.post(`/api/v1/platform/support/tickets/${selectedTicket.id}/messages`, {
        body: trimmedBody,
        isInternalNote,
      });
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500) {
        setNotification(
          (err as { userMessage?: string })?.userMessage || 'বার্তা পাঠাতে সমস্যা হয়েছে।',
        );
        return;
      }
    }

    const newMessage = {
      id: `msg-${Date.now()}`,
      sender: isInternalNote ? 'Super Admin (Internal Note)' : 'Super Admin',
      role: 'SUPER_ADMIN' as const,
      body: trimmedBody,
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
                {cannedReplies.map((c) => (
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
