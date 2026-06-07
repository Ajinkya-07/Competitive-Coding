"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mongoSanitize = mongoSanitize;
const logger_1 = require("../config/logger");
/**
 * Sanitizes user input to prevent MongoDB injection attacks.
 * Strips keys starting with $ and nested objects with $ keys from req.body, req.query, req.params.
 */
function sanitizeObject(obj) {
    if (typeof obj !== "object" || obj === null) {
        return obj;
    }
    const clean = {};
    for (const [key, value] of Object.entries(obj)) {
        // Block MongoDB operators
        if (key.startsWith("$")) {
            logger_1.logger.warn("Blocked MongoDB injection attempt", { key });
            continue;
        }
        if (typeof value === "object" && value !== null && !Array.isArray(value)) {
            clean[key] = sanitizeObject(value);
        }
        else if (Array.isArray(value)) {
            clean[key] = value.map((item) => typeof item === "object" && item !== null ? sanitizeObject(item) : item);
        }
        else {
            clean[key] = value;
        }
    }
    return clean;
}
function mongoSanitize(req, _res, next) {
    if (req.body && typeof req.body === "object") {
        req.body = sanitizeObject(req.body);
    }
    if (req.query && typeof req.query === "object") {
        req.query = sanitizeObject(req.query);
    }
    if (req.params && typeof req.params === "object") {
        req.params = sanitizeObject(req.params);
    }
    next();
}
