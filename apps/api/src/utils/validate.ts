import mongoose from "mongoose";

/**
 * Validates that a string is a valid MongoDB ObjectId.
 * Prevents CastError crashes when invalid IDs are passed in params.
 */
export function isValidObjectId(id: string): boolean {
    return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}
