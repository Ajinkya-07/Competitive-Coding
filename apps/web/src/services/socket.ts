import { io, type Socket } from "socket.io-client";

const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:4000";

let cachedSocket: Socket | null = null;
let cachedToken: string | undefined;

/**
 * Returns a singleton socket instance.
 * If the token changes, the old socket is disconnected and a new one is created.
 */
export function getSocket(token?: string): Socket {
    if (cachedSocket && cachedToken === token && cachedSocket.connected) {
        return cachedSocket;
    }

    // Token changed or socket was never created — tear down and recreate
    if (cachedSocket) {
        cachedSocket.disconnect();
    }

    cachedToken = token;
    cachedSocket = io(socketUrl, {
        transports: ["websocket"],
        autoConnect: true,
        auth: token ? { token } : undefined
    });

    return cachedSocket;
}

/** Backwards-compatible alias — now returns the singleton */
export function createSocket(token?: string): Socket {
    return getSocket(token);
}

export function joinPresence(socket: Socket) {
    socket.emit("presence:join");
}

export function joinMatch(socket: Socket, matchId: string) {
    socket.emit("match:join", matchId);
}

export function startMatchTimer(socket: Socket, matchId: string, durationMs: number) {
    socket.emit("match:timer:start", { matchId, durationMs });
}
