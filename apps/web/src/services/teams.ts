import { readApiErrorMessage } from "@/services/request";

export type Team = {
    _id: string;
    name: string;
    mode: "solo" | "duo";
    members: string[];
};

export type CreateTeamPayload = {
    name: string;
    mode: "solo" | "duo";
    members?: string[];
};

const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

async function request<T>(path: string, options: RequestInit, token: string) {
    const response = await fetch(`${baseUrl}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        }
    });

    if (!response.ok) {
        const message = await readApiErrorMessage(response);
        throw new Error(message || "Request failed");
    }

    return (await response.json()) as T;
}

export function listTeams(token: string) {
    return request<Team[]>("/api/teams", { method: "GET" }, token);
}

export function createTeam(payload: CreateTeamPayload, token: string) {
    return request<Team>("/api/teams", { method: "POST", body: JSON.stringify(payload) }, token);
}
