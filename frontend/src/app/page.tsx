import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center bg-slate-50">
      <div className="max-w-2xl w-full bg-white p-8 sm:p-10 rounded-2xl shadow-xl border border-slate-100">
        <div className="w-16 h-16 rounded-2xl bg-brand-primary text-white flex items-center justify-center font-bold text-2xl mx-auto shadow-md mb-4">
          🎓
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 mb-2">
          স্মার্ট ক্যাম্পাস ম্যানেজমেন্ট প্ল্যাটফর্ম
        </h1>
        <p className="text-slate-600 mb-8 text-sm max-w-lg mx-auto">
          বাংলাদেশের কিন্ডারগার্টেন, স্কুল, মাদ্রাসা, কলেজ এবং পলিটেকনিকের জন্য আধুনিক ও নিরাপদ ক্লাউড
          শিক্ষাপ্রতিষ্ঠান ব্যবস্থাপনা।
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto mb-8">
          <Link
            href="/login"
            className="flex items-center justify-center px-4 py-3 rounded-xl bg-brand-primary text-white font-semibold text-sm hover:bg-brand-primary-hover shadow-sm transition-all"
          >
            অ্যাকাউন্টে লগইন
          </Link>
          <Link
            href="/admissions"
            className="flex items-center justify-center px-4 py-3 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-all"
          >
            ভর্তি আবেদন ফরম
          </Link>
        </div>

        <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500 font-medium">
          <Link href="/dashboard" className="hover:text-brand-primary transition-colors">
            স্টাফ ড্যাশবোর্ড
          </Link>
          <span>•</span>
          <Link href="/portal" className="hover:text-brand-primary transition-colors">
            অভিভাবক ও শিক্ষার্থী পোর্টাল
          </Link>
          <span>•</span>
          <Link href="/platform" className="hover:text-brand-primary transition-colors">
            সুপার অ্যাডমিন প্ল্যাটফর্ম
          </Link>
        </div>
      </div>
    </main>
  );
}
