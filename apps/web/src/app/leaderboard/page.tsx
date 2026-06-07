"use client";

import { useEffect, useState, useCallback } from "react";
import { fetchLeaderboard, type LeaderboardEntry } from "@/services/leaderboard";

export default function LeaderboardPage() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const data = await fetchLeaderboard();
      setEntries(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load leaderboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
    // Auto-refresh every 30s
    const interval = setInterval(() => void loadData(), 30_000);
    return () => clearInterval(interval);
  }, [loadData]);

  function formatTime(dateStr: string | null) {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleString();
  }

  const rankColors: Record<string, string> = {
    Bronze: "text-amber-600",
    Silver: "text-slate-300",
    Gold: "text-yellow-400",
    Platinum: "text-cyan-300",
    Diamond: "text-neon-cyan"
  };

  return (
    <main className="arena-grid min-h-screen px-6 py-12">
      <div className="mx-auto w-full max-w-5xl space-y-8">
        <header className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
          <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Global Rankings</div>
          <h1 className="mt-2 text-3xl font-semibold text-white">Leaderboard</h1>
          <p className="mt-2 text-sm text-slate-400">
            Rankings update automatically every 30 seconds.
          </p>
        </header>

        <section className="rounded-3xl border border-white/10 bg-slate-950/70 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-neon-cyan border-t-transparent" />
              <span className="ml-3 text-sm text-slate-400">Loading rankings...</span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <span className="text-neon-pink text-sm">{error}</span>
              <button
                onClick={() => { setLoading(true); void loadData(); }}
                className="rounded-full border border-neon-cyan/30 px-4 py-1.5 text-xs font-medium text-neon-cyan hover:bg-neon-cyan/10 transition"
              >
                Retry
              </button>
            </div>
          ) : entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-2">
              <span className="text-2xl">🏆</span>
              <span className="text-sm text-slate-400">No players ranked yet. Be the first!</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-slate-900/50">
                    <th className="px-6 py-4 text-left text-xs uppercase tracking-[0.3em] text-slate-400 font-medium">Rank</th>
                    <th className="px-6 py-4 text-left text-xs uppercase tracking-[0.3em] text-slate-400 font-medium">Player</th>
                    <th className="px-6 py-4 text-right text-xs uppercase tracking-[0.3em] text-slate-400 font-medium">Score</th>
                    <th className="px-6 py-4 text-right text-xs uppercase tracking-[0.3em] text-slate-400 font-medium">Solved</th>
                    <th className="px-6 py-4 text-right text-xs uppercase tracking-[0.3em] text-slate-400 font-medium">Submissions</th>
                    <th className="px-6 py-4 text-right text-xs uppercase tracking-[0.3em] text-slate-400 font-medium">W/L</th>
                    <th className="hidden md:table-cell px-6 py-4 text-right text-xs uppercase tracking-[0.3em] text-slate-400 font-medium">Last Submission</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => {
                    const isTop3 = entry.position <= 3;
                    const medals = ["🥇", "🥈", "🥉"];
                    return (
                      <tr
                        key={entry._id}
                        className={`border-b border-white/5 transition hover:bg-white/5 ${isTop3 ? "bg-neon-cyan/5" : ""}`}
                      >
                        <td className="px-6 py-4">
                          <span className={`text-lg font-bold ${isTop3 ? "text-neon-cyan" : "text-slate-400"}`}>
                            {isTop3 ? medals[entry.position - 1] : `#${entry.position}`}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-slate-800 text-xs font-bold text-white">
                              {entry.username.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-semibold text-white">{entry.username}</div>
                              <div className={`text-xs ${rankColors[entry.rank] ?? "text-slate-400"}`}>
                                {entry.rank}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="text-lg font-bold text-neon-cyan">{entry.totalScore}</span>
                        </td>
                        <td className="px-6 py-4 text-right text-slate-200">{entry.problemsSolved}</td>
                        <td className="px-6 py-4 text-right text-slate-200">{entry.submissions}</td>
                        <td className="px-6 py-4 text-right">
                          <span className="text-green-400">{entry.wins}W</span>
                          <span className="text-slate-500 mx-1">/</span>
                          <span className="text-red-400">{entry.losses}L</span>
                        </td>
                        <td className="hidden md:table-cell px-6 py-4 text-right text-xs text-slate-500">
                          {formatTime(entry.lastSubmission)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
