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

const SYSTEM_PROMPT = `You are an expert competitive programming judge. Compare the two code submissions. Evaluate correctness, time complexity, space complexity, optimization, readability, clean code practices, and edge case handling.

Return ONLY valid JSON matching this exact schema:
{
  "winner": "teamA" | "teamB" | "tie",
  "explanation": "string with detailed reasoning",
  "scores": { "teamA": number (0-100), "teamB": number (0-100) },
  "comparison": {
    "correctness": "brief analysis",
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
        scores: { teamA: 50, teamB: 50 },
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

export async function runAiJudge(
    teamACode: string,
    teamBCode: string,
    language: string
): Promise<AiJudgeResult> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.GROQ_TIMEOUT_MS);

    try {
        const body = {
            model: env.GROQ_MODEL,
            messages: [
                { role: "system", content: SYSTEM_PROMPT },
                {
                    role: "user",
                    content: JSON.stringify({
                        language,
                        teamA: teamACode.slice(0, 5000),  // Limit input size
                        teamB: teamBCode.slice(0, 5000)
                    })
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

            // Ensure winner is valid
            if (!["teamA", "teamB", "tie"].includes(result.winner)) {
                result.winner = "tie";
            }

            // Ensure scores are numbers in range
            result.scores.teamA = Math.max(0, Math.min(100, Number(result.scores.teamA) || 50));
            result.scores.teamB = Math.max(0, Math.min(100, Number(result.scores.teamB) || 50));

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
