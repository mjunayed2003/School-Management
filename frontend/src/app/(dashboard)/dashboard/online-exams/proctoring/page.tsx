import { redirect } from 'next/navigation';

export default function ProctoringAlertsRedirectPage() {
  redirect('/dashboard/online-exams/builder?tab=proctoring');
}
