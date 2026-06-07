"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isDev = exports.isProd = exports.env = void 0;
const zod_1 = require("zod");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const envSchema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(["development", "test", "production"]).default("development"),
    PORT: zod_1.z.string().default("4000"),
    MONGO_URI: zod_1.z.string().min(1, "MONGO_URI is required"),
    JWT_SECRET: zod_1.z.string().min(8, "JWT_SECRET must be at least 8 characters"),
    JWT_EXPIRES_IN: zod_1.z.string().default("2h"),
    GROQ_API_KEY: zod_1.z.string().min(1, "GROQ_API_KEY is required"),
    GROQ_MODEL: zod_1.z.string().default("llama-3.3-70b-versatile"),
    GROQ_TIMEOUT_MS: zod_1.z.coerce.number().int().positive().default(30000),
    CORS_ORIGIN: zod_1.z.string().default("*"),
    RATE_LIMIT_WINDOW_MS: zod_1.z.coerce.number().int().positive().default(900000),
    RATE_LIMIT_MAX: zod_1.z.coerce.number().int().positive().default(300),
    LOG_LEVEL: zod_1.z.enum(["error", "warn", "info", "debug"]).default("info")
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
    const formatted = parsed.error.issues
        .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
        .join("\n");
    // eslint-disable-next-line no-console
    console.error(`\n❌ Invalid environment variables:\n${formatted}\n`);
    process.exit(1);
}
exports.env = parsed.data;
exports.isProd = exports.env.NODE_ENV === "production";
exports.isDev = exports.env.NODE_ENV === "development";
