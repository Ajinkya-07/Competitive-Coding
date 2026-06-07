import type { ReactNode } from "react";

interface AuthCardProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthCard({ title, subtitle, children }: AuthCardProps) {
  return (
    <div className="w-full max-w-xl rounded-3xl border border-white/10 bg-slate-950/70 p-8 shadow-2xl">
      <div className="text-xs uppercase tracking-[0.4em] text-slate-400">CodeArena</div>
      <h1 className="mt-3 text-3xl font-semibold text-white">{title}</h1>
      <p className="mt-2 text-sm text-slate-300">{subtitle}</p>
      <div className="mt-8 space-y-4">{children}</div>
    </div>
  );
}
