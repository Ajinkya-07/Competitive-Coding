import mongoose from "mongoose";
import { Match } from "../models/Match";
import { Tournament } from "../models/Tournament";

function seededRandom(seed: number) {
    let value = seed % 2147483647;
    if (value <= 0) value += 2147483646;
    return () => (value = (value * 16807) % 2147483647) / 2147483647;
}

function shuffle<T>(items: T[], seed?: number) {
    const array = [...items];
    const random = seed !== undefined ? seededRandom(seed) : Math.random;
    for (let i = array.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function buildPairs<T>(items: T[]) {
    const pairs: Array<[T, T]> = [];
    for (let i = 0; i < items.length; i += 2) {
        pairs.push([items[i], items[i + 1]]);
    }
    return pairs;
}

export async function generateInitialBracket(options: {
    tournamentId: string;
    teamIds: mongoose.Types.ObjectId[];
    questionIds: mongoose.Types.ObjectId[];
    seed?: number;
}) {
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
        tournament: new mongoose.Types.ObjectId(tournamentId),
        round: 1,
        teamA,
        teamB,
        question: questionIds[index % questionIds.length],
        status: "pending" as const
    }));

    const created = await Match.insertMany(matches);
    await Tournament.findByIdAndUpdate(tournamentId, { status: "in_progress" });

    return created;
}

export async function advanceTournamentRound(options: {
    tournamentId: string;
    questionIds: mongoose.Types.ObjectId[];
}) {
    const { tournamentId, questionIds } = options;

    const latestMatch = await Match.findOne({ tournament: tournamentId }).sort({ round: -1 });
    if (!latestMatch) {
        throw new Error("No matches found for this tournament");
    }

    const latestRound = latestMatch.round;
    const completedMatches = await Match.find({
        tournament: tournamentId,
        round: latestRound,
        status: "completed"
    });

    if (completedMatches.length === 0) {
        throw new Error("No completed matches in the latest round");
    }

    const winners = completedMatches
        .map((match) => match.winner)
        .filter((winner): winner is mongoose.Types.ObjectId => Boolean(winner));

    if (winners.length < 2) {
        await Tournament.findByIdAndUpdate(tournamentId, { status: "completed" });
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
        tournament: new mongoose.Types.ObjectId(tournamentId),
        round: latestRound + 1,
        teamA,
        teamB,
        question: questionIds[index % questionIds.length],
        status: "pending" as const
    }));

    return Match.insertMany(matches);
}

export async function generateBracket(
    tournamentId: mongoose.Types.ObjectId,
    teamIds: mongoose.Types.ObjectId[],
    questionId: mongoose.Types.ObjectId
) {
    return generateInitialBracket({
        tournamentId: tournamentId.toString(),
        teamIds,
        questionIds: [questionId]
    });
}
