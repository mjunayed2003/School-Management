export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
      <div className="max-w-2xl bg-white p-8 rounded-xl shadow-sm border border-slate-200">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 mb-2">
          Smart Campus Management Platform
        </h1>
        <p className="text-slate-600 mb-6">
          Multi-tenant SaaS operating system for educational institutions across Bangladesh.
        </p>
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 text-sm font-medium rounded-full border border-emerald-200">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Monorepo Scaffold Active
        </div>
      </div>
    </main>
  );
}
