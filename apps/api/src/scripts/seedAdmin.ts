import dotenv from "dotenv";
import mongoose from "mongoose";
import { User } from "../models/User";

dotenv.config();

const mongoUri = process.env.MONGO_URI;
const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;

async function seedAdmin() {
    if (!mongoUri) {
        throw new Error("MONGO_URI is required");
    }
    if (!adminEmail || !adminPassword) {
        throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD are required");
    }

    await mongoose.connect(mongoUri);

    const existing = await User.findOne({ email: adminEmail });
    if (existing) {
        existing.role = "admin";
        existing.isBanned = false;
        existing.password = adminPassword;
        await existing.save();
        return { created: false, id: existing.id };
    }

    const user = await User.create({
        username: "admin",
        email: adminEmail,
        password: adminPassword,
        role: "admin",
        isBanned: false
    });

    return { created: true, id: user.id };
}

seedAdmin()
    .then((result) => {
        // eslint-disable-next-line no-console
        console.log(`Admin seed complete. created=${result.created} id=${result.id}`);
    })
    .catch((error) => {
        // eslint-disable-next-line no-console
        console.error("Admin seed failed", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
