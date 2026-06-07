"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectDatabase = connectDatabase;
const mongoose_1 = __importDefault(require("mongoose"));
const env_1 = require("./env");
const logger_1 = require("./logger");
const RETRY_DELAY_MS = 5000;
const MAX_RETRIES = 5;
async function connectDatabase(retries = MAX_RETRIES) {
    mongoose_1.default.set("strictQuery", true);
    mongoose_1.default.connection.on("connected", () => {
        logger_1.logger.info("MongoDB connected successfully");
    });
    mongoose_1.default.connection.on("error", (err) => {
        logger_1.logger.error("MongoDB connection error", { error: err.message });
    });
    mongoose_1.default.connection.on("disconnected", () => {
        logger_1.logger.warn("MongoDB disconnected");
    });
    // Graceful shutdown
    const gracefulShutdown = async () => {
        await mongoose_1.default.connection.close();
        logger_1.logger.info("MongoDB connection closed through app termination");
        process.exit(0);
    };
    process.on("SIGINT", gracefulShutdown);
    process.on("SIGTERM", gracefulShutdown);
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            await mongoose_1.default.connect(env_1.env.MONGO_URI, {
                serverSelectionTimeoutMS: env_1.isProd ? 10000 : 5000,
                socketTimeoutMS: 45000,
                maxPoolSize: env_1.isProd ? 20 : 5,
                minPoolSize: env_1.isProd ? 5 : 1
            });
            return;
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            logger_1.logger.error(`MongoDB connection attempt ${attempt}/${retries} failed: ${message}`);
            if (attempt === retries) {
                throw new Error(`Failed to connect to MongoDB after ${retries} attempts`);
            }
            logger_1.logger.info(`Retrying in ${RETRY_DELAY_MS / 1000}s...`);
            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
        }
    }
}
