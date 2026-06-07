"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.allocateParticipantId = allocateParticipantId;
exports.ensureParticipantId = ensureParticipantId;
exports.backfillParticipantIds = backfillParticipantIds;
const Counter_1 = require("../models/Counter");
const User_1 = require("../models/User");
async function allocateParticipantId() {
    const counter = await Counter_1.Counter.findOneAndUpdate({ key: "participantId" }, { $inc: { sequence: 1 }, $setOnInsert: { key: "participantId" } }, { upsert: true, new: true });
    return counter.sequence;
}
async function ensureParticipantId(user) {
    if (user.participantId) {
        return user.participantId;
    }
    user.participantId = await allocateParticipantId();
    await user.save();
    return user.participantId;
}
async function backfillParticipantIds() {
    const users = await User_1.User.find({ participantId: { $exists: false } }).sort({ createdAt: 1 });
    for (const user of users) {
        await ensureParticipantId(user);
    }
}
