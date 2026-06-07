"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
const mongoose_1 = __importDefault(require("mongoose"));
const User_1 = require("../models/User");
const Team_1 = require("../models/Team");
const Tournament_1 = require("../models/Tournament");
const Question_1 = require("../models/Question");
const Match_1 = require("../models/Match");
const bracketService_1 = require("../services/bracketService");
dotenv_1.default.config();
const mongoUri = process.env.MONGO_URI;
const seedPassword = process.env.SEED_PASSWORD ?? "Password123!";
const resetPassword = process.env.SEED_RESET_PASSWORD === "true";
const userSeeds = [
    { username: "qa_alpha", email: "qa.alpha@codearena.dev" },
    { username: "qa_beta", email: "qa.beta@codearena.dev" },
    { username: "qa_gamma", email: "qa.gamma@codearena.dev" },
    { username: "qa_delta", email: "qa.delta@codearena.dev" }
];
const questionSeeds = [
    {
        title: "Signal Relay",
        description: "Given two integers, return their sum.",
        difficulty: "easy",
        languages: ["javascript", "typescript", "python"],
        testCases: [
            { input: "4 7", output: "11" },
            { input: "10 2", output: "12" }
        ]
    },
    {
        title: "Queue Convergence",
        description: "Given a list of integers, return the maximum contiguous sum.",
        difficulty: "medium",
        languages: ["javascript", "python", "cpp"],
        testCases: [
            { input: "1 -2 3 4 -1", output: "7" },
            { input: "-4 -1 -7", output: "-1" }
        ]
    }
];
async function upsertUser(seed) {
    const existing = await User_1.User.findOne({ email: seed.email });
    if (existing) {
        existing.username = seed.username;
        existing.isBanned = false;
        if (resetPassword) {
            existing.password = seedPassword;
        }
        await existing.save();
        return existing;
    }
    return User_1.User.create({
        username: seed.username,
        email: seed.email,
        password: seedPassword
    });
}
async function upsertTeam(name, mode, memberIds) {
    const existing = await Team_1.Team.findOne({ name });
    if (existing) {
        existing.mode = mode;
        existing.members = memberIds;
        await existing.save();
        return existing;
    }
    return Team_1.Team.create({
        name,
        mode,
        members: memberIds
    });
}
async function upsertQuestion(seed) {
    const existing = await Question_1.Question.findOne({ title: seed.title });
    if (existing) {
        existing.description = seed.description;
        existing.difficulty = seed.difficulty;
        existing.languages = seed.languages;
        existing.testCases = seed.testCases;
        await existing.save();
        return existing;
    }
    return Question_1.Question.create(seed);
}
async function upsertTournament(name, mode, teamIds) {
    const existing = await Tournament_1.Tournament.findOne({ name });
    if (existing) {
        existing.mode = mode;
        existing.status = "open";
        existing.teams = teamIds;
        await existing.save();
        return existing;
    }
    return Tournament_1.Tournament.create({
        name,
        mode,
        status: "open",
        teams: teamIds
    });
}
async function seed() {
    if (!mongoUri) {
        throw new Error("MONGO_URI is required");
    }
    await mongoose_1.default.connect(mongoUri);
    const users = await Promise.all(userSeeds.map((seed) => upsertUser(seed)));
    const soloAlpha = await upsertTeam("QA Solo Alpha", "solo", [users[0]._id]);
    const soloBeta = await upsertTeam("QA Solo Beta", "solo", [users[1]._id]);
    const duoGamma = await upsertTeam("QA Duo Gamma", "duo", [users[2]._id, users[3]._id]);
    const questions = await Promise.all(questionSeeds.map((seed) => upsertQuestion(seed)));
    const tournament = await upsertTournament("QA Tournament", "solo", [soloAlpha._id, soloBeta._id]);
    const matchCount = await Match_1.Match.countDocuments({ tournament: tournament._id });
    if (matchCount === 0) {
        await (0, bracketService_1.generateInitialBracket)({
            tournamentId: tournament.id,
            teamIds: [soloAlpha._id, soloBeta._id],
            questionIds: questions.map((question) => question._id),
            seed: process.env.SEED_BRACKET_SEED ? Number(process.env.SEED_BRACKET_SEED) : undefined
        });
    }
    return {
        users: users.map((user) => user.email),
        teams: [soloAlpha.name, soloBeta.name, duoGamma.name],
        tournament: tournament.name,
        questions: questions.map((question) => question.title)
    };
}
seed()
    .then((result) => {
    // eslint-disable-next-line no-console
    console.log("Seed complete", result);
    // eslint-disable-next-line no-console
    console.log(`Seed password: ${seedPassword}`);
})
    .catch((error) => {
    // eslint-disable-next-line no-console
    console.error("Seed failed", error);
    process.exitCode = 1;
})
    .finally(async () => {
    await mongoose_1.default.disconnect();
});
