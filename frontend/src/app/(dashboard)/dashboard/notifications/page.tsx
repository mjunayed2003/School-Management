import React from 'react';
import { NotificationsClient } from './_components/notifications-client';
import { fetchNotificationsInitialData } from './_components/server-data';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const initialData = await fetchNotificationsInitialData();
  return <NotificationsClient initialData={initialData} />;
}
