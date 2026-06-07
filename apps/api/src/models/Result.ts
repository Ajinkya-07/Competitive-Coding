import mongoose, { Schema } from "mongoose";

export interface ResultDocument extends mongoose.Document {
    match: mongoose.Types.ObjectId;
    winner: mongoose.Types.ObjectId | null;
    isTie: boolean;
    report: string;
    scores: { team: mongoose.Types.ObjectId; score: number }[];
}

const resultSchema = new Schema<ResultDocument>(
    {
        match: { type: Schema.Types.ObjectId, ref: "Match", required: true },
        winner: { type: Schema.Types.ObjectId, ref: "Team", default: null },
        isTie: { type: Boolean, default: false },
        report: { type: String, required: true },
        scores: [
            {
                team: { type: Schema.Types.ObjectId, ref: "Team" },
                score: { type: Number, min: 0, max: 100 }
            }
        ]
    },
    { timestamps: true }
);

// Index for looking up results by match
resultSchema.index({ match: 1, createdAt: -1 });

export const Result = mongoose.model<ResultDocument>("Result", resultSchema);
