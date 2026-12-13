'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { FileTextIcon, EditIcon, CheckIcon, XIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type {
  HrDocumentType,
  HrEmploymentType,
  HrStaffStatus,
  ServiceRecord,
  StaffDocument,
  StaffMember,
} from './types';
import { getDhakaDateIso } from '@/lib/i18n/formatters';

interface StaffDirectoryTabProps {
  staffList: StaffMember[];
  filteredStaff: StaffMember[];
  departments: string[];
  loading: boolean;
  searchQuery: string;
  onSearchChange: (v: string) => void;
  deptFilter: string;
  onDeptFilterChange: (v: string) => void;
  onOpenAddStaff: () => void;
  onOpenEditStaff: (staff: StaffMember) => void;
  onViewStaffFile: (staffId: string) => void;
  onViewServiceHistory: (staffId: string) => void;
}

const STATUS_BADGE_MAP: Record<string, string> = {
  ACTIVE: 'bg-[#EDF7EE] text-[#2E7D32] border-[#C8E6C9]',
  ON_LEAVE: 'bg-amber-50 text-amber-800 border-amber-200',
  SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
  RESIGNED: 'bg-slate-100 text-slate-700 border-slate-300',
  TERMINATED: 'bg-rose-50 text-rose-800 border-rose-300',
  RETIRED: 'bg-slate-100 text-slate-600 border-slate-300',
};

