"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useAntiCheat } from "@/hooks/useAntiCheat";
import { createSocket, joinMatch, startMatchTimer } from "@/services/socket";
import { startMatch, submitCode, type Submission } from "@/services/matches";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

const languages = [
  { label: "JavaScript", value: "javascript" },
  { label: "TypeScript", value: "typescript" },
  { label: "Python", value: "python" },
  { label: "Java", value: "java" },
  { label: "C++", value: "cpp" },
  { label: "Go", value: "go" }
];

const defaultCode = {
  javascript: "function solve(input) {\n  return input;\n}\n",
  typescript: "function solve(input: string): string {\n  return input;\n}\n",
  python: "def solve(input: str) -> str:\n    return input\n",
  java: "class Main {\n  public static void main(String[] args) {\n    // TODO\n  }\n}\n",
  cpp: "#include <bits/stdc++.h>\nint main() {\n  return 0;\n}\n",
  go: "package main\n\nfunc main() {\n}\n"
};

const testCases = [
  { input: "4 7", output: "11" },
  { input: "10 2", output: "12" }
];

interface MatchArenaProps {
  matchId: string;
  teamId?: string | null;
  teamA?: { _id: string; name: string };
  teamB?: { _id: string; name: string };
  tournament?: { _id: string; name: string };
  question?: {
    title: string;
    description: string;
    difficulty: "easy" | "medium" | "hard";
    testCases: Array<{ input: string; output: string }>;
  };
  result?: {
    report: string;
    winner: string;
    scores: Array<{ team: string; score: number }>;
  } | null;
  matchStatus?: "pending" | "live" | "completed";
}

