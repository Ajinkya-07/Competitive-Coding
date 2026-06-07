import mongoose, { Schema } from "mongoose";

export interface QuestionDocument extends mongoose.Document {
    title: string;
    description: string;
    difficulty: "easy" | "medium" | "hard";
    languages: string[];
    testCases: { input: string; output: string }[];
}

const questionSchema = new Schema<QuestionDocument>(
    {
        title: { type: String, required: true, trim: true, maxlength: 200 },
        description: { type: String, required: true, maxlength: 10000 },
        difficulty: { type: String, enum: ["easy", "medium", "hard"], required: true },
        languages: [{ type: String }],
        testCases: [
            {
                input: { type: String, required: true },
                output: { type: String, required: true }
            }
        ]
    },
    { timestamps: true }
);

// Index for difficulty-based queries
questionSchema.index({ difficulty: 1 });

export const Question = mongoose.model<QuestionDocument>("Question", questionSchema);
