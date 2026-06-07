import { Counter } from "../models/Counter";
import { User, type UserDocument } from "../models/User";

export async function allocateParticipantId() {
    const counter = await Counter.findOneAndUpdate(
        { key: "participantId" },
        { $inc: { sequence: 1 }, $setOnInsert: { key: "participantId" } },
        { upsert: true, new: true }
    );

    return counter.sequence;
}

export async function ensureParticipantId(user: UserDocument) {
    if (user.participantId) {
        return user.participantId;
    }

    user.participantId = await allocateParticipantId();
    await user.save();
    return user.participantId;
}

export async function backfillParticipantIds() {
    const users = await User.find({ participantId: { $exists: false } }).sort({ createdAt: 1 });
    for (const user of users) {
        await ensureParticipantId(user);
    }
}
