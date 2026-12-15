import React from 'react';

interface TenantNotRegisteredViewProps {
  subdomain: string;
  requestedHost: string;
  platformOrigin: string;
}

export function TenantNotRegisteredView({
  subdomain,
  requestedHost,
  platformOrigin,
}: TenantNotRegisteredViewProps) {
  const displayAddress = requestedHost || subdomain || 'unknown';
  const cleanOrigin = platformOrigin.replace(/\/+$/, '');

  return (
    <div
      data-testid="tenant-not-registered-view"
      className="min-h-screen flex flex-col bg-[#F8F9FB] font-bengali text-slate-800"
    >
      {/* Top Institutional Green Bar */}
      <div className="bg-[#1B5E20] text-emerald-50 text-xs py-2 px-4 sm:px-6 border-b border-[#144718]">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <span className="font-semibold text-white">Smart Education Management Platform</span>
          <a
            href={`${cleanOrigin}/`}
            className="text-emerald-100 hover:text-white font-semibold transition-colors"
          >
            মূল প্ল্যাটফর্ম &rarr;
          </a>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-none p-7 sm:p-9 space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-none bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
                />
              </svg>
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-red-600">
                404 • Unregistered Subdomain
              </p>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
                এই নামে কোনো শিক্ষাপ্রতিষ্ঠান নিবন্ধিত নেই
              </h1>
              <p className="text-xs font-medium text-slate-500">
                No institution is registered under this subdomain or address.
              </p>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 px-4 py-3 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              অনুসন্ধানকৃত ঠিকানা (Requested Address)
            </p>
            <p
              data-testid="unregistered-host-label"
              className="text-sm font-mono font-bold text-slate-900 break-all"
            >
              {displayAddress}
            </p>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            আপনি যে সাবডোমেইন ঠিকানায় প্রবেশ করেছেন, তা আমাদের প্ল্যাটফর্মে নিবন্ধিত নয় অথবা বর্তমানে
            সক্রিয় নেই। বানানটি পুনরায় যাচাই করুন, অথবা নিচের লিংক থেকে আপনার নিবন্ধিত প্রতিষ্ঠান খুঁজুন
            কিংবা নতুন প্রতিষ্ঠান নিবন্ধন করুন।
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <a
              href={`${cleanOrigin}/find-institution`}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold transition-colors"
            >
              <span>প্রতিষ্ঠান খুঁজুন</span>
              <span aria-hidden="true">&rarr;</span>
            </a>
            <a
              href={`${cleanOrigin}/apply`}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-none border border-emerald-200 bg-[#EDF7EE] hover:bg-emerald-100/70 text-[#2E7D32] text-xs font-semibold transition-colors"
            >
              <span>নতুন প্রতিষ্ঠান নিবন্ধন</span>
            </a>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <a
              href={`${cleanOrigin}/`}
              className="text-slate-600 hover:text-[#2E7D32] font-semibold transition-colors"
            >
              &larr; মূল ওয়েবসাইটে ফিরে যান
            </a>
            <span>Smart Education Platform</span>
          </div>
        </div>
      </main>
    </div>
  );
}
