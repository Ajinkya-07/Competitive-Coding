import mongoose, { Schema } from "mongoose";

export interface TeamDocument extends mongoose.Document {
    name: string;
    members: mongoose.Types.ObjectId[];
    mode: "solo" | "duo";
}

const teamSchema = new Schema<TeamDocument>(
    {
        name: { type: String, required: true, trim: true, maxlength: 50 },
        members: [{ type: Schema.Types.ObjectId, ref: "User" }],
        mode: { type: String, enum: ["solo", "duo"], required: true }
    },
    { timestamps: true }
);

// Index for finding teams by member
teamSchema.index({ members: 1 });

export const Team = mongoose.model<TeamDocument>("Team", teamSchema);
