'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { Modal } from '@/components/ui/modal';

interface RawConversation {
  id: string;
  guardianUserId: string;
  staffUserId: string;
  studentId: string | null;
  studentName?: string | null;
  conversationType: string;
  subject: string | null;
  isBlocked: boolean;
  lastMessageAt: string | null;
  unreadCount?: number;
  otherParticipant?: {
    userId: string;
    name: string;
    role: string;
  };
  createdAt: string;
  updatedAt: string;
}

interface RawMessage {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderName?: string;
  content: string;
  createdAt: string;
}

interface MessagingConfig {
  quietHoursEnabled: boolean;
  quietHoursStartUtc: string;
  quietHoursEndUtc: string;
  allowStudentMessaging: boolean;
}

interface RawTeacherRecord {
  id: string;
  userId?: string | null;
  nameBn?: string | null;
  nameEn?: string | null;
  designation?: string | null;
  department?: string | null;
}

interface TeacherRecipient {
  id: string;
  name: string;
  subject: string;
  role: string;
}

interface MessageItem {
  id: string;
  senderUserId: string;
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
  isBlocked: boolean;
}

function formatDhakaTime(isoDate?: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('bn-BD', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    day: 'numeric',
    month: 'short',
  });
}

function checkIsQuietHours(config: MessagingConfig | null): boolean {
  if (!config || !config.quietHoursEnabled) return false;
  const parseMinutes = (hhmm: string): number | null => {
    const parts = hhmm.split(':');
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
    return h * 60 + m;
  };
  const startMin = parseMinutes(config.quietHoursStartUtc);
  const endMin = parseMinutes(config.quietHoursEndUtc);
  if (startMin === null || endMin === null) return false;

  const now = new Date();
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  if (startMin <= endMin) {
    return nowMin >= startMin && nowMin < endMin;
  }
  return nowMin >= startMin || nowMin < endMin;
}

function formatConversationTypeBn(type: string): string {
  switch (type) {
    case 'PARENT_TEACHER':
      return 'শিক্ষক';
    case 'PARENT_PRINCIPAL':
      return 'প্রধান শিক্ষক';
    case 'PARENT_OFFICE':
      return 'অফিস ও প্রশাসন';
    case 'STUDENT_TEACHER':
      return 'বিষয় শিক্ষক';
    default:
      return 'প্রাতিষ্ঠানিক যোগাযোগ';
  }
}

