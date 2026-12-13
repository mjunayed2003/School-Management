'use client';

import React from 'react';
import { AlertTriangleIcon, ShieldCheckIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type BiHelper,
  type EmergencyHealthSummary,
  type StudentDirectoryItem,
} from './types';

interface Props {
  students: StudentDirectoryItem[];
  searchQuery: string;
  loading: boolean;
  loadingEmergencyId: string | null;
  emergencyCards: Record<string, EmergencyHealthSummary>;
  onSearchChange: (q: string) => void;
  onLoadEmergencyCard: (studentId: string) => Promise<void>;
  bi: BiHelper;
}

export function HealthEmergencyTab({
  students,
  searchQuery,
  loading,
  loadingEmergencyId,
  emergencyCards,
  onSearchChange,
  onLoadEmergencyCard,
  bi,
}: Props) {
  return (
    <div className="space-y-4">
      <div
        className={`${CARD_CLASS} p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3`}
      >
        <div className="w-full sm:w-80">
          <label
            htmlFor="health-emergency-search"
            className="block text-[11px] font-semibold text-slate-600 mb-1"
          >
            {bi('Search Student (Name / Code / Roll)', 'শিক্ষার্থী খুঁজুন (নাম / কোড / রোল)')}
          </label>
          <input
            id="health-emergency-search"
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={bi('Search by roll, code, or name...', 'রোল, কোড বা নাম দিয়ে খুঁজুন...')}
            className={INPUT_CLASS}
          />
        </div>
        <p className="text-xs text-slate-500">
          {bi(
            'Each emergency card read is audit-logged and exposes only allergy & emergency guardian contact details.',
            'প্রতিটি জরুরি কার্ড দেখা অডিট লগে রেকর্ড হয় এবং শুধু এলার্জি ও জরুরি যোগাযোগ দেখায়।',
          )}
        </p>
      </div>

      {loading ? (
        <div className={`${CARD_CLASS} p-8 text-center text-sm text-slate-500`}>
          {bi('Loading students...', 'শিক্ষার্থী তালিকা লোড হচ্ছে...')}
        </div>
      ) : students.length === 0 ? (
        <div className={`${CARD_CLASS} p-10 text-center text-sm text-slate-500`}>
          {bi('No students matched your search.', 'কোনো শিক্ষার্থী পাওয়া যায়নি।')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {students.map((stu) => {
            const displayName = stu.nameBn || stu.nameEn || stu.studentCode || 'Student';
            const card = emergencyCards[stu.id];
            const isLoadingCard = loadingEmergencyId === stu.id;

            return (
              <div
                key={stu.id}
                className={`${CARD_CLASS} p-5 hover:border-[#2E7D32]/50 transition-colors space-y-4`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{displayName}</h3>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">
                      {stu.studentCode
                        ? `${bi('ID:', 'আইডি:')} ${stu.studentCode}`
                        : stu.id.slice(0, 8)}
                      {stu.rollNumber ? ` · ${bi('Roll:', 'রোল:')} #${stu.rollNumber}` : ''}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-none bg-rose-50 border border-rose-200 text-rose-800 font-bold text-xs font-mono">
                    {card?.bloodGroup || stu.bloodGroup || 'N/A'}
                  </span>
                </div>

                {card ? (
                  <div className="space-y-3">
                    <div className="p-3 bg-amber-50 border border-amber-200">
                      <span className="text-[11px] font-bold text-amber-900 uppercase flex items-center gap-1.5">
                        <AlertTriangleIcon className="w-3.5 h-3.5 shrink-0" />
                        {bi('Emergency Allergy Alert', 'জরুরি এলার্জি সতর্কতা')}
                      </span>
                      <p className="text-sm font-semibold text-amber-950 mt-1">
                        {card.allergies ||
                          bi('No known allergies recorded', 'কোনো এলার্জি নথিভুক্ত নেই')}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs text-slate-600">
                        {bi('Emergency Contact:', 'জরুরি যোগাযোগ:')}{' '}
                        <strong className="text-slate-900">
                          {card.emergencyContactName || bi('Not set', 'সংযুক্ত নয়')}
                        </strong>
                        {card.emergencyContactRelation ? ` (${card.emergencyContactRelation})` : ''}
                      </p>
                      {card.emergencyContactPhone ? (
                        <a
                          href={`tel:${card.emergencyContactPhone}`}
                          className={`${PRIMARY_BTN_CLASS} w-full py-2.5 text-sm`}
                        >
                          {bi('Call Now:', 'কল করুন:')} {card.emergencyContactPhone}
                        </a>
                      ) : (
                        <p className="text-xs text-slate-400">
                          {bi('No emergency phone on file.', 'কোনো জরুরি ফোন নম্বর সংরক্ষিত নেই।')}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isLoadingCard}
                    onClick={() => void onLoadEmergencyCard(stu.id)}
                    className={`${OUTLINE_BTN_CLASS} w-full`}
                  >
                    <ShieldCheckIcon className="w-3.5 h-3.5 text-[#2E7D32]" />
                    {isLoadingCard
                      ? bi('Decrypting Emergency Card...', 'জরুরি কার্ড লোড হচ্ছে...')
                      : bi('Load Emergency Card (Audited)', 'জরুরি কার্ড দেখুন (অডিটেড)')}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
