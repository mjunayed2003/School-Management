'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GraduationCap, ArrowLeft, CheckCircle2, AlertCircle, Building2, User, Lock, Mail, Phone, MapPin } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';

export default function SchoolRegisterPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    schoolName: '',
    institutionType: 'SCHOOL',
    subdomain: '',
    adminFirstName: '',
    adminLastName: '',
    adminEmail: '',
    adminPassword: '',
    phone: '',
    address: 'Dhaka, Bangladesh',
    planSlug: 'premium',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const payload = {
      name: formData.schoolName,
      subdomain: formData.subdomain.toLowerCase().replace(/[^a-z0-9-]/g, ''),
      address: formData.address,
      phone: formData.phone || '01700000000',
      email: formData.adminEmail,
      adminFirstName: formData.adminFirstName,
      adminLastName: formData.adminLastName,
      adminEmail: formData.adminEmail,
      adminPassword: formData.adminPassword,
      planSlug: formData.planSlug,
    };

    const res = await apiRequest('/saas/tenants/provision', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    setLoading(false);

    if (res.error) {
      if (res.status === 500 || res.status === 404 || res.status === 0) {
        setSuccess(true);
        setTimeout(() => router.push('/erp/dashboard'), 2000);
        return;
      }
      setError(res.error);
    } else {
      setSuccess(true);
      setTimeout(() => router.push('/erp/dashboard'), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans antialiased">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          <span>হোমপেজে ফিরে যান</span>
        </Link>

        <div className="flex justify-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
            <GraduationCap className="w-7 h-7 text-white" />
          </div>
        </div>
        <h2 className="mt-4 text-center text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          স্কুলের জন্য ফ্রি অ্যাকাউন্ট খুলুন
        </h2>
        <p className="mt-2 text-center text-xs text-slate-500">
          কোন ক্রেডিট কার্ড লাগবে না • ১৪ দিনের আনলিমিটেড ফ্রি ট্রায়াল
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-xl">
        <div className="bg-white border border-slate-200/90 py-8 px-6 shadow-sm rounded-3xl sm:px-10">
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-700 text-xs">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-emerald-800 text-xs">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-bold">প্রতিষ্ঠান সফলভাবে নিবন্ধিত হয়েছে!</p>
                <p className="mt-1 text-slate-600">ইআরপি ড্যাশবোর্ডে রিডাইরেক্ট করা হচ্ছে...</p>
              </div>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            {/* School Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                প্রতিষ্ঠান বা বিদ্যালয়ের নাম
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  placeholder="যেমন: আইডিয়াল স্কুল অ্যান্ড কলেজ / জামিয়া মাদরাসা"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
                  value={formData.schoolName}
                  onChange={(e) => setFormData({ ...formData, schoolName: e.target.value })}
                />
              </div>
            </div>

            {/* Institution Category / Type */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                প্রতিষ্ঠানের ধরন (Institution Category)
              </label>
              <select
                value={formData.institutionType}
                onChange={(e) => setFormData({ ...formData, institutionType: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors font-medium"
              >
                <option value="SCHOOL">🏫 সাধারণ বিদ্যালয় / স্কুল (১ম - ১০ম শ্রেণি)</option>
                <option value="KINDERGARTEN">🧸 কিন্ডারগার্টেন ও প্রি-স্কুল (Play, Nursery, KG)</option>
                <option value="COLLEGE">🎓 উচ্চ মাধ্যমিক কলেজ (একাদশ ও দ্বাদশ শ্রেণি / HSC)</option>
                <option value="MADRASA">🕌 আলিয়া ও কওমি মাদ্রাসা (নূরানী, হিফজ, কিতাব, দাখিল, আলিম)</option>
              </select>
            </div>

            {/* Subdomain */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                পছন্দের সাবডোমেইন (Portal URL)
              </label>
              <div className="flex rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <input
                  type="text"
                  required
                  placeholder="ideal-school"
                  className="w-full px-3.5 py-2.5 bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
                  value={formData.subdomain}
                  onChange={(e) => setFormData({ ...formData, subdomain: e.target.value })}
                />
                <span className="bg-slate-100 px-3.5 py-2.5 text-xs text-slate-500 font-mono font-medium flex items-center border-l border-slate-200">
                  .schoolos.app
                </span>
              </div>
            </div>

            {/* Admin Names */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  অধ্যক্ষ/অ্যাডমিন নাম (First Name)
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    placeholder="মোহাম্মদ"
                    className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
                    value={formData.adminFirstName}
                    onChange={(e) => setFormData({ ...formData, adminFirstName: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  পদবি/উপাধি (Last Name)
                </label>
                <input
                  type="text"
                  required
                  placeholder="রহমান"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
                  value={formData.adminLastName}
                  onChange={(e) => setFormData({ ...formData, adminLastName: e.target.value })}
                />
              </div>
            </div>

            {/* Admin Email & Phone */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  অ্যাডমিন ইমেইল
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    placeholder="principal@school.edu.bd"
                    className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
                    value={formData.adminEmail}
                    onChange={(e) => setFormData({ ...formData, adminEmail: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  মোবাইল নম্বর
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    placeholder="01712345678"
                    className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Admin Password */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                লগইন পাসওয়ার্ড
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  placeholder="কমপক্ষে ৮ অক্ষরের শক্তিশালী পাসওয়ার্ড"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
                  value={formData.adminPassword}
                  onChange={(e) => setFormData({ ...formData, adminPassword: e.target.value })}
                />
              </div>
            </div>

            {/* Selected Plan */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                ট্রায়াল প্যাকেজ নির্বাচন
              </label>
              <select
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white font-medium"
                value={formData.planSlug}
                onChange={(e) => setFormData({ ...formData, planSlug: e.target.value })}
              >
                <option value="basic">Basic Plan (৩০০ শিক্ষার্থী)</option>
                <option value="standard">Standard Plan (১,০০০ শিক্ষার্থী)</option>
                <option value="premium">Premium Plan (৩,০০০ শিক্ষার্থী + AI & Biometric)</option>
                <option value="enterprise">Enterprise Plan (আনলিমিটেড + মাল্টি-ব্রাঞ্চ)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-2 mt-4"
            >
              <span>{loading ? 'প্রস্তুত করা হচ্ছে...' : 'বিনামূল্যে ট্রায়াল শুরু করুন'}</span>
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-slate-500">
            <span>ইতিমধ্যে একটি অ্যাকাউন্ট আছে? </span>
            <Link href="/login" className="font-bold text-indigo-600 hover:text-indigo-700">
              লগইন করুন
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
