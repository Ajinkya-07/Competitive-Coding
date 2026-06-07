import type { NextFunction, Request, Response } from "express";
import { isProd } from "../config/env";
import { logger } from "../config/logger";

/** Custom error class with HTTP status code */
export class AppError extends Error {
    public readonly statusCode: number;
    public readonly isOperational: boolean;

    constructor(message: string, statusCode: number, isOperational = true) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        Object.setPrototypeOf(this, AppError.prototype);
    }
}

/** 404 handler for unmatched routes */
export function notFound(_req: Request, _res: Response, next: NextFunction) {
    next(new AppError("Route not found", 404));
}

/** Centralized error handler — must have 4 params for Express to recognize it */
export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
    // Mongoose validation error
    if (err.name === "ValidationError") {
        logger.warn("Validation error", { message: err.message });
        return res.status(400).json({
            status: "error",
            message: "Validation error",
            details: isProd ? undefined : err.message
        });
    }

    // Mongoose CastError (invalid ObjectId)
    if (err.name === "CastError") {
        logger.warn("Invalid ID format", { message: err.message });
        return res.status(400).json({
            status: "error",
            message: "Invalid ID format"
        });
    }

    // MongoDB duplicate key
    if ((err as any).code === 11000) {
        logger.warn("Duplicate key error", { message: err.message });
        return res.status(409).json({
            status: "error",
            message: "Duplicate entry"
        });
    }

    // JWT errors
    if (err.name === "JsonWebTokenError") {
        return res.status(401).json({
            status: "error",
            message: "Invalid token"
        });
    }

    if (err.name === "TokenExpiredError") {
        return res.status(401).json({
            status: "error",
            message: "Token expired"
        });
    }

    // Known operational errors
    if (err instanceof AppError) {
        if (!err.isOperational) {
            logger.error("Non-operational error", { message: err.message, stack: err.stack });
        }
        return res.status(err.statusCode).json({
            status: "error",
            message: err.message
        });
    }

    // Unknown/unexpected errors
    logger.error("Unhandled error", {
        message: err.message,
        stack: isProd ? undefined : err.stack
    });

    return res.status(500).json({
        status: "error",
        message: isProd ? "Internal server error" : err.message
    });
}

/**
 * Wraps an async route handler to catch rejected promises.
 * Eliminates the need for try/catch in every controller.
 */
export function asyncHandler(
    fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) {
    return (req: Request, res: Response, next: NextFunction) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}
