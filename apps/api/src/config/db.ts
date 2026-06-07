import mongoose from "mongoose";
import { env, isProd } from "./env";
import { logger } from "./logger";

const RETRY_DELAY_MS = 5000;
const MAX_RETRIES = 5;

export async function connectDatabase(retries = MAX_RETRIES): Promise<void> {
    mongoose.set("strictQuery", true);

    mongoose.connection.on("connected", () => {
        logger.info("MongoDB connected successfully");
    });

    mongoose.connection.on("error", (err) => {
        logger.error("MongoDB connection error", { error: err.message });
    });

    mongoose.connection.on("disconnected", () => {
        logger.warn("MongoDB disconnected");
    });

    // Graceful shutdown
    const gracefulShutdown = async () => {
        await mongoose.connection.close();
        logger.info("MongoDB connection closed through app termination");
        process.exit(0);
    };

    process.on("SIGINT", gracefulShutdown);
    process.on("SIGTERM", gracefulShutdown);

    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            await mongoose.connect(env.MONGO_URI, {
                serverSelectionTimeoutMS: isProd ? 10000 : 5000,
                socketTimeoutMS: 45000,
                maxPoolSize: isProd ? 20 : 5,
                minPoolSize: isProd ? 5 : 1
            });
            return;
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            logger.error(`MongoDB connection attempt ${attempt}/${retries} failed: ${message}`);

            if (attempt === retries) {
                throw new Error(`Failed to connect to MongoDB after ${retries} attempts`);
            }

            logger.info(`Retrying in ${RETRY_DELAY_MS / 1000}s...`);
            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
        }
    }
}
