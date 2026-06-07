"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { RequireAuth } from "@/components/auth/require-auth";
import { useAuth } from "@/hooks/useAuth";
import { listFriends, type FriendUser } from "@/services/friends";
import { createTeam, listTeams, type Team } from "@/services/teams";

export default function TeamsPage() {
  const { token, user } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"solo" | "duo">("solo");
  const [selectedFriendId, setSelectedFriendId] = useState("");
  const [teamFilter, setTeamFilter] = useState("");

  useEffect(() => {
    if (!token) {
      return;
    }
    void loadTeams();
    void loadFriends();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function loadTeams() {
    if (!token) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await listTeams(token);
      setTeams(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load teams");
    } finally {
      setLoading(false);
    }
  }

  async function loadFriends() {
    if (!token) {
      return;
    }
    try {
      const data = await listFriends(token);
      setFriends(data);
    } catch {
      // Keep team creation usable without friends.
    }
  }

  async function handleCreate() {
    if (!token) {
      return;
    }
    if (mode === "duo" && !selectedFriendId) {
      setError("Select a teammate for duo teams.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await createTeam(
        {
          name,
          mode,
          members: mode === "duo" ? [selectedFriendId] : undefined
        },
        token
      );
      setName("");
      setSelectedFriendId("");
      await loadTeams();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create team");
    } finally {
      setLoading(false);
    }
  }

  return (
    <RequireAuth>
      <main className="arena-grid min-h-screen px-6 py-12">
        <div className="mx-auto w-full max-w-6xl space-y-8">
          <section className="rounded-[2.5rem] border border-white/10 bg-slate-950/70 p-8">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div>
                <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Team Control</div>
                <h1 className="mt-3 text-3xl font-semibold text-white md:text-4xl">
                  Squad up for the bracket.
                </h1>
                <p className="mt-2 text-sm text-slate-300">
                  Create solo or duo teams before registering for tournaments.
                </p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-slate-950/80 px-6 py-4 text-xs uppercase tracking-[0.3em] text-slate-400">
                {teams.length} teams
              </div>
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
              <div className="text-xs uppercase tracking-[0.4em] text-slate-400">Create Team</div>
              <div className="mt-4 space-y-4">
                <p className="text-xs text-slate-400">
                  Team invites/removals are not available yet.
                </p>
                <label className="sr-only" htmlFor="team-name">
                  Team name
                </label>
                <input
                  id="team-name"
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
                  placeholder="Team name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
                <div className="flex flex-wrap gap-3">
                  <Button
                    size="sm"
                    variant={mode === "solo" ? "default" : "outline"}
                    onClick={() => setMode("solo")}
                  >
                    Solo
                  </Button>
                  <Button
                    size="sm"
                    variant={mode === "duo" ? "default" : "outline"}
                    onClick={() => setMode("duo")}
                  >
                    Duo
                  </Button>
                </div>
                {mode === "duo" ? (
                  <div className="space-y-2">
                    <label className="sr-only" htmlFor="team-teammate">
                      Select teammate
                    </label>
                    <select
                      id="team-teammate"
                      className="w-full rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
                      value={selectedFriendId}
                      onChange={(event) => setSelectedFriendId(event.target.value)}
                      disabled={friends.length === 0}
                    >
                      <option value="">Select teammate</option>
                      {friends.map((friend) => (
                        <option key={friend._id} value={friend._id}>
                          {friend.username} ({friend.rank})
                        </option>
                      ))}
                    </select>
                    {friends.length === 0 ? (
                      <p className="text-xs text-slate-400">Add a friend to create a duo team.</p>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    Solo teams include only you ({user?.id}).
                  </p>
                )}
                <Button size="sm" onClick={() => void handleCreate()} disabled={!name || loading}>
                  {loading ? "Creating" : "Create team"}
                </Button>
              </div>
              {error ? <p className="mt-4 text-sm text-neon-pink" role="alert">{error}</p> : null}
            </div>

            <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
              <div className="text-xs uppercase tracking-[0.4em] text-neon-lime">Roster</div>
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                <label className="sr-only" htmlFor="team-filter">
                  Filter teams
                </label>
                <input
                  id="team-filter"
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-2 text-xs text-slate-200"
                  placeholder="Filter teams"
                  value={teamFilter}
                  onChange={(event) => setTeamFilter(event.target.value)}
                />
                {teams.length === 0 ? (
                  <div>No teams yet.</div>
                ) : (
                  teams
                    .filter((team) => team.name.toLowerCase().includes(teamFilter.toLowerCase()))
                    .map((team) => (
                      <div key={team._id} className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-white">{team.name}</div>
                            <div className="text-xs text-slate-400">Mode: {team.mode}</div>
                            <div className="mt-2 text-xs text-slate-400">Members: {team.members.length}</div>
                          </div>
                          <Button size="sm" variant="outline" disabled>
                            Manage
                          </Button>
                        </div>
                        <div className="mt-3 text-[11px] text-slate-400">
                          Management actions are not available yet.
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {team.members.map((memberId) => (
                            <span
                              key={memberId}
                              className="rounded-full border border-white/10 bg-slate-950/70 px-3 py-1 text-[11px] text-slate-300"
                            >
                              {memberId}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))
                )}
                {teams.length > 0 &&
                teams.filter((team) => team.name.toLowerCase().includes(teamFilter.toLowerCase())).length === 0 ? (
                  <div className="text-xs text-slate-400">No teams match this filter.</div>
                ) : null}
              </div>
            </div>
          </section>
        </div>
      </main>
    </RequireAuth>
  );
}
