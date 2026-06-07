import type { Server } from "socket.io";
import { env } from "../config/env";
import { logger } from "../config/logger";
import { Match } from "../models/Match";
import { Team } from "../models/Team";
import { User } from "../models/User";
import { verifyAccessToken } from "../utils/jwt";

const onlineUsers = new Map<string, string>();
const matchTimers = new Map<string, NodeJS.Timeout>();

export function registerSocketHandlers(io: Server) {
    // Socket authentication middleware
    io.use(async (socket, next) => {
        const token = socket.handshake.auth?.token as string | undefined;
        if (!token) {
            return next(new Error("Unauthorized: missing token"));
        }

        try {
            const payload = verifyAccessToken(token);
            const user = await User.findById(payload.sub).select("role isBanned").lean();
            if (!user || user.isBanned) {
                return next(new Error("Unauthorized: invalid user"));
            }
            socket.data.userId = user._id.toString();
            socket.data.role = user.role;
            return next();
        } catch {
            return next(new Error("Unauthorized: invalid token"));
        }
    });

    io.on("connection", (socket) => {
        const userId = socket.data.userId as string;
        logger.debug("Socket connected", { userId, socketId: socket.id });

        // Presence
        socket.on("presence:join", async () => {
            if (!userId) return;

            onlineUsers.set(userId, socket.id);
            socket.join(`user:${userId}`);

            try {
                const user = await User.findById(userId).select("friends").lean();
                if (!user) return;

                for (const friendId of user.friends) {
                    io.to(`user:${friendId.toString()}`).emit("presence:update", {
                        userId,
                        status: "online"
                    });
                }
            } catch (err) {
                logger.error("Error in presence:join", {
                    error: err instanceof Error ? err.message : String(err)
                });
            }
        });

        // Tournament room
        socket.on("tournament:join", (tournamentId: string) => {
            if (typeof tournamentId !== "string" || !tournamentId) return;
            socket.join(`tournament:${tournamentId}`);
        });

        // Match room with authorization
        socket.on("match:join", async (matchId: string) => {
            if (typeof matchId !== "string" || !matchId || !userId) return;

            try {
                if (socket.data.role === "admin") {
                    socket.join(`match:${matchId}`);
                    // Send current state to admin
                    const match = await Match.findById(matchId).select("status endsAt startsAt").lean();
                    if (match && match.status === "live" && match.endsAt) {
                        socket.emit("match:timer", { matchId, endsAt: match.endsAt.getTime() });
                    }
                    return;
                }

                const match = await Match.findById(matchId).select("teamA teamB status endsAt startsAt").lean();
                if (!match) return;

                const team = await Team.findOne({
                    _id: { $in: [match.teamA, match.teamB] },
                    members: userId
                })
                    .select("_id")
                    .lean();

                if (!team) return;
                socket.join(`match:${matchId}`);

                // Send current state to participant
                if (match.status === "live" && match.endsAt) {
                    socket.emit("match:timer", { matchId, endsAt: match.endsAt.getTime() });
                }
            } catch (err) {
                logger.error("Error in match:join", {
                    error: err instanceof Error ? err.message : String(err)
                });
            }
        });

        // Match timer (admin only)
        socket.on("match:timer:start", ({ matchId, durationMs }: { matchId: string; durationMs: number }) => {
            if (socket.data.role !== "admin") return;
            if (typeof matchId !== "string" || !matchId) return;
            if (typeof durationMs !== "number" || durationMs <= 0 || durationMs > 30 * 60_000) return;

            const existing = matchTimers.get(matchId);
            if (existing) clearInterval(existing);

            const endsAt = Date.now() + durationMs;
            io.to(`match:${matchId}`).emit("match:timer", { matchId, endsAt });

            const interval = setInterval(() => {
                const remainingMs = endsAt - Date.now();
                if (remainingMs <= 0) {
                    clearInterval(interval);
                    matchTimers.delete(matchId);
                    io.to(`match:${matchId}`).emit("match:timer:end", { matchId });
                    return;
                }
                io.to(`match:${matchId}`).emit("match:timer:tick", { matchId, remainingMs });
            }, 1000);

            matchTimers.set(matchId, interval);
            logger.info("Match timer started", { matchId, durationMs });
        });

        // Disconnect
        socket.on("disconnect", async () => {
            // Find userId by socket ID more efficiently using stored userId
            if (userId && onlineUsers.get(userId) === socket.id) {
                onlineUsers.delete(userId);

                try {
                    const user = await User.findById(userId).select("friends").lean();
                    if (user) {
                        for (const friendId of user.friends) {
                            io.to(`user:${friendId.toString()}`).emit("presence:update", {
                                userId,
                                status: "offline"
                            });
                        }
                    }
                } catch (err) {
                    logger.error("Error in disconnect handler", {
                        error: err instanceof Error ? err.message : String(err)
                    });
                }
            }

            logger.debug("Socket disconnected", { userId, socketId: socket.id });
        });
    });
}
