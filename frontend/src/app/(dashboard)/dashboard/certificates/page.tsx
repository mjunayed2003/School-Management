'use client';

import React, { useMemo, useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal, ConfirmDialog } from '@/components/ui/index';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type CertificateType = 'TRANSFER_CERTIFICATE' | 'TESTIMONIAL' | 'CHARACTER' | 'BONAFIDE' | 'STUDY';
type CertificateStatus = 'PENDING' | 'APPROVED' | 'ISSUED' | 'REJECTED' | 'REVOKED';

interface CertificateRequest {
  id: string;
  certificateNumber?: string;
  studentId: string;
  studentName: string;
  level: string;
  type: CertificateType;
  requestedBy: string;
  requestedAt: string;
  status: CertificateStatus;
  issueDate?: string;
  purpose?: string;
}

export default function CertificatesPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'queue' | 'issued'>('queue');

  const seedRequests = useMemo<CertificateRequest[]>(
    () => [
      {
        id: 'req-001',
        studentId: 'st-01',
        studentName: bi('Mehjabin Chowdhury', 'মেহজাবীন চৌধুরী (Mehjabin Chowdhury)'),
        level: bi('Class 10', 'দশম শ্রেণি'),
        type: 'TESTIMONIAL',
        requestedBy: bi('Guardian', 'অভিভাবক (Guardian)'),
        requestedAt: '2026-11-17',
        status: 'PENDING',
        purpose: bi(
          'Testimonial needed for college admission',
          'কলেজে ভর্তির জন্য প্রশংসাপত্র প্রয়োজন',
        ),
      },
      {
        id: 'req-002',
        studentId: 'st-02',
        studentName: bi('Ariful Islam', 'আরিফুল ইসলাম (Ariful Islam)'),
        level: bi('Class 8', 'অষ্টম শ্রেণি'),
        type: 'TRANSFER_CERTIFICATE',
        requestedBy: bi('Guardian', 'অভিভাবক (Guardian)'),
        requestedAt: '2026-11-16',
        status: 'APPROVED',
        purpose: bi('Family residence relocation', 'পারিবারিক বাসস্থান পরিবর্তন'),
      },
      {
        id: 'req-003',
        certificateNumber: 'TC-2026-00042',
        studentId: 'st-03',
        studentName: bi('Rakib Hasan', 'রাকিব হাসান (Rakib Hasan)'),
        level: bi('Class 10', 'দশম শ্রেণি'),
        type: 'TRANSFER_CERTIFICATE',
        requestedBy: bi('Principal', 'প্রধান শিক্ষক'),
        requestedAt: '2026-11-10',
        status: 'ISSUED',
        issueDate: '2026-11-12',
        purpose: bi('Polytechnic admission', 'পলিটেকনিক্যালে ভর্তি'),
      },
      {
        id: 'req-004',
        certificateNumber: 'TEST-2026-00109',
        studentId: 'st-04',
        studentName: bi('Nusrat Jahan', 'নুসরাত জাহান (Nusrat Jahan)'),
        level: bi('Class 12', 'দ্বাদশ শ্রেণি'),
        type: 'TESTIMONIAL',
        requestedBy: bi('Student', 'শিক্ষার্থী'),
        requestedAt: '2026-11-05',
        status: 'ISSUED',
        issueDate: '2026-11-08',
        purpose: bi('University application', 'বিশ্ববিদ্যালয় আবেদন'),
      },
    ],
    [bi],
  );

  const [requestUpdates, setRequestUpdates] = useState<
    Record<string, Partial<CertificateRequest>>
  >({});
  const requests = useMemo(
    () =>
      seedRequests.map((r) => (requestUpdates[r.id] ? { ...r, ...requestUpdates[r.id] } : r)),
    [seedRequests, requestUpdates],
  );

  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const selectedReq = requests.find((r) => r.id === selectedReqId) || null;
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [revokeModalOpen, setRevokeModalOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState('');
  const [feedbackState, setFeedbackState] = useState<
    | { type: 'APPROVED' }
    | { type: 'ISSUED'; number: string }
    | { type: 'REVOKED'; number?: string | undefined }
    | null
  >(null);

  const getTypeName = (type: CertificateType) => {
    switch (type) {
      case 'TRANSFER_CERTIFICATE':
        return bi('Transfer Certificate (TC)', 'ছাড়পত্র (Transfer Certificate / TC)');
      case 'TESTIMONIAL':
        return bi('Testimonial', 'প্রশংসাপত্র (Testimonial)');
      case 'CHARACTER':
        return bi('Character Certificate', 'চারিত্রিক সনদ (Character Certificate)');
      case 'BONAFIDE':
        return bi('Bonafide Certificate', 'অধ্যয়নরত সনদ (Bonafide Certificate)');
      case 'STUDY':
        return bi('Study Certificate', 'শিক্ষা সনদ (Study Certificate)');
      default:
        return type;
    }
  };

  const handleApprove = (id: string) => {
    setRequestUpdates((prev) => ({ ...prev, [id]: { ...prev[id], status: 'APPROVED' } }));
    setFeedbackState({ type: 'APPROVED' });
  };

  const handleOpenIssue = (req: CertificateRequest) => {
    setSelectedReqId(req.id);
    setIssueModalOpen(true);
  };

  const handleConfirmIssue = () => {
    if (!selectedReq) return;
    const generatedNumber = `CERT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const today = new Date().toISOString().split('T')[0]!;

    setRequestUpdates((prev) => ({
      ...prev,
      [selectedReq.id]: {
        ...prev[selectedReq.id],
        status: 'ISSUED',
        certificateNumber: generatedNumber,
        issueDate: today,
      },
    }));

    setIssueModalOpen(false);
    setFeedbackState({ type: 'ISSUED', number: generatedNumber });
  };

  const handleConfirmRevoke = () => {
    if (!selectedReq) return;
    setRequestUpdates((prev) => ({
      ...prev,
      [selectedReq.id]: { ...prev[selectedReq.id], status: 'REVOKED' },
    }));
    setRevokeModalOpen(false);
    setRevokeReason('');
    setFeedbackState({ type: 'REVOKED', number: selectedReq.certificateNumber });
  };

  const pendingList = requests.filter((r) => r.status === 'PENDING' || r.status === 'APPROVED');
  const issuedList = requests.filter((r) => r.status === 'ISSUED' || r.status === 'REVOKED');

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {bi(
              'Certificates & Testimonials Management',
              'সনদপত্র ও প্রত্যয়ন ব্যবস্থাপনা (Certificates & Testimonials)',
            )}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Approval, sequential serial issuance, and public verification of TC, Testimonials, Character Certificates, and more.',
              'টিসি, প্রশংসাপত্র, চারিত্রিক সনদ ইত্যাদির অনুমোদন, ধারাবাহিক নম্বরযুক্ত ইস্যু ও পাবলিক যাচাইকরণ।',
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={activeTab === 'queue' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('queue')}
          >
            {bi(
              `Request & Approval Queue (${pendingList.length})`,
              `আবেদন ও অনুমোদন কিউ (${pendingList.length})`,
            )}
          </Button>
          <Button
            variant={activeTab === 'issued' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('issued')}
          >
            {bi(
              `Issued Certificates (${issuedList.length})`,
              `ইস্যুকৃত সনদসমূহ (${issuedList.length})`,
            )}
          </Button>
        </div>
      </div>

      {feedbackState && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅{' '}
          {feedbackState.type === 'APPROVED'
            ? bi(
                'Application approved. It can now be issued.',
                'আবেদনটি অনুমোদিত হয়েছে। এখন এটি ইস্যু করা যাবে।',
              )
            : feedbackState.type === 'ISSUED'
              ? bi(
                  `Certificate issued successfully! Serial Certificate Number: ${feedbackState.number}`,
                  `সনদ সফলভাবে ইস্যু করা হয়েছে! ক্রমিক সনদ নম্বর: ${feedbackState.number}`,
                )
              : bi(
                  `Certificate ${feedbackState.number} has been revoked.`,
                  `সনদ ${feedbackState.number} বাতিল (Revoked) করা হয়েছে।`,
                )}
        </div>
      )}

      {activeTab === 'queue' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex justify-between items-center">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {bi(
                  'Certificate Request Queue (Approval Queue)',
                  'সনদপত্র আবেদন কিউ (Approval Queue)',
                )}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Applications submitted by guardians and staff',
                  'অভিভাবক ও স্টাফদের পক্ষ থেকে জমাকৃত আবেদনসমূহ',
                )}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left rtl:text-right border-collapse text-sm">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                <tr>
                  <th className="py-3 px-4">{bi('Student Name', 'শিক্ষার্থীর নাম')}</th>
                  <th className="py-3 px-4">{bi('Class', 'শ্রেণি')}</th>
                  <th className="py-3 px-4">{bi('Certificate Type', 'সনদের ধরন')}</th>
                  <th className="py-3 px-4">
                    {bi('Reason / Purpose', 'আবেদনের কারণ / উদ্দেশ্য')}
                  </th>
                  <th className="py-3 px-4">{bi('Date', 'তারিখ')}</th>
                  <th className="py-3 px-4">{bi('Status', 'অবস্থা')}</th>
                  <th className="py-3 px-4 text-center">{bi('Action', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {pendingList.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-semibold text-slate-900">{req.studentName}</td>
                    <td className="py-3 px-4">{req.level}</td>
                    <td className="py-3 px-4 font-medium text-slate-700">
                      {getTypeName(req.type)}
                    </td>
                    <td
                      className="py-3 px-4 text-xs text-slate-600 max-w-[200px] truncate"
                      title={req.purpose}
                    >
                      {req.purpose || '-'}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono">{req.requestedAt}</td>
                    <td className="py-3 px-4">
                      {req.status === 'PENDING' ? (
                        <span className="inline-flex px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
                          {bi('Pending', 'অপেক্ষমাণ (Pending)')}
                        </span>
                      ) : (
                        <span className="inline-flex px-2 py-0.5 rounded text-xs font-semibold bg-blue-100 text-blue-800">
                          {bi('Approved', 'অনুমোদিত (Approved)')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex justify-center gap-2">
                        {req.status === 'PENDING' && (
                          <Can permission="certificate.approve">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleApprove(req.id)}
                            >
                              {bi('Approve', 'অনুমোদন')}
                            </Button>
                          </Can>
                        )}
                        {req.status === 'APPROVED' && (
                          <Can permission="certificate.issue">
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => handleOpenIssue(req)}
                            >
                              {bi('Issue & Print', 'ইস্যু ও প্রিন্ট')}
                            </Button>
                          </Can>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {pendingList.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      {bi('No pending applications.', 'কোনো অপেক্ষমাণ আবেদন নেই।')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Issued Certificates Tab */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              {bi(
                'Issued Certificates Register',
                'ইস্যুকৃত সনদ রেজিস্টার (Issued Certificates)',
              )}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Each certificate includes a unique number and QR code for verification on the public verification page.',
                'প্রতিটি সনদে ইউনিক নম্বর ও কিউআর কোড রয়েছে যার মাধ্যমে পাবলিক ভেরিফিকেশন পেইজ থেকে এর সত্যতা যাচাই করা যায়।',
              )}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left rtl:text-right border-collapse text-sm">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                <tr>
                  <th className="py-3 px-4">{bi('Certificate No', 'সনদ নম্বর')}</th>
                  <th className="py-3 px-4">{bi('Student Name', 'শিক্ষার্থীর নাম')}</th>
                  <th className="py-3 px-4">{bi('Class', 'শ্রেণি')}</th>
                  <th className="py-3 px-4">{bi('Certificate Type', 'সনদের ধরন')}</th>
                  <th className="py-3 px-4">{bi('Issue Date', 'ইস্যুর তারিখ')}</th>
                  <th className="py-3 px-4">{bi('Status', 'অবস্থা')}</th>
                  <th className="py-3 px-4 text-center">
                    {bi('Verification Link & Action', 'যাচাই লিংক ও অ্যাকশন')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {issuedList.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-brand-primary">
                      {req.certificateNumber}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{req.studentName}</td>
                    <td className="py-3 px-4">{req.level}</td>
                    <td className="py-3 px-4">{getTypeName(req.type)}</td>
                    <td className="py-3 px-4 text-xs font-mono">{req.issueDate}</td>
                    <td className="py-3 px-4">
                      {req.status === 'ISSUED' ? (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                          {bi('Valid', 'বৈধ (Valid)')}
                        </span>
                      ) : (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                          {bi('Revoked', 'বাতিল (Revoked)')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex justify-center gap-2">
                        <a
                          href={`/verify/certificate?number=${req.certificateNumber}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center text-xs font-medium text-brand-primary hover:underline"
                        >
                          {bi('Public Verify ↗', 'পাবলিক যাচাই ↗')}
                        </a>
                        {req.status === 'ISSUED' && (
                          <Can permission="certificate.revoke">
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => {
                                setSelectedReqId(req.id);
                                setRevokeModalOpen(true);
                              }}
                            >
                              {bi('Revoke', 'বাতিল')}
                            </Button>
                          </Can>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Issue Modal */}
      {issueModalOpen && selectedReq && (
        <Modal
          isOpen={issueModalOpen}
          onClose={() => setIssueModalOpen(false)}
          title={bi(
            'Issue Certificate & Assign Serial Number',
            'সনদপত্র ইস্যু ও ক্রমিক নম্বর প্রদান',
          )}
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {bi('You are about to issue', 'আপনি')} <strong>{selectedReq.studentName}</strong>{' '}
              {bi('a', 'এর জন্য')} <strong>{getTypeName(selectedReq.type)}</strong>
              {bi('.', ' ইস্যু করতে যাচ্ছেন।')}
            </p>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1 font-mono">
              <p>
                {bi('Student:', 'শিক্ষার্থী:')} {selectedReq.studentName}
              </p>
              <p>
                {bi('Class:', 'শ্রেণি:')} {selectedReq.level}
              </p>
              <p>
                {bi('Purpose:', 'উদ্দেশ্য:')} {selectedReq.purpose}
              </p>
              <p className="text-brand-primary font-bold">
                {bi(
                  'Next Sequential Certificate No: CERT-2026-GAP-FREE',
                  'পরবর্তী ধারাবাহিক সনদ নম্বর: CERT-2026-GAP-FREE',
                )}
              </p>
            </div>
            <p className="text-xs text-slate-500">
              {bi(
                "Once the certificate number is assigned, it will be printed in PDF format with the Head of Institution's seal and signature.",
                'সনদ নম্বর প্রদান করার পর এটি প্রতিষ্ঠান প্রধানের সিল ও সাক্ষরযুক্ত পিডিএফ ফরম্যাটে মুদ্রিত হবে।',
              )}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setIssueModalOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button variant="primary" onClick={handleConfirmIssue}>
                {bi('Complete Issue & Print', 'ইস্যু ও প্রিন্ট সম্পন্ন করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Revoke Modal */}
      {revokeModalOpen && selectedReq && (
        <Modal
          isOpen={revokeModalOpen}
          onClose={() => setRevokeModalOpen(false)}
          title={bi('Certificate Revocation', 'সনদপত্র বাতিলকরণ (Revocation)')}
        >
          <div className="space-y-4">
            <p className="text-sm text-rose-700 font-medium">
              {bi('Warning: Revoking certificate number', 'সতর্কতা: সনদ নম্বর')}{' '}
              <strong>{selectedReq.certificateNumber}</strong>{' '}
              {bi(
                "will immediately mark it as 'REVOKED' on the public verification page.",
                "বাতিল করলে পাবলিক যাচাইকরণ পেজে এটি অবিলম্বে 'বাতিলকৃত (REVOKED)' হিসেবে প্রদর্শিত হবে।",
              )}
            </p>
            <Input
              label={bi('Specific Reason for Revocation *', 'বাতিলের সুনির্দিষ্ট কারণ *')}
              placeholder={bi(
                'e.g., Data error or court order...',
                'যেমন: তথ্যে ত্রুটি বা আদালতের নির্দেশনা...',
              )}
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setRevokeModalOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button
                variant="danger"
                disabled={revokeReason.trim().length < 5}
                onClick={handleConfirmRevoke}
              >
                {bi('Permanently Revoke', 'স্থায়ীভাবে বাতিল করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
