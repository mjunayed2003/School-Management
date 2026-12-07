import React from 'react';
import { PeopleClientShell } from './_components/people-client-shell';
import { PeopleHeader } from './_components/people-header';
import { fetchPeopleInitialData } from './_components/server-data';

export const dynamic = 'force-dynamic';

export default async function PeoplePage() {
  const initialData = await fetchPeopleInitialData();
  return (
    <div className="space-y-6">
      <PeopleHeader />
      <PeopleClientShell initialData={initialData} />
    </div>
  );
}
