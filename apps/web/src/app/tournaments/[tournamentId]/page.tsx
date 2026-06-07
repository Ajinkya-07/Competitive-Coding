"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { listTeams, type Team } from "@/services/teams";
import {
  fetchTournament,
  listTournamentMatches,
  registerTournamentTeam,
  type Tournament,
  type TournamentMatch
} from "@/services/tournaments";

const statusTone: Record<Tournament["status"], string> = {
  draft: "text-slate-400",
  open: "text-neon-cyan",
  in_progress: "text-neon-lime",
  completed: "text-neon-pink"
};

const matchTone: Record<TournamentMatch["status"], string> = {
  pending: "text-slate-400 border-white/10 bg-slate-900/70",
  live: "text-neon-cyan border-neon-cyan/30 bg-neon-cyan/10",
  completed: "text-neon-lime border-neon-lime/30 bg-neon-lime/10"
};

export default function TournamentDetailPage() {
  const params = useParams();
  const tournamentId = typeof params.tournamentId === "string" ? params.tournamentId : "";
  const { token } = useAuth();
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [matches, setMatches] = useState<TournamentMatch[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeam, setSelectedTeam] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tournamentId) {
      return;
    }
    let active = true;
    fetchTournament(tournamentId)
      .then((data) => {
        if (active) {
          setTournament(data);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load tournament");
        }
      });

    return () => {
      active = false;
    };
  }, [tournamentId]);

  useEffect(() => {
    if (!token || !tournamentId) {
      return;
    }
    setLoading(true);
    listTournamentMatches(tournamentId, token)
      .then((data) => {
        setMatches(data);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load bracket");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token, tournamentId]);

  useEffect(() => {
    if (!token) {
      return;
    }
    listTeams(token)
      .then((data) => {
        setTeams(data);
      })
      .catch(() => {
        // Optional for detail view.
      });
  }, [token]);

  const rounds = useMemo(() => {
    const grouped = matches.reduce<Record<number, TournamentMatch[]>>((acc, match) => {
      acc[match.round] = acc[match.round] ? [...acc[match.round], match] : [match];
      return acc;
    }, {});
    return Object.keys(grouped)
      .map(Number)
      .sort((a, b) => a - b)
      .map((round) => ({ round, matches: grouped[round] }));
  }, [matches]);

  const registrationClosed = tournament?.status === "in_progress" || tournament?.status === "completed";

  async function handleRegister() {
    if (!token) {
      setError("Please log in to register.");
      return;
    }
    if (!selectedTeam || !tournamentId) {
      setError("Select a team before registering.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await registerTournamentTeam(tournamentId, selectedTeam, token);
      const updated = await fetchTournament(tournamentId);
      setTournament(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  if (!tournament) {
    return (
      <main className="arena-grid min-h-screen px-6 py-12">
        <div className="mx-auto w-full max-w-4xl rounded-3xl border border-white/10 bg-slate-950/70 p-8 text-center">
          <h1 className="text-2xl font-semibold text-white">Tournament not found</h1>
          <p className="mt-3 text-sm text-slate-300">Return to the tournament hub to choose another bracket.</p>
          <Button className="mt-6" asChild>
            <Link href="/tournaments">Back to tournaments</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="arena-grid min-h-screen px-6 py-12">
      <div className="mx-auto w-full max-w-6xl space-y-10">
        <section className="rounded-[2.5rem] border border-white/10 bg-slate-950/70 p-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <div className={`text-xs uppercase tracking-[0.4em] ${statusTone[tournament.status]}`}>
                {tournament.status.replace("_", " ")}
              </div>
              <h1 className="mt-3 text-3xl font-semibold text-white md:text-4xl">{tournament.name}</h1>
              <p className="mt-2 text-sm text-slate-300">
                Mode: {tournament.mode.toUpperCase()} | Teams: {tournament.teams.length} | Rounds: {tournament.rounds}
              </p>
            </div>
            <div className="rounded-3xl border border-white/10 bg-slate-950/80 px-6 py-4 text-xs uppercase tracking-[0.3em] text-slate-400">
              Bracket intel
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-[1fr_auto]">
            <label className="sr-only" htmlFor="tournament-team">
              Select team
            </label>
            <select
              id="tournament-team"
              value={selectedTeam}
              onChange={(event) => setSelectedTeam(event.target.value)}
              className="rounded-2xl border border-white/10 bg-slate-900/70 px-4 py-3 text-sm text-slate-200"
              disabled={!token || teams.length === 0 || registrationClosed}
            >
              <option value="">Select team</option>
              {teams.map((team) => (
                <option key={team._id} value={team._id}>
                  {team.name} ({team.mode})
                </option>
              ))}
            </select>
            <Button onClick={() => void handleRegister()} disabled={!token || !selectedTeam || loading || registrationClosed}>
              {registrationClosed ? "Registration closed" : loading ? "Registering" : "Register"}
            </Button>
          </div>
          {registrationClosed ? (
            <p className="mt-3 text-xs text-slate-400">Registration is closed for this tournament.</p>
          ) : null}
          {token && teams.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">Create a team to register.</p>
          ) : null}
          {error ? <p className="mt-3 text-sm text-neon-pink" role="alert">{error}</p> : null}
        </section>

        <section className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Bracket View</div>
              <h2 className="mt-3 text-2xl font-semibold text-white">Live round-by-round snapshot</h2>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/tournaments">Back</Link>
            </Button>
          </div>

          {!token ? (
            <div className="mt-6 rounded-2xl border border-white/10 bg-slate-900/70 p-6 text-sm text-slate-300">
              Log in to view bracket details and match links.
            </div>
          ) : loading ? (
            <div className="mt-6 text-sm text-slate-400">Loading bracket...</div>
          ) : rounds.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-white/10 bg-slate-900/70 p-6 text-sm text-slate-300">
              Bracket will appear once matches are generated.
            </div>
          ) : (
            <div className="mt-6 flex gap-6 overflow-x-auto pb-2">
              {rounds.map((round) => (
                <div key={round.round} className="relative min-w-[240px] space-y-3">
                  <div className="rounded-full border border-white/10 bg-slate-900/80 px-4 py-2 text-xs uppercase tracking-[0.3em] text-slate-400">
                    Round {round.round}
                  </div>
                  {round.matches.map((match) => (
                    <div key={match._id} className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
                      <div
                        className={`inline-flex items-center rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.3em] ${matchTone[match.status]}`}
                      >
                        {match.status}
                      </div>
                      <div className="mt-2 text-sm text-white">
                        {match.teamA?.name ?? "TBD"} vs {match.teamB?.name ?? "TBD"}
                      </div>
                      <Button size="sm" className="mt-4" asChild>
                        <Link href={`/match/${match._id}`}>Open match</Link>
                      </Button>
                    </div>
                  ))}
                  {round.matches.some((match) => match.status === "live") ? (
                    <div className="rounded-full border border-neon-cyan/30 bg-neon-cyan/10 px-3 py-1 text-[10px] uppercase tracking-[0.3em] text-neon-cyan">
                      Live round
                    </div>
                  ) : null}
                  {round.round !== rounds[rounds.length - 1]?.round ? (
                    <div className="absolute -right-3 top-10 hidden h-[calc(100%-3rem)] w-px bg-white/10 lg:block" />
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
