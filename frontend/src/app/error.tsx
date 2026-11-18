'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [requestId, setRequestId] = useState<string>('');

  useEffect(() => {
    // Generate an incident reference ID for support tracking if digest not present
    setRequestId(error.digest || `err-${Math.random().toString(36).substring(2, 10)}`);
    // In production, send anonymized diagnostic data to backend audit/monitoring, NEVER sensitive user data
    if (process.env.NODE_ENV !== 'production') {
      console.error('Handled application error:', error);
    }
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-white p-8 rounded-xl shadow border border-gray-100 text-center">
        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
          !
        </div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">একটি অনাকাঙ্ক্ষিত ত্রুটি ঘটেছে</h1>
        <p className="text-sm text-gray-600 mb-6">
          আমরা দুঃখিত, অনুরোধটি সম্পন্ন করা সম্ভব হয়নি। আমাদের কারিগরি দল বিষয়টি পর্যবেক্ষণ করছে।
        </p>

        {requestId && (
          <div className="bg-gray-50 border border-gray-200 rounded p-3 mb-6 text-xs text-gray-500 font-mono select-all">
            অনুসন্ধান আইডি (Request ID): {requestId}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={() => reset()}
            className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium text-sm transition-colors"
          >
            পুনরায় চেষ্টা করুন
          </button>
          <Link
            href="/"
            className="w-full sm:w-auto px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded font-medium text-sm transition-colors inline-block"
          >
            হোমপেজে ফিরে যান
          </Link>
        </div>
      </div>
    </div>
  );
}
