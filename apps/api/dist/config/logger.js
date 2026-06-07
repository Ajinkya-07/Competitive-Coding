"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = void 0;
const env_1 = require("./env");
const LOG_LEVELS = {
    error: 0,
    warn: 1,
    info: 2,
    debug: 3
};
function shouldLog(level) {
    return LOG_LEVELS[level] <= LOG_LEVELS[env_1.env.LOG_LEVEL];
}
function formatMessage(level, message, meta) {
    const timestamp = new Date().toISOString();
    const base = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
    if (meta && Object.keys(meta).length > 0) {
        // In production, avoid logging sensitive fields
        const safeMeta = env_1.isProd ? sanitizeMeta(meta) : meta;
        return `${base} ${JSON.stringify(safeMeta)}`;
    }
    return base;
}
const SENSITIVE_KEYS = new Set(["password", "token", "secret", "authorization", "apiKey", "api_key"]);
function sanitizeMeta(meta) {
    const sanitized = {};
    for (const [key, value] of Object.entries(meta)) {
        if (SENSITIVE_KEYS.has(key.toLowerCase())) {
            sanitized[key] = "[REDACTED]";
        }
        else if (typeof value === "object" && value !== null && !Array.isArray(value)) {
            sanitized[key] = sanitizeMeta(value);
        }
        else {
            sanitized[key] = value;
        }
    }
    return sanitized;
}
exports.logger = {
    error(message, meta) {
        if (shouldLog("error")) {
            // eslint-disable-next-line no-console
            console.error(formatMessage("error", message, meta));
        }
    },
    warn(message, meta) {
        if (shouldLog("warn")) {
            // eslint-disable-next-line no-console
            console.warn(formatMessage("warn", message, meta));
        }
    },
    info(message, meta) {
        if (shouldLog("info")) {
            // eslint-disable-next-line no-console
            console.log(formatMessage("info", message, meta));
        }
    },
    debug(message, meta) {
        if (shouldLog("debug")) {
            // eslint-disable-next-line no-console
            console.log(formatMessage("debug", message, meta));
        }
    }
};