export function StaffDirectorySection({
  staffList,
  filteredStaff,
  departments,
  loading,
  searchQuery,
  onSearchChange,
  deptFilter,
  onDeptFilterChange,
  onOpenAddStaff,
  onOpenEditStaff,
  onViewStaffFile,
  onViewServiceHistory,
}: StaffDirectoryTabProps) {
  const { bi } = useDashboardI18n();

  return (
    <Can
      permission="hr.staff.read"
      fallback={
        <div className="bg-white rounded-none border border-slate-200 p-8 text-center text-sm text-slate-500">
          {bi(
            'You do not have permission to view the staff directory.',
            'আপনার স্টাফ ডিরেক্টরি দেখার অনুমতি নেই।',
          )}
        </div>
      }
    >
      <div className="bg-white rounded-none shadow-[0_1px_2px_rgba(16,24,40,0.04)] border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row justify-between gap-3">
          <div className="flex flex-1 flex-wrap gap-2 max-w-2xl">
            <input
              type="text"
              placeholder={bi(
                'Search by name, employee code, or designation...',
                'নাম, কোড বা পদবি দিয়ে খুঁজুন...',
              )}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="flex-1 min-w-[200px] px-3 py-2 border border-slate-300 rounded-none text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            />
            <select
              value={deptFilter}
              onChange={(e) => onDeptFilterChange(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="ALL">
                {bi(`All Departments (${staffList.length})`, `সকল বিভাগ (${staffList.length})`)}
              </option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>
          <Can permission="hr.staff.manage">
            <button
              type="button"
              onClick={onOpenAddStaff}
              className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none transition-colors cursor-pointer"
            >
              {bi('+ Add Staff Profile', '+ নতুন স্টাফ যোগ করুন')}
            </button>
          </Can>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500">
            {bi('Loading staff directory from database...', 'ডাটাবেস থেকে স্টাফ তালিকা লোড হচ্ছে...')}
          </div>
        ) : filteredStaff.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 rounded-none">
            <p className="text-sm font-medium text-slate-700">
              {bi('No HR staff profiles found.', 'ডাটাবেসে এখনো কোনো HR স্টাফ প্রোফাইল নেই।')}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Click "+ Add Staff Profile" to create a new staff record.',
                'নতুন স্টাফ রেকর্ড যোগ করতে "+ নতুন স্টাফ যোগ করুন" বাটনে ক্লিক করুন।',
              )}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-2.5 px-3">{bi('Code', 'কোড')}</th>
                  <th className="py-2.5 px-3">{bi('Name', 'নাম')}</th>
                  <th className="py-2.5 px-3">{bi('Department', 'বিভাগ')}</th>
                  <th className="py-2.5 px-3">{bi('Designation', 'পদবি')}</th>
                  <th className="py-2.5 px-3">{bi('Joining Date', 'যোগদান')}</th>
                  <th className="py-2.5 px-3">{bi('Type', 'ধরন')}</th>
                  <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                  <th className="py-2.5 px-3 text-right">{bi('Actions', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredStaff.map((staff) => (
                  <tr key={staff.id} className="hover:bg-[#EDF7EE]/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">
                      {staff.employeeCode}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      <div>{staff.name}</div>
                      {staff.workEmail && (
                        <div className="text-[11px] font-normal text-slate-500">
                          {staff.workEmail}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{staff.department}</td>
                    <td className="py-2.5 px-3 text-slate-600">{staff.designation}</td>
                    <td className="py-2.5 px-3 text-slate-500 font-mono">{staff.joiningDate}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 text-[11px] rounded-none border border-slate-200 bg-slate-50 text-slate-700 font-medium">
                        {staff.employmentType}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 text-[11px] rounded-none border font-semibold ${
                          STATUS_BADGE_MAP[staff.status] ??
                          'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {staff.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewStaffFile(staff.id)}
                          className="px-2 py-1 text-[11px] font-semibold border border-slate-200 bg-white text-[#2E7D32] hover:bg-[#EDF7EE] hover:border-[#2E7D32] rounded-none cursor-pointer"
                        >
                          {bi('Files', 'ফাইল')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onViewServiceHistory(staff.id)}
                          className="px-2 py-1 text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 rounded-none cursor-pointer"
                        >
                          {bi('History', 'ইতিহাস')}
                        </button>
                        <Can permission="hr.staff.manage">
                          <button
                            type="button"
                            onClick={() => onOpenEditStaff(staff)}
                            title={bi('Edit staff profile', 'প্রোফাইল সম্পাদনা করুন')}
                            className="px-2 py-1 text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-[#EDF7EE] hover:text-[#2E7D32] rounded-none inline-flex items-center gap-1 cursor-pointer"
                          >
                            <EditIcon className="w-3 h-3" />
                            <span>{bi('Edit', 'সম্পাদনা')}</span>
                          </button>
                        </Can>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Can>
  );
}

interface StaffFileSectionProps {
  staffList: StaffMember[];
  selectedStaff: StaffMember | null;
  selectedStaffId: string;
  onSelectStaff: (id: string) => void;
  documents: StaffDocument[];
  loading: boolean;
  onViewDocument: (docId: string) => void;
  onUploadDocument: (payload: {
    documentType: HrDocumentType;
    title: string;
    fileName: string;
    fileContentBase64: string;
  }) => Promise<void>;
}

const DOC_TYPES: HrDocumentType[] = [
  'APPOINTMENT_LETTER',
  'JOINING_REPORT',
  'NID_COPY',
  'BIRTH_CERTIFICATE',
  'EDUCATIONAL_CERTIFICATE',
  'EXPERIENCE_CERTIFICATE',
  'POLICE_VERIFICATION',
  'TIN_CERTIFICATE',
  'MEDICAL_REPORT',
  'CONTRACT_AGREEMENT',
  'OTHER',
];

export function StaffFileSection({
  staffList,
  selectedStaff,
  selectedStaffId,
  onSelectStaff,
  documents,
  loading,
  onViewDocument,
  onUploadDocument,
}: StaffFileSectionProps) {
  const { bi } = useDashboardI18n();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [docType, setDocType] = useState<HrDocumentType>('APPOINTMENT_LETTER');
  const [title, setTitle] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError(
        bi('File size cannot exceed 5 MB.', 'ফাইলের সাইজ সর্বোচ্চ ৫ মেগাবাইট হতে পারবে।'),
      );
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !title.trim()) return;
    setUploading(true);
    setUploadError(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result ?? '');
          const commaIdx = result.indexOf(',');
          resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
        };
        reader.onerror = () => reject(new Error('Failed to read selected file'));
        reader.readAsDataURL(selectedFile);
      });

      await onUploadDocument({
        documentType: docType,
        title: title.trim(),
        fileName: selectedFile.name,
        fileContentBase64: base64,
      });

      setUploadOpen(false);
      setTitle('');
      setSelectedFile(null);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : bi('Failed to upload document.', 'ডকুমেন্ট আপলোড ব্যর্থ হয়েছে।'),
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <Can
      permission="hr.staff.read"
      fallback={
        <div className="bg-white rounded-none border border-slate-200 p-8 text-center text-sm text-slate-500">
          {bi('Access denied.', 'অনুমতি নেই।')}
        </div>
      }
    >
      <div className="bg-white rounded-none shadow-[0_1px_2px_rgba(16,24,40,0.04)] border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {bi('Staff Personnel File & Documents', 'স্টাফ পার্সোনাল ফাইল ও ডকুমেন্টস')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Documents are compressed, encrypted, stored in Cloudflare R2, and served via signed URLs with access audit logs.',
                'সব ডকুমেন্ট Cloudflare R2-তে সুরক্ষিত থাকে এবং অডিট লগসহ স্বল্পমেয়াদী Signed URL-এ প্রদর্শিত হয়।',
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {staffList.length > 0 && (
              <select
                value={selectedStaffId}
                onChange={(e) => onSelectStaff(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
              >
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.employeeCode} — {s.name}
                  </option>
                ))}
              </select>
            )}
            {selectedStaff && (
              <Can permission="hr.staff.manage">
                <button
                  type="button"
                  onClick={() => setUploadOpen(true)}
                  className="px-3.5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none transition-colors cursor-pointer"
                >
                  {bi('+ Upload Document', '+ ডকুমেন্ট আপলোড করুন')}
                </button>
              </Can>
            )}
          </div>
        </div>

        {!selectedStaff ? (
          <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-none">
            {bi(
              'No staff profile selected. Add or select a staff profile first.',
              'কোনো স্টাফ নির্বাচিত নেই। আগে স্টাফ ডিরেক্টরি থেকে একজন স্টাফ নির্বাচন করুন।',
            )}
          </div>
        ) : loading ? (
          <div className="py-8 text-center text-xs text-slate-500">
            {bi('Loading documents...', 'ডকুমেন্ট লোড হচ্ছে...')}
          </div>
        ) : documents.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-none">
            {bi(
              `No documents uploaded yet for ${selectedStaff.name}.`,
              `${selectedStaff.name}-এর জন্য এখনো কোনো ডকুমেন্ট আপলোড করা হয়নি।`,
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="p-4 border border-slate-200 rounded-none flex flex-col justify-between gap-3 hover:border-[#2E7D32]/50 transition-colors"
              >
                <div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-none border border-slate-200 bg-slate-50 text-slate-700">
                    {doc.documentType}
                  </span>
                  <h3 className="font-semibold text-slate-900 mt-2 text-sm flex items-center gap-1.5">
                    <FileTextIcon className="w-4 h-4 text-[#2E7D32] shrink-0" />
                    <span className="truncate">{doc.title}</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-1 font-mono">
                    {doc.uploadedAt} · {doc.fileSizeKb} KB
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onViewDocument(doc.id)}
                  className="w-full py-1.5 px-3 text-xs font-semibold text-[#2E7D32] bg-[#EDF7EE] border border-[#C8E6C9] hover:bg-[#2E7D32] hover:text-white rounded-none transition-colors cursor-pointer"
                >
                  {bi('Open Signed Document', 'Signed ডকুমেন্ট দেখুন')}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {uploadOpen && selectedStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Upload Staff Document', 'স্টাফ ডকুমেন্ট আপলোড')}
              </h3>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              {bi('Staff:', 'স্টাফ:')}{' '}
              <span className="font-semibold text-slate-900">
                {selectedStaff.employeeCode} — {selectedStaff.name}
              </span>
            </p>
            {uploadError && (
              <div className="p-2.5 text-xs border border-rose-200 bg-rose-50 text-rose-800 rounded-none">
                {uploadError}
              </div>
            )}
            <form onSubmit={(e) => void handleUploadSubmit(e)} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Document Type *', 'ডকুমেন্টের ধরন *')}
                </label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as HrDocumentType)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                >
                  {DOC_TYPES.map((dt) => (
                    <option key={dt} value={dt}>
                      {dt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Document Title *', 'ডকুমেন্ট শিরোনাম *')}
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={bi('e.g., Appointment Letter 2026', 'যেমন: নিয়োগপত্র ২০২৬')}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi(
                    'File (PDF, PNG, JPG, WEBP — max 5 MB) *',
                    'ফাইল (PDF/PNG/JPG/WEBP, সর্বোচ্চ ৫ MB) *',
                  )}
                </label>
                <input
                  type="file"
                  required
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={handleFileChange}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-none text-xs bg-slate-50"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-none cursor-pointer"
                >
                  {bi('Cancel', 'বাতিল')}
                </button>
                <button
                  type="submit"
                  disabled={uploading || !selectedFile}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#2E7D32] hover:bg-[#256628] rounded-none disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckIcon className="w-3.5 h-3.5" />
                  <span>
                    {uploading ? bi('Uploading...', 'আপলোড হচ্ছে...') : bi('Upload', 'আপলোড করুন')}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Can>
  );
}

interface ServiceHistorySectionProps {
  staffList: StaffMember[];
  selectedStaff: StaffMember | null;
  selectedStaffId: string;
  onSelectStaff: (id: string) => void;
  records: ServiceRecord[];
  loading: boolean;
  onOpenAddRecord: () => void;
}

export function ServiceHistorySection({
  staffList,
  selectedStaff,
  selectedStaffId,
  onSelectStaff,
  records,
  loading,
  onOpenAddRecord,
}: ServiceHistorySectionProps) {
  const { bi } = useDashboardI18n();

  return (
    <Can
      permission="hr.staff.read"
      fallback={
        <div className="bg-white rounded-none border border-slate-200 p-8 text-center text-sm text-slate-500">
          {bi('Access denied.', 'অনুমতি নেই।')}
        </div>
      }
    >
      <div className="bg-white rounded-none shadow-[0_1px_2px_rgba(16,24,40,0.04)] border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {bi('Immutable Service History', 'অপরিবর্তনীয় সার্ভিস হিস্ট্রি')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Promotions, transfers, confirmations, and designation updates are append-only.',
                'পদোন্নতি, বদলি, স্থায়ীকরণ ও পদবি পরিবর্তন স্থায়ীভাবে সংরক্ষিত থাকে।',
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {staffList.length > 0 && (
              <select
                value={selectedStaffId}
                onChange={(e) => onSelectStaff(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
              >
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.employeeCode} — {s.name}
                  </option>
                ))}
              </select>
            )}
            {selectedStaff && (
              <Can permission="hr.staff.manage">
                <button
                  type="button"
                  onClick={onOpenAddRecord}
                  className="px-3.5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer"
                >
                  {bi('+ Add Record', '+ রেকর্ড যোগ করুন')}
                </button>
              </Can>
            )}
          </div>
        </div>

        {!selectedStaff ? (
          <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-none">
            {bi(
              'Add or select a staff profile first to view service history.',
              'সার্ভিস হিস্ট্রি দেখতে আগে স্টাফ নির্বাচন করুন।',
            )}
          </div>
        ) : loading ? (
          <div className="py-8 text-center text-xs text-slate-500">
            {bi('Loading service records...', 'সার্ভিস রেকর্ড লোড হচ্ছে...')}
          </div>
        ) : records.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-none">
            {bi('No service records found.', 'কোনো সার্ভিস রেকর্ড পাওয়া যায়নি।')}
          </div>
        ) : (
          <div className="space-y-2.5">
            {records.map((rec) => (
              <div
                key={rec.id}
                className="p-3.5 border border-slate-200 rounded-none flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded-none border border-[#C8E6C9] bg-[#EDF7EE] text-[#2E7D32]">
                      {rec.recordType}
                    </span>
                    <span className="text-xs font-mono text-slate-500">{rec.effectiveDate}</span>
                  </div>
                  <p className="text-sm font-medium text-slate-900 mt-1">
                    {rec.previousValue} → {rec.newValue}
                  </p>
                  {rec.remarks && <p className="text-xs text-slate-500 mt-0.5">{rec.remarks}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Can>
  );
}

export interface StaffFormModalProps {
  mode: 'create' | 'edit';
  initialStaff?: StaffMember | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (values: {
    employeeId: string;
    name: string;
    department: string;
    designation: string;
    employmentType: HrEmploymentType;
    joiningDate: string;
    status: HrStaffStatus;
    workEmail: string;
    workPhone: string;
  }) => Promise<void>;
}

export function StaffFormModal({
  mode,
  initialStaff,
  saving,
  onClose,
  onSubmit,
}: StaffFormModalProps) {
  const { bi } = useDashboardI18n();
  const [form, setForm] = useState({
    employeeId: initialStaff?.employeeCode ?? '',
    name: initialStaff?.name ?? '',
    department: initialStaff?.department ?? '',
    designation: initialStaff?.designation ?? '',
    employmentType: (initialStaff?.employmentType ?? 'PERMANENT') as HrEmploymentType,
    joiningDate: initialStaff?.joiningDate ?? getDhakaDateIso(),
    status: (initialStaff?.status ?? 'ACTIVE') as HrStaffStatus,
    workEmail: initialStaff?.workEmail ?? '',
    workPhone: initialStaff?.workPhone ?? '',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-lg w-full p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-base font-bold text-slate-900">
            {mode === 'create'
              ? bi('Add New Staff Profile', 'নতুন স্টাফ প্রোফাইল যোগ করুন')
              : bi('Edit Staff Profile', 'স্টাফ প্রোফাইল সম্পাদনা করুন')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onSubmit(form);
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Employee Code *', 'এমপ্লয়ি কোড *')}
              </label>
              <input
                required
                disabled={mode === 'edit'}
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                placeholder="EMP-2026-01"
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Full Name *', 'পূর্ণ নাম *')}
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={bi('e.g., Karim Uddin', 'যেমন: করিম উদ্দিন')}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Department *', 'বিভাগ *')}
              </label>
              <input
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder={bi('e.g., Science, Admin', 'যেমন: বিজ্ঞান, প্রশাসন')}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Designation *', 'পদবি *')}
              </label>
              <input
                required
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder={bi('e.g., Assistant Teacher', 'যেমন: সহকারী শিক্ষক')}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Employment Type', 'চাকরির ধরন')}
              </label>
              <select
                value={form.employmentType}
                onChange={(e) =>
                  setForm({ ...form, employmentType: e.target.value as HrEmploymentType })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
              >
                {(
                  ['PERMANENT', 'PROBATION', 'CONTRACTUAL', 'PART_TIME', 'GUEST', 'INTERN'] as const
                ).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            {mode === 'create' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Joining Date *', 'যোগদানের তারিখ *')}
                </label>
                <input
                  type="date"
                  required
                  value={form.joiningDate}
                  onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Status', 'স্ট্যাটাস')}
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as HrStaffStatus })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                >
                  {(
                    [
                      'ACTIVE',
                      'ON_LEAVE',
                      'SUSPENDED',
                      'RESIGNED',
                      'TERMINATED',
                      'RETIRED',
                    ] as const
                  ).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Work Email', 'ইমেইল')}
              </label>
              <input
                type="email"
                value={form.workEmail}
                onChange={(e) => setForm({ ...form, workEmail: e.target.value })}
                placeholder="staff@school.edu.bd"
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Work Phone', 'ফোন নম্বর')}
              </label>
              <input
                value={form.workPhone}
                onChange={(e) => setForm({ ...form, workPhone: e.target.value })}
                placeholder="017XXXXXXXX"
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-none cursor-pointer"
            >
              {bi('Cancel', 'বাতিল')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2E7D32] hover:bg-[#256628] rounded-none disabled:opacity-50 cursor-pointer"
            >
              {saving ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Save Profile', 'সংরক্ষণ করুন')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
