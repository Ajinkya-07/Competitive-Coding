"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = __importDefault(require("http"));
const socket_io_1 = require("socket.io");
const app_1 = require("./app");
const db_1 = require("./config/db");
const env_1 = require("./config/env");
const logger_1 = require("./config/logger");
const sockets_1 = require("./sockets");
const socketStore_1 = require("./sockets/socketStore");
async function bootstrap() {
    await (0, db_1.connectDatabase)();
    const app = (0, app_1.createApp)();
    const server = http_1.default.createServer(app);
    const io = new socket_io_1.Server(server, {
        cors: {
            origin: env_1.env.CORS_ORIGIN === "*" ? "*" : env_1.env.CORS_ORIGIN.split(","),
            methods: ["GET", "POST"]
        },
        pingTimeout: 60000,
        pingInterval: 25000
    });
    (0, socketStore_1.setSocketServer)(io);
    (0, sockets_1.registerSocketHandlers)(io);
    server.listen(Number(env_1.env.PORT), () => {
        logger_1.logger.info(`API listening on port ${env_1.env.PORT} [${env_1.env.NODE_ENV}]`);
    });
    // Handle unhandled promise rejections
    process.on("unhandledRejection", (reason) => {
        logger_1.logger.error("Unhandled Promise Rejection", {
            reason: reason instanceof Error ? reason.message : String(reason)
        });
    });
    // Handle uncaught exceptions
    process.on("uncaughtException", (error) => {
        logger_1.logger.error("Uncaught Exception", { message: error.message, stack: error.stack });
        // Give time for logs to flush, then exit
        setTimeout(() => process.exit(1), 1000);
    });
}
bootstrap().catch((error) => {
    logger_1.logger.error("Failed to start server", { message: error.message });
    process.exit(1);
});
