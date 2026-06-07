"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.Violation = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const violationSchema = new mongoose_1.Schema({
    match: { type: mongoose_1.Schema.Types.ObjectId, ref: "Match", required: true },
    user: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    team: { type: mongoose_1.Schema.Types.ObjectId, ref: "Team", required: true },
    type: {
        type: String,
        enum: [
            "tab_switch",
            "window_blur",
            "fullscreen_exit",
            "copy_attempt",
            "paste_external",
            "right_click",
            "multi_tab",
            "auto_submit"
        ],
        required: true
    },
    count: { type: Number, default: 1, min: 1 },
    details: { type: String, default: "", maxlength: 500 }
}, { timestamps: true });
// Index for querying violations by match
violationSchema.index({ match: 1, user: 1, type: 1 });
// Index for admin queries
violationSchema.index({ match: 1, createdAt: -1 });
exports.Violation = mongoose_1.default.model("Violation", violationSchema);
