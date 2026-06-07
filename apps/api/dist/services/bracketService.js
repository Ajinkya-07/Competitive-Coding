"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateInitialBracket = generateInitialBracket;
exports.advanceTournamentRound = advanceTournamentRound;
exports.generateBracket = generateBracket;
const mongoose_1 = __importDefault(require("mongoose"));
const Match_1 = require("../models/Match");
const Tournament_1 = require("../models/Tournament");
function seededRandom(seed) {
    let value = seed % 2147483647;
    if (value <= 0)
        value += 2147483646;
    return () => (value = (value * 16807) % 2147483647) / 2147483647;
}
function shuffle(items, seed) {
    const array = [...items];
    const random = seed !== undefined ? seededRandom(seed) : Math.random;
    for (let i = array.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}
function buildPairs(items) {
    const pairs = [];
    for (let i = 0; i < items.length; i += 2) {
        pairs.push([items[i], items[i + 1]]);
    }
    return pairs;
}
async function generateInitialBracket(options) {
    const { tournamentId, teamIds, questionIds, seed } = options;
    if (teamIds.length < 2 || teamIds.length % 2 !== 0) {
        throw new Error("Teams must be an even number and at least 2");
    }
    if (questionIds.length === 0) {
        throw new Error("At least one question is required");
    }
    const shuffledTeams = shuffle(teamIds, seed);
    const pairs = buildPairs(shuffledTeams);
    const matches = pairs.map(([teamA, teamB], index) => ({
        tournament: new mongoose_1.default.Types.ObjectId(tournamentId),
        round: 1,
        teamA,
        teamB,
        question: questionIds[index % questionIds.length],
        status: "pending"
    }));
    const created = await Match_1.Match.insertMany(matches);
    await Tournament_1.Tournament.findByIdAndUpdate(tournamentId, { status: "in_progress" });
    return created;
}
async function advanceTournamentRound(options) {
    const { tournamentId, questionIds } = options;
    const latestMatch = await Match_1.Match.findOne({ tournament: tournamentId }).sort({ round: -1 });
    if (!latestMatch) {
        throw new Error("No matches found for this tournament");
    }
    const latestRound = latestMatch.round;
    const completedMatches = await Match_1.Match.find({
        tournament: tournamentId,
        round: latestRound,
        status: "completed"
    });
    if (completedMatches.length === 0) {
        throw new Error("No completed matches in the latest round");
    }
    const winners = completedMatches
        .map((match) => match.winner)
        .filter((winner) => Boolean(winner));
    if (winners.length < 2) {
        await Tournament_1.Tournament.findByIdAndUpdate(tournamentId, { status: "completed" });
        return [];
    }
    if (winners.length % 2 !== 0) {
        throw new Error("Winner count must be even to advance");
    }
    if (questionIds.length === 0) {
        throw new Error("At least one question is required to advance rounds");
    }
    const pairs = buildPairs(winners);
    const matches = pairs.map(([teamA, teamB], index) => ({
        tournament: new mongoose_1.default.Types.ObjectId(tournamentId),
        round: latestRound + 1,
        teamA,
        teamB,
        question: questionIds[index % questionIds.length],
        status: "pending"
    }));
    return Match_1.Match.insertMany(matches);
}
async function generateBracket(tournamentId, teamIds, questionId) {
    return generateInitialBracket({
        tournamentId: tournamentId.toString(),
        teamIds,
        questionIds: [questionId]
    });
}
