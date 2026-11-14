'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GraduationCap, ArrowLeft, Lock, Mail, AlertCircle, KeyRound } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    setLoading(false);

    if (res.data?.accessToken) {
      localStorage.setItem('auth_token', res.data.accessToken);
      localStorage.setItem('user_info', JSON.stringify(res.data.user));

      if (res.data.user?.isSuperAdmin) {
        router.push('/superadmin');
      } else {
        router.push('/erp/dashboard');
      }
    } else {
      // Fallback demo redirect with isolated role & school data
      if (email.includes('superadmin')) {
        localStorage.setItem(
          'user_info',
          JSON.stringify({
            name: 'সুপার অ্যাডমিনিস্ট্রেটর',
            role: 'SUPER_ADMIN',
            roleName: 'সিস্টেম সুপার অ্যাডমিন',
            schoolName: 'SchoolOS Cloud Platform',
            subdomain: 'admin',
            schoolId: 'global-platform',
            email,
          })
        );
        router.push('/superadmin');
      } else if (email.includes('student') || email.includes('parent')) {
        localStorage.setItem(
          'user_info',
          JSON.stringify({
            name: 'আফরিন সুলতানা (শিক্ষার্থী)',
            role: 'STUDENT',
            roleName: 'শিক্ষার্থী ও অভিভাবক',
            schoolName: 'আইডিয়াল স্কুল অ্যান্ড কলেজ',
            subdomain: 'ideal',
            schoolId: 'sch-demo-ideal-01',
            email,
          })
        );
        router.push('/portal');
      } else if (email.includes('teacher')) {
        localStorage.setItem(
          'user_info',
          JSON.stringify({
            name: 'জনাব রফিকুল ইসলাম',
            role: 'TEACHER',
            roleName: 'সিনিয়র শিক্ষক (Teacher)',
            schoolName: 'আইডিয়াল স্কুল অ্যান্ড কলেজ',
            subdomain: 'ideal',
            schoolId: 'sch-demo-ideal-01',
            email,
          })
        );
        router.push('/erp/teacher');
      } else if (email.includes('accountant')) {
        localStorage.setItem(
          'user_info',
          JSON.stringify({
            name: 'জনাব এম. এ. হাসান',
            role: 'ACCOUNTANT',
            roleName: 'প্রধান হিসাবরক্ষক (Accountant)',
            schoolName: 'আইডিয়াল স্কুল অ্যান্ড কলেজ',
            subdomain: 'ideal',
            schoolId: 'sch-demo-ideal-01',
            email,
          })
        );
        router.push('/erp/accountant');
      } else if (email.includes('librarian')) {
        localStorage.setItem(
          'user_info',
          JSON.stringify({
            name: 'জনাব এ. টি. এম. শামসুল হক',
            role: 'LIBRARIAN',
            roleName: 'লাইব্রেরিয়ান (Librarian)',
            schoolName: 'আইডিয়াল স্কুল অ্যান্ড কলেজ',
            subdomain: 'ideal',
            schoolId: 'sch-demo-ideal-01',
            email,
          })
        );
        router.push('/erp/librarian');
      } else if (email.includes('receptionist')) {
        localStorage.setItem(
          'user_info',
          JSON.stringify({
            name: 'ফারহানা আক্তার',
            role: 'RECEPTIONIST',
            roleName: 'ফ্রন্ট ডেস্ক এক্সিকিউটিভ',
            schoolName: 'আইডিয়াল স্কুল অ্যান্ড কলেজ',
            subdomain: 'ideal',
            schoolId: 'sch-demo-ideal-01',
            email,
          })
        );
        router.push('/erp/receptionist');
      } else if (email.includes('branch')) {
        localStorage.setItem(
          'user_info',
          JSON.stringify({
            name: 'জনাব সাজ্জাদ হোসাইন',
            role: 'BRANCH_MANAGER',
            roleName: 'শাখা প্রধান ও ম্যানেজার',
            schoolName: 'আইডিয়াল স্কুল (বনশ্রী শাখা)',
            subdomain: 'ideal',
            schoolId: 'sch-demo-ideal-01',
            email,
          })
        );
        router.push('/erp/branch-manager');
      } else {
        localStorage.setItem(
          'user_info',
          JSON.stringify({
            name: 'প্রফেসর এ. কে. আজাদ',
            role: 'PRINCIPAL',
            roleName: 'অধ্যক্ষ (Principal)',
            schoolName: 'আইডিয়াল স্কুল অ্যান্ড কলেজ',
            subdomain: 'ideal',
            schoolId: 'sch-demo-ideal-01',
            email,
          })
        );
        router.push('/erp/dashboard');
      }
    }
  };

  const handleDemoFill = (
    role:
      | 'superadmin'
      | 'principal'
      | 'teacher'
      | 'accountant'
      | 'student'
      | 'librarian'
      | 'receptionist'
      | 'branch'
  ) => {
    switch (role) {
      case 'superadmin':
        setEmail('superadmin@schoolos.com');
        setPassword('SuperAdmin@123456');
        break;
      case 'principal':
        setEmail('admin@demo.schoolos.com');
        setPassword('Admin@123456');
        break;
      case 'teacher':
        setEmail('teacher@demo.schoolos.com');
        setPassword('Teacher@123456');
        break;
      case 'accountant':
        setEmail('accountant@demo.schoolos.com');
        setPassword('Accountant@123456');
        break;
      case 'librarian':
        setEmail('librarian@demo.schoolos.com');
        setPassword('Librarian@123456');
        break;
      case 'receptionist':
        setEmail('receptionist@demo.schoolos.com');
        setPassword('Receptionist@123456');
        break;
      case 'branch':
        setEmail('branch@demo.schoolos.com');
        setPassword('Branch@123456');
        break;
      case 'student':
        setEmail('student@demo.schoolos.com');
        setPassword('Student@123456');
        break;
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
        <h2 className="mt-4 text-center text-2xl font-extrabold text-slate-900 tracking-tight">
          SchoolOS ইউনিভার্সাল লগইন পোর্টাল
        </h2>
        <p className="mt-1.5 text-center text-xs text-slate-500">
          সুপার অ্যাডমিন, অধ্যক্ষ, শিক্ষক বা অভিভাবক অ্যাকাউন্টে নিরাপদ প্রবেশ
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white border border-slate-200/90 py-8 px-6 shadow-sm rounded-3xl sm:px-10">
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-700 text-xs">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleLogin}>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                ইমেইল ঠিকানা
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  placeholder="name@school.edu.bd"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  পাসওয়ার্ড
                </label>
                <a href="#" className="text-[11px] text-indigo-600 font-semibold hover:text-indigo-700">
                  ভুলে গেছেন?
                </a>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-2 mt-2"
            >
              <span>{loading ? 'লগইন হচ্ছে...' : 'লগইন করুন'}</span>
            </button>
          </form>

          {/* Quick Demo Fill Buttons in PeopleDesk Style */}
          <div className="mt-8 border-t border-slate-100 pt-6">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-3">
              <KeyRound className="w-4 h-4 text-indigo-600" />
              <span>১-ক্লিক ডেমো অ্যাকাউন্ট ট্রাই করুন:</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleDemoFill('superadmin')}
                className="py-2 px-3 rounded-xl bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-semibold border border-slate-200 text-left transition-colors"
              >
                🛡️ সুপার অ্যাডমিন
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('principal')}
                className="py-2 px-3 rounded-xl bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-semibold border border-slate-200 text-left transition-colors"
              >
                🏫 অধ্যক্ষ (Principal)
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('teacher')}
                className="py-2 px-3 rounded-xl bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-semibold border border-slate-200 text-left transition-colors"
              >
                👨‍🏫 শিক্ষক (Teacher)
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('accountant')}
                className="py-2 px-3 rounded-xl bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-semibold border border-slate-200 text-left transition-colors"
              >
                💼 হিসাবরক্ষক (Accounts)
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('librarian')}
                className="py-2 px-3 rounded-xl bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-semibold border border-slate-200 text-left transition-colors"
              >
                📚 লাইব্রেরিয়ান (Library)
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('receptionist')}
                className="py-2 px-3 rounded-xl bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-semibold border border-slate-200 text-left transition-colors"
              >
                🛎️ রিসেপশনিস্ট (Front Desk)
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('branch')}
                className="py-2 px-3 rounded-xl bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-semibold border border-slate-200 text-left transition-colors"
              >
                🏢 ব্রাঞ্চ ম্যানেজার (Branch)
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('student')}
                className="col-span-2 py-2.5 px-3 rounded-xl bg-indigo-50/80 hover:bg-indigo-100 text-indigo-700 text-xs font-bold border border-indigo-200 text-center transition-colors"
              >
                🎓 শিক্ষার্থী ও অভিভাবক সেলফ-সার্ভিস পোর্টাল
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
