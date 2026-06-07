"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const routes_1 = __importDefault(require("./routes"));
const errorHandler_1 = require("./middleware/errorHandler");
const sanitize_1 = require("./middleware/sanitize");
const rateLimiter_1 = require("./middleware/rateLimiter");
const env_1 = require("./config/env");
function createApp() {
    const app = (0, express_1.default)();
    // Security headers
    app.use((0, helmet_1.default)());
    // CORS
    app.use((0, cors_1.default)({
        origin: env_1.env.CORS_ORIGIN === "*" ? "*" : env_1.env.CORS_ORIGIN.split(","),
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"]
    }));
    // Body parsing with size limits
    app.use(express_1.default.json({ limit: "1mb" }));
    app.use(express_1.default.urlencoded({ extended: false, limit: "1mb" }));
    // MongoDB injection prevention
    app.use(sanitize_1.mongoSanitize);
    // Request logging
    app.use((0, morgan_1.default)(env_1.isProd ? "combined" : "dev"));
    // Global rate limiting
    app.use((0, rateLimiter_1.createGlobalLimiter)(env_1.env.RATE_LIMIT_WINDOW_MS, env_1.env.RATE_LIMIT_MAX));
    // Disable X-Powered-By header
    app.disable("x-powered-by");
    // Routes
    app.use("/api", routes_1.default);
    // Error handling
    app.use(errorHandler_1.notFound);
    app.use(errorHandler_1.errorHandler);
    return app;
}
