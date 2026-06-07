import { readApiErrorMessage } from "@/services/request";

export type MatchHistoryItem = {
    _id: string;
    round: number;
    status: "pending" | "live" | "completed";
    winner?: string;
    teamA: { name: string };
    teamB: { name: string };
    tournament?: { name: string };
    createdAt: string;
};

export type TournamentHistoryItem = {
    _id: string;
    name: string;
    mode: "solo" | "duo";
    status: "draft" | "open" | "in_progress" | "completed";
    createdAt: string;
};

const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

async function request<T>(path: string, token: string) {
    const response = await fetch(`${baseUrl}${path}`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if (!response.ok) {
        const message = await readApiErrorMessage(response);
        throw new Error(message || "Request failed");
    }

    return (await response.json()) as T;
}

export function listMatchHistory(token: string) {
    return request<MatchHistoryItem[]>("/api/history/matches", token);
}

export function listTournamentHistory(token: string) {
    return request<TournamentHistoryItem[]>("/api/history/tournaments", token);
}
