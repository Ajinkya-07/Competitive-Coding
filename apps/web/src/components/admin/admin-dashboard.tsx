"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import {
  createTournament,
  createMatch,
  createQuestion,
  fetchAdminQuestions,
  fetchAdminTeams,
  fetchAdminTournaments,
  fetchAdminUsers,
  setTournamentStatus,
  setUserBan,
  fetchMatchViolations,
  type AdminQuestion,
  type AdminTeam,
  type AdminTournament,
  type AdminUser,
  type AdminViolation
} from "@/services/admin";
import { evaluateMatch } from "@/services/matches";
import {
  advanceTournamentRound,
  generateTournamentBracket,
  listTournamentMatches,
  type TournamentMatch
} from "@/services/tournaments";
import { createSocket, joinMatch } from "@/services/socket";

const statusOptions: AdminTournament["status"][] = ["draft", "open", "in_progress", "completed"];

export function AdminDashboard() {
  const { token } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [tournaments, setTournaments] = useState<AdminTournament[]>([]);
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [questionTitle, setQuestionTitle] = useState("");
  const [questionDescription, setQuestionDescription] = useState("");
  const [questionLanguages, setQuestionLanguages] = useState("");
  const [questionDifficulty, setQuestionDifficulty] = useState("medium");
  const [questionInput, setQuestionInput] = useState("");
  const [questionOutput, setQuestionOutput] = useState("");
  const [tournamentName, setTournamentName] = useState("");
  const [tournamentMode, setTournamentMode] = useState<"solo" | "duo">("solo");
  const [tournamentStartsAt, setTournamentStartsAt] = useState("");
  const [bracketTournamentId, setBracketTournamentId] = useState("");
  const [bracketQuestionIds, setBracketQuestionIds] = useState("");
  const [bracketSeed, setBracketSeed] = useState("");
  const [advanceTournamentId, setAdvanceTournamentId] = useState("");
  const [advanceQuestionIds, setAdvanceQuestionIds] = useState("");
  const [evaluateMatchId, setEvaluateMatchId] = useState("");
  const [matchTournamentId, setMatchTournamentId] = useState("");
  const [matchTeamAId, setMatchTeamAId] = useState("");
  const [matchTeamBId, setMatchTeamBId] = useState("");
  const [matchQuestionId, setMatchQuestionId] = useState("");
  const [matchRound, setMatchRound] = useState("1");
  const [matchListTournamentId, setMatchListTournamentId] = useState("");
  const [matchList, setMatchList] = useState<TournamentMatch[]>([]);
  const [matchListLoading, setMatchListLoading] = useState(false);
  const [violationsMatchId, setViolationsMatchId] = useState("");
  const [violations, setViolations] = useState<AdminViolation[]>([]);
  const [violationsLoading, setViolationsLoading] = useState(false);
  const [violationsError, setViolationsError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      return;
    }
    void handleLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const statusSummary = useMemo(() => {
    return statusOptions.reduce<Record<string, number>>((acc, status) => {
      acc[status] = tournaments.filter((tournament) => tournament.status === status).length;
      return acc;
    }, {});
  }, [tournaments]);

  async function handleLoad() {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const [usersData, tournamentsData, questionsData, teamsData] = await Promise.all([
        fetchAdminUsers(token),
        fetchAdminTournaments(token),
        fetchAdminQuestions(token),
        fetchAdminTeams(token)
      ]);
      setUsers(usersData);
      setTournaments(tournamentsData);
      setQuestions(questionsData);
      setTeams(teamsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  }

  async function handleBanToggle(user: AdminUser) {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await setUserBan(user._id, !user.isBanned, token);
      setUsers((prev) => prev.map((item) => (item._id === updated._id ? updated : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user");
    } finally {
      setLoading(false);
    }
  }

  async function handleStatusChange(tournamentId: string, status: AdminTournament["status"]) {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await setTournamentStatus(tournamentId, status, token);
      setTournaments((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update tournament");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveQuestion() {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const created = await createQuestion(
        {
          title: questionTitle,
          description: questionDescription,
          difficulty: questionDifficulty as "easy" | "medium" | "hard",
          languages: questionLanguages
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          testCases: [{ input: questionInput, output: questionOutput }]
        },
        token
      );
      setQuestions((prev) => [created, ...prev]);
      setQuestionTitle("");
      setQuestionDescription("");
      setQuestionLanguages("");
      setQuestionInput("");
      setQuestionOutput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save question");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateTournament() {
    if (!tournamentName.trim()) {
      setError("Enter a tournament name.");
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await createTournament(
        {
          name: tournamentName.trim(),
          mode: tournamentMode,
          ...(tournamentStartsAt.trim() ? { startsAt: tournamentStartsAt.trim() } : {})
        },
        token
      );
      setTournamentName("");
      setTournamentStartsAt("");
      setNotice("Tournament created.");
      await handleLoad();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create tournament");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateMatch() {
    if (!matchTournamentId || !matchTeamAId || !matchTeamBId || !matchQuestionId) {
      setError("Select tournament, teams, and question.");
      return;
    }
    if (matchTeamAId === matchTeamBId) {
      setError("Teams must be different.");
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await createMatch(
        {
          tournamentId: matchTournamentId,
          teamAId: matchTeamAId,
          teamBId: matchTeamBId,
          questionId: matchQuestionId,
          round: Number(matchRound) || 1
        },
        token
      );
      setMatchTeamAId("");
      setMatchTeamBId("");
      setMatchQuestionId("");
      setMatchRound("1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create match");
    } finally {
      setLoading(false);
    }
  }

  function parseQuestionIds(raw: string) {
    return Array.from(
      new Set(
        raw
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean)
      )
    );
  }

  function appendQuestionId(current: string, nextId: string) {
    if (!nextId) {
      return current;
    }
    const merged = parseQuestionIds([current, nextId].filter(Boolean).join(","));
    return merged.join(",");
  }

  async function handleGenerateBracket() {
    if (!bracketTournamentId) {
      setError("Select a tournament for bracket generation.");
      return;
    }
    const ids = parseQuestionIds(bracketQuestionIds);
    if (ids.length === 0) {
      setError("Provide at least one question ID.");
      return;
    }
    const seedValue = bracketSeed.trim() ? Number(bracketSeed) : undefined;
    if (bracketSeed.trim() && Number.isNaN(seedValue)) {
      setError("Seed must be a number.");
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await generateTournamentBracket(bracketTournamentId, ids, token, seedValue);
      setNotice("Bracket generated.");
      await handleLoad();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate bracket");
    } finally {
      setLoading(false);
    }
  }

  async function handleAdvanceRound() {
    if (!advanceTournamentId) {
      setError("Select a tournament to advance.");
      return;
    }
    const ids = parseQuestionIds(advanceQuestionIds);
    if (ids.length === 0) {
      setError("Provide at least one question ID.");
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await advanceTournamentRound(advanceTournamentId, ids, token);
      setNotice("Tournament advanced.");
      await handleLoad();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to advance tournament");
    } finally {
      setLoading(false);
    }
  }

  async function handleEvaluateMatch() {
    if (!evaluateMatchId) {
      setError("Enter a match ID to evaluate.");
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await evaluateMatch(evaluateMatchId, token);
      setNotice("Match evaluation started.");
      setEvaluateMatchId("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to evaluate match");
    } finally {
      setLoading(false);
    }
  }

  async function handleLoadMatches(selectedId: string) {
    if (!selectedId) {
      setMatchList([]);
      return;
    }
    setMatchListLoading(true);
    setError(null);
    try {
      const data = await listTournamentMatches(selectedId, token);
      setMatchList(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load matches");
    } finally {
      setMatchListLoading(false);
    }
  }

  async function handleLoadViolations() {
    if (!violationsMatchId || !token) return;
    setViolationsLoading(true);
    setViolationsError(null);
    try {
      const data = await fetchMatchViolations(violationsMatchId, token);
      setViolations(data);
    } catch (err) {
      setViolationsError(err instanceof Error ? err.message : "Failed to load violations");
    } finally {
      setViolationsLoading(false);
    }
  }

  // Realtime violation updates via socket
  useEffect(() => {
    if (!violationsMatchId || !token) return;
    const socket = createSocket(token);
    joinMatch(socket, violationsMatchId);

    const handleViolation = () => {
      // Refresh violations when a new one comes in
      void handleLoadViolations();
    };

    socket.on("match:violation", handleViolation);
    return () => {
      socket.off("match:violation", handleViolation);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [violationsMatchId, token]);

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Admin Control</div>
            <h2 className="mt-2 text-2xl font-semibold text-white">Control plane connected</h2>
          </div>
          <Button size="sm" onClick={handleLoad} disabled={!token || loading}>
            {loading ? "Loading" : "Refresh"}
          </Button>
        </div>
        {error ? <p className="mt-4 text-sm text-neon-pink" role="alert">{error}</p> : null}
        {notice ? <p className="mt-2 text-sm text-neon-lime" role="status">{notice}</p> : null}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Tournament Builder</div>
          <h2 className="mt-2 text-2xl font-semibold text-white">Create a new tournament</h2>
          <div className="mt-5 grid gap-3">
            <input
              value={tournamentName}
              onChange={(event) => setTournamentName(event.target.value)}
              placeholder="Tournament name"
              className="rounded-2xl border border-white/10 bg-slate-900/70 px-4 py-3 text-sm text-slate-200"
            />
            <div className="grid gap-3 md:grid-cols-2">
              <select
                value={tournamentMode}
                onChange={(event) => setTournamentMode(event.target.value as "solo" | "duo")}
                className="rounded-2xl border border-white/10 bg-slate-900/70 px-4 py-3 text-sm text-slate-200"
              >
                <option value="solo">solo</option>
                <option value="duo">duo</option>
              </select>
              <input
                value={tournamentStartsAt}
                onChange={(event) => setTournamentStartsAt(event.target.value)}
                placeholder="Starts at (ISO 8601, optional)"
                className="rounded-2xl border border-white/10 bg-slate-900/70 px-4 py-3 text-sm text-slate-200"
              />
            </div>
            <Button onClick={() => void handleCreateTournament()} disabled={!token || loading}>
              {loading ? "Creating" : "Create tournament"}
            </Button>
          </div>
        </div>
        <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Match Links</div>
          <h2 className="mt-2 text-2xl font-semibold text-white">Open matches quickly</h2>
          <div className="mt-5 grid gap-3">
            <select
              value={matchListTournamentId}
              onChange={(event) => {
                const nextId = event.target.value;
                setMatchListTournamentId(nextId);
                void handleLoadMatches(nextId);
              }}
              className="rounded-2xl border border-white/10 bg-slate-900/70 px-4 py-3 text-sm text-slate-200"
            >
              <option value="">Select tournament</option>
              {tournaments.map((tournament) => (
                <option key={tournament._id} value={tournament._id}>
                  {tournament.name}
                </option>
              ))}
            </select>
            {matchListLoading ? (
              <p className="text-sm text-slate-400">Loading matches...</p>
            ) : matchList.length === 0 ? (
              <p className="text-sm text-slate-400">No matches available.</p>
            ) : (
              <div className="space-y-3">
                {matchList.map((match) => (
                  <div key={match._id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-900/70 px-4 py-3 text-sm text-slate-200">
                    <div>
                      <div className="text-white">
                        {match.teamA?.name ?? "TBD"} vs {match.teamB?.name ?? "TBD"}
                      </div>
                      <div className="text-xs text-slate-400">Round {match.round} · {match.status}</div>
                    </div>
                    <Button size="sm" asChild>
                      <a href={`/match/${match._id}`} target="_blank" rel="noreferrer">Open match</a>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Tournament Control</div>
            <h2 className="mt-2 text-2xl font-semibold text-white">Manage live brackets</h2>
          </div>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-4">
          {statusOptions.map((status) => (
            <div key={status} className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
              <div className="text-xs uppercase tracking-[0.3em] text-slate-400">{status}</div>
              <div className="mt-3 text-sm text-slate-200">{statusSummary[status] ?? 0} tournaments</div>
            </div>
          ))}
        </div>
        <div className="mt-6 space-y-3">
          {tournaments.map((tournament) => (
            <div
              key={tournament._id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-slate-900/70 p-4"
            >
              <div>
                <div className="text-sm font-semibold text-white">{tournament.name}</div>
                <div className="text-xs text-slate-400">Mode: {tournament.mode}</div>
              </div>
              <select
                className="rounded-full border border-white/10 bg-slate-950/80 px-4 py-2 text-xs text-slate-200"
                value={tournament.status}
                onChange={(event) => handleStatusChange(tournament._id, event.target.value as AdminTournament["status"])}
              >
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Bracket Generator</div>
          <h2 className="mt-2 text-xl font-semibold text-white">Create round 1 matches</h2>
          <div className="mt-6 grid gap-4">
            <label className="sr-only" htmlFor="bracket-tournament">
              Tournament
            </label>
            <select
              id="bracket-tournament"
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              value={bracketTournamentId}
              onChange={(event) => setBracketTournamentId(event.target.value)}
            >
              <option value="">Select tournament</option>
              {tournaments.map((tournament) => (
                <option key={tournament._id} value={tournament._id}>
                  {tournament.name}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="bracket-add-question">
              Add question
            </label>
            <select
              id="bracket-add-question"
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              onChange={(event) =>
                setBracketQuestionIds((prev) => appendQuestionId(prev, event.target.value))
              }
              value=""
            >
              <option value="">Add question</option>
              {questions.map((question) => (
                <option key={question._id} value={question._id}>
                  {question.title}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="bracket-question-ids">
              Question IDs
            </label>
            <input
              id="bracket-question-ids"
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              placeholder="Question IDs (comma-separated)"
              value={bracketQuestionIds}
              onChange={(event) => setBracketQuestionIds(event.target.value)}
            />
            <label className="sr-only" htmlFor="bracket-seed">
              Seed
            </label>
            <input
              id="bracket-seed"
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              placeholder="Seed (optional)"
              value={bracketSeed}
              onChange={(event) => setBracketSeed(event.target.value)}
            />
            <Button size="sm" onClick={() => void handleGenerateBracket()} disabled={loading || !token}>
              {loading ? "Generating" : "Generate bracket"}
            </Button>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-lime">Advance Round</div>
          <h2 className="mt-2 text-xl font-semibold text-white">Move winners forward</h2>
          <div className="mt-6 grid gap-4">
            <label className="sr-only" htmlFor="advance-tournament">
              Tournament
            </label>
            <select
              id="advance-tournament"
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              value={advanceTournamentId}
              onChange={(event) => setAdvanceTournamentId(event.target.value)}
            >
              <option value="">Select tournament</option>
              {tournaments.map((tournament) => (
                <option key={tournament._id} value={tournament._id}>
                  {tournament.name}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="advance-add-question">
              Add question
            </label>
            <select
              id="advance-add-question"
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              onChange={(event) =>
                setAdvanceQuestionIds((prev) => appendQuestionId(prev, event.target.value))
              }
              value=""
            >
              <option value="">Add question</option>
              {questions.map((question) => (
                <option key={question._id} value={question._id}>
                  {question.title}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="advance-question-ids">
              Question IDs
            </label>
            <input
              id="advance-question-ids"
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              placeholder="Question IDs (comma-separated)"
              value={advanceQuestionIds}
              onChange={(event) => setAdvanceQuestionIds(event.target.value)}
            />
            <Button size="sm" onClick={() => void handleAdvanceRound()} disabled={loading || !token}>
              {loading ? "Advancing" : "Advance round"}
            </Button>
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-pink">Question Intake</div>
          <h2 className="mt-2 text-xl font-semibold text-white">Upload coding problem</h2>
          <div className="mt-6 grid gap-4">
            <label className="sr-only" htmlFor="question-title">
              Problem title
            </label>
            <input
              id="question-title"
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              placeholder="Problem title"
              value={questionTitle}
              onChange={(event) => setQuestionTitle(event.target.value)}
            />
            <label className="sr-only" htmlFor="question-description">
              Problem description
            </label>
            <textarea
              id="question-description"
              className="min-h-[160px] rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              placeholder="Problem description"
              value={questionDescription}
              onChange={(event) => setQuestionDescription(event.target.value)}
            />
            <div className="grid gap-3 md:grid-cols-2">
              <label className="sr-only" htmlFor="question-languages">
                Language tags
              </label>
              <input
                id="question-languages"
                className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
                placeholder="Language tags (comma separated)"
                value={questionLanguages}
                onChange={(event) => setQuestionLanguages(event.target.value)}
              />
              <label className="sr-only" htmlFor="question-difficulty">
                Difficulty
              </label>
              <select
                id="question-difficulty"
                className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
                value={questionDifficulty}
                onChange={(event) => setQuestionDifficulty(event.target.value)}
              >
                <option value="easy">easy</option>
                <option value="medium">medium</option>
                <option value="hard">hard</option>
              </select>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="sr-only" htmlFor="question-input">
                Sample input
              </label>
              <input
                id="question-input"
                className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
                placeholder="Sample input"
                value={questionInput}
                onChange={(event) => setQuestionInput(event.target.value)}
              />
              <label className="sr-only" htmlFor="question-output">
                Sample output
              </label>
              <input
                id="question-output"
                className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
                placeholder="Sample output"
                value={questionOutput}
                onChange={(event) => setQuestionOutput(event.target.value)}
              />
            </div>
            <Button variant="outline" size="sm" onClick={handleSaveQuestion} disabled={loading || !token}>
              {loading ? "Saving" : "Save Question"}
            </Button>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-lime">Moderation</div>
          <h2 className="mt-2 text-xl font-semibold text-white">User control panel</h2>
          <div className="mt-6 space-y-4 text-sm text-slate-200">
            {users.map((user) => (
              <div
                key={user._id}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-slate-900/70 p-4"
              >
                <div>
                  <div className="font-semibold text-white">{user.username}</div>
                  <div className="text-xs text-slate-400">Rank: {user.rank}</div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleBanToggle(user)}
                  disabled={loading}
                >
                  {user.isBanned ? "Unban" : "Ban"}
                </Button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Question Bank</div>
          <h2 className="mt-2 text-xl font-semibold text-white">Latest problem sets</h2>
          <div className="mt-6 space-y-3 text-sm text-slate-200">
            {questions.length === 0 ? (
              <div className="text-slate-400">No questions yet.</div>
            ) : (
              questions.map((question) => (
                <div key={question._id} className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
                  <div className="text-white">{question.title}</div>
                  <div className="mt-1 text-xs text-slate-400">
                    {question.difficulty.toUpperCase()} · {question.languages.join(", ")}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-pink">Match Builder</div>
          <h2 className="mt-2 text-xl font-semibold text-white">Create a live match</h2>
          <div className="mt-6 grid gap-4">
            <label className="sr-only" htmlFor="match-tournament">
              Tournament
            </label>
            <select
              id="match-tournament"
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              value={matchTournamentId}
              onChange={(event) => setMatchTournamentId(event.target.value)}
            >
              <option value="">Select tournament</option>
              {tournaments.map((tournament) => (
                <option key={tournament._id} value={tournament._id}>
                  {tournament.name}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="match-team-a">
              Team A
            </label>
            <select
              id="match-team-a"
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              value={matchTeamAId}
              onChange={(event) => setMatchTeamAId(event.target.value)}
            >
              <option value="">Select team A</option>
              {teams.map((team) => (
                <option key={team._id} value={team._id}>
                  {team.name} ({team.mode})
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="match-team-b">
              Team B
            </label>
            <select
              id="match-team-b"
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              value={matchTeamBId}
              onChange={(event) => setMatchTeamBId(event.target.value)}
            >
              <option value="">Select team B</option>
              {teams.map((team) => (
                <option key={team._id} value={team._id}>
                  {team.name} ({team.mode})
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="match-question">
              Question
            </label>
            <select
              id="match-question"
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              value={matchQuestionId}
              onChange={(event) => setMatchQuestionId(event.target.value)}
            >
              <option value="">Select question</option>
              {questions.map((question) => (
                <option key={question._id} value={question._id}>
                  {question.title}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="match-round">
              Round
            </label>
            <input
              id="match-round"
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              placeholder="Round (default 1)"
              value={matchRound}
              onChange={(event) => setMatchRound(event.target.value)}
            />
            <Button size="sm" onClick={() => void handleCreateMatch()} disabled={loading || !token}>
              {loading ? "Creating" : "Create match"}
            </Button>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
        <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Match Evaluation</div>
        <h2 className="mt-2 text-xl font-semibold text-white">Run AI judge</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-[1fr_auto]">
          <label className="sr-only" htmlFor="match-evaluate">
            Match ID
          </label>
          <input
            id="match-evaluate"
            className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
            placeholder="Match ID"
            value={evaluateMatchId}
            onChange={(event) => setEvaluateMatchId(event.target.value)}
          />
          <Button size="sm" onClick={() => void handleEvaluateMatch()} disabled={loading || !token}>
            {loading ? "Evaluating" : "Evaluate match"}
          </Button>
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
        <div className="text-xs uppercase tracking-[0.4em] text-yellow-400">Violations</div>
        <h2 className="mt-2 text-xl font-semibold text-white">Match violation log</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-[1fr_auto]">
          <label className="sr-only" htmlFor="violations-match-id">
            Match ID
          </label>
          <input
            id="violations-match-id"
            className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
            placeholder="Match ID"
            value={violationsMatchId}
            onChange={(event) => setViolationsMatchId(event.target.value)}
          />
          <Button size="sm" onClick={() => void handleLoadViolations()} disabled={violationsLoading || !token || !violationsMatchId}>
            {violationsLoading ? "Loading" : "Load Violations"}
          </Button>
        </div>
        {violationsError ? <p className="mt-4 text-sm text-neon-pink" role="alert">{violationsError}</p> : null}
        <div className="mt-6">
          {violationsLoading ? (
            <div className="flex items-center gap-3 py-8 justify-center">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-yellow-400 border-t-transparent" />
              <span className="text-sm text-slate-400">Loading violations...</span>
            </div>
          ) : violations.length === 0 && violationsMatchId ? (
            <div className="text-sm text-slate-400 py-8 text-center">No violations found for this match.</div>
          ) : violations.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="px-4 py-2 text-left text-xs uppercase tracking-[0.3em] text-slate-400">User</th>
                    <th className="px-4 py-2 text-left text-xs uppercase tracking-[0.3em] text-slate-400">Team</th>
                    <th className="px-4 py-2 text-left text-xs uppercase tracking-[0.3em] text-slate-400">Type</th>
                    <th className="px-4 py-2 text-right text-xs uppercase tracking-[0.3em] text-slate-400">Count</th>
                    <th className="px-4 py-2 text-right text-xs uppercase tracking-[0.3em] text-slate-400">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {violations.map((v) => (
                    <tr key={v._id} className="border-b border-white/5 hover:bg-white/5 transition">
                      <td className="px-4 py-3 text-white">{v.user?.username ?? v.user?._id ?? "Unknown"}</td>
                      <td className="px-4 py-3 text-slate-300">{v.team?.name ?? "—"}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full border border-yellow-500/30 bg-yellow-500/10 px-2 py-0.5 text-xs text-yellow-400">
                          {v.type.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-white font-semibold">{v.count}</td>
                      <td className="px-4 py-3 text-right text-xs text-slate-500">{new Date(v.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
