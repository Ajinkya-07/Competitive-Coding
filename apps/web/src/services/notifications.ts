import { readApiErrorMessage } from "@/services/request";

export type NotificationItem = {
    _id: string;
    user: string;
    type: string;
    message: string;
    read: boolean;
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

export function listNotifications(token: string) {
    return request<NotificationItem[]>("/api/notifications", { method: "GET" }, token);
}

export function markNotificationRead(notificationId: string, token: string) {
    return request<NotificationItem>(
        "/api/notifications/read",
        { method: "POST", body: JSON.stringify({ notificationId }) },
        token
    );
}
