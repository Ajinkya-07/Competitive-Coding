import rateLimit from "express-rate-limit";

/** General API rate limiter — applied globally */
export function createGlobalLimiter(windowMs: number, max: number) {
    return rateLimit({
        windowMs,
        limit: max,
        standardHeaders: true,
        legacyHeaders: false,
        message: { status: "error", message: "Too many requests, please try again later" }
    });
}

/** Stricter rate limiter for auth endpoints (signup/login) */
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: "error", message: "Too many authentication attempts, try again later" }
});

/** Stricter rate limiter for match submission */
export const matchSubmitLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: "error", message: "Too many submissions, slow down" }
});

/** Rate limiter for AI judge evaluation (expensive operation) */
export const evaluateLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: "error", message: "Too many evaluation requests" }
});
