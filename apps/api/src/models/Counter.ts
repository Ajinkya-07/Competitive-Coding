import mongoose, { Schema } from "mongoose";

interface CounterDocument extends mongoose.Document {
    key: string;
    sequence: number;
}

const counterSchema = new Schema<CounterDocument>({
    key: { type: String, required: true, unique: true },
    sequence: { type: Number, required: true, default: 99999 }
});

export const Counter = mongoose.model<CounterDocument>("Counter", counterSchema);
