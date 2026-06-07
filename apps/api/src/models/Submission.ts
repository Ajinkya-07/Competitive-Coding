import mongoose, { Schema } from "mongoose";

export interface SubmissionDocument extends mongoose.Document {
    match: mongoose.Types.ObjectId;
    team: mongoose.Types.ObjectId;
    language: string;
    code: string;
    createdAt: Date;
}

const submissionSchema = new Schema<SubmissionDocument>(
    {
        match: { type: Schema.Types.ObjectId, ref: "Match", required: true },
        team: { type: Schema.Types.ObjectId, ref: "Team", required: true },
        language: { type: String, required: true },
        code: { type: String, required: true, maxlength: 50000 }
    },
    { timestamps: true }
);

// Compound index for finding latest submission per team per match
submissionSchema.index({ match: 1, team: 1, createdAt: -1 });

export const Submission = mongoose.model<SubmissionDocument>("Submission", submissionSchema);
