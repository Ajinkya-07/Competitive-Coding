import mongoose, { Schema } from "mongoose";

export interface MatchDocument extends mongoose.Document {
    tournament: mongoose.Types.ObjectId;
    round: number;
    teamA: mongoose.Types.ObjectId;
    teamB: mongoose.Types.ObjectId;
    question: mongoose.Types.ObjectId;
    status: "pending" | "live" | "completed";
    winner?: mongoose.Types.ObjectId;
    startsAt?: Date;
    endsAt?: Date;
}

const matchSchema = new Schema<MatchDocument>(
    {
        tournament: { type: Schema.Types.ObjectId, ref: "Tournament", required: true },
        round: { type: Number, required: true, min: 1 },
        teamA: { type: Schema.Types.ObjectId, ref: "Team", required: true },
        teamB: { type: Schema.Types.ObjectId, ref: "Team", required: true },
        question: { type: Schema.Types.ObjectId, ref: "Question", required: true },
        status: { type: String, enum: ["pending", "live", "completed"], default: "pending" },
        winner: { type: Schema.Types.ObjectId, ref: "Team" },
        startsAt: { type: Date },
        endsAt: { type: Date }
    },
    { timestamps: true }
);

// Compound index for tournament bracket queries
matchSchema.index({ tournament: 1, round: 1 });
// Index for finding matches by status
matchSchema.index({ status: 1 });
// Index for finding matches by team
matchSchema.index({ teamA: 1 });
matchSchema.index({ teamB: 1 });

export const Match = mongoose.model<MatchDocument>("Match", matchSchema);
