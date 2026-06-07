import { readApiErrorMessage } from "@/services/request";

export type Submission = {
    _id: string;
    match: string;
    team: string;
    language: string;
    code?: string;
    createdAt: string;
};

export type MatchResult = {
    _id: string;
    match: string;
    winner: string | null;
    isTie?: boolean;
    report: string;
    scores: Array<{ team: string; score: number }>;
    createdAt: string;
};

export type MatchDetail = {
    _id: string;
    status: "pending" | "live" | "completed";
    round: number;
    teamA: { _id: string; name: string };
    teamB: { _id: string; name: string };
    tournament?: { _id: string; name: string };
    question?: {
        title: string;
        description: string;
        difficulty: "easy" | "medium" | "hard";
        testCases: Array<{ input: string; output: string }>;
    };
    viewerTeamId?: string | null;
    startsAt?: string;
    endsAt?: string;
};

const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

async function request<T>(path: string, options: RequestInit, token: string) {
    const response = await fetch(`${baseUrl}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(options.headers ?? {})
        }
    });

    if (!response.ok) {
        const message = await readApiErrorMessage(response);
        throw new Error(message || "Request failed");
    }

    return (await response.json()) as T;
}

export async function fetchMatch(matchId: string, token: string) {
    return request<MatchDetail>(`/api/matches/${matchId}`, { method: "GET" }, token);
}

export async function fetchMatchResult(matchId: string, token: string) {
    return request<MatchResult>(`/api/matches/${matchId}/result`, { method: "GET" }, token);
}

export function startMatch(matchId: string, token: string, durationMs?: number) {
    return request(
        `/api/matches/${matchId}/start`,
        {
            method: "POST",
            body: JSON.stringify({ durationMs })
        },
        token
    );
}

export function submitCode(matchId: string, teamId: string, language: string, code: string, token: string) {
    return request<Submission>(
        "/api/matches/submit",
        {
            method: "POST",
            body: JSON.stringify({ matchId, teamId, language, code })
        },
        token
    );
}

export function evaluateMatch(matchId: string, token: string) {
    return request(
        `/api/matches/${matchId}/evaluate`,
        {
            method: "POST"
        },
        token
    );
}
