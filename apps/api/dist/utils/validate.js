"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidObjectId = isValidObjectId;
const mongoose_1 = __importDefault(require("mongoose"));
/**
 * Validates that a string is a valid MongoDB ObjectId.
 * Prevents CastError crashes when invalid IDs are passed in params.
 */
function isValidObjectId(id) {
    return mongoose_1.default.Types.ObjectId.isValid(id) && new mongoose_1.default.Types.ObjectId(id).toString() === id;
}
