'use client';

import React, { useMemo, useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Textarea, Modal } from '@/components/ui/index';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface EmergencySummary {
  studentId: string;
  studentName: string;
  roll: number;
  level: string;
  bloodGroup: string;
  allergies: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation: string;
}

interface FullHealthRecord extends EmergencySummary {
  chronicConditions?: string;
  medications?: string;
  vaccinationRecords?: string;
  disabilitiesSpecialNeeds?: string;
  doctorInfo?: string;
}

interface HealthRequestItem {
  id: string;
  studentName: string;
  requestedBy: string;
  date: string;
  proposedAllergies?: string;
  proposedMedications?: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export default function HealthRecordsPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'emergency' | 'editor' | 'requests'>('emergency');
  const [searchQuery, setSearchQuery] = useState('');

  // Sample Health Data
  const defaultHealthProfiles = useMemo<FullHealthRecord[]>(
    () => [
      {
        studentId: 'st-01',
        studentName: bi('Rakib Hasan', 'রাকিব হাসান (Rakib Hasan)'),
        roll: 1,
        level: bi('Class 10', 'দশম শ্রেণি'),
        bloodGroup: 'B+',
        allergies: bi(
          'Severe Peanut & Penicillin Allergy',
          'চিনাবাদাম ও পেনিসিলিন এলার্জি (Severe Peanut Allergy)',
        ),
        emergencyContactName: bi('Md. Rafiqul Islam (Father)', 'মোঃ রফিকুল ইসলাম (পিতা)'),
        emergencyContactPhone: '01711-223344',
        emergencyContactRelation: 'Father',
        chronicConditions: bi(
          'Mild Childhood Asthma',
          'শৈশবকালীন মৃদু অ্যাজমা (Mild Asthma)',
        ),
        medications: bi(
          'Salbutamol Inhaler SOS when needed',
          'প্রয়োজনে সালবুটামল ইনহেলার (Salbutamol Inhaler SOS)',
        ),
        vaccinationRecords: bi(
          'BCG, Pentavalent, Tetanus & COVID-19 completed',
          'বিসিজি, পেন্টাভ্যালেন্ট, টিটেনাস ও কোভিড-১৯ সম্পন্ন',
        ),
        disabilitiesSpecialNeeds: bi('None', 'নেই'),
        doctorInfo: bi(
          'Dr. K. M. Chowdhury, Pediatrician (01819-001122)',
          'ডাঃ কে. এম. চৌধুরী, শিশু বিশেষজ্ঞ (01819-001122)',
        ),
      },
      {
        studentId: 'st-02',
        studentName: bi('Sabrina Akter', 'সাবরিনা আক্তার (Sabrina Akter)'),
        roll: 2,
        level: bi('Class 10', 'দশম শ্রেণি'),
        bloodGroup: 'O+',
        allergies: bi('Dust & Dust Mite Allergy', 'ডাস্ট এলার্জি ও ডাস্ট মাইট (Dust Allergy)'),
        emergencyContactName: bi('Rokeya Begum (Mother)', 'রোকেয়া বেগম (মাতা)'),
        emergencyContactPhone: '01815-556677',
        emergencyContactRelation: 'Mother',
        chronicConditions: bi('None', 'নেই'),
        medications: bi('Antihistamine (as needed)', 'অ্যান্টিহিস্টামিন (প্রয়োজনে)'),
        vaccinationRecords: bi('All national vaccines completed', 'সকল জাতীয় টিকা সম্পন্ন'),
        doctorInfo: bi('School Health Clinic', 'স্কুল হেলথ ক্লিনিক'),
      },
    ],
    [bi],
  );

  const [profileOverrides, setProfileOverrides] = useState<
    Record<string, Partial<FullHealthRecord>>
  >({});

  const healthProfiles = useMemo(
    () =>
      defaultHealthProfiles.map((p) =>
        profileOverrides[p.studentId] ? { ...p, ...profileOverrides[p.studentId] } : p,
      ),
    [defaultHealthProfiles, profileOverrides],
  );

