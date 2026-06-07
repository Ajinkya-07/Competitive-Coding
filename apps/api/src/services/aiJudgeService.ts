import { env } from "../config/env";
import { logger } from "../config/logger";

export interface AiJudgeResult {
    winner: "teamA" | "teamB" | "tie";
    explanation: string;
    scores: { teamA: number; teamB: number };
    comparison: {
        correctness: string;
        timeComplexity: string;
        spaceComplexity: string;
        readability: string;
        optimization: string;
        edgeCases: string;
    };
}

const SYSTEM_PROMPT = `You are an expert competitive programming judge. You must evaluate two code submissions against a given PROBLEM STATEMENT and its EXPECTED TEST CASES.

CRITICAL SCORING RULES:
1. CORRECTNESS IS MANDATORY. If a solution does NOT correctly solve the problem (wrong logic, wrong output, doesn't handle the requirements), its score MUST be 0. Code quality alone does NOT earn points.
2. A solution that produces incorrect output for the given test cases MUST receive score 0.
3. Only solutions that correctly solve the problem should receive scores > 0.
4. For correct solutions, then evaluate: time complexity, space complexity, optimization, readability, edge cases.
5. If BOTH solutions are incorrect, BOTH scores must be 0 and winner must be "tie".
6. If scores are EQUAL, winner MUST be "tie". Do NOT randomly pick a winner.
7. The winner is the team with the HIGHER score. If teamA > teamB → "teamA". If teamB > teamA → "teamB". If equal → "tie".

Return ONLY valid JSON matching this exact schema:
{
  "winner": "teamA" | "teamB" | "tie",
  "explanation": "string with detailed reasoning about correctness first, then quality",
  "scores": { "teamA": number (0-100), "teamB": number (0-100) },
  "comparison": {
    "correctness": "Does each solution correctly solve the problem? Explain.",
    "timeComplexity": "brief analysis",
    "spaceComplexity": "brief analysis",
    "readability": "brief analysis",
    "optimization": "brief analysis",
    "edgeCases": "brief analysis"
  }
}

Do not include markdown, code blocks, or any text outside the JSON object.`;

/** Fallback result when AI judge is unavailable */
function createFallbackResult(reason: string): AiJudgeResult {
    logger.warn("Using AI judge fallback", { reason });
    return {
        winner: "tie",
        explanation: `AI judge was unable to evaluate: ${reason}. Result is a tie by default.`,
        scores: { teamA: 0, teamB: 0 },
        comparison: {
            correctness: "Unable to evaluate",
            timeComplexity: "Unable to evaluate",
            spaceComplexity: "Unable to evaluate",
            readability: "Unable to evaluate",
            optimization: "Unable to evaluate",
            edgeCases: "Unable to evaluate"
        }
    };
}

/**
 * Strip markdown code fences from AI response if present.
 * Some models wrap JSON in ```json ... ``` blocks.
 */
function extractJson(content: string): string {
    const trimmed = content.trim();
    // Remove ```json ... ``` or ``` ... ```
    const fenceMatch = trimmed.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/);
    return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

export interface ProblemContext {
    title: string;
    description: string;
    testCases: Array<{ input: string; output: string }>;
}

export async function runAiJudge(
    teamACode: string,
    teamBCode: string,
    language: string,
    problem?: ProblemContext | null
): Promise<AiJudgeResult> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.GROQ_TIMEOUT_MS);

    try {
        const userContent: Record<string, unknown> = {
            language,
            teamA: teamACode.slice(0, 5000),
            teamB: teamBCode.slice(0, 5000)
        };

        // Include problem statement and test cases for correctness evaluation
        if (problem) {
            userContent.problemTitle = problem.title;
            userContent.problemDescription = problem.description.slice(0, 3000);
            userContent.testCases = problem.testCases.slice(0, 10);
        }

        const body = {
            model: env.GROQ_MODEL,
            messages: [
                { role: "system", content: SYSTEM_PROMPT },
                {
                    role: "user",
                    content: JSON.stringify(userContent)
                }
            ],
            temperature: 0.2,
            max_tokens: 2000
        };

        logger.debug("Sending request to Groq AI", { model: env.GROQ_MODEL, language });

        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${env.GROQ_API_KEY}`
            },
            body: JSON.stringify(body),
            signal: controller.signal
        });

        if (!response.ok) {
            const errorText = await response.text().catch(() => "Unknown error");
            logger.error("Groq API error", {
                status: response.status,
                statusText: response.statusText,
                body: errorText.slice(0, 500)
            });

            if (response.status === 429) {
                return createFallbackResult("Rate limited by AI service");
            }
            if (response.status >= 500) {
                return createFallbackResult("AI service is temporarily unavailable");
            }

            return createFallbackResult(`AI request failed with status ${response.status}`);
        }

        const data = (await response.json()) as {
            choices: Array<{ message: { content: string } }>;
        };

        const content = data.choices?.[0]?.message?.content;
        if (!content) {
            return createFallbackResult("AI returned empty response");
        }

        const jsonStr = extractJson(content);

        try {
            const result = JSON.parse(jsonStr) as AiJudgeResult;

            // Validate essential fields
            if (!result.winner || !result.scores || !result.explanation) {
                return createFallbackResult("AI returned incomplete result structure");
            }

            // Ensure scores are numbers in range
            result.scores.teamA = Math.max(0, Math.min(100, Number(result.scores.teamA) || 0));
            result.scores.teamB = Math.max(0, Math.min(100, Number(result.scores.teamB) || 0));

            // ENFORCE: winner must match scores — don't trust AI blindly
            if (result.scores.teamA > result.scores.teamB) {
                result.winner = "teamA";
            } else if (result.scores.teamB > result.scores.teamA) {
                result.winner = "teamB";
            } else {
                result.winner = "tie";
            }

            logger.info("AI judge evaluation complete", {
                winner: result.winner,
                scoreA: result.scores.teamA,
                scoreB: result.scores.teamB
            });

            return result;
        } catch {
            logger.error("Failed to parse AI response as JSON", {
                content: jsonStr.slice(0, 300)
            });
            return createFallbackResult("AI response was not valid JSON");
        }
    } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
            return createFallbackResult("AI request timed out");
        }
        const message = error instanceof Error ? error.message : String(error);
        logger.error("AI judge unexpected error", { error: message });
        return createFallbackResult(message);
    } finally {
        clearTimeout(timeout);
    }
}
