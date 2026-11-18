import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';

export const metadata: Metadata = {
  title: 'Smart Campus Management Platform',
  description: 'Enterprise Multi-tenant SaaS Campus Management Platform',
  manifest: '/manifest.json',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" dir="ltr">
      <body className="min-h-screen antialiased bg-slate-50 text-slate-900 font-bengali">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
