'use client';

import React, { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';

interface PublicStaffItem {
  id: string;
  name: string;
  nameBn: string | null;
  designation: string;
  designationBn: string | null;
  department: string | null;
  photoUrl: string | null;
  bio: string | null;
}

export default function PublicStaffDirectoryPage() {
  const [staffList, setStaffList] = useState<PublicStaffItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDept, setSelectedDept] = useState<string>('ALL');

  useEffect(() => {
    setLoading(true);
    apiClient
      .get<PublicStaffItem[]>('/api/cms/public/staff')
      .then((res) => setStaffList(res || []))
      .catch(() => setStaffList([]))
      .finally(() => setLoading(false));
  }, []);

  const departments = [
    'ALL',
    ...Array.from(new Set(staffList.map((s) => s.department).filter(Boolean) as string[])),
  ];

  const filteredStaff =
    selectedDept === 'ALL' ? staffList : staffList.filter((s) => s.department === selectedDept);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <h1 className="text-3xl font-extrabold text-slate-900 mb-3">শিক্ষক ও কর্মকর্তা পরিচিতি</h1>
        <p className="text-slate-600 text-sm">
          আমাদের প্রতিষ্ঠানের দক্ষ ও অভিজ্ঞ শিক্ষকমণ্ডলী এবং পরিচালনা পরিষদ।
        </p>
      </div>

      {departments.length > 2 && (
        <div className="flex flex-wrap justify-center gap-2 mb-8">
          {departments.map((dept) => (
            <button
              key={dept}
              type="button"
              onClick={() => setSelectedDept(dept)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                selectedDept === dept
                  ? 'bg-brand-primary text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {dept === 'ALL' ? 'সকল বিভাগ' : dept}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-slate-400">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-brand-primary border-t-transparent mb-3" />
          <p className="text-sm">শিক্ষক তালিকা লোড হচ্ছে...</p>
        </div>
      ) : filteredStaff.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-slate-100 p-8 max-w-md mx-auto">
          <div className="text-4xl mb-2">👨‍🏫</div>
          <h3 className="font-bold text-slate-700">কোনো তথ্য পাওয়া যায়নি</h3>
          <p className="text-xs text-slate-400 mt-1">
            পাবলিক ডিরেক্টরিতে এখনো কোনো সদস্য যুক্ত করা হয়নি।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {filteredStaff.map((staff) => (
            <div
              key={staff.id}
              className="bg-white rounded-2xl border border-slate-200 p-6 text-center shadow-xs hover:shadow-md transition-shadow flex flex-col items-center"
            >
              <div className="w-24 h-24 rounded-full bg-slate-100 overflow-hidden mb-4 border-2 border-slate-100">
                {staff.photoUrl ? (
                  <img
                    src={staff.photoUrl}
                    alt={staff.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-3xl text-slate-300">
                    👤
                  </div>
                )}
              </div>

              <h3 className="font-bold text-slate-900 text-base leading-snug">
                {staff.nameBn || staff.name}
              </h3>
              <p className="text-xs font-medium text-brand-primary mt-1">
                {staff.designationBn || staff.designation}
              </p>
              {staff.department && (
                <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px]">
                  {staff.department}
                </span>
              )}
              {staff.bio && (
                <p className="text-xs text-slate-500 mt-3 line-clamp-3 leading-relaxed">
                  {staff.bio}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
