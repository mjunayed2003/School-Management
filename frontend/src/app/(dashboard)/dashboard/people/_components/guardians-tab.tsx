'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Modal, Select } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type { GuardianItem, StudentItem } from './types';

interface GuardiansTabProps {
  guardians: GuardianItem[];
  students: StudentItem[];
  onLinked: (message: string) => void;
  onError: (message: string) => void;
}

export function GuardiansTab({ guardians, students, onLinked, onError }: GuardiansTabProps) {
  const { locale, bi } = useDashboardI18n();
  const pickName = (en?: string | null, bn?: string | null, fallback = '') =>
    locale === 'bn' ? bn || en || fallback : en || bn || fallback;

  const [showLinkGuardianModal, setShowLinkGuardianModal] = useState(false);
  const [isLinkingGuardian, setIsLinkingGuardian] = useState(false);
  const [linkGuardianForm, setLinkGuardianForm] = useState({
    guardianId: '',
    studentId: '',
    relationship: 'FATHER',
    isPrimary: true,
    isEmergencyContact: true,
  });

  const handleLinkGuardian = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkGuardianForm.guardianId || !linkGuardianForm.studentId) {
      onError(
        bi(
          'Both guardian and student must be selected.',
          'অভিভাবক ও শিক্ষার্থী উভয়ই নির্বাচন করা প্রয়োজন।',
        ),
      );
      return;
    }

    setIsLinkingGuardian(true);
    try {
      await apiClient.post(`/api/guardians/${linkGuardianForm.guardianId}/students`, {
        studentId: linkGuardianForm.studentId,
        relationship: linkGuardianForm.relationship,
        isPrimary: linkGuardianForm.isPrimary,
        isEmergencyContact: linkGuardianForm.isEmergencyContact,
      });
      setShowLinkGuardianModal(false);
      onLinked(
        bi(
          'Guardian linked to student successfully!',
          'অভিভাবক সফলভাবে শিক্ষার্থীর সাথে সংযুক্ত হয়েছে!',
        ),
      );
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        onError(err.userMessage);
      } else {
        onError(bi('Failed to link guardian.', 'অভিভাবক সংযোগ করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsLinkingGuardian(false);
    }
  };

  return (
    <Can
      permission="guardian.read"
      fallback={
        <p className="text-slate-500 text-sm">
          {bi(
            'You do not have permission to view the guardian list.',
            'অভিভাবক তালিকা দেখার অনুমতি নেই।',
          )}
        </p>
      }
    >
      <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {bi('Registered Guardians & Student Links', 'নিবন্ধিত অভিভাবক ও শিক্ষার্থী সংযোগ')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Link multiple students to a guardian and manage emergency contacts',
                'অভিভাবকের সাথে একাধিক শিক্ষার্থীর সংযোগ স্থাপন ও জরুরি যোগাযোগ',
              )}
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setShowLinkGuardianModal(true)}
          >
            {bi('+ Link Guardian', '+ অভিভাবক লিংক করুন')}
          </Button>
        </div>

        <div className="divide-y divide-slate-100">
          {guardians.map((g) => (
            <div key={g.id} className="py-3 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900 text-sm">
                  {pickName(g.nameEn, g.nameBn)}
                </p>
                <p className="text-xs text-slate-500">
                  {g.relationship} • {bi('Phone:', 'ফোন:')} {g.phone}
                </p>
              </div>
              <span className="text-xs bg-emerald-50 text-emerald-800 font-semibold px-2.5 py-1 rounded-full">
                {bi(
                  `Linked to ${g.linkedStudentsCount} student(s)`,
                  `${g.linkedStudentsCount} জন শিক্ষার্থীর সাথে যুক্ত`,
                )}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Modal: Link Guardian */}
      {showLinkGuardianModal && (
        <Modal
          isOpen={showLinkGuardianModal}
          onClose={() => setShowLinkGuardianModal(false)}
          title={bi('Link Student to Guardian', 'অভিভাবকের সাথে শিক্ষার্থী সংযোগ (Link Guardian)')}
          size="md"
        >
          <form onSubmit={handleLinkGuardian} className="space-y-4">
            <Select
              label={bi('Select Guardian *', 'অভিভাবক নির্বাচন করুন *')}
              value={linkGuardianForm.guardianId}
              onChange={(e) =>
                setLinkGuardianForm({ ...linkGuardianForm, guardianId: e.target.value })
              }
              options={[
                {
                  value: '',
                  label: bi('-- Select Guardian --', '-- অভিভাবক সিলেক্ট করুন --'),
                },
                ...guardians.map((g) => ({
                  value: g.id,
                  label: `${pickName(g.nameEn, g.nameBn)} (${g.phone})`,
                })),
              ]}
            />

            <Select
              label={bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
              value={linkGuardianForm.studentId}
              onChange={(e) =>
                setLinkGuardianForm({ ...linkGuardianForm, studentId: e.target.value })
              }
              options={[
                {
                  value: '',
                  label: bi('-- Select Student --', '-- শিক্ষার্থী সিলেক্ট করুন --'),
                },
                ...students.map((s) => ({
                  value: s.id,
                  label: `${pickName(s.nameEn, s.nameBn)} (${s.studentId} - ${pickName(s.level, s.levelBn)} ${pickName(s.section, s.sectionBn)})`,
                })),
              ]}
            />

            <Select
              label={bi('Relationship', 'সম্পর্ক')}
              value={linkGuardianForm.relationship}
              onChange={(e) =>
                setLinkGuardianForm({ ...linkGuardianForm, relationship: e.target.value })
              }
              options={[
                { value: 'FATHER', label: bi('Father', 'পিতা') },
                { value: 'MOTHER', label: bi('Mother', 'মাতা') },
                { value: 'GUARDIAN', label: bi('Legal Guardian', 'অভিভাবক') },
              ]}
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowLinkGuardianModal(false)}
                disabled={isLinkingGuardian}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isLinkingGuardian}>
                {bi('Complete Link', 'সংযোগ সম্পন্ন করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </Can>
  );
}