export function MatchArena({
  matchId,
  question,
  result,
  matchStatus,
  teamId,
  teamA,
  teamB,
  tournament
}: MatchArenaProps) {
  const { token, user } = useAuth();
  const [language, setLanguage] = useState("javascript");
  const [code, setCode] = useState(defaultCode.javascript);
  const [output, setOutput] = useState("Ready to run.");
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [matchState, setMatchState] = useState(matchStatus ?? "idle");
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Editor container ref for anti-cheat event binding
  const editorContainerRef = useRef<HTMLDivElement | null>(null);

  // Auto-submit callback for anti-cheat
  const handleAutoSubmit = useCallback(async () => {
    if (!token || !user?.id || !teamId) return;
    try {
      await submitCode(matchId, teamId, language, code, token);
      setOutput("⚠️ Auto-submitted due to violation threshold.\nMatch ID: " + matchId);
    } catch {
      setOutput("Auto-submit attempted but failed.");
    }
  }, [matchId, teamId, language, code, token, user?.id]);

  // Anti-cheat hook
  const antiCheat = useAntiCheat({
    matchId,
    teamId: teamId ?? null,
    token: token ?? "",
    isLive: matchState === "live",
    onAutoSubmit: handleAutoSubmit,
    editorRef: editorContainerRef
  });

  const winnerName = useMemo(() => {
    if (!result?.winner) {
      return null;
    }
    if (teamA?._id === result.winner) {
      return teamA.name;
    }
    if (teamB?._id === result.winner) {
      return teamB.name;
    }
    return "Unknown";
  }, [result?.winner, teamA, teamB]);

  const editorOptions = useMemo(
    () => ({
      fontSize: 14,
      minimap: { enabled: false },
      scrollBeyondLastLine: false
    }),
    []
  );

  function handleLanguageChange(value: string) {
    setLanguage(value);
    const newCode = defaultCode[value as keyof typeof defaultCode] ?? "";
    setCode(newCode);
    antiCheat.saveSession(newCode, value);
  }

  // Restore session on mount (accidental refresh recovery)
  useEffect(() => {
    const session = antiCheat.restoreSession();
    if (session) {
      setCode(session.code);
      setLanguage(session.language);
      setOutput("Session restored from previous tab.");
    }
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Periodically save code to session storage during live match
  useEffect(() => {
    if (matchState !== "live") return;

    const interval = setInterval(() => {
      antiCheat.saveSession(code, language);
    }, 5000); // Save every 5 seconds

    return () => clearInterval(interval);
  }, [matchState, code, language, antiCheat]);

  // Request fullscreen when match goes live
  useEffect(() => {
    if (matchState === "live") {
      antiCheat.requestFullscreen();
    }
  }, [matchState, antiCheat]);

  // Clear session when match completes
  useEffect(() => {
    if (matchState === "completed") {
      antiCheat.clearSession();
    }
  }, [matchState, antiCheat]);

  useEffect(() => {
    if (!token) {
      return;
    }

    const socket = createSocket(token);
    joinMatch(socket, matchId);

    const handleSubmission = (submission: Submission) => {
      setSubmissions((prev) => [submission, ...prev]);
    };

    const handleStarted = () => {
      setMatchState("live");
    };

    const handleCompleted = () => {
      setMatchState("completed");
    };

    socket.on("match:submission", handleSubmission);
    socket.on("match:started", handleStarted);
    socket.on("match:completed", handleCompleted);

    return () => {
      socket.off("match:submission", handleSubmission);
      socket.off("match:started", handleStarted);
      socket.off("match:completed", handleCompleted);
    };
  }, [matchId, token]);

  useEffect(() => {
    if (matchStatus) {
      setMatchState(matchStatus);
    }
  }, [matchStatus]);

  async function handleRun() {
    setIsRunning(true);
    setOutput("Mock run...\n");
    await new Promise((resolve) => setTimeout(resolve, 800));
    setOutput("Mock results only.\nAll sample tests passed.\nRuntime: 14ms\nMemory: 18MB");
    setIsRunning(false);
  }

  async function handleSubmit() {
    if (!token || !user?.id) {
      setOutput("Please sign in to submit code.");
      return;
    }
    if (matchState === "completed") {
      const message = "Match is completed. Submissions are closed.";
      setOutput(message);
      setSubmitError(message);
      return;
    }
    if (matchState !== "live") {
      const message = "Match is not live yet.";
      setOutput(message);
      setSubmitError(message);
      return;
    }
    if (!teamId) {
      const message = "You are not part of this match.";
      setOutput(message);
      setSubmitError(message);
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await submitCode(matchId, teamId, language, code, token);
      setOutput("Submission queued for AI evaluation.\nMatch ID: " + matchId);
      antiCheat.clearSession();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Submission failed";
      setOutput(message);
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStartTimer() {
    if (!token || user?.role !== "admin") {
      setOutput("Only admins can start the match timer.");
      return;
    }
    if (matchState === "completed") {
      return;
    }
    try {
      const durationMs = 15 * 60_000;
      await startMatch(matchId, token, durationMs);
      startMatchTimer(createSocket(token), matchId, durationMs);
      setMatchState("live");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to start match";
      setOutput(message);
      setSubmitError(message);
    }
  }

  return (
    <section className="grid gap-6 lg:grid-cols-[2.1fr_1fr]">
      {/* Anti-Cheat Warning Banner */}
      {antiCheat.showWarningBanner && matchState === "live" ? (
        <div
          className="lg:col-span-2 rounded-2xl border border-yellow-500/40 bg-yellow-500/10 p-4 flex items-center justify-between gap-4"
          role="alert"
        >
          <div className="flex items-center gap-3">
            <span className="text-yellow-400 text-lg">⚠️</span>
            <div>
              <div className="text-sm font-semibold text-yellow-300">
                Contest Integrity Warning
              </div>
              <div className="text-xs text-yellow-200/80">
                {antiCheat.violations} violation{antiCheat.violations !== 1 ? "s" : ""} detected.
                {antiCheat.violations >= antiCheat.autoSubmitThreshold
                  ? " Your code has been auto-submitted."
                  : ` Code will be auto-submitted at ${antiCheat.autoSubmitThreshold} violations.`}
              </div>
            </div>
          </div>
          <button
            onClick={antiCheat.dismissWarning}
            className="rounded-full border border-yellow-500/30 px-3 py-1 text-xs text-yellow-300 hover:bg-yellow-500/20 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Fullscreen prompt on match start */}
      {matchState === "live" && !antiCheat.isFullscreen ? (
        <div
          className="lg:col-span-2 rounded-2xl border border-neon-cyan/40 bg-neon-cyan/10 p-4 flex items-center justify-between gap-4"
          role="alert"
        >
          <div className="flex items-center gap-3">
            <span className="text-neon-cyan text-lg">🖥️</span>
            <div className="text-sm text-slate-200">
              Fullscreen mode is required during the contest.
            </div>
          </div>
          <button
            onClick={antiCheat.requestFullscreen}
            className="rounded-full border border-neon-cyan/30 px-4 py-1.5 text-xs font-medium text-neon-cyan hover:bg-neon-cyan/20 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            Enter Fullscreen
          </button>
        </div>
      ) : null}

      <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="text-xs uppercase tracking-[0.4em] text-slate-400">Match Room</div>
            {matchState === "live" ? (
              <div className="flex items-center gap-1.5 rounded-full border border-green-500/30 bg-green-500/10 px-3 py-1">
                <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
                <span className="text-[10px] uppercase tracking-wider text-green-400">Secure</span>
              </div>
            ) : null}
          </div>
          <div className="flex items-center gap-3">
            <label className="sr-only" htmlFor="match-language">
              Language
            </label>
            <select
              id="match-language"
              value={language}
              onChange={(event) => handleLanguageChange(event.target.value)}
              className="rounded-full border border-white/10 bg-slate-950/80 px-4 py-2 text-xs text-slate-200"
            >
              {languages.map((lang) => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
            <Button variant="outline" size="sm" onClick={handleRun} disabled={isRunning}>
              {isRunning ? "Running" : "Mock Run"}
            </Button>
            <Button variant="outline" size="sm" onClick={handleStartTimer} disabled={matchState === "completed"}>
              {matchState === "live" ? "Timer Live" : "Start Timer"}
            </Button>
            <Button size="sm" onClick={handleSubmit} disabled={isSubmitting || matchState === "completed"}>
              {matchState === "completed" ? "Submissions closed" : isSubmitting ? "Submitting" : "Submit"}
            </Button>
          </div>
        </div>
        <div ref={editorContainerRef} className="mt-6 h-[520px] overflow-hidden rounded-2xl border border-white/10">
          <MonacoEditor
            height="520px"
            language={language}
            theme="vs-dark"
            value={code}
            onChange={(value) => setCode(value ?? "")}
            options={editorOptions}
          />
        </div>
      </div>

      <div className="space-y-6">
        <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Problem</div>
          <h2 className="mt-3 text-xl font-semibold text-white">{question?.title ?? "Signal Relay"}</h2>
          <p className="mt-2 text-sm text-slate-300">
            {question?.description ?? "Given two integers, return their sum. Optimize for large inputs."}
          </p>
          {question?.difficulty ? (
            <div className="mt-3 text-xs uppercase tracking-[0.3em] text-slate-400">
              Difficulty: {question.difficulty}
            </div>
          ) : null}
        </div>

        <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-pink">Sample Tests</div>
          <div className="mt-4 space-y-4 text-xs text-slate-300">
            {(question?.testCases?.length ? question.testCases : testCases).map((testCase, index) => (
              <div key={index} className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
                <div className="text-slate-400">Input</div>
                <div className="mt-1 font-[var(--font-jetbrains-mono)]">{testCase.input}</div>
                <div className="mt-3 text-slate-400">Output</div>
                <div className="mt-1 font-[var(--font-jetbrains-mono)]">{testCase.output}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-lime">Console</div>
          <pre
            className="mt-4 whitespace-pre-wrap rounded-2xl border border-white/10 bg-slate-900/70 p-4 text-xs text-slate-200"
            role="status"
            aria-live="polite"
          >
            {output}
          </pre>
          <div className="mt-3 text-xs text-slate-400">
            Run output is mocked. The backend only supports submissions and AI evaluation.
          </div>
          {submitError ? <div className="mt-3 text-xs text-neon-pink" role="alert">{submitError}</div> : null}
        </div>

        {/* Violation Log (visible during live match) */}
        {matchState === "live" && antiCheat.warnings.length > 0 ? (
          <div className="rounded-3xl border border-yellow-500/20 bg-slate-950/70 p-6" role="status" aria-live="polite">
            <div className="text-xs uppercase tracking-[0.4em] text-yellow-400">
              Violations ({antiCheat.violations})
            </div>
            <div className="mt-4 space-y-2 max-h-40 overflow-y-auto text-xs text-slate-300">
              {antiCheat.warnings.map((warning, index) => (
                <div key={index} className="flex items-start gap-2">
                  <span className="text-yellow-400 mt-0.5">•</span>
                  <span>{warning}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-pink">AI Verdict</div>
          <div className="mt-4 space-y-3 text-sm text-slate-300">
            {result ? (
              <>
                <div className="rounded-2xl border border-neon-cyan/40 bg-gradient-to-r from-neon-cyan/10 to-neon-pink/10 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs uppercase tracking-[0.3em] text-slate-400">Winner</div>
                      <div className="mt-2 text-lg text-white">
                        {winnerName ?? "Awaiting winner"}
                      </div>
                    </div>
                    <span className="rounded-full border border-neon-cyan/40 bg-slate-950/70 px-3 py-1 text-[10px] uppercase tracking-[0.3em] text-neon-cyan">
                      Completed
                    </span>
                  </div>
                  <div className="mt-3 text-xs text-slate-300">Match complete. Review scores and summary below.</div>
                </div>
                <div>
                  <div className="text-xs uppercase tracking-[0.3em] text-slate-400">Summary</div>
                  <div className="mt-2 text-slate-200">{result.report}</div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 text-xs">
                  <div className="text-slate-400">Scores</div>
                  {result.scores.length === 0 ? (
                    <div className="mt-2 text-slate-400">Scores pending.</div>
                  ) : (
                    <div className="mt-2 grid gap-2">
                      {result.scores.map((score) => {
                        const teamName =
                          score.team === teamA?._id ? teamA?.name : score.team === teamB?._id ? teamB?.name : score.team;
                        const isWinner = score.team === result.winner;
                        return (
                          <div
                            key={score.team}
                            className={
                              isWinner
                                ? "flex items-center justify-between rounded-xl border border-neon-cyan/30 bg-neon-cyan/10 px-3 py-2"
                                : "flex items-center justify-between"
                            }
                          >
                            <span className="text-slate-200">
                              {teamName}
                              {isWinner ? " • Winner" : ""}
                            </span>
                            <span className={isWinner ? "text-neon-cyan" : "text-slate-300"}>
                              {score.score}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-3">
                  {tournament?._id ? (
                    <Button size="sm" asChild>
                      <Link href={`/tournaments/${tournament._id}`}>Back to bracket</Link>
                    </Button>
                  ) : null}
                  <Button size="sm" variant="outline" asChild>
                    <Link href="/dashboard">Go to dashboard</Link>
                  </Button>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <div className="text-slate-200">
                  {matchState === "completed"
                    ? "Result is processing."
                    : matchState === "live"
                      ? "Awaiting AI evaluation after submissions."
                      : "Match has not started yet."}
                </div>
                <div className="text-xs text-slate-400">
                  The verdict appears once both teams submit and the admin runs evaluation.
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Live Submissions</div>
          <div className="mt-4 space-y-3 text-xs text-slate-300">
            <div className="text-slate-400">Status: {matchState}</div>
            {submissions.length === 0 ? (
              <div>{matchState === "completed" ? "No submissions recorded." : "No submissions yet."}</div>
            ) : (
              submissions.map((submission) => (
                <div key={submission._id} className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
                  <div className="text-slate-400">Language: {submission.language}</div>
                  <div className="mt-2 text-xs text-slate-500">Code hidden in live feed.</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
