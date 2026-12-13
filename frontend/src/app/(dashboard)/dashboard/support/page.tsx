'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  LockIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';
import { apiClient, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { ConversationModal, CreateTicketModal, RatingModal } from './_components/SupportModals';
import { SupportTicketsTable } from './_components/SupportTicketsTable';
import {
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  extractErrorMessage,
  type TicketCategory,
  type TicketItem,
  type TicketListResponse,
  type TicketPriority,
} from './_components/types';

const REQUIRED_ANY_PERMISSIONS = ['support.read', 'support.create'];

export default function TenantSupportPage() {
  const { hasAnyPermission } = useAuth();
  const { bi } = useDashboardI18n();
  const canAccess = hasAnyPermission(REQUIRED_ANY_PERMISSIONS);

  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [isLoading, setIsLoading] = useState(canAccess);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ en: string; bn: string } | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedTicket, setSelectedTicket] = useState<TicketItem | null>(null);
  const [isLoadingThread, setIsLoadingThread] = useState(false);
  const [ratingTicket, setRatingTicket] = useState<TicketItem | null>(null);

  const loadTickets = useCallback(async () => {
    if (!canAccess) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '20',
      });
      if (statusFilter) qs.set('status', statusFilter);
      if (categoryFilter) qs.set('category', categoryFilter);

      const res = await apiClient.get<TicketListResponse | TicketItem[]>(
        `/api/v1/support/tickets?${qs.toString()}`,
      );
      if (Array.isArray(res)) {
        setTickets(res);
        setTotal(res.length);
        setTotalPages(1);
      } else {
        const list = res.items ?? res.data ?? [];
        setTickets(list);
        setTotal(res.total ?? list.length);
        setTotalPages(Math.max(1, res.totalPages ?? 1));
      }
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(
          err,
          bi('Failed to load support tickets.', 'সাপোর্ট টিকিট লোড করতে ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }, [bi, canAccess, categoryFilter, page, statusFilter]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const handleRefresh = async () => {
    setRefreshing(true);
    clearApiCache('/api/v1/support');
    try {
      await loadTickets();
    } finally {
      setRefreshing(false);
    }
  };

  const openTicketConversation = async (ticket: TicketItem) => {
    setSelectedTicket(ticket);
    setIsLoadingThread(true);
    setErrorMessage(null);
    try {
      const details = await apiClient.get<TicketItem>(
        `/api/v1/support/tickets/${encodeURIComponent(ticket.id)}`,
      );
      setSelectedTicket(details);
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(
          err,
          bi('Failed to load ticket conversation.', 'টিকিটের কথোপকথন লোড করতে ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setIsLoadingThread(false);
    }
  };

  const handleCreateTicket = async (payload: {
    subject: string;
    category: TicketCategory;
    priority: TicketPriority;
    description: string;
  }) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const created = await apiClient.post<TicketItem>('/api/v1/support/tickets', payload);
      setIsCreateModalOpen(false);
      setNotification({
        en: `Ticket #${created.ticketNumber ?? ''} has been opened successfully. Our support team will contact you soon.`,
        bn: `টিকিট #${created.ticketNumber ?? ''} সফলভাবে খোলা হয়েছে। আমাদের সাপোর্ট টিম দ্রুত যোগাযোগ করবে।`,
      });
      clearApiCache('/api/v1/support');
      await loadTickets();
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(
          err,
          bi('Failed to submit support ticket.', 'সাপোর্ট টিকিট জমা দিতে ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendReply = async (ticketId: string, content: string) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.post(`/api/v1/support/tickets/${encodeURIComponent(ticketId)}/messages`, {
        content,
      });
      clearApiCache('/api/v1/support');
      const updated = await apiClient.get<TicketItem>(
        `/api/v1/support/tickets/${encodeURIComponent(ticketId)}`,
      );
      setSelectedTicket(updated);
      setNotification({
        en: 'Your message has been sent to the support team successfully.',
        bn: 'সাপোর্ট টিমের উদ্দেশ্যে আপনার বার্তা সফলভাবে পাঠানো হয়েছে।',
      });
      await loadTickets();
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(err, bi('Failed to send reply.', 'উত্তর পাঠাতে ব্যর্থ হয়েছে।')),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitRating = async (ticketId: string, rating: number, feedback?: string) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.post(`/api/v1/support/tickets/${encodeURIComponent(ticketId)}/rate`, {
        rating,
        ...(feedback ? { feedback } : {}),
      });
      setRatingTicket(null);
      setNotification({
        en: 'Thank you for your valuable rating!',
        bn: 'আপনার মূল্যবান মূল্যায়নের জন্য ধন্যবাদ!',
      });
      clearApiCache('/api/v1/support');
      await loadTickets();
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(err, bi('Failed to submit rating.', 'রেটিং দাখিল করতে ব্যর্থ হয়েছে।')),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={REQUIRED_ANY_PERMISSIONS}
      fallback={
        <div className="bg-white border border-slate-200 rounded-none p-8 text-center space-y-2">
          <div className="mx-auto w-10 h-10 bg-slate-100 flex items-center justify-center">
            <LockIcon className="w-5 h-5 text-slate-600" />
          </div>
          <h1 className="text-base font-bold text-slate-900">
            {bi('Access Denied — Support Tickets', 'প্রবেশাধিকার নেই — সাপোর্ট টিকিট')}
          </h1>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {bi(
              'Support tickets are restricted to authorized institutional staff with support permissions.',
              'প্ল্যাটফর্ম সাপোর্ট টিকিট কেবল অনুমোদিত প্রতিষ্ঠান কর্মকর্তাদের জন্য সংরক্ষিত।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center shrink-0">
              <ShieldCheckIcon className="w-5 h-5 text-[#2E7D32]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {bi('Support Tickets & Technical Assistance', 'সাপোর্ট টিকিট ও প্রযুক্তিগত সহায়তা')}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Create a ticket for any help with software usage, billing, or academic configuration',
                  'সফটওয়্যার ব্যবহার, বিলিং বা একাডেমিক কনফিগারেশনে যেকোনো সহায়তার জন্য টিকিট তৈরি করুন',
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing || isLoading}
              className={OUTLINE_BTN_CLASS}
            >
              {refreshing || isLoading
                ? bi('Refreshing...', 'লোড হচ্ছে...')
                : bi('Refresh', 'রিফ্রেশ')}
            </button>
            <Can permission="support.create">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(true)}
                className={PRIMARY_BTN_CLASS}
              >
                {bi('+ New Support Ticket', '+ নতুন সাপোর্ট টিকিট')}
              </button>
            </Can>
          </div>
        </div>

        {/* Strict PII Warning Banner */}
        <div className="p-3.5 bg-amber-50 border-l-4 border-amber-500 text-amber-900 text-xs flex items-start gap-3">
          <AlertTriangleIcon className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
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

        {errorMessage ? (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label={bi('Dismiss error', 'ত্রুটি বন্ধ করুন')}
              className="text-red-600 hover:text-red-900 ml-3"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        ) : null}

        {notification ? (
          <div className="p-3 bg-[#EDF7EE] border border-[#2E7D32]/30 text-[#2E7D32] text-xs font-medium flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              <span>{bi(notification.en, notification.bn)}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotification(null)}
              aria-label={bi('Dismiss notification', 'বিজ্ঞপ্তি বন্ধ করুন')}
              className="text-[#2E7D32] hover:opacity-75 ml-3"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        ) : null}

        <SupportTicketsTable
          bi={bi}
          tickets={tickets}
          total={total}
          page={page}
          totalPages={totalPages}
          statusFilter={statusFilter}
          categoryFilter={categoryFilter}
          isLoading={isLoading}
          onStatusFilterChange={(next) => {
            setStatusFilter(next);
            setPage(1);
          }}
          onCategoryFilterChange={(next) => {
            setCategoryFilter(next);
            setPage(1);
          }}
          onPageChange={setPage}
          onOpenConversation={(t) => void openTicketConversation(t)}
          onOpenRating={(t) => setRatingTicket(t)}
        />

        <CreateTicketModal
          isOpen={isCreateModalOpen}
          isSubmitting={isSubmitting}
          bi={bi}
          onClose={() => setIsCreateModalOpen(false)}
          onCreateTicket={handleCreateTicket}
        />

        <ConversationModal
          ticket={selectedTicket}
          isLoadingThread={isLoadingThread}
          isSubmitting={isSubmitting}
          bi={bi}
          onClose={() => setSelectedTicket(null)}
          onSendReply={handleSendReply}
        />

        <RatingModal
          ticket={ratingTicket}
          isSubmitting={isSubmitting}
          bi={bi}
          onClose={() => setRatingTicket(null)}
          onSubmitRating={handleSubmitRating}
        />
      </div>
    </Can>
  );
}
