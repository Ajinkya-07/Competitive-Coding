import { readApiErrorMessage } from "@/services/request";

export type LeaderboardEntry = {
    position: number;
    _id: string;
    username: string;
    rank: string;
    wins: number;
    losses: number;
    totalScore: number;
    problemsSolved: number;
    submissions: number;
    lastSubmission: string | null;
};

const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
    const response = await fetch(`${baseUrl}/api/leaderboard`, {
        method: "GET",
        headers: { "Content-Type": "application/json" }
    });

    if (!response.ok) {
        const message = await readApiErrorMessage(response);
        throw new Error(message || "Failed to fetch leaderboard");
    }

    return (await response.json()) as LeaderboardEntry[];
}
