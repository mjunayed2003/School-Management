'use client';

import React, { useState } from 'react';
import { createTenantSchema } from '@smart-campus/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { apiClient } from '@/lib/api-client';
import { getTenantBaseDomain } from '@/lib/host-config';
import type { InstitutionType, PlanTier, TenantRow } from './types';

interface TenantProvisionModalProps {
  isOpen: boolean;
  existingSubdomains: string[];
  onClose: () => void;
  onCreated: (tenant: TenantRow) => void;
}

export function TenantProvisionModal({
  isOpen,
  existingSubdomains,
  onClose,
  onCreated,
}: TenantProvisionModalProps) {
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [formBillingCycle, setFormBillingCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [formPrincipalName, setFormPrincipalName] = useState('');
  const [formPrincipalEmail, setFormPrincipalEmail] = useState('');
  const [formPrincipalPhone, setFormPrincipalPhone] = useState('');
  const [formNameBn, setFormNameBn] = useState('');
  const [formNameEn, setFormNameEn] = useState('');
  const [formSubdomain, setFormSubdomain] = useState('');
  const [formType, setFormType] = useState<InstitutionType>('SCHOOL');
  const [formPlan, setFormPlan] = useState<PlanTier>('STANDARD');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleClose = () => {
    setWizardStep(1);
    setFormErrors({});
    onClose();
  };

  const resetForm = () => {
    setWizardStep(1);
    setFormNameBn('');
    setFormNameEn('');
    setFormSubdomain('');
    setFormType('SCHOOL');
    setFormPlan('STANDARD');
    setFormPrincipalName('');
    setFormPrincipalEmail('');
    setFormPrincipalPhone('');
    setFormErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});

    const normalizedSubdomain = formSubdomain.toLowerCase().trim();
    const result = createTenantSchema.safeParse({
      nameBn: formNameBn,
      nameEn: formNameEn,
      subdomain: normalizedSubdomain,
      institutionType: formType,
      plan: formPlan,
    });

    if (!result.success) {
      const errMap: Record<string, string> = {};
      result.error.issues.forEach((err) => {
        errMap[String(err.path[0])] = err.message;
      });
      setFormErrors(errMap);
      return;
    }

    if (existingSubdomains.includes(normalizedSubdomain)) {
      setFormErrors({ subdomain: 'এই সাবডোমেইনটি ইতিমধ্যে ব্যবহৃত হয়েছে' });
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await apiClient.post<{
        id: string;
        nameBn?: string;
        nameEn?: string;
        name?: string;
        subdomain: string;
        status?: string;
        createdAt?: string;
      }>('/api/v1/platform/tenants', {
        name: formNameEn.trim() || formNameBn.trim(),
        nameBn: formNameBn.trim(),
        nameEn: formNameEn.trim(),
        subdomain: normalizedSubdomain,
        institutionType: formType,
        plan: formPlan,
      });

      const newTenant: TenantRow = {
        id: created?.id || 't-' + Math.floor(1000 + Math.random() * 9000),
        nameBn: created?.nameBn || formNameBn.trim(),
        nameEn: created?.nameEn || formNameEn.trim(),
        subdomain: created?.subdomain || normalizedSubdomain,
        institutionType: formType,
        plan: formPlan,
        status: created?.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
        studentsCount: 0,
        createdAt: created?.createdAt || new Date().toISOString(),
      };

      onCreated(newTenant);
      resetForm();
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { userMessage?: string; message?: string })?.userMessage ||
        (err as Error)?.message ||
        'প্রতিষ্ঠান তৈরি করতে ব্যর্থ হয়েছে।';
      setFormErrors({ subdomain: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="শিক্ষাপ্রতিষ্ঠান প্রোভিশনিং উইজার্ড" size="lg">
      <div className="space-y-4 text-xs" data-testid="provision-wizard-modal">
        {/* Step indicators */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          {[
            { num: 1, label: '১. মৌলিক তথ্য' },
            { num: 2, label: '২. প্ল্যান নির্বাচন' },
            { num: 3, label: '৩. অধ্যক্ষ আমন্ত্রণ (2FA)' },
            { num: 4, label: '৪. নিশ্চিতকরণ' },
          ].map((s) => (
            <div
              key={s.num}
              className={`flex items-center space-x-1.5 ${
                wizardStep === s.num
                  ? 'text-blue-700 font-bold'
                  : wizardStep > s.num
                    ? 'text-emerald-700 font-semibold'
                    : 'text-slate-400'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  wizardStep === s.num
                    ? 'bg-blue-600 text-white'
                    : wizardStep > s.num
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-500'
                }`}
              >
                {wizardStep > s.num ? '✓' : s.num}
              </span>
              <span className="hidden sm:inline">{s.label}</span>
            </div>
          ))}
        </div>

        {/* Step 1: Basic Info */}
        {wizardStep === 1 && (
          <div className="space-y-4">
            <Input
              id="formNameBn"
              label="প্রতিষ্ঠানের নাম (বাংলায়)"
              required
              value={formNameBn}
              onChange={(e) => setFormNameBn(e.target.value)}
              error={formErrors.nameBn}
              placeholder="যেমন: ঢাকা কলেজিয়েট স্কুল"
              className="text-xs"
            />
            <Input
              id="formNameEn"
              label="প্রতিষ্ঠানের নাম (ইংরেজিতে)"
              required
              value={formNameEn}
              onChange={(e) => setFormNameEn(e.target.value)}
              error={formErrors.nameEn}
              placeholder="e.g. Dhaka Collegiate School"
              className="text-xs"
            />
            <div>
              <Input
                id="formSubdomain"
                label="সাবডোমেইন (Subdomain)"
                required
                value={formSubdomain}
                onChange={(e) =>
                  setFormSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
                }
                error={formErrors.subdomain}
                placeholder="dhaka-collegiate"
                className="text-xs font-mono"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                ইউআরএল:{' '}
                <span className="font-mono text-blue-700 font-semibold">
                  {formSubdomain || 'example'}.{getTenantBaseDomain()}
                </span>
              </p>
            </div>
            <Select
              id="formType"
              label="প্রতিষ্ঠানের ধরন"
              value={formType}
              onChange={(e) => setFormType(e.target.value as InstitutionType)}
              options={[
                { value: 'SCHOOL', label: 'স্কুল (School - এনসিটিবি কারিকুলাম)' },
                { value: 'MADRASA', label: 'মাদ্রাসা (Madrasa - কওমি ও আলিয়া আরবি সমর্থন)' },
                { value: 'COLLEGE', label: 'কলেজ (College - উচ্চমাধ্যমিক ও ডিগ্রি)' },
                { value: 'POLYTECHNIC', label: 'পলিটেকনিক (Polytechnic - কারিগরি ও সেমিস্টার)' },
                { value: 'KG', label: 'কিন্ডারগার্টেন (KG - প্রাক-প্রাথমিক ও শিশু বিকাশ)' },
              ]}
              className="text-xs"
            />
            <div className="flex justify-end pt-2">
              <Button
                type="button"
                onClick={() => {
                  if (!formNameBn.trim() || !formNameEn.trim() || !formSubdomain.trim()) {
                    setFormErrors({ nameBn: 'সমস্ত বাধ্যতামূলক ঘর পূরণ করুন' });
                    return;
                  }
                  setFormErrors({});
                  setWizardStep(2);
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl"
              >
                পরবর্তী ধাপ &rarr;
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Plan Selection */}
        {wizardStep === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {[
                { tier: 'BASIC', name: 'বেসিক প্ল্যান', price: '১৫৳ / শিক্ষার্থী', min: '৩,০০০৳' },
                { tier: 'STANDARD', name: 'স্ট্যান্ডার্ড', price: '২৫৳ / শিক্ষার্থী', min: '৬,০০০৳' },
                {
                  tier: 'PREMIUM',
                  name: 'প্রিমিয়াম এন্টারপ্রাইজ',
                  price: '৪০৳ / শিক্ষার্থী',
                  min: '১২,০০০৳',
                },
              ].map((p) => (
                <div
                  key={p.tier}
                  onClick={() => setFormPlan(p.tier as PlanTier)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    formPlan === p.tier
                      ? 'bg-blue-50 border-blue-500 text-slate-900 shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="font-bold block text-sm text-slate-900">{p.name}</span>
                  <span className="text-[11px] text-emerald-700 font-semibold block mt-1 font-mono">
                    {p.price}
                  </span>
                  <span className="text-[10px] text-slate-500 block">সর্বনিম্ন {p.min}/মাস</span>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-slate-700 mb-1.5 font-bold">বিলিং সাইকেল</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFormBillingCycle('MONTHLY')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-colors ${
                    formBillingCycle === 'MONTHLY'
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  মাসিক বিলিং (Monthly)
                </button>
                <button
                  type="button"
                  onClick={() => setFormBillingCycle('ANNUAL')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-colors ${
                    formBillingCycle === 'ANNUAL'
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  বার্ষিক বিলিং (১৫% অতিরিক্ত ছাড়)
                </button>
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setWizardStep(1)}
                className="text-slate-700 border-slate-200 hover:bg-slate-50 text-xs rounded-xl"
              >
                &larr; পূর্ববর্তী
              </Button>
              <Button
                type="button"
                onClick={() => setWizardStep(3)}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl"
              >
                পরবর্তী ধাপ &rarr;
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Principal Invitation & Mandatory 2FA */}
        {wizardStep === 3 && (
          <div className="space-y-4">
            <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-2xl text-amber-950 text-xs leading-relaxed">
              🔐 <span className="font-bold">বাধ্যতামূলক ২এফএ নিরাপত্তা:</span> প্রতিষ্ঠান প্রধান বা
              অ্যাডমিনিস্ট্রেটরের একাউন্টে প্রথমবার লগইনেই বাধ্যতামূলকভাবে TOTP বা এসএমএস ২এফএ (Two-Factor
              Authentication) সক্রিয়করণ বাধ্যতামূলক করা হবে।
            </div>

            <Input
              id="formPrincipalName"
              label="অধ্যক্ষ / সুপারিনটেনডেন্টের নাম"
              required
              value={formPrincipalName}
              onChange={(e) => setFormPrincipalName(e.target.value)}
              placeholder="যেমন: ড. মুহাম্মদ রফিকুল ইসলাম"
              className="text-xs"
            />
            <Input
              id="formPrincipalEmail"
              label="অফিসিয়াল ইমেইল (আমন্ত্রণ লিংক যাবে)"
              type="email"
              required
              value={formPrincipalEmail}
              onChange={(e) => setFormPrincipalEmail(e.target.value)}
              placeholder="principal@school.edu.bd"
              className="text-xs"
            />
            <Input
              id="formPrincipalPhone"
              label="মোবাইল নম্বর (এসএমএস ভেরিফিকেশন)"
              type="tel"
              required
              value={formPrincipalPhone}
              onChange={(e) => setFormPrincipalPhone(e.target.value)}
              placeholder="01712345678"
              className="text-xs font-mono"
            />

            <div className="flex justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setWizardStep(2)}
                className="text-slate-700 border-slate-200 hover:bg-slate-50 text-xs rounded-xl"
              >
                &larr; পূর্ববর্তী
              </Button>
              <Button
                type="button"
                onClick={() => setWizardStep(4)}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl"
              >
                পর্যালোচনা ও নিশ্চিতকরণ &rarr;
              </Button>
            </div>
          </div>
        )}

        {/* Step 4: Summary & Provision Confirmation */}
        {wizardStep === 4 && (
          <div className="space-y-4">
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2.5 text-slate-700">
              <h4 className="font-bold text-slate-900 text-sm">প্রোভিশনিং সারসংক্ষেপ:</h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block">প্রতিষ্ঠান:</span>
                  <span className="text-slate-900 font-semibold">
                    {formNameBn} ({formNameEn})
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">সাবডোমেইন:</span>
                  <span className="font-mono text-blue-700 font-semibold">
                    {formSubdomain}.{getTenantBaseDomain()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">ধরন ও প্ল্যান:</span>
                  <span className="text-slate-900 font-semibold">
                    {formType} &bull; {formPlan} ({formBillingCycle})
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">অধ্যক্ষ আমন্ত্রণ:</span>
                  <span className="text-emerald-700 font-semibold font-mono">
                    {formPrincipalEmail || 'principal@example.com'}
                  </span>
                </div>
              </div>
            </div>

            {formErrors.subdomain && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-medium">
                {formErrors.subdomain}
              </div>
            )}

            <div className="flex justify-between pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setWizardStep(3)}
                className="text-slate-700 border-slate-200 hover:bg-slate-50 text-xs rounded-xl"
              >
                &larr; পূর্ববর্তী
              </Button>
              <Button
                type="button"
                disabled={isSubmitting}
                onClick={handleSubmit}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl"
                data-testid="create-tenant-submit-btn"
              >
                {isSubmitting ? 'তৈরি হচ্ছে...' : '🚀 শিক্ষাপ্রতিষ্ঠান প্রোভিশন সম্পন্ন করুন'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
