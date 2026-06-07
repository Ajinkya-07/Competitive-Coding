import http from "http";
import { Server } from "socket.io";
import { createApp } from "./app";
import { connectDatabase } from "./config/db";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { registerSocketHandlers } from "./sockets";
import { setSocketServer } from "./sockets/socketStore";

async function bootstrap() {
    await connectDatabase();

    const app = createApp();
    const server = http.createServer(app);

    const io = new Server(server, {
        cors: {
            origin: env.CORS_ORIGIN === "*" ? "*" : env.CORS_ORIGIN.split(","),
            methods: ["GET", "POST"]
        },
        pingTimeout: 60000,
        pingInterval: 25000
    });

    setSocketServer(io);
    registerSocketHandlers(io);

    server.listen(Number(env.PORT), () => {
        logger.info(`API listening on port ${env.PORT} [${env.NODE_ENV}]`);
    });

    // Handle unhandled promise rejections
    process.on("unhandledRejection", (reason) => {
        logger.error("Unhandled Promise Rejection", {
            reason: reason instanceof Error ? reason.message : String(reason)
        });
    });

    // Handle uncaught exceptions
    process.on("uncaughtException", (error) => {
        logger.error("Uncaught Exception", { message: error.message, stack: error.stack });
        // Give time for logs to flush, then exit
        setTimeout(() => process.exit(1), 1000);
    });
}

bootstrap().catch((error) => {
    logger.error("Failed to start server", { message: error.message });
    process.exit(1);
});
