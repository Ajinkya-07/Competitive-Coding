"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppError = void 0;
exports.notFound = notFound;
exports.errorHandler = errorHandler;
exports.asyncHandler = asyncHandler;
const env_1 = require("../config/env");
const logger_1 = require("../config/logger");
/** Custom error class with HTTP status code */
class AppError extends Error {
    constructor(message, statusCode, isOperational = true) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        Object.setPrototypeOf(this, AppError.prototype);
    }
}
exports.AppError = AppError;
/** 404 handler for unmatched routes */
function notFound(_req, _res, next) {
    next(new AppError("Route not found", 404));
}
/** Centralized error handler — must have 4 params for Express to recognize it */
function errorHandler(err, _req, res, _next) {
    // Mongoose validation error
    if (err.name === "ValidationError") {
        logger_1.logger.warn("Validation error", { message: err.message });
        return res.status(400).json({
            status: "error",
            message: "Validation error",
            details: env_1.isProd ? undefined : err.message
        });
    }
    // Mongoose CastError (invalid ObjectId)
    if (err.name === "CastError") {
        logger_1.logger.warn("Invalid ID format", { message: err.message });
        return res.status(400).json({
            status: "error",
            message: "Invalid ID format"
        });
    }
    // MongoDB duplicate key
    if (err.code === 11000) {
        logger_1.logger.warn("Duplicate key error", { message: err.message });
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
            logger_1.logger.error("Non-operational error", { message: err.message, stack: err.stack });
        }
        return res.status(err.statusCode).json({
            status: "error",
            message: err.message
        });
    }
    // Unknown/unexpected errors
    logger_1.logger.error("Unhandled error", {
        message: err.message,
        stack: env_1.isProd ? undefined : err.stack
    });
    return res.status(500).json({
        status: "error",
        message: env_1.isProd ? "Internal server error" : err.message
    });
}
/**
 * Wraps an async route handler to catch rejected promises.
 * Eliminates the need for try/catch in every controller.
 */
function asyncHandler(fn) {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}
