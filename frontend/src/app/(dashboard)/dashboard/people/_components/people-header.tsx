import React from 'react';

interface PeopleHeaderProps {
  actions?: React.ReactNode;
}

/**
 * Pure Server Component header for /dashboard/people.
 * Renders static page heading HTML directly on the server without shipping extra client JS.
 */
export function PeopleHeader({ actions }: PeopleHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Student &amp; Teacher Management
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Student &amp; teacher profiles, guide teacher assignment, section allocation &amp; bulk
          data import
        </p>
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}
