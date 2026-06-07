import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import routes from "./routes";
import { errorHandler, notFound } from "./middleware/errorHandler";
import { mongoSanitize } from "./middleware/sanitize";
import { createGlobalLimiter } from "./middleware/rateLimiter";
import { env, isProd } from "./config/env";

export function createApp() {
    const app = express();

    // Security headers
    app.use(helmet());

    // CORS
    app.use(
        cors({
            origin: env.CORS_ORIGIN === "*" ? "*" : env.CORS_ORIGIN.split(","),
            credentials: true,
            methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            allowedHeaders: ["Content-Type", "Authorization"]
        })
    );

    // Body parsing with size limits
    app.use(express.json({ limit: "1mb" }));
    app.use(express.urlencoded({ extended: false, limit: "1mb" }));

    // MongoDB injection prevention
    app.use(mongoSanitize);

    // Request logging
    app.use(morgan(isProd ? "combined" : "dev"));

    // Global rate limiting
    app.use(createGlobalLimiter(env.RATE_LIMIT_WINDOW_MS, env.RATE_LIMIT_MAX));

    // Disable X-Powered-By header
    app.disable("x-powered-by");

    // Routes
    app.use("/api", routes);

    // Error handling
    app.use(notFound);
    app.use(errorHandler);

    return app;
}