export default function PortalMessagingPage() {
  const { user } = useAuth();
  const { activeChild, isGuardian } = usePortalChild();

  // Keep document title generic and safe - never leak message contents
  useEffect(() => {
    document.title = 'বার্তা ও যোগাযোগ | স্মার্ট ক্যাম্পাস';
  }, []);

  const [threads, setThreads] = useState<ConversationThread[]>([]);
  const [isLoadingThreads, setIsLoadingThreads] = useState<boolean>(true);
  const [threadsError, setThreadsError] = useState<string | null>(null);

  const [activeThreadId, setActiveThreadId] = useState<string>('');
  const [messagesByThread, setMessagesByThread] = useState<Record<string, MessageItem[]>>({});
  const [isLoadingMessages, setIsLoadingMessages] = useState<boolean>(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);

  const [config, setConfig] = useState<MessagingConfig | null>(null);
  const [allowedRecipients, setAllowedRecipients] = useState<TeacherRecipient[]>([]);

  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [newChatSubject, setNewChatSubject] = useState('');
  const [isCreatingChat, setIsCreatingChat] = useState(false);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [isReporting, setIsReporting] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);

  const [isTogglingBlock, setIsTogglingBlock] = useState(false);

  const mapConversation = useCallback(
    (raw: RawConversation): ConversationThread => {
      const otherUserId =
        raw.otherParticipant?.userId ||
        (user?.id && raw.guardianUserId === user.id ? raw.staffUserId : raw.guardianUserId);
      const roleLabel =
        raw.otherParticipant?.role || formatConversationTypeBn(raw.conversationType);
      const nameLabel =
        raw.otherParticipant?.name ||
        raw.subject ||
        `${formatConversationTypeBn(raw.conversationType)} (${otherUserId.slice(0, 8)})`;

      return {
        id: raw.id,
        recipientId: otherUserId,
        recipientName: nameLabel,
        recipientRole: roleLabel,
        ...(raw.subject ? { subjectInfo: raw.subject } : {}),
        lastMessage: raw.subject || 'বার্তা দেখতে ক্লিক করুন',
        lastUpdated: formatDhakaTime(raw.lastMessageAt || raw.updatedAt || raw.createdAt),
        unreadCount: raw.unreadCount ?? 0,
        isBlocked: Boolean(raw.isBlocked),
      };
    },
    [user?.id],
  );

  const loadInitialData = useCallback(async () => {
    setIsLoadingThreads(true);
    setThreadsError(null);
    try {
      const [convRes, cfgRes, teachersRes] = await Promise.all([
        apiClient.get<{ data?: RawConversation[] } | RawConversation[]>(
          '/api/v1/messaging/conversations?limit=50',
        ),
        apiClient.get<MessagingConfig>('/api/v1/messaging/config').catch(() => null),
        apiClient
          .get<{ data?: RawTeacherRecord[] } | RawTeacherRecord[]>('/api/v1/teachers?limit=50')
          .catch(() => null),
      ]);

      const rawConvs = Array.isArray(convRes)
        ? convRes
        : Array.isArray(convRes?.data)
          ? convRes.data
          : [];
      const mappedThreads = rawConvs.map(mapConversation);
      setThreads(mappedThreads);
      setActiveThreadId((prev) =>
        mappedThreads.some((t) => t.id === prev) ? prev : (mappedThreads[0]?.id ?? ''),
      );

      if (cfgRes) {
        setConfig(cfgRes);
      }

      const rawTeachers = Array.isArray(teachersRes)
        ? teachersRes
        : Array.isArray(teachersRes?.data)
          ? teachersRes.data
          : [];
      const mappedRecipients: TeacherRecipient[] = rawTeachers
        .filter((t) => Boolean(t.userId || t.id))
        .map((t) => ({
          id: t.userId || t.id,
          name: t.nameBn || t.nameEn || 'শিক্ষক',
          subject: t.department || 'একাডেমিক',
          role: t.designation || 'শিক্ষক',
        }));
      setAllowedRecipients(mappedRecipients);
      setSelectedRecipientId((prev) => prev || mappedRecipients[0]?.id || '');
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.userMessage
          : 'কথোপকথন তালিকা লোড করা সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setThreadsError(message);
    } finally {
      setIsLoadingThreads(false);
    }
  }, [mapConversation]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const loadMessages = useCallback(
    async (conversationId: string) => {
      if (!conversationId) return;
      setIsLoadingMessages(true);
      setMessagesError(null);
      try {
        const res = await apiClient.get<{ data?: RawMessage[] } | RawMessage[]>(
          `/api/v1/messaging/conversations/${encodeURIComponent(conversationId)}/messages?limit=50`,
        );
        const rawList = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        // Backend orders by createdAt desc; reverse to show chronologically
        const ordered = [...rawList].reverse().map((m): MessageItem => ({
          id: m.id,
          senderUserId: m.senderUserId,
          senderName: m.senderName || (m.senderUserId === user?.id ? 'আপনি' : 'প্রাপক'),
          text: m.content,
          sentAt: formatDhakaTime(m.createdAt),
          isSelf: Boolean(user?.id && m.senderUserId === user.id),
        }));
        setMessagesByThread((prev) => ({ ...prev, [conversationId]: ordered }));
        const latest = ordered[ordered.length - 1];
        if (latest) {
          setThreads((prev) =>
            prev.map((t) =>
              t.id === conversationId
                ? { ...t, lastMessage: latest.text, lastUpdated: latest.sentAt }
                : t,
            ),
          );
        }
      } catch (err) {
        const message =
          err instanceof ApiClientError ? err.userMessage : 'বার্তাসমূহ লোড করা সম্ভব হয়নি।';
        setMessagesError(message);
      } finally {
        setIsLoadingMessages(false);
      }
    },
    [user?.id],
  );

  useEffect(() => {
    if (activeThreadId) {
      void loadMessages(activeThreadId);
    }
  }, [activeThreadId, loadMessages]);

  const isQuietHours = checkIsQuietHours(config);
  const currentThread = threads.find((t) => t.id === activeThreadId) || null;
  const currentThreadMessages = activeThreadId ? messagesByThread[activeThreadId] || [] : [];

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !activeThreadId || isSending) return;

    setIsSending(true);
    setActionError(null);
    const content = inputText.trim();
    try {
      const sent = await apiClient.post<RawMessage>(
        `/api/v1/messaging/conversations/${encodeURIComponent(activeThreadId)}/messages`,
        { content },
      );
      const newMessage: MessageItem = {
        id: sent.id,
        senderUserId: sent.senderUserId,
        senderName: isGuardian ? 'অভিভাবক' : 'শিক্ষার্থী',
        text: sent.content,
        sentAt: formatDhakaTime(sent.createdAt),
        isSelf: true,
      };
      setMessagesByThread((prev) => ({
        ...prev,
        [activeThreadId]: [...(prev[activeThreadId] || []), newMessage],
      }));
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThreadId
            ? { ...t, lastMessage: newMessage.text, lastUpdated: newMessage.sentAt }
            : t,
        ),
      );
      setInputText('');
    } catch (err) {
      const message = err instanceof ApiClientError ? err.userMessage : 'বার্তা পাঠানো সম্ভব হয়নি।';
      setActionError(message);
    } finally {
      setIsSending(false);
    }
  };

  const handleStartNewChat = async () => {
    const recipientUserId = selectedRecipientId.trim();
    if (!recipientUserId || isCreatingChat) return;

    setIsCreatingChat(true);
    setActionError(null);
    try {
      const created = await apiClient.post<RawConversation>('/api/v1/messaging/conversations', {
        recipientUserId,
        ...(activeChild?.id ? { studentId: activeChild.id } : {}),
        ...(newChatSubject.trim() ? { subject: newChatSubject.trim() } : {}),
      });
      const mapped = mapConversation(created);
      setThreads((prev) => {
        const exists = prev.some((t) => t.id === mapped.id);
        return exists ? prev : [mapped, ...prev];
      });
      setActiveThreadId(mapped.id);
      setNewChatSubject('');
      setShowNewChatModal(false);
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.userMessage : 'নতুন কথোপকথন শুরু করা সম্ভব হয়নি।';
      setActionError(message);
    } finally {
      setIsCreatingChat(false);
    }
  };

  const handleToggleBlock = async () => {
    if (!currentThread || isTogglingBlock) return;
    setIsTogglingBlock(true);
    setActionError(null);
    try {
      if (currentThread.isBlocked) {
        await apiClient.delete(
          `/api/v1/messaging/block/${encodeURIComponent(currentThread.recipientId)}`,
        );
      } else {
        await apiClient.post('/api/v1/messaging/block', {
          blockedUserId: currentThread.recipientId,
        });
      }
      setThreads((prev) =>
        prev.map((t) => (t.id === currentThread.id ? { ...t, isBlocked: !t.isBlocked } : t)),
      );
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.userMessage : 'ব্লক স্ট্যাটাস পরিবর্তন করা যায়নি।';
      setActionError(message);
    } finally {
      setIsTogglingBlock(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentThread || !reportReason.trim() || isReporting) return;

    const targetMessage =
      [...currentThreadMessages].reverse().find((m) => !m.isSelf) ||
      currentThreadMessages[currentThreadMessages.length - 1];

    if (!targetMessage) {
      setActionError('রিপোর্ট করার মতো কোনো বার্তা এই কথোপকথনে পাওয়া যায়নি।');
      return;
    }

    setIsReporting(true);
    setActionError(null);
    try {
      await apiClient.post(
        `/api/v1/messaging/conversations/${encodeURIComponent(currentThread.id)}/messages/${encodeURIComponent(targetMessage.id)}/report`,
        { reason: reportReason.trim() },
      );
      setReportSuccess(true);
      setReportReason('');
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.userMessage : 'রিপোর্ট জমা দেওয়া সম্ভব হয়নি।';
      setActionError(message);
    } finally {
      setIsReporting(false);
    }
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
          onClick={() => {
            setActionError(null);
            setShowNewChatModal(true);
          }}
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
            <strong>বর্তমানে শান্ত সময় (Quiet Hours) চলছে:</strong> বার্তা প্রেরণ করা যাবে, তবে নির্ধারিত
            শান্ত সময়ে শিক্ষকদের ফোনে কোনো পুশ নোটিফিকেশন যাবে না।
          </span>
        </div>
      )}

      {/* Action / Load Error */}
      {(threadsError || actionError) && (
        <div
          role="alert"
          className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-center justify-between gap-3"
        >
          <span>{actionError || threadsError}</span>
          {threadsError && (
            <button
              type="button"
              onClick={() => void loadInitialData()}
              className="px-3 py-1 bg-white border border-red-300 text-red-700 rounded-lg font-semibold whitespace-nowrap"
            >
              আবার চেষ্টা করুন
            </button>
          )}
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
            {isLoadingThreads ? (
              <div className="p-6 text-center text-slate-400 text-xs">কথোপকথন লোড হচ্ছে...</div>
            ) : threads.length === 0 ? (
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-slate-900 truncate">
                      {t.recipientName}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono whitespace-nowrap">
                      {t.lastUpdated}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">
                    {t.subjectInfo ? `${t.subjectInfo} • ` : ''}
                    {t.recipientRole}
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
                    {currentThread.subjectInfo
                      ? `${currentThread.subjectInfo} (${currentThread.recipientRole})`
                      : currentThread.recipientRole}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentThreadMessages.length === 0}
                    onClick={() => {
                      setReportSuccess(false);
                      setReportReason('');
                      setReportModalOpen(true);
                    }}
                    className="text-xs text-amber-700 hover:text-amber-900 border border-amber-200 px-2.5 py-1 rounded-lg bg-amber-50 disabled:opacity-50"
                  >
                    রিপোর্ট করুন
                  </button>
                  <button
                    type="button"
                    disabled={isTogglingBlock}
                    onClick={() => void handleToggleBlock()}
                    className={`text-xs px-2.5 py-1 rounded-lg border font-medium disabled:opacity-50 ${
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
                {isLoadingMessages ? (
                  <div className="text-center text-slate-400 text-xs py-8">বার্তা লোড হচ্ছে...</div>
                ) : messagesError ? (
                  <div className="text-center text-red-600 text-xs py-8">{messagesError}</div>
                ) : currentThreadMessages.length === 0 ? (
                  <div className="text-center text-slate-400 text-xs py-8">
                    এখনো কোনো বার্তা বিনিময় হয়নি। নিচ থেকে প্রথম বার্তা পাঠান।
                  </div>
                ) : (
                  currentThreadMessages.map((msg) => (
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
                  ))
                )}
              </div>

              {/* Message Input Box */}
              {currentThread.isBlocked ? (
                <div className="p-4 bg-slate-100 text-center text-xs text-slate-500 border-t border-slate-200 font-semibold">
                  এই ব্যবহারকারীকে ব্লক করা হয়েছে। নতুন বার্তা পাঠাতে আনব্লক করুন।
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSendMessage(e)}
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
                    disabled={!inputText.trim() || isSending}
                    className="px-5 py-2.5 bg-brand-primary text-white rounded-none text-xs sm:text-sm font-semibold hover:bg-brand-primary/90 disabled:opacity-50 transition-all"
                  >
                    {isSending ? 'পাঠানো হচ্ছে...' : 'প্রেরণ'}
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

      {/* New Conversation Modal */}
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
            {allowedRecipients.length > 0 ? (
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
            ) : (
              <input
                type="text"
                value={selectedRecipientId}
                onChange={(e) => setSelectedRecipientId(e.target.value)}
                placeholder="প্রাপকের ইউজার আইডি (UUID) লিখুন..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">বিষয় (ঐচ্ছিক)</label>
            <input
              type="text"
              value={newChatSubject}
              onChange={(e) => setNewChatSubject(e.target.value)}
              placeholder="যেমন: বাড়ির কাজ বা উপস্থিতি সংক্রান্ত..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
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
              disabled={!selectedRecipientId.trim() || isCreatingChat}
              onClick={() => void handleStartNewChat()}
              className="px-4 py-2 bg-brand-primary text-white rounded-lg text-xs font-semibold disabled:opacity-50"
            >
              {isCreatingChat ? 'শুরু হচ্ছে...' : 'কথোপকথন শুরু করুন'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Report Modal */}
      <Modal
        isOpen={reportModalOpen}
        onClose={() => {
          setReportModalOpen(false);
          setReportSuccess(false);
        }}
        title="অনুপযুক্ত বার্তা রিপোর্ট করুন"
      >
        <form onSubmit={(e) => void handleReportSubmit(e)} className="space-y-4">
          <p className="text-xs text-slate-600">
            কোনো অনভিপ্রেত, অসদাচরণ বা নীতিমালার পরিপন্থী বার্তা পাওয়া গেলে প্রধান শিক্ষকের মডারেশন কিউতে
            পর্যালোচনার জন্য জমা দিন।
          </p>

          {reportSuccess ? (
            <div className="space-y-3">
              <div className="p-3 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-semibold">
                ✓ রিপোর্টটি সফলভাবে মডারেশন টিমের নিকট পাঠানো হয়েছে।
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setReportModalOpen(false);
                    setReportSuccess(false);
                  }}
                  className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>
          ) : (
            <>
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
                  disabled={isReporting || !reportReason.trim()}
                  className="px-4 py-2 bg-red-600 text-white rounded-none text-xs font-semibold disabled:opacity-50"
                >
                  {isReporting ? 'জমা হচ্ছে...' : 'রিপোর্ট জমা দিন'}
                </button>
              </div>
            </>
          )}
        </form>
      </Modal>
    </div>
  );
}
