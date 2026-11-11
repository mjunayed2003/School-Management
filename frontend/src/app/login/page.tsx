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
      // Fallback demo redirect
      if (email.includes('superadmin')) {
        router.push('/superadmin');
      } else if (email.includes('student') || email.includes('parent')) {
        router.push('/portal');
      } else {
        router.push('/erp/dashboard');
      }
    }
  };

  const handleDemoFill = (role: 'superadmin' | 'principal' | 'teacher' | 'accountant' | 'student') => {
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
      case 'student':
        setEmail('student@demo.schoolos.com');
        setPassword('Student@123456');
        break;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white mb-6">
          <ArrowLeft className="w-4 h-4" />
          <span>হোমপেজে ফিরে যান</span>
        </Link>

        <div className="flex justify-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-xl shadow-indigo-600/30">
            <GraduationCap className="w-7 h-7 text-white" />
          </div>
        </div>
        <h2 className="mt-4 text-center text-2xl font-extrabold text-white tracking-tight">
          ইউনিভার্সাল লগইন পোর্টাল
        </h2>
        <p className="mt-1 text-center text-xs text-slate-400">
          সুপার অ্যাডমিন, অধ্যক্ষ, শিক্ষক বা অভিভাবক অ্যাকাউন্টে প্রবেশ করুন
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-slate-900 border border-slate-800 py-8 px-6 shadow-2xl rounded-2xl sm:px-10">
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-rose-300 text-xs">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleLogin}>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                ইমেইল ঠিকানা
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  placeholder="name@school.edu.bd"
                  className="w-full pl-9 pr-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-semibold text-slate-300">
                  পাসওয়ার্ড
                </label>
                <a href="#" className="text-[11px] text-indigo-400 hover:text-indigo-300">
                  ভুলে গেছেন?
                </a>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs shadow-xl shadow-indigo-600/30 transition-all flex items-center justify-center gap-2"
            >
              <span>{loading ? 'লগইন হচ্ছে...' : 'লগইন করুন'}</span>
            </button>
          </form>

          {/* Quick Demo Fill Buttons */}
          <div className="mt-8 border-t border-slate-800 pt-6">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 mb-3">
              <KeyRound className="w-4 h-4 text-indigo-400" />
              <span>১-ক্লিক ডেমো অ্যাকাউন্ট ট্রাই করুন:</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleDemoFill('superadmin')}
                className="py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium border border-slate-700 text-left transition-colors"
              >
                🛡️ সুপার অ্যাডমিন
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('principal')}
                className="py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium border border-slate-700 text-left transition-colors"
              >
                🏫 অধ্যক্ষ (Principal)
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('teacher')}
                className="py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium border border-slate-700 text-left transition-colors"
              >
                👨‍🏫 শিক্ষক (Teacher)
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('accountant')}
                className="py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium border border-slate-700 text-left transition-colors"
              >
                💼 হিসাবরক্ষক (Accountant)
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('student')}
                className="col-span-2 py-1.5 px-2.5 rounded-lg bg-indigo-950/40 hover:bg-indigo-900/50 text-indigo-300 text-[11px] font-medium border border-indigo-800/50 text-center transition-colors"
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

