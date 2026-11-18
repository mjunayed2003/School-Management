'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal, ConfirmDialog } from '@/components/ui/index';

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
  const [activeTab, setActiveTab] = useState<'queue' | 'issued'>('queue');
  const [requests, setRequests] = useState<CertificateRequest[]>([
    {
      id: 'req-001',
      studentId: 'st-01',
      studentName: 'মেহজাবীন চৌধুরী (Mehjabin Chowdhury)',
      level: 'দশম শ্রেণি',
      type: 'TESTIMONIAL',
      requestedBy: 'অভিভাবক (Guardian)',
      requestedAt: '2026-11-17',
      status: 'PENDING',
      purpose: 'কলেজে ভর্তির জন্য প্রশংসাপত্র প্রয়োজন',
    },
    {
      id: 'req-002',
      studentId: 'st-02',
      studentName: 'আরিফুল ইসলাম (Ariful Islam)',
      level: 'অষ্টম শ্রেণি',
      type: 'TRANSFER_CERTIFICATE',
      requestedBy: 'অভিভাবক (Guardian)',
      requestedAt: '2026-11-16',
      status: 'APPROVED',
      purpose: 'পারিবারিক বাসস্থান পরিবর্তন',
    },
    {
      id: 'req-003',
      certificateNumber: 'TC-2026-00042',
      studentId: 'st-03',
      studentName: 'রাকিব হাসান (Rakib Hasan)',
      level: 'দশম শ্রেণি',
      type: 'TRANSFER_CERTIFICATE',
      requestedBy: 'প্রধান শিক্ষক',
      requestedAt: '2026-11-10',
      status: 'ISSUED',
      issueDate: '2026-11-12',
      purpose: 'পলিটেকনিক্যালে ভর্তি',
    },
    {
      id: 'req-004',
      certificateNumber: 'TEST-2026-00109',
      studentId: 'st-04',
      studentName: 'নুসরাত জাহান (Nusrat Jahan)',
      level: 'দ্বাদশ শ্রেণি',
      type: 'TESTIMONIAL',
      requestedBy: 'শিক্ষার্থী',
      requestedAt: '2026-11-05',
      status: 'ISSUED',
      issueDate: '2026-11-08',
      purpose: 'বিশ্ববিদ্যালয় আবেদন',
    },
  ]);

  const [selectedReq, setSelectedReq] = useState<CertificateRequest | null>(null);
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [revokeModalOpen, setRevokeModalOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const getTypeName = (type: CertificateType) => {
    switch (type) {
      case 'TRANSFER_CERTIFICATE':
        return 'ছাড়পত্র (Transfer Certificate / TC)';
      case 'TESTIMONIAL':
        return 'প্রশংসাপত্র (Testimonial)';
      case 'CHARACTER':
        return 'চারিত্রিক সনদ (Character Certificate)';
      case 'BONAFIDE':
        return 'অধ্যয়নরত সনদ (Bonafide Certificate)';
      case 'STUDY':
        return 'শিক্ষা সনদ (Study Certificate)';
      default:
        return type;
    }
  };

  const handleApprove = (id: string) => {
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'APPROVED' } : r)));
    setFeedback('আবেদনটি অনুমোদিত হয়েছে। এখন এটি ইস্যু করা যাবে।');
  };

  const handleOpenIssue = (req: CertificateRequest) => {
    setSelectedReq(req);
    setIssueModalOpen(true);
  };

  const handleConfirmIssue = () => {
    if (!selectedReq) return;
    const generatedNumber = `CERT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const today = new Date().toISOString().split('T')[0]!;

    setRequests((prev) =>
      prev.map((r) =>
        r.id === selectedReq.id
          ? {
              ...r,
              status: 'ISSUED',
              certificateNumber: generatedNumber,
              issueDate: today,
            }
          : r,
      ),
    );

    setIssueModalOpen(false);
    setFeedback(`সনদ সফলভাবে ইস্যু করা হয়েছে! ক্রমিক সনদ নম্বর: ${generatedNumber}`);
  };

  const handleConfirmRevoke = () => {
    if (!selectedReq) return;
    setRequests((prev) =>
      prev.map((r) => (r.id === selectedReq.id ? { ...r, status: 'REVOKED' } : r)),
    );
    setRevokeModalOpen(false);
    setRevokeReason('');
    setFeedback(`সনদ ${selectedReq.certificateNumber} বাতিল (Revoked) করা হয়েছে।`);
  };

  const pendingList = requests.filter((r) => r.status === 'PENDING' || r.status === 'APPROVED');
  const issuedList = requests.filter((r) => r.status === 'ISSUED' || r.status === 'REVOKED');

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            সনদপত্র ও প্রত্যয়ন ব্যবস্থাপনা (Certificates & Testimonials)
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            টিসি, প্রশংসাপত্র, চারিত্রিক সনদ ইত্যাদির অনুমোদন, ধারাবাহিক নম্বরযুক্ত ইস্যু ও পাবলিক যাচাইকরণ।
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={activeTab === 'queue' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('queue')}
          >
            আবেদন ও অনুমোদন কিউ ({pendingList.length})
          </Button>
          <Button
            variant={activeTab === 'issued' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('issued')}
          >
            ইস্যুকৃত সনদসমূহ ({issuedList.length})
          </Button>
        </div>
      </div>

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅ {feedback}
        </div>
      )}

      {activeTab === 'queue' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex justify-between items-center">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                সনদপত্র আবেদন কিউ (Approval Queue)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                অভিভাবক ও স্টাফদের পক্ষ থেকে জমাকৃত আবেদনসমূহ
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left rtl:text-right border-collapse text-sm">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                <tr>
                  <th className="py-3 px-4">শিক্ষার্থীর নাম</th>
                  <th className="py-3 px-4">শ্রেণি</th>
                  <th className="py-3 px-4">সনদের ধরন</th>
                  <th className="py-3 px-4">আবেদনের কারণ / উদ্দেশ্য</th>
                  <th className="py-3 px-4">তারিখ</th>
                  <th className="py-3 px-4">অবস্থা</th>
                  <th className="py-3 px-4 text-center">অ্যাকশন</th>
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
                          অপেক্ষমাণ (Pending)
                        </span>
                      ) : (
                        <span className="inline-flex px-2 py-0.5 rounded text-xs font-semibold bg-blue-100 text-blue-800">
                          অনুমোদিত (Approved)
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
                              অনুমোদন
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
                              ইস্যু ও প্রিন্ট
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
                      কোনো অপেক্ষমাণ আবেদন নেই।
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
              ইস্যুকৃত সনদ রেজিস্টার (Issued Certificates)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              প্রতিটি সনদে ইউনিক নম্বর ও কিউআর কোড রয়েছে যার মাধ্যমে পাবলিক ভেরিফিকেশন পেইজ থেকে এর
              সত্যতা যাচাই করা যায়।
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left rtl:text-right border-collapse text-sm">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                <tr>
                  <th className="py-3 px-4">সনদ নম্বর</th>
                  <th className="py-3 px-4">শিক্ষার্থীর নাম</th>
                  <th className="py-3 px-4">শ্রেণি</th>
                  <th className="py-3 px-4">সনদের ধরন</th>
                  <th className="py-3 px-4">ইস্যুর তারিখ</th>
                  <th className="py-3 px-4">অবস্থা</th>
                  <th className="py-3 px-4 text-center">যাচাই লিংক ও অ্যাকশন</th>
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
                          বৈধ (Valid)
                        </span>
                      ) : (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                          বাতিল (Revoked)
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
                          পাবলিক যাচাই ↗
                        </a>
                        {req.status === 'ISSUED' && (
                          <Can permission="certificate.revoke">
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => {
                                setSelectedReq(req);
                                setRevokeModalOpen(true);
                              }}
                            >
                              বাতিল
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
          title="সনদপত্র ইস্যু ও ক্রমিক নম্বর প্রদান"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              আপনি <strong>{selectedReq.studentName}</strong> এর জন্য{' '}
              <strong>{getTypeName(selectedReq.type)}</strong> ইস্যু করতে যাচ্ছেন।
            </p>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1 font-mono">
              <p>শিক্ষার্থী: {selectedReq.studentName}</p>
              <p>শ্রেণি: {selectedReq.level}</p>
              <p>উদ্দেশ্য: {selectedReq.purpose}</p>
              <p className="text-brand-primary font-bold">
                পরবর্তী ধারাবাহিক সনদ নম্বর: CERT-2026-GAP-FREE
              </p>
            </div>
            <p className="text-xs text-slate-500">
              সনদ নম্বর প্রদান করার পর এটি প্রতিষ্ঠান প্রধানের সিল ও সাক্ষরযুক্ত পিডিএফ ফরম্যাটে মুদ্রিত হবে।
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setIssueModalOpen(false)}>
                বাতিল
              </Button>
              <Button variant="primary" onClick={handleConfirmIssue}>
                ইস্যু ও প্রিন্ট সম্পন্ন করুন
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
          title="সনদপত্র বাতিলকরণ (Revocation)"
        >
          <div className="space-y-4">
            <p className="text-sm text-rose-700 font-medium">
              সতর্কতা: সনদ নম্বর <strong>{selectedReq.certificateNumber}</strong> বাতিল করলে পাবলিক
              যাচাইকরণ পেজে এটি অবিলম্বে &apos;বাতিলকৃত (REVOKED)&apos; হিসেবে প্রদর্শিত হবে।
            </p>
            <Input
              label="বাতিলের সুনির্দিষ্ট কারণ *"
              placeholder="যেমন: তথ্যে ত্রুটি বা আদালতের নির্দেশনা..."
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setRevokeModalOpen(false)}>
                বাতিল
              </Button>
              <Button
                variant="danger"
                disabled={revokeReason.trim().length < 5}
                onClick={handleConfirmRevoke}
              >
                স্থায়ীভাবে বাতিল করুন
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
