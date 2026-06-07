import type { Request, Response } from "express";
import { User } from "../models/User";
import { Submission } from "../models/Submission";
import { Result } from "../models/Result";
import { Team } from "../models/Team";

export async function getLeaderboard(_req: Request, res: Response) {
    // Get all non-banned users with stats
    const users = await User.find({ isBanned: false })
        .select("username rank wins losses")
        .sort({ wins: -1, losses: 1 })
        .lean();

    // Get submission counts per user (via team membership)
    const userIds = users.map((u) => u._id);
    const teams = await Team.find({ members: { $in: userIds } })
        .select("_id members")
        .lean();

    // Map userId -> teamIds
    const userTeamMap = new Map<string, string[]>();
    for (const team of teams) {
        for (const member of team.members) {
            const memberId = member.toString();
            const existing = userTeamMap.get(memberId) || [];
            existing.push(team._id.toString());
            userTeamMap.set(memberId, existing);
        }
    }

    // Get all team IDs
    const allTeamIds = teams.map((t) => t._id);

    // Aggregate submission counts per team
    const submissionCounts = await Submission.aggregate([
        { $match: { team: { $in: allTeamIds } } },
        { $group: { _id: "$team", count: { $sum: 1 }, lastSubmission: { $max: "$createdAt" } } }
    ]);

    const teamSubmissionMap = new Map<string, { count: number; lastSubmission: Date }>();
    for (const s of submissionCounts) {
        teamSubmissionMap.set(s._id.toString(), { count: s.count, lastSubmission: s.lastSubmission });
    }

    // Aggregate scores per team from results
    const scoreDocs = await Result.aggregate([
        { $unwind: "$scores" },
        { $group: { _id: "$scores.team", totalScore: { $sum: "$scores.score" }, matchesScored: { $sum: 1 } } }
    ]);

    const teamScoreMap = new Map<string, { totalScore: number; matchesScored: number }>();
    for (const s of scoreDocs) {
        teamScoreMap.set(s._id.toString(), { totalScore: s.totalScore, matchesScored: s.matchesScored });
    }

    // Build leaderboard entries
    const leaderboard = users.map((user) => {
        const userId = user._id.toString();
        const teamIds = userTeamMap.get(userId) || [];

        let submissions = 0;
        let lastSubmission: Date | null = null;
        let totalScore = 0;
        let problemsSolved = 0;

        for (const tid of teamIds) {
            const sub = teamSubmissionMap.get(tid);
            if (sub) {
                submissions += sub.count;
                if (!lastSubmission || sub.lastSubmission > lastSubmission) {
                    lastSubmission = sub.lastSubmission;
                }
            }
            const score = teamScoreMap.get(tid);
            if (score) {
                totalScore += score.totalScore;
                problemsSolved += score.matchesScored;
            }
        }

        return {
            _id: userId,
            username: user.username,
            rank: user.rank,
            wins: user.wins,
            losses: user.losses,
            totalScore,
            problemsSolved,
            submissions,
            lastSubmission
        };
    });

    // Sort by totalScore desc, then wins desc, then losses asc
    leaderboard.sort((a, b) => {
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return a.losses - b.losses;
    });

    // Add rank position
    const ranked = leaderboard.map((entry, index) => ({
        position: index + 1,
        ...entry
    }));

    return res.json(ranked);
}
