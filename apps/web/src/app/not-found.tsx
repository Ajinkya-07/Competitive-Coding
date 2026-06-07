import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="arena-grid min-h-screen px-6 py-12">
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center justify-center gap-6 rounded-3xl border border-white/10 bg-slate-950/70 p-10 text-center">
        <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Signal lost</div>
        <h1 className="text-3xl font-semibold text-white">Page not found</h1>
        <p className="max-w-xl text-sm text-slate-300">
          The route you requested does not exist. Return to the arena or explore live brackets.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button size="sm" asChild>
            <Link href="/">Go home</Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link href="/tournaments">Browse tournaments</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
