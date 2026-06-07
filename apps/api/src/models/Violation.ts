import mongoose, { Schema } from "mongoose";

export interface ViolationDocument extends mongoose.Document {
    match: mongoose.Types.ObjectId;
    user: mongoose.Types.ObjectId;
    team: mongoose.Types.ObjectId;
    type: string;
    count: number;
    details: string;
    createdAt: Date;
}

const violationSchema = new Schema<ViolationDocument>(
    {
        match: { type: Schema.Types.ObjectId, ref: "Match", required: true },
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        team: { type: Schema.Types.ObjectId, ref: "Team", required: true },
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
    },
    { timestamps: true }
);

// Index for querying violations by match
violationSchema.index({ match: 1, user: 1, type: 1 });
// Index for admin queries
violationSchema.index({ match: 1, createdAt: -1 });

export const Violation = mongoose.model<ViolationDocument>("Violation", violationSchema);
