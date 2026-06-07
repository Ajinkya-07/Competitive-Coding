import { readApiErrorMessage } from "@/services/request";

export type AuthUser = {
    id: string;
    username: string;
    email: string;
    rank: string;
    wins: number;
    losses: number;
    role: "user" | "admin";
};

export type AuthResponse = {
    token: string;
    user: AuthUser;
};

const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

async function request<T>(path: string, body: Record<string, unknown>) {
    const response = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

    if (!response.ok) {
        const message = await readApiErrorMessage(response);
        throw new Error(message || "Request failed");
    }

    return (await response.json()) as T;
}

export function login(email: string, password: string) {
    return request<AuthResponse>("/api/auth/login", { email, password });
}

export function signup(username: string, email: string, password: string) {
    return request<AuthResponse>("/api/auth/signup", { username, email, password });
}
