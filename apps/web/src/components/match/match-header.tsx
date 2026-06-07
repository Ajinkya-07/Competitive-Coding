"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { createSocket } from "@/services/socket";
import { useAuth } from "@/hooks/useAuth";

interface MatchHeaderProps {
  matchId: string;
  durationMs?: number;
  teamA?: string;
  teamB?: string;
  endsAt?: number;
}

function formatTime(totalMs: number) {
  const totalSeconds = Math.max(0, Math.floor(totalMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export function MatchHeader({ matchId, durationMs = 15 * 60_000, teamA, teamB, endsAt: endsAtProp }: MatchHeaderProps) {
  const { token } = useAuth();
  // Server endsAt is the single source of truth
  const endsAtRef = useRef<number | null>(endsAtProp && endsAtProp > Date.now() ? endsAtProp : null);
  const [remainingMs, setRemainingMs] = useState(() => {
    if (endsAtProp && endsAtProp > Date.now()) {
      return Math.max(0, endsAtProp - Date.now());
    }
    return durationMs;
  });
  const [status, setStatus] = useState<"waiting" | "live" | "ended">(() => {
    if (endsAtProp && endsAtProp > Date.now()) return "live";
    return "waiting";
  });

  // Update when endsAtProp changes (e.g., from match data fetch)
  useEffect(() => {
    if (endsAtProp && endsAtProp > Date.now()) {
      endsAtRef.current = endsAtProp;
      setStatus("live");
      setRemainingMs(Math.max(0, endsAtProp - Date.now()));
    }
  }, [endsAtProp]);

  // Client-side countdown interval — ticks every second using server endsAt
  useEffect(() => {
    if (status !== "live" || !endsAtRef.current) return;

    const tick = () => {
      const now = Date.now();
      const remaining = Math.max(0, (endsAtRef.current ?? 0) - now);
      setRemainingMs(remaining);
      if (remaining <= 0) {
        setStatus("ended");
      }
    };

    tick(); // immediate first tick
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [status]);

  // Listen for socket events (no redundant join — parent page already joins)
  useEffect(() => {
    if (!token) return;

    const socket = createSocket(token);
    // Do NOT call joinMatch here — MatchPage already joins

    const handleStarted = (payload: { endsAt: string }) => {
      const serverEndsAt = new Date(payload.endsAt).getTime();
      endsAtRef.current = serverEndsAt;
      setStatus("live");
      setRemainingMs(Math.max(0, serverEndsAt - Date.now()));
    };

    const handleTimer = (payload: { endsAt: number }) => {
      endsAtRef.current = payload.endsAt;
      setStatus("live");
      setRemainingMs(Math.max(0, payload.endsAt - Date.now()));
    };

    const handleTimerEnd = () => {
      setStatus("ended");
      setRemainingMs(0);
      endsAtRef.current = null;
    };

    socket.on("match:started", handleStarted);
    socket.on("match:timer", handleTimer);
    socket.on("match:timer:end", handleTimerEnd);

    return () => {
      socket.off("match:started", handleStarted);
      socket.off("match:timer", handleTimer);
      socket.off("match:timer:end", handleTimerEnd);
    };
  }, [matchId, token]);

  const label = useMemo(() => formatTime(remainingMs), [remainingMs]);

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-slate-950/70 p-6">
      <div>
        <div className="text-xs uppercase tracking-[0.4em] text-slate-400">Live Match</div>
        <div className="mt-2 text-2xl font-semibold text-white">Match {matchId}</div>
        {teamA && teamB ? (
          <div className="mt-2 text-sm text-slate-300">{teamA} vs {teamB}</div>
        ) : null}
      </div>
      <div className="flex items-center gap-3">
        <div
          className="rounded-full border border-neon-cyan/40 bg-slate-950/80 px-6 py-3 text-lg font-semibold text-neon-cyan"
          role="status"
          aria-live="polite"
        >
          {label}
        </div>
        <span className="rounded-full border border-white/10 bg-slate-950/80 px-4 py-2 text-xs uppercase tracking-[0.3em] text-slate-400" role="status" aria-live="polite">
          {status}
        </span>
      </div>
    </header>
  );
}
