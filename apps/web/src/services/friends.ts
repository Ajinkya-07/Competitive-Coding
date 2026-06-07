import { readApiErrorMessage } from "@/services/request";

export type FriendUser = {
    _id: string;
    username: string;
    email: string;
    profileImage?: string;
    rank: string;
};

export type FriendRequest = {
    _id: string;
    from: FriendUser;
    to: string;
    status: "pending" | "accepted" | "rejected";
    createdAt: string;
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

export function listFriends(token: string) {
    return request<FriendUser[]>("/api/friends", { method: "GET" }, token);
}

export function listFriendRequests(token: string) {
    return request<FriendRequest[]>("/api/friends/requests", { method: "GET" }, token);
}

export function sendFriendRequest(toUserId: string, token: string) {
    return request<FriendRequest>(
        "/api/friends/request",
        { method: "POST", body: JSON.stringify({ toUserId }) },
        token
    );
}

export function acceptFriendRequest(requestId: string, token: string) {
    return request<FriendRequest>(
        "/api/friends/accept",
        { method: "POST", body: JSON.stringify({ requestId }) },
        token
    );
}

export function rejectFriendRequest(requestId: string, token: string) {
    return request<FriendRequest>(
        "/api/friends/reject",
        { method: "POST", body: JSON.stringify({ requestId }) },
        token
    );
}

export function removeFriend(friendId: string, token: string) {
    return request<{ success: boolean }>(
        "/api/friends/remove",
        { method: "POST", body: JSON.stringify({ friendId }) },
        token
    );
}
