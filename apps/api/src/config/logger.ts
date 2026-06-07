import { env, isProd } from "./env";

type LogLevel = "error" | "warn" | "info" | "debug";

const LOG_LEVELS: Record<LogLevel, number> = {
    error: 0,
    warn: 1,
    info: 2,
    debug: 3
};

function shouldLog(level: LogLevel): boolean {
    return LOG_LEVELS[level] <= LOG_LEVELS[env.LOG_LEVEL as LogLevel];
}

function formatMessage(level: LogLevel, message: string, meta?: Record<string, unknown>): string {
    const timestamp = new Date().toISOString();
    const base = `[${timestamp}] [${level.toUpperCase()}] ${message}`;

    if (meta && Object.keys(meta).length > 0) {
        // In production, avoid logging sensitive fields
        const safeMeta = isProd ? sanitizeMeta(meta) : meta;
        return `${base} ${JSON.stringify(safeMeta)}`;
    }
    return base;
}

const SENSITIVE_KEYS = new Set(["password", "token", "secret", "authorization", "apiKey", "api_key"]);

function sanitizeMeta(meta: Record<string, unknown>): Record<string, unknown> {
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(meta)) {
        if (SENSITIVE_KEYS.has(key.toLowerCase())) {
            sanitized[key] = "[REDACTED]";
        } else if (typeof value === "object" && value !== null && !Array.isArray(value)) {
            sanitized[key] = sanitizeMeta(value as Record<string, unknown>);
        } else {
            sanitized[key] = value;
        }
    }
    return sanitized;
}

export const logger = {
    error(message: string, meta?: Record<string, unknown>) {
        if (shouldLog("error")) {
            // eslint-disable-next-line no-console
            console.error(formatMessage("error", message, meta));
        }
    },

    warn(message: string, meta?: Record<string, unknown>) {
        if (shouldLog("warn")) {
            // eslint-disable-next-line no-console
            console.warn(formatMessage("warn", message, meta));
        }
    },

    info(message: string, meta?: Record<string, unknown>) {
        if (shouldLog("info")) {
            // eslint-disable-next-line no-console
            console.log(formatMessage("info", message, meta));
        }
    },

    debug(message: string, meta?: Record<string, unknown>) {
        if (shouldLog("debug")) {
            // eslint-disable-next-line no-console
            console.log(formatMessage("debug", message, meta));
        }
    }
};
