import { readApiErrorMessage } from "@/services/request";

export type AdminQuestion = {
    _id: string;
    title: string;
    difficulty: "easy" | "medium" | "hard";
    languages: string[];
    createdAt: string;
};

export type AdminTeam = {
    _id: string;
    name: string;
    mode: "solo" | "duo";
    members: string[];
};

export type AdminMatchPayload = {
    tournamentId: string;
    teamAId: string;
    teamBId: string;
    questionId: string;
    round?: number;
};

export type AdminTournamentPayload = {
    name: string;
    mode: "solo" | "duo";
    startsAt?: string;
};

export type AdminUser = {
    _id: string;
    username: string;
    email: string;
    rank: string;
    wins: number;
    losses: number;
    role: "user" | "admin";
    isBanned: boolean;
};

export type AdminTournament = {
    _id: string;
    name: string;
    mode: "solo" | "duo";
    status: "draft" | "open" | "in_progress" | "completed";
    teams: string[];
};

export type AdminQuestionPayload = {
    title: string;
    description: string;
    difficulty: "easy" | "medium" | "hard";
    languages: string[];
    testCases: Array<{ input: string; output: string }>;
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

export function fetchAdminUsers(token: string) {
    return request<AdminUser[]>("/api/admin/users", { method: "GET" }, token);
}

export function fetchAdminTournaments(token: string) {
    return request<AdminTournament[]>("/api/admin/tournaments", { method: "GET" }, token);
}

export function fetchAdminQuestions(token: string) {
    return request<AdminQuestion[]>("/api/admin/questions", { method: "GET" }, token);
}

export function fetchAdminTeams(token: string) {
    return request<AdminTeam[]>("/api/admin/teams", { method: "GET" }, token);
}

export function setUserBan(userId: string, isBanned: boolean, token: string) {
    return request<AdminUser>(
        `/api/admin/users/${userId}/ban`,
        {
            method: "PATCH",
            body: JSON.stringify({ isBanned })
        },
        token
    );
}

export function setTournamentStatus(
    tournamentId: string,
    status: AdminTournament["status"],
    token: string
) {
    return request<AdminTournament>(
        `/api/admin/tournaments/${tournamentId}/status`,
        {
            method: "PATCH",
            body: JSON.stringify({ status })
        },
        token
    );
}

export function createQuestion(payload: AdminQuestionPayload, token: string) {
    return request<AdminQuestion>(
        "/api/admin/questions",
        { method: "POST", body: JSON.stringify(payload) },
        token
    );
}

export function createMatch(payload: AdminMatchPayload, token: string) {
    return request(
        "/api/admin/matches",
        { method: "POST", body: JSON.stringify(payload) },
        token
    );
}

export function createTournament(payload: AdminTournamentPayload, token: string) {
    return request<AdminTournament>(
        "/api/tournaments",
        { method: "POST", body: JSON.stringify(payload) },
        token
    );
}

export type AdminViolation = {
    _id: string;
    match: string;
    user: { _id: string; username: string; email: string };
    team: { _id: string; name: string };
    type: string;
    count: number;
    details: string;
    createdAt: string;
};

export function fetchMatchViolations(matchId: string, token: string) {
    return request<AdminViolation[]>(
        `/api/anticheat/matches/${matchId}/violations`,
        { method: "GET" },
        token
    );
}
