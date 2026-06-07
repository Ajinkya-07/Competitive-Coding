"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.executeTestCases = executeTestCases;
const env_1 = require("../config/env");
const logger_1 = require("../config/logger");
const errorHandler_1 = require("../middleware/errorHandler");
const languageMatchers = {
    javascript: [/javascript.*node/i, /node\.js/i],
    typescript: [/typescript/i],
    python: [/python \(3/i, /python 3/i],
    java: [/java \(openjdk/i, /^java/i],
    cpp: [/c\+\+/i],
    go: [/^go /i, /^go$/i]
};
let languageCache = null;
function judgeHeaders() {
    return {
        "Content-Type": "application/json",
        ...(env_1.env.JUDGE0_AUTH_TOKEN ? { "X-Auth-Token": env_1.env.JUDGE0_AUTH_TOKEN } : {})
    };
}
async function judgeFetch(path, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env_1.env.JUDGE0_TIMEOUT_MS);
    try {
        return await fetch(`${env_1.env.JUDGE0_URL.replace(/\/$/, "")}${path}`, {
            ...options,
            headers: { ...judgeHeaders(), ...(options.headers ?? {}) },
            signal: controller.signal
        });
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new errorHandler_1.AppError(`Code execution service unavailable: ${message}`, 503);
    }
    finally {
        clearTimeout(timeout);
    }
}
async function resolveLanguageId(language) {
    if (!languageCache) {
        const response = await judgeFetch("/languages");
        if (!response.ok) {
            throw new errorHandler_1.AppError("Code execution service could not list languages", 503);
        }
        languageCache = (await response.json());
    }
    const matchers = languageMatchers[language];
    if (!matchers) {
        throw new errorHandler_1.AppError(`Language '${language}' is not supported`, 400);
    }
    const match = languageCache.find((item) => matchers.some((pattern) => pattern.test(item.name)));
    if (!match) {
        throw new errorHandler_1.AppError(`Language '${language}' is unavailable on the execution service`, 503);
    }
    return match.id;
}
async function pollSubmission(token) {
    for (let attempt = 0; attempt < 20; attempt += 1) {
        const response = await judgeFetch(`/submissions/${token}?base64_encoded=false&fields=stdout,stderr,compile_output,message,time,memory,status`);
        if (!response.ok) {
            throw new errorHandler_1.AppError("Code execution service failed to return a result", 503);
        }
        const result = (await response.json());
        if ((result.status?.id ?? 0) > 2) {
            return result;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new errorHandler_1.AppError("Code execution timed out while waiting for the sandbox", 504);
}
async function executeOne(languageId, sourceCode, stdin) {
    const response = await judgeFetch("/submissions?wait=true&base64_encoded=false", {
        method: "POST",
        body: JSON.stringify({
            language_id: languageId,
            source_code: sourceCode,
            stdin,
            cpu_time_limit: 2,
            wall_time_limit: 5,
            memory_limit: 128000
        })
    });
    if (!response.ok) {
        const details = await response.text().catch(() => "");
        logger_1.logger.error("Judge submission failed", { status: response.status, details: details.slice(0, 300) });
        throw new errorHandler_1.AppError("Code execution service rejected the submission", 503);
    }
    const result = (await response.json());
    return result.token && (!result.status || result.status.id <= 2)
        ? pollSubmission(result.token)
        : result;
}
function normalizeOutput(value) {
    return value.replace(/\r\n/g, "\n").trim().replace(/[ \t]+$/gm, "");
}
async function executeTestCases(language, sourceCode, testCases) {
    if (testCases.length === 0) {
        throw new errorHandler_1.AppError("This question has no executable test cases", 400);
    }
    const languageId = await resolveLanguageId(language);
    const tests = [];
    for (const testCase of testCases.slice(0, 20)) {
        const result = await executeOne(languageId, sourceCode, testCase.input);
        const actualOutput = result.stdout ?? "";
        const error = result.compile_output ?? result.stderr ?? result.message ?? undefined;
        const status = result.status?.description ?? "Unknown";
        const passed = result.status?.id === 3 &&
            normalizeOutput(actualOutput) === normalizeOutput(testCase.output);
        tests.push({
            input: testCase.input,
            expectedOutput: testCase.output,
            actualOutput,
            passed,
            status,
            timeMs: result.time ? Math.round(Number(result.time) * 1000) : null,
            memoryKb: result.memory ?? null,
            ...(error ? { error } : {})
        });
    }
    const passed = tests.filter((test) => test.passed).length;
    const times = tests.flatMap((test) => (test.timeMs === null ? [] : [test.timeMs]));
    const memories = tests.flatMap((test) => (test.memoryKb === null ? [] : [test.memoryKb]));
    const correctness = passed / tests.length;
    const averageTimeMs = times.length
        ? Math.round(times.reduce((sum, value) => sum + value, 0) / times.length)
        : null;
    const performanceBonus = passed === tests.length && averageTimeMs !== null
        ? Math.max(0, 10 - Math.min(10, averageTimeMs / 200))
        : 0;
    return {
        passed,
        total: tests.length,
        score: Math.round((correctness * 90 + performanceBonus) * 100) / 100,
        averageTimeMs,
        peakMemoryKb: memories.length ? Math.max(...memories) : null,
        tests
    };
}
