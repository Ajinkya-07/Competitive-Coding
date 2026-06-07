"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateLimiter = exports.matchSubmitLimiter = exports.authLimiter = void 0;
exports.createGlobalLimiter = createGlobalLimiter;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
/** General API rate limiter — applied globally */
function createGlobalLimiter(windowMs, max) {
    return (0, express_rate_limit_1.default)({
        windowMs,
        limit: max,
        standardHeaders: true,
        legacyHeaders: false,
        message: { status: "error", message: "Too many requests, please try again later" }
    });
}
/** Stricter rate limiter for auth endpoints (signup/login) */
exports.authLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: "error", message: "Too many authentication attempts, try again later" }
});
/** Stricter rate limiter for match submission */
exports.matchSubmitLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000, // 1 minute
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: "error", message: "Too many submissions, slow down" }
});
/** Rate limiter for AI judge evaluation (expensive operation) */
exports.evaluateLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000, // 1 minute
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: "error", message: "Too many evaluation requests" }
});
