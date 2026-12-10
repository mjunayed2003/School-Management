import { redirect } from 'next/navigation';

export default function QuestionBankRedirectPage() {
  redirect('/dashboard/online-exams/builder?tab=questions');
}
