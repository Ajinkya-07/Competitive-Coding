import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { RequireAdmin } from "@/components/auth/require-admin";

export default function AdminPage() {
  return (
    <main className="arena-grid min-h-screen px-6 py-12">
      <div className="mx-auto w-full max-w-6xl space-y-10">
        <header className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-slate-400">Admin Command</div>
          <h1 className="mt-2 text-3xl font-semibold text-white">CodeArena Control Deck</h1>
          <p className="mt-2 text-sm text-slate-300">
            Manage tournaments, upload questions, and handle moderation in real time.
          </p>
        </header>
        <RequireAdmin>
          <AdminDashboard />
        </RequireAdmin>
      </div>
    </main>
  );
}
