import { redirect } from 'next/navigation';

export default function ManualGradingRedirectPage() {
  redirect('/dashboard/online-exams/builder?tab=grading');
}
