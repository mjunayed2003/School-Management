'use client';

import React, { useMemo, useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Modal, Select } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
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

  const [searchQuery, setSearchQuery] = useState('');
  const [showLinkGuardianModal, setShowLinkGuardianModal] = useState(false);
  const [isLinkingGuardian, setIsLinkingGuardian] = useState(false);
  const [linkGuardianForm, setLinkGuardianForm] = useState({
    guardianId: '',
    studentId: '',
    relationship: 'FATHER',
    isPrimary: true,
    isEmergencyContact: true,
  });

  // Create Guardian Modal State
  const [showCreateGuardianModal, setShowCreateGuardianModal] = useState(false);
  const [isCreatingGuardian, setIsCreatingGuardian] = useState(false);
  const [createForm, setCreateForm] = useState({
    nameEn: '',
    nameBn: '',
    relationshipType: 'FATHER',
    phone: '',
    email: '',
    occupation: '',
  });

  const filteredGuardians = useMemo(() => {
    if (!searchQuery.trim()) return guardians;
    const q = searchQuery.trim().toLowerCase();
    return guardians.filter(
      (g) =>
        (g.nameEn || '').toLowerCase().includes(q) ||
        (g.nameBn || '').toLowerCase().includes(q) ||
        (g.phone || '').toLowerCase().includes(q),
    );
  }, [guardians, searchQuery]);

  const handleCreateGuardian = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.nameEn.trim() || !createForm.phone.trim()) {
      onError(
        bi(
          'Guardian English name and phone number are required.',
          'অভিভাবকের ইংরেজি নাম এবং মোবাইল নম্বর আবশ্যক।',
        ),
      );
      return;
    }

    setIsCreatingGuardian(true);
    try {
      await apiClient.post('/api/guardians', {
        nameEn: createForm.nameEn.trim(),
        ...(createForm.nameBn.trim() ? { nameBn: createForm.nameBn.trim() } : {}),
        relationshipType: createForm.relationshipType,
        phone: createForm.phone.trim(),
        ...(createForm.email.trim() ? { email: createForm.email.trim() } : {}),
        ...(createForm.occupation.trim() ? { occupation: createForm.occupation.trim() } : {}),
      });
      setShowCreateGuardianModal(false);
      setCreateForm({
        nameEn: '',
        nameBn: '',
        relationshipType: 'FATHER',
        phone: '',
        email: '',
        occupation: '',
      });
      onLinked(bi('Guardian registered successfully!', 'নতুন অভিভাবক সফলভাবে নিবন্ধিত হয়েছে!'));
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        onError(err.userMessage);
      } else {
        onError(bi('Failed to register guardian.', 'অভিভাবক নিবন্ধন করা যায়নি।'));
      }
    } finally {
      setIsCreatingGuardian(false);
    }
  };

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
      <div className="bg-white rounded-none border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {bi('Registered Guardians & Student Links', 'নিবন্ধিত অভিভাবক ও শিক্ষার্থী সংযোগ')} (
              {formatDigits(guardians.length, locale)})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Register guardians, link multiple students/siblings to a guardian, and manage emergency contacts.',
                'অভিভাবক নিবন্ধন করুন, একাধিক শিক্ষার্থী বা ভাইবোনের সাথে সংযোগ স্থাপন করুন।',
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={bi('Search guardian...', 'অভিভাবক খুঁজুন...')}
              className="px-3 py-1.5 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
            />
            <Can permission="guardian.manage">
              <button
                type="button"
                onClick={() => setShowCreateGuardianModal(true)}
                className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:border-[#2E7D32] hover:text-[#2E7D32] text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
              >
                {bi('+ Add Guardian', '+ নতুন অভিভাবক')}
              </button>
              <button
                type="button"
                onClick={() => setShowLinkGuardianModal(true)}
                className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer"
              >
                {bi('+ Link Guardian', '+ অভিভাবক লিংক করুন')}
              </button>
            </Can>
          </div>
        </div>

        {filteredGuardians.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 border border-slate-100">
            {guardians.length === 0
              ? bi(
                  'No guardians registered yet. Admit a student with guardian phone or click "+ Add Guardian".',
                  'এখনো কোনো অভিভাবক নিবন্ধিত নেই। শিক্ষার্থী ভর্তির সময় অভিভাবকের নম্বর দিন বা "+ নতুন অভিভাবক" ক্লিক করুন।',
                )
              : bi('No guardians match your search.', 'খোঁজার সাথে কোনো অভিভাবক মেলেনি।')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200">
            {filteredGuardians.map((g) => (
              <div
                key={g.id}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50"
              >
                <div>
                  <p className="font-semibold text-slate-900 text-sm">
                    {pickName(g.nameEn, g.nameBn)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {g.relationship} · {bi('Phone:', 'ফোন:')}{' '}
                    <span className="font-mono">{g.phone}</span>
                    {g.occupation ? ` · ${g.occupation}` : ''}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold px-2.5 py-1 border rounded-none ${
                    g.linkedStudentsCount > 0
                      ? 'bg-[#EDF7EE] border-[#C8E6C9] text-[#1B5E20]'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  {bi(
                    `Linked to ${g.linkedStudentsCount} student(s)`,
                    `${formatDigits(g.linkedStudentsCount, locale)} জন শিক্ষার্থীর সাথে যুক্ত`,
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal: Create Guardian */}
      {showCreateGuardianModal && (
        <Modal
          isOpen={showCreateGuardianModal}
          onClose={() => setShowCreateGuardianModal(false)}
          title={bi('Register New Guardian', 'নতুন অভিভাবক নিবন্ধন করুন')}
          size="md"
        >
          <form onSubmit={handleCreateGuardian} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={bi('Full Name (English) *', 'পূর্ণ নাম (ইংরেজি) *')}
                value={createForm.nameEn}
                onChange={(e) => setCreateForm({ ...createForm, nameEn: e.target.value })}
                placeholder="e.g. Md. Abdul Karim"
                required
              />
              <Input
                label={bi('Full Name (Bangla)', 'পূর্ণ নাম (বাংলা)')}
                value={createForm.nameBn}
                onChange={(e) => setCreateForm({ ...createForm, nameBn: e.target.value })}
                placeholder="যেমন: মোঃ আব্দুল করিম"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label={bi('Relationship Type *', 'সম্পর্ক *')}
                value={createForm.relationshipType}
                onChange={(e) => setCreateForm({ ...createForm, relationshipType: e.target.value })}
                options={[
                  { value: 'FATHER', label: bi('Father', 'পিতা') },
                  { value: 'MOTHER', label: bi('Mother', 'মাতা') },
                  { value: 'GUARDIAN', label: bi('Legal Guardian', 'আইনগত অভিভাবক') },
                ]}
              />
              <Input
                label={bi('Mobile Number *', 'মোবাইল নম্বর *')}
                value={createForm.phone}
                onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                placeholder="017XXXXXXXX"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={bi('Email (Optional)', 'ইমেইল (ঐচ্ছিক)')}
                type="email"
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              />
              <Input
                label={bi('Occupation (Optional)', 'পেশা (ঐচ্ছিক)')}
                value={createForm.occupation}
                onChange={(e) => setCreateForm({ ...createForm, occupation: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCreateGuardianModal(false)}
                disabled={isCreatingGuardian}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isCreatingGuardian}>
                {bi('Save Guardian', 'অভিভাবক সংরক্ষণ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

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