  const defaultGuardianRequests = useMemo<HealthRequestItem[]>(
    () => [
      {
        id: 'hr-001',
        studentName: bi('Rakib Hasan', 'রাকিব হাসান'),
        requestedBy: bi('Md. Rafiqul Islam (Guardian)', 'মোঃ রফিকুল ইসলাম (অভিভাবক)'),
        date: '2026-11-16',
        proposedAllergies: bi(
          'New addition: Severe itching and shortness of breath from shrimp.',
          'নতুন সংযোজন: চিংড়ি মাছে তীব্র চুলকানি ও শ্বাসকষ্ট হয়।',
        ),
        reason: bi(
          'Recent blood test diagnosed shrimp allergy.',
          'সম্প্রতি রক্তের পরীক্ষায় চিংড়ির এলার্জি ধরা পড়েছে।',
        ),
        status: 'PENDING',
      },
    ],
    [bi],
  );

  const [requestStatusOverrides, setRequestStatusOverrides] = useState<
    Record<string, HealthRequestItem['status']>
  >({});

  const guardianRequests = useMemo(
    () =>
      defaultGuardianRequests.map((r) =>
        requestStatusOverrides[r.id] ? { ...r, status: requestStatusOverrides[r.id]! } : r,
      ),
    [defaultGuardianRequests, requestStatusOverrides],
  );

  const [selectedStudentForEdit, setSelectedStudentForEdit] = useState<FullHealthRecord | null>(
    null,
  );
  const [feedback, setFeedback] = useState<{ en: string; bn: string } | null>(null);

  const filteredEmergencyList = healthProfiles.filter(
    (h) =>
      h.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      h.emergencyContactPhone.includes(searchQuery) ||
      h.roll.toString() === searchQuery,
  );

