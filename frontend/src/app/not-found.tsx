import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-white p-8 rounded-xl shadow border border-gray-100 text-center">
        <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
          404
        </div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">পৃষ্ঠাটি খুঁজে পাওয়া যায়নি</h1>
        <p className="text-sm text-gray-600 mb-6">
          আপনি যে ঠিকানাটি খুঁজছেন তা মুছে ফেলা হয়েছে অথবা ঠিকানাটি ভুল হতে পারে।
        </p>

        <Link
          href="/"
          className="inline-block px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium text-sm transition-colors"
        >
          মূল পাতায় ফিরে যান
        </Link>
      </div>
    </div>
  );
}
