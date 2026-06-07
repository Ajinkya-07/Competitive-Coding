import mongoose, { Schema } from "mongoose";

export interface TournamentDocument extends mongoose.Document {
    name: string;
    mode: "solo" | "duo";
    status: "draft" | "open" | "in_progress" | "completed";
    teams: mongoose.Types.ObjectId[];
    rounds: number;
    startsAt?: Date;
}

const tournamentSchema = new Schema<TournamentDocument>(
    {
        name: { type: String, required: true, trim: true, maxlength: 100 },
        mode: { type: String, enum: ["solo", "duo"], required: true },
        status: {
            type: String,
            enum: ["draft", "open", "in_progress", "completed"],
            default: "draft"
        },
        teams: [{ type: Schema.Types.ObjectId, ref: "Team" }],
        rounds: { type: Number, default: 4, min: 1 },
        startsAt: { type: Date }
    },
    { timestamps: true }
);

// Index for status-based listing
tournamentSchema.index({ status: 1, createdAt: -1 });

export const Tournament = mongoose.model<TournamentDocument>("Tournament", tournamentSchema);