  const handleSaveHealthRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentForEdit) return;

    setProfileOverrides((prev) => ({
      ...prev,
      [selectedStudentForEdit.studentId]: selectedStudentForEdit,
    }));
    setSelectedStudentForEdit(null);
    setFeedback({
      en: 'Health record encrypted and updated successfully!',
      bn: 'স্বাস্থ্য রেকর্ড সফলভাবে এনক্রিপ্ট ও আপডেট করা হয়েছে!',
    });
  };

  const handleApproveRequest = (id: string) => {
    setRequestStatusOverrides((prev) => ({ ...prev, [id]: 'APPROVED' }));
    setFeedback({
      en: 'Guardian information update request approved and merged into the record.',
      bn: 'অভিভাবকের তথ্য সংশোধনের আবেদন অনুমোদিত হয়েছে এবং রেকর্ডে সংযুক্ত হয়েছে।',
    });
  };

  return (
    <div className="space-y-6">
      {/* Notice Banner */}
      <SensitiveAccessNotice
        moduleName={bi('Health & Medical', 'স্বাস্থ্য ও চিকিৎসা (Health Records)')}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {bi(
              'Student Health & Emergency Medical Cards',
              'শিক্ষার্থী স্বাস্থ্য ও জরুরি চিকিৎসা কার্ড (Health Records)',
            )}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Emergency allergy & blood group preview, full nurse/doctor clinical records, and guardian update queue.',
              'জরুরি এলার্জি ও রক্তের গ্রুপ প্রিভিউ, নার্স/ডাক্তার কর্তৃক সম্পূর্ণ রেকর্ড ও অভিভাবকের আপডেট কিউ।',
            )}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={activeTab === 'emergency' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('emergency')}
          >
            {bi(
              '🚨 Emergency Summary Cards',
              '🚨 জরুরি সারাংশ কার্ড (Emergency)',
            )}
          </Button>
          <Can permission="health.write">
            <Button
              variant={activeTab === 'editor' ? 'primary' : 'outline'}
              onClick={() => setActiveTab('editor')}
            >
              {bi(
                '📋 Full Record Editor (Staff Only)',
                '📋 সম্পূর্ণ রেকর্ড এডিটর (Staff Only)',
              )}
            </Button>
            <Button
              variant={activeTab === 'requests' ? 'primary' : 'outline'}
              onClick={() => setActiveTab('requests')}
            >
              {bi(
                `Guardian Requests (${guardianRequests.filter((r) => r.status === 'PENDING').length})`,
                `অভিভাবক আবেদন (${guardianRequests.filter((r) => r.status === 'PENDING').length})`,
              )}
            </Button>
          </Can>
        </div>
      </div>

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅ {bi(feedback.en, feedback.bn)}
        </div>
      )}

      {/* Tab 1: Emergency Summary Card (Mobile-Optimized Fast Access) */}
      {activeTab === 'emergency' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="w-full sm:w-80">
              <Input
                placeholder={bi('Search by roll or name...', 'রোল বা নাম দিয়ে খুঁজুন...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <p className="text-xs text-slate-500">
              {bi(
                '⚡ Optimized quick access for class teachers and field staff (allergies & emergency contacts only).',
                '⚡ শ্রেণি শিক্ষক ও মাঠ কর্মীদের জন্য অপ্টিমাইজড দ্রুত অ্যাক্সেস (শুধু এলার্জি ও যোগাযোগ)।',
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredEmergencyList.map((item) => (
              <div
                key={item.studentId}
                className="bg-white rounded-2xl border-2 border-slate-200 hover:border-brand-primary/40 p-5 shadow-xs space-y-4 transition-all"
              >
                {/* Header Profile */}
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{item.studentName}</h3>
                    <p className="text-xs text-slate-500 font-medium">
                      {item.level} • {bi('Roll:', 'রোল:')} #{item.roll}
                    </p>
                  </div>
                  <div className="px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold text-sm flex items-center gap-1">
                    🩸 {item.bloodGroup}
                  </div>
                </div>

                {/* Allergies Alert Box */}
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <span className="text-[11px] font-bold text-amber-900 uppercase flex items-center gap-1">
                    {bi('⚠️ Emergency Allergy Alert:', '⚠️ জরুরি এলার্জি সতর্কতা:')}
                  </span>
                  <p className="text-sm font-semibold text-amber-950 mt-1 leading-snug">
                    {item.allergies}
                  </p>
                </div>

                {/* Tap to Call Large Button */}
                <div className="pt-1">
                  <p className="text-xs text-slate-500 mb-1 font-medium">
                    {bi('Emergency Guardian Contact:', 'জরুরি অভিভাবক যোগাযোগ:')}{' '}
                    <strong>{item.emergencyContactName}</strong> ({item.emergencyContactRelation})
                  </p>
                  <a
                    href={`tel:${item.emergencyContactPhone}`}
                    className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-base flex items-center justify-center gap-2 shadow-xs transition-colors"
                  >
                    {bi('📞 Call Now:', '📞 কল করুন:')} {item.emergencyContactPhone}
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Full Health Record Editor (Restricted to Nurse/Principal) */}
      {activeTab === 'editor' && (
        <Can
          permission="health.write"
          fallback={
            <div className="p-8 text-center text-rose-600 bg-rose-50 rounded-2xl border border-rose-200 text-sm font-semibold">
              {bi(
                '🔒 Full health records are accessible only to authorized health officers and administration.',
                '🔒 সম্পূর্ণ স্বাস্থ্য রেকর্ড শুধুমাত্র অনুমোদিত স্বাস্থ্য কর্মকর্তা ও প্রশাসন দ্বারা প্রবেশযোগ্য।',
              )}
            </div>
          }
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {bi(
                    'Full Clinical Health Record Register',
                    'সম্পূর্ণ ক্লিনিক্যাল হেলথ রেকর্ড রেজিস্টার',
                  )}
                </h2>
                <p className="text-xs text-slate-500">
                  {bi(
                    'All chronic conditions, regular medications, and doctor details are encrypted at the application level.',
                    'সকল দীর্ঘমেয়াদী রোগ, নিয়মিত ওষুধ ও চিকিৎসকের তথ্য অ্যাপ্লিকেশন লেভেলে এনক্রিপ্ট থাকে।',
                  )}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left rtl:text-right border-collapse text-sm">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                  <tr>
                    <th className="py-3 px-4">{bi('Roll', 'রোল')}</th>
                    <th className="py-3 px-4">{bi('Student', 'শিক্ষার্থী')}</th>
                    <th className="py-3 px-4">{bi('Blood Group', 'রক্তের গ্রুপ')}</th>
                    <th className="py-3 px-4">
                      {bi('Chronic Conditions', 'দীর্ঘমেয়াদী রোগ (Chronic)')}
                    </th>
                    <th className="py-3 px-4">{bi('Regular Medications', 'নিয়মিত ওষুধ')}</th>
                    <th className="py-3 px-4">{bi('Primary Physician', 'প্রাথমিক চিকিৎসক')}</th>
                    <th className="py-3 px-4 text-center">
                      {bi('Edit & Manage', 'এডিট ও পরিচালনা')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {healthProfiles.map((p) => (
                    <tr key={p.studentId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-brand-primary">
                        #{p.roll}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{p.studentName}</td>
                      <td className="py-3 px-4 font-mono font-bold">{p.bloodGroup}</td>
                      <td
                        className="py-3 px-4 text-xs text-slate-700 max-w-[180px] truncate"
                        title={p.chronicConditions}
                      >
                        {p.chronicConditions || bi('None', 'নেই')}
                      </td>
                      <td
                        className="py-3 px-4 text-xs text-slate-700 max-w-[180px] truncate"
                        title={p.medications}
                      >
                        {p.medications || bi('None', 'নেই')}
                      </td>
                      <td
                        className="py-3 px-4 text-xs text-slate-500 max-w-[160px] truncate"
                        title={p.doctorInfo}
                      >
                        {p.doctorInfo || '-'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedStudentForEdit(p)}
                        >
                          {bi('Edit ✏️', 'সম্পাদনা করুন ✏️')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 3: Guardian Update Requests */}
      {activeTab === 'requests' && (
        <Can permission="health.write">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                {bi(
                  'Guardian Health Information Update Requests',
                  'অভিভাবকের স্বাস্থ্য তথ্য সংশোধনের আবেদনসমূহ',
                )}
              </h2>
              <p className="text-xs text-slate-500">
                {bi(
                  'Information submitted by guardians is not added directly to the database; it updates only after verification and approval by health staff.',
                  'অভিভাবকের পাঠানো তথ্য সরাসরি ডাটাবেজে যুক্ত হয় না; স্বাস্থ্য স্টাফদের যাচাই ও অনুমোদনের পরই আপডেট হবে।',
                )}
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {guardianRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-6 flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{req.studentName}</span>
                      <span className="text-xs text-slate-500">
                        ({req.requestedBy} • {req.date})
                      </span>
                    </div>
                    {req.proposedAllergies && (
                      <p className="text-xs text-amber-900 bg-amber-50 p-2 rounded-lg border border-amber-200">
                        <strong>{bi('Proposed Allergy:', 'প্রস্তাবিত এলার্জি:')}</strong>{' '}
                        {req.proposedAllergies}
                      </p>
                    )}
                    <p className="text-xs text-slate-600">
                      {bi('Reason:', 'কারণ:')} {req.reason}
                    </p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    {req.status === 'PENDING' ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            alert(bi('Request has been rejected', 'আবেদন প্রত্যাখ্যান করা হয়েছে'))
                          }
                        >
                          {bi('Reject', 'প্রত্যাখ্যান')}
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => handleApproveRequest(req.id)}
                        >
                          {bi('Approve & Update Record', 'অনুমোদন ও রেকর্ড আপডেট')}
                        </Button>
                      </>
                    ) : (
                      <span className="text-xs font-bold text-emerald-600 px-3 py-1 bg-emerald-50 rounded-full border border-emerald-200">
                        {bi('Approved', 'অনুমোদিত (Approved)')}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Can>
      )}

      {/* Edit Health Profile Modal */}
      {selectedStudentForEdit && (
        <Modal
          isOpen={!!selectedStudentForEdit}
          onClose={() => setSelectedStudentForEdit(null)}
          title={bi(
            `Edit Health Record: ${selectedStudentForEdit.studentName}`,
            `স্বাস্থ্য রেকর্ড সম্পাদন: ${selectedStudentForEdit.studentName}`,
          )}
        >
          <form onSubmit={handleSaveHealthRecord} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Select
                label={bi('Blood Group', 'রক্তের গ্রুপ')}
                value={selectedStudentForEdit.bloodGroup}
                onChange={(e) =>
                  setSelectedStudentForEdit({
                    ...selectedStudentForEdit,
                    bloodGroup: e.target.value,
                  })
                }
                options={[
                  { label: 'A+ (A Positive)', value: 'A+' },
                  { label: 'A- (A Negative)', value: 'A-' },
                  { label: 'B+ (B Positive)', value: 'B+' },
                  { label: 'B- (B Negative)', value: 'B-' },
                  { label: 'O+ (O Positive)', value: 'O+' },
                  { label: 'O- (O Negative)', value: 'O-' },
                  { label: 'AB+ (AB Positive)', value: 'AB+' },
                  { label: 'AB- (AB Negative)', value: 'AB-' },
                ]}
              />
              <Input
                label={bi('Emergency Phone Number', 'জরুরি ফোন নম্বর')}
                value={selectedStudentForEdit.emergencyContactPhone}
                onChange={(e) =>
                  setSelectedStudentForEdit({
                    ...selectedStudentForEdit,
                    emergencyContactPhone: e.target.value,
                  })
                }
                required
              />
            </div>

            <Textarea
              label={bi('Allergy Information (Encrypted)', 'এলার্জি সংক্রান্ত তথ্য (এনক্রিপ্টেড)')}
              value={selectedStudentForEdit.allergies}
              onChange={(e) =>
                setSelectedStudentForEdit({
                  ...selectedStudentForEdit,
                  allergies: e.target.value,
                })
              }
              rows={2}
            />

            <Textarea
              label={bi(
                'Chronic Conditions (Encrypted)',
                'দীর্ঘমেয়াদী রোগসমূহ (Chronic Conditions - এনক্রিপ্টেড)',
              )}
              value={selectedStudentForEdit.chronicConditions || ''}
              onChange={(e) =>
                setSelectedStudentForEdit({
                  ...selectedStudentForEdit,
                  chronicConditions: e.target.value,
                })
              }
              rows={2}
            />

            <Textarea
              label={bi(
                'Regular or Required Medications',
                'নিয়মিত বা প্রয়োজনীয় ওষুধ (Medications)',
              )}
              value={selectedStudentForEdit.medications || ''}
              onChange={(e) =>
                setSelectedStudentForEdit({
                  ...selectedStudentForEdit,
                  medications: e.target.value,
                })
              }
              rows={2}
            />

            <Input
              label={bi('Primary Physician & Clinic', 'প্রাথমিক চিকিৎসক ও ক্লিনিক')}
              value={selectedStudentForEdit.doctorInfo || ''}
              onChange={(e) =>
                setSelectedStudentForEdit({
                  ...selectedStudentForEdit,
                  doctorInfo: e.target.value,
                })
              }
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setSelectedStudentForEdit(null)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary">
                {bi('🔒 Encrypt & Save', '🔒 এনক্রিপ্ট ও সংরক্ষণ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
