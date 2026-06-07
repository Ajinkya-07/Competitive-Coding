"use client";

import { useEffect, useMemo, useState } from "react";
import { createSocket, joinMatch } from "@/services/socket";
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

export function MatchHeader({ matchId, durationMs = 15 * 60_000, teamA, teamB, endsAt }: MatchHeaderProps) {
  const { token } = useAuth();
  const [remainingMs, setRemainingMs] = useState(() => {
    // If endsAt is provided and is in the future, use it
    if (endsAt && endsAt > Date.now()) {
      return Math.max(0, endsAt - Date.now());
    }
    return durationMs;
  });
  const [status, setStatus] = useState(() => {
    // If endsAt is in the future, we're live
    if (endsAt && endsAt > Date.now()) {
      return "live";
    }
    return "waiting";
  });

  useEffect(() => {
    // Only reset if endsAt is not provided
    if (!endsAt) {
      setRemainingMs(durationMs);
    }
  }, [durationMs, endsAt]);

  useEffect(() => {
    if (!token) {
      return;
    }

    const socket = createSocket(token);
    joinMatch(socket, matchId);

    const handleStarted = (payload: { endsAt: string }) => {
      const endsAt = new Date(payload.endsAt).getTime();
      setStatus("live");
      setRemainingMs(Math.max(0, endsAt - Date.now()));
    };

    const handleTimer = (payload: { endsAt: number }) => {
      setStatus("live");
      setRemainingMs(Math.max(0, payload.endsAt - Date.now()));
    };

    const handleTick = (payload: { remainingMs: number }) => {
      setRemainingMs(Math.max(0, payload.remainingMs));
    };

    const handleTimerEnd = () => {
      setStatus("ended");
      setRemainingMs(0);
    };

    socket.on("match:started", handleStarted);
    socket.on("match:timer", handleTimer);
    socket.on("match:timer:tick", handleTick);
    socket.on("match:timer:end", handleTimerEnd);

    return () => {
      socket.off("match:started", handleStarted);
      socket.off("match:timer", handleTimer);
      socket.off("match:timer:tick", handleTick);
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
