"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { MatchArena } from "@/components/match/match-arena";
import { MatchHeader } from "@/components/match/match-header";
import { RequireAuth } from "@/components/auth/require-auth";
import { fetchMatch, fetchMatchResult, type MatchDetail, type MatchResult } from "@/services/matches";
import { useAuth } from "@/hooks/useAuth";
import { createSocket, joinMatch } from "@/services/socket";

export default function MatchPage() {
  const { token, ready } = useAuth();
  const params = useParams();
  const matchId = typeof params.matchId === "string" ? params.matchId : "";
  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!matchId || !ready || !token) {
      return;
    }

    fetchMatch(matchId, token)
      .then((data) => {
        if (active) {
          setMatch(data);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load match");
        }
      });

    fetchMatchResult(matchId, token)
      .then((data) => {
        if (active) {
          setResult(data);
        }
      })
      .catch(() => {
        // Result may not exist yet.
      });

    return () => {
      active = false;
    };
  }, [matchId, ready, token]);

  // Single socket connection for the match page — shared by all child components
  useEffect(() => {
    if (!matchId || !token) {
      return;
    }
    const socket = createSocket(token);
    joinMatch(socket, matchId);

    // Sync match state when admin starts the match
    const handleStarted = (payload: { matchId: string; startsAt: string; endsAt: string }) => {
      setMatch((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          status: "live",
          startsAt: payload.startsAt,
          endsAt: payload.endsAt
        };
      });
    };

    const handleCompleted = async () => {
      setMatch((prev) => prev ? { ...prev, status: "completed" } : prev);
      try {
        const data = await fetchMatchResult(matchId, token);
        setResult(data);
      } catch {
        // Result may still be processing.
      }
    };

    socket.on("match:started", handleStarted);
    socket.on("match:completed", handleCompleted);

    return () => {
      socket.off("match:started", handleStarted);
      socket.off("match:completed", handleCompleted);
    };
  }, [matchId, token]);

  return (
    <RequireAuth>
      <main className="arena-grid min-h-screen px-6 py-12">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
          <MatchHeader
            matchId={matchId}
            teamA={match?.teamA?.name}
            teamB={match?.teamB?.name}
            endsAt={match?.endsAt ? new Date(match.endsAt).getTime() : undefined}
          />
          {error ? <p className="text-sm text-neon-pink">{error}</p> : null}
          <MatchArena
            matchId={matchId}
            question={match?.question}
            result={result}
            matchStatus={match?.status}
            teamId={match?.viewerTeamId ?? null}
            teamA={match?.teamA}
            teamB={match?.teamB}
            tournament={match?.tournament}
          />
        </div>
      </main>
    </RequireAuth>
  );
}
