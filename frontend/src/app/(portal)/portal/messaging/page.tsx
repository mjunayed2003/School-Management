'use client';

import React, { useState, useEffect } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { Modal } from '@/components/ui/modal';

interface TeacherRecipient {
  id: string;
  name: string;
  subject: string;
  role: string;
}

interface MessageItem {
  id: string;
  senderRole: 'GUARDIAN' | 'TEACHER' | 'ADMIN';
  senderName: string;
  text: string;
  sentAt: string;
  isSelf: boolean;
}

interface ConversationThread {
  id: string;
  recipientId: string;
  recipientName: string;
  recipientRole: string;
  subjectInfo?: string;
  lastMessage: string;
  lastUpdated: string;
  unreadCount: number;
  isBlocked?: boolean;
}

export default function PortalMessagingPage() {
  const { activeChild, isGuardian } = usePortalChild();

  // Keep document title generic and safe - never leak message contents
  useEffect(() => {
    document.title = 'বার্তা ও যোগাযোগ | স্মার্ট ক্যাম্পাস';
  }, []);

  // Allowed teachers strictly derived from child's enrolled class/section
  const allowedRecipients: TeacherRecipient[] = [
    {
      id: 'tch-01',
      name: 'মোঃ আব্দুল্লাহ স্যার',
      subject: 'সাধারণ গণিত',
      role: 'শ্রেণি শিক্ষক (Class Teacher)',
    },
    {
      id: 'tch-02',
      name: 'তানজিলা তাসনিম ম্যাম',
      subject: 'ইংরেজি',
      role: 'বিষয় শিক্ষক',
    },
    {
      id: 'tch-03',
      name: 'নাসরিন জাহান ম্যাম',
      subject: 'বাংলা',
      role: 'বিষয় শিক্ষক',
    },
    {
      id: 'adm-01',
      name: 'প্রধান শিক্ষক / প্রশাসন সেল',
      subject: 'প্রাতিষ্ঠানিক অফিস',
      role: 'অফিস ও প্রশাসন',
    },
  ];

  const [threads, setThreads] = useState<ConversationThread[]>([
    {
      id: 'conv-1',
      recipientId: 'tch-01',
      recipientName: 'মোঃ আব্দুল্লাহ স্যার',
      recipientRole: 'শ্রেণি শিক্ষক (Class Teacher)',
      subjectInfo: 'সাধারণ গণিত',
      lastMessage: 'আগামীকালের ক্লাসে অতিরিক্ত খাতা আনতে বলবেন।',
      lastUpdated: '১০:৪৫ AM',
      unreadCount: 0,
      isBlocked: false,
    },
    {
      id: 'conv-2',
      recipientId: 'adm-01',
      recipientName: 'প্রধান শিক্ষক / প্রশাসন সেল',
      recipientRole: 'অফিস ও প্রশাসন',
      subjectInfo: 'প্রাতিষ্ঠানিক অফিস',
      lastMessage: 'ফি সংক্রান্ত আপনার আবেদনটি গৃহীত হয়েছে।',
      lastUpdated: 'গতকাল',
      unreadCount: 1,
      isBlocked: false,
    },
  ]);

  const [activeThreadId, setActiveThreadId] = useState<string>('conv-1');
  const [messages, setMessages] = useState<Record<string, MessageItem[]>>({
    'conv-1': [
      {
        id: 'msg-1',
        senderRole: 'GUARDIAN',
        senderName: 'অভিভাবক',
        text: 'আসসালামু আলাইকুম স্যার, গণিত বাড়ির কাজের বিষয়ে একটি বিষয় জানার ছিল।',
        sentAt: '১০:৩০ AM',
        isSelf: true,
      },
      {
        id: 'msg-2',
        senderRole: 'TEACHER',
        senderName: 'মোঃ আব্দুল্লাহ স্যার',
        text: 'ওয়ালাইকুম আসসালাম। বলুন, কীভাবে সাহায্য করতে পারি?',
        sentAt: '১০:৩৫ AM',
        isSelf: false,
      },
      {
        id: 'msg-3',
        senderRole: 'TEACHER',
        senderName: 'মোঃ আব্দুল্লাহ স্যার',
        text: 'আগামীকালের ক্লাসে অতিরিক্ত খাতা আনতে বলবেন।',
        sentAt: '১০:৪৫ AM',
        isSelf: false,
      },
    ],
    'conv-2': [
      {
        id: 'msg-4',
        senderRole: 'ADMIN',
        senderName: 'প্রধান শিক্ষক / প্রশাসন সেল',
        text: 'ফি সংক্রান্ত আপনার আবেদনটি গৃহীত হয়েছে। ধন্যবাদ।',
        sentAt: 'গতকাল ০৩:১৫ PM',
        isSelf: false,
      },
    ],
  });

  const [inputText, setInputText] = useState('');
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [selectedRecipientId, setSelectedRecipientId] = useState(allowedRecipients[0]?.id || '');
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportSuccess, setReportSuccess] = useState(false);

  // Quiet hours active check (e.g. 8 PM - 7 AM)
  const currentHour = new Date().getHours();
  const isQuietHours = currentHour >= 20 || currentHour < 7;

  const currentThread = threads.find((t) => t.id === activeThreadId);
  const currentThreadMessages = activeThreadId ? messages[activeThreadId] || [] : [];

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !activeThreadId) return;

    const newMessage: MessageItem = {
      id: `msg-${Date.now()}`,
      senderRole: 'GUARDIAN',
      senderName: isGuardian ? 'অভিভাবক' : 'শিক্ষার্থী',
      text: inputText.trim(),
      sentAt: new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
      isSelf: true,
    };

    setMessages((prev) => ({
      ...prev,
      [activeThreadId]: [...(prev[activeThreadId] || []), newMessage],
    }));

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThreadId
          ? {
              ...t,
              lastMessage: inputText.trim(),
              lastUpdated: newMessage.sentAt,
            }
          : t,
      ),
    );

    setInputText('');
  };

  const handleStartNewChat = () => {
    const targetRecipient = allowedRecipients.find((r) => r.id === selectedRecipientId);
    if (!targetRecipient) return;

    const existingThread = threads.find((t) => t.recipientId === targetRecipient.id);
    if (existingThread) {
      setActiveThreadId(existingThread.id);
      setShowNewChatModal(false);
      return;
    }

    const newThreadId = `conv-${Date.now()}`;
    const newThread: ConversationThread = {
      id: newThreadId,
      recipientId: targetRecipient.id,
      recipientName: targetRecipient.name,
      recipientRole: targetRecipient.role,
      subjectInfo: targetRecipient.subject,
      lastMessage: 'নতুন কথোপকথন শুরু হয়েছে',
      lastUpdated: 'এইমাত্র',
      unreadCount: 0,
      isBlocked: false,
    };

    setThreads((prev) => [newThread, ...prev]);
    setMessages((prev) => ({ ...prev, [newThreadId]: [] }));
    setActiveThreadId(newThreadId);
    setShowNewChatModal(false);
  };

  const handleToggleBlock = () => {
    if (!currentThread) return;
    setThreads((prev) =>
      prev.map((t) => (t.id === currentThread.id ? { ...t, isBlocked: !t.isBlocked } : t)),
    );
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setReportSuccess(true);
    setTimeout(() => {
      setReportModalOpen(false);
      setReportSuccess(false);
      setReportReason('');
    }, 1500);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            শিক্ষক ও অভিভাবক সরাসরি যোগাযোগ
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {isGuardian && activeChild
              ? `${activeChild.nameBn || activeChild.nameEn}-এর নির্ধারিত বিষয়ভিত্তিক শিক্ষকদের সাথে বার্তা বিনিময়`
              : 'নির্ধারিত শিক্ষকদের সাথে নিরাপদ বার্তা বিনিময়'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewChatModal(true)}
          className="px-4 py-2 bg-brand-primary text-white rounded-xl text-xs font-semibold hover:bg-brand-primary/90 transition-all self-start sm:self-auto"
        >
          + নতুন বার্তা লিখুন
        </button>
      </div>

      {/* Quiet Hours Banner */}
      {isQuietHours && (
        <div
          role="status"
          className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 flex items-center gap-2"
        >
          <span>🌙</span>
          <span>
            <strong>বর্তমানে শান্ত সময় (Quiet Hours) চলছে:</strong> বার্তা প্রেরণ করা যাবে, তবে রাত ৮টা
            হতে সকাল ৭টা পর্যন্ত শিক্ষকদের ফোনে কোনো পুশ নোটিফিকেশন যাবে না।
          </span>
        </div>
      )}

      {/* Main Messaging Layout */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs grid grid-cols-1 md:grid-cols-3 min-h-[500px]">
        {/* Left Column: Conversation Threads */}
        <div className="border-r border-slate-100 flex flex-col">
          <div className="p-3 border-b border-slate-100 bg-slate-50/50">
            <span className="text-xs font-bold text-slate-600">কথোপকথন তালিকা</span>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {threads.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-xs">কোনো বার্তা নেই।</div>
            ) : (
              threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveThreadId(t.id)}
                  className={`w-full text-left p-4 transition-colors flex flex-col gap-1 ${
                    activeThreadId === t.id
                      ? 'bg-brand-primary/10 border-l-4 border-brand-primary'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-900 truncate">
                      {t.recipientName}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">{t.lastUpdated}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">
                    {t.subjectInfo} • {t.recipientRole}
                  </div>
                  <div className="text-xs text-slate-600 truncate mt-0.5">{t.lastMessage}</div>
                  {t.isBlocked && (
                    <span className="text-[10px] text-red-600 font-bold mt-1">🚫 ব্লকড</span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Chat Window */}
        <div className="md:col-span-2 flex flex-col justify-between bg-slate-50/30">
          {currentThread ? (
            <>
              {/* Chat Header */}
              <div className="p-4 bg-white border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-sm text-slate-900">
                    {currentThread.recipientName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {currentThread.subjectInfo} ({currentThread.recipientRole})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReportModalOpen(true)}
                    className="text-xs text-amber-700 hover:text-amber-900 border border-amber-200 px-2.5 py-1 rounded-lg bg-amber-50"
                  >
                    রিপোর্ট করুন
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleBlock}
                    className={`text-xs px-2.5 py-1 rounded-lg border font-medium ${
                      currentThread.isBlocked
                        ? 'bg-red-50 text-red-700 border-red-300'
                        : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {currentThread.isBlocked ? 'আনব্লক করুন' : 'ব্লক করুন'}
                  </button>
                </div>
              </div>

              {/* Message Feed */}
              <div className="flex-1 p-4 overflow-y-auto space-y-3">
                {currentThreadMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.isSelf ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed ${
                        msg.isSelf
                          ? 'bg-brand-primary text-white rounded-br-xs'
                          : 'bg-white text-slate-800 border border-slate-200 rounded-bl-xs shadow-2xs'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1 px-1">{msg.sentAt}</div>
                  </div>
                ))}
              </div>

              {/* Message Input Box */}
              {currentThread.isBlocked ? (
                <div className="p-4 bg-slate-100 text-center text-xs text-slate-500 border-t border-slate-200 font-semibold">
                  এই ব্যবহারকারীকে ব্লক করা হয়েছে। নতুন বার্তা পাঠাতে আনব্লক করুন।
                </div>
              ) : (
                <form
                  onSubmit={handleSendMessage}
                  className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="বার্তা লিখুন (শুধুমাত্র পাঠ্য, কোনো গোপনীয় কোড নয়)..."
                    className="flex-1 px-4 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                  <button
                    type="submit"
                    disabled={!inputText.trim()}
                    className="px-5 py-2.5 bg-brand-primary text-white rounded-xl text-xs sm:text-sm font-semibold hover:bg-brand-primary/90 disabled:opacity-50 transition-all"
                  >
                    প্রেরণ
                  </button>
                </form>
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-slate-400 text-xs">
              কথোপকথন দেখতে বাম পাশ থেকে একটি নির্বাচন করুন।
            </div>
          )}
        </div>
      </div>

      {/* New Conversation Modal: Strictly limited to Child's Teachers */}
      <Modal
        isOpen={showNewChatModal}
        onClose={() => setShowNewChatModal(false)}
        title="নতুন বার্তা শুরু করুন"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            নিরাপত্তা ও সুরক্ষার স্বার্থে অভিভাবক ও শিক্ষার্থী শুধুমাত্র সন্তানের নির্ধারিত শ্রেণি শিক্ষক, বিষয়
            শিক্ষক অথবা প্রধান কার্যালয়ে সরাসরি বার্তা পাঠাতে পারেন।
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              প্রাপক শিক্ষক বা দপ্তর নির্বাচন করুন *
            </label>
            <select
              value={selectedRecipientId}
              onChange={(e) => setSelectedRecipientId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            >
              {allowedRecipients.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} — {r.subject} ({r.role})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowNewChatModal(false)}
              className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={handleStartNewChat}
              className="px-4 py-2 bg-brand-primary text-white rounded-lg text-xs font-semibold"
            >
              কথোপকথন শুরু করুন
            </button>
          </div>
        </div>
      </Modal>

      {/* Report Modal */}
      <Modal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        title="অনুপযুক্ত বার্তা রিপোর্ট করুন"
      >
        <form onSubmit={handleReportSubmit} className="space-y-4">
          <p className="text-xs text-slate-600">
            কোনো অনভিপ্রেত, অসদাচরণ বা নীতিমালার পরিপন্থী বার্তা পাওয়া গেলে প্রধান শিক্ষকের মডারেশন কিউতে
            পর্যালোচনার জন্য জমা দিন।
          </p>

          {reportSuccess && (
            <div className="p-3 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-semibold">
              ✓ রিপোর্টটি সফলভাবে মডারেশন টিমের নিকট পাঠানো হয়েছে।
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              রিপোর্টের কারণ বা বিবরণ লিখুন *
            </label>
            <textarea
              rows={3}
              required
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="কী কারণে এই বার্তা রিপোর্ট করছেন তা সংক্ষেপে লিখুন..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReportModalOpen(false)}
              className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-red-600 text-white rounded-lg text-xs font-semibold"
            >
              রিপোর্ট জমা দিন
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
