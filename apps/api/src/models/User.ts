import mongoose, { Schema } from "mongoose";
import bcrypt from "bcryptjs";

export interface UserDocument extends mongoose.Document {
    username: string;
    email: string;
    password: string;
    profileImage?: string;
    rank: string;
    wins: number;
    losses: number;
    friends: mongoose.Types.ObjectId[];
    role: "user" | "admin";
    isBanned: boolean;
    comparePassword(candidate: string): Promise<boolean>;
}

const userSchema = new Schema<UserDocument>(
    {
        username: { type: String, required: true, unique: true, trim: true, maxlength: 30 },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        password: { type: String, required: true, minlength: 8 },
        profileImage: { type: String },
        rank: { type: String, default: "Bronze" },
        wins: { type: Number, default: 0, min: 0 },
        losses: { type: Number, default: 0, min: 0 },
        friends: [{ type: Schema.Types.ObjectId, ref: "User" }],
        role: { type: String, enum: ["user", "admin"], default: "user" },
        isBanned: { type: Boolean, default: false }
    },
    { timestamps: true }
);

// Index for ban checks
userSchema.index({ isBanned: 1 });

// Never return password in JSON
userSchema.set("toJSON", {
    transform(_doc, ret: Record<string, any>) {
        delete ret.password;
        return ret;
    }
});

userSchema.pre("save", async function hashPassword(next) {
    if (!this.isModified("password")) {
        return next();
    }
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    return next();
});

userSchema.methods.comparePassword = function comparePassword(candidate: string) {
    return bcrypt.compare(candidate, this.password);
};

export const User = mongoose.model<UserDocument>("User", userSchema);
