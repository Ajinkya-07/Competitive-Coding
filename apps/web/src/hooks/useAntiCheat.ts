"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const WARNING_THRESHOLD = 3;
const AUTO_SUBMIT_THRESHOLD = 5;
const SESSION_CODE_KEY = "codearena_session_code";
const SESSION_LANG_KEY = "codearena_session_lang";
const SESSION_MATCH_KEY = "codearena_session_match";
const BROADCAST_CHANNEL_NAME = "codearena_match_tab";

export type ViolationType =
    | "tab_switch"
    | "window_blur"
    | "fullscreen_exit"
    | "copy_attempt"
    | "paste_external"
    | "right_click"
    | "multi_tab"
    | "auto_submit";

interface AntiCheatOptions {
    matchId: string;
    teamId: string | null;
    token: string;
    isLive: boolean;
    onAutoSubmit: () => void;
    editorRef: React.RefObject<HTMLDivElement | null>;
}

interface AntiCheatState {
    violations: number;
    warnings: string[];
    showWarningBanner: boolean;
    isFullscreen: boolean;
}

const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

async function reportViolation(
    matchId: string,
    teamId: string,
    type: ViolationType,
    token: string,
    details?: string
) {
    try {
        const res = await fetch(`${baseUrl}/api/anticheat/matches/${matchId}/violations`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ matchId, teamId, type, details })
        });
        if (res.ok) {
            return (await res.json()) as { totalViolations: number };
        }
    } catch {
        // Fire-and-forget — don't block UX
    }
    return null;
}

export function useAntiCheat({
    matchId,
    teamId,
    token,
    isLive,
    onAutoSubmit,
    editorRef
}: AntiCheatOptions) {
    const [state, setState] = useState<AntiCheatState>({
        violations: 0,
        warnings: [],
        showWarningBanner: false,
        isFullscreen: false
    });

    const violationCountRef = useRef(0);
    const autoSubmittedRef = useRef(false);
    const broadcastRef = useRef<BroadcastChannel | null>(null);
    // Track whether paste originated from within the editor
    const internalCopyRef = useRef(false);

    const addWarning = useCallback((message: string) => {
        setState((prev) => {
            const newViolations = prev.violations + 1;
            violationCountRef.current = newViolations;
            return {
                ...prev,
                violations: newViolations,
                warnings: [...prev.warnings.slice(-9), message],
                showWarningBanner: newViolations >= WARNING_THRESHOLD
            };
        });
    }, []);

    const handleViolation = useCallback(
        async (type: ViolationType, message: string) => {
            if (!teamId || !token || !isLive) return;

            addWarning(message);

            const result = await reportViolation(matchId, teamId, type, token, message);
            if (result) {
                violationCountRef.current = result.totalViolations;
                setState((prev) => ({
                    ...prev,
                    violations: result.totalViolations,
                    showWarningBanner: result.totalViolations >= WARNING_THRESHOLD
                }));
            }

            // Auto-submit check
            if (
                violationCountRef.current >= AUTO_SUBMIT_THRESHOLD &&
                !autoSubmittedRef.current
            ) {
                autoSubmittedRef.current = true;
                await reportViolation(matchId, teamId, "auto_submit", token, "Threshold reached — auto-submitting");
                onAutoSubmit();
            }
        },
        [matchId, teamId, token, isLive, addWarning, onAutoSubmit]
    );

    // ---------- Tab Switch Detection ----------
    useEffect(() => {
        if (!isLive) return;

        const handler = () => {
            if (document.hidden) {
                handleViolation("tab_switch", "Tab switch detected");
            }
        };

        document.addEventListener("visibilitychange", handler);
        return () => document.removeEventListener("visibilitychange", handler);
    }, [isLive, handleViolation]);

    // ---------- Window Blur/Focus Detection ----------
    useEffect(() => {
        if (!isLive) return;

        const handler = () => {
            handleViolation("window_blur", "Window lost focus");
        };

        window.addEventListener("blur", handler);
        return () => window.removeEventListener("blur", handler);
    }, [isLive, handleViolation]);

    // ---------- Fullscreen Enforcement ----------
    const requestFullscreen = useCallback(() => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {
                // Browser may block if not triggered by user gesture
            });
        }
    }, []);

    useEffect(() => {
        if (!isLive) return;

        const handler = () => {
            const isFs = !!document.fullscreenElement;
            setState((prev) => ({ ...prev, isFullscreen: isFs }));

            if (!isFs) {
                handleViolation("fullscreen_exit", "Exited fullscreen during match");
            }
        };

        document.addEventListener("fullscreenchange", handler);
        return () => document.removeEventListener("fullscreenchange", handler);
    }, [isLive, handleViolation]);

    // ---------- Copy Prevention in Editor Area ----------
    useEffect(() => {
        if (!isLive) return;
        const el = editorRef.current;
        if (!el) return;

        const handleCopy = (e: Event) => {
            // Allow copy within editor (for internal cut/paste), but log it
            internalCopyRef.current = true;
            // Clear the internal flag after a short delay
            setTimeout(() => {
                internalCopyRef.current = false;
            }, 2000);

            handleViolation("copy_attempt", "Copy attempted in editor");
            e.preventDefault();
        };

        el.addEventListener("copy", handleCopy);
        return () => el.removeEventListener("copy", handleCopy);
    }, [isLive, handleViolation, editorRef]);

    // ---------- Paste Restriction (external sources only) ----------
    useEffect(() => {
        if (!isLive) return;
        const el = editorRef.current;
        if (!el) return;

        const handlePaste = (e: Event) => {
            // If the user recently copied from within the editor, allow paste
            if (internalCopyRef.current) {
                return; // Allow internal paste
            }

            // External paste — block it
            handleViolation("paste_external", "External paste blocked in editor");
            e.preventDefault();
        };

        el.addEventListener("paste", handlePaste);
        return () => el.removeEventListener("paste", handlePaste);
    }, [isLive, handleViolation, editorRef]);

    // ---------- Right-Click Disable ----------
    useEffect(() => {
        if (!isLive) return;
        const el = editorRef.current;
        if (!el) return;

        const handler = (e: Event) => {
            e.preventDefault();
            handleViolation("right_click", "Right-click blocked in editor");
        };

        el.addEventListener("contextmenu", handler);
        return () => el.removeEventListener("contextmenu", handler);
    }, [isLive, handleViolation, editorRef]);

    // ---------- Multiple Tab Detection ----------
    useEffect(() => {
        if (!isLive || typeof BroadcastChannel === "undefined") return;

        const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        broadcastRef.current = channel;

        // Announce this tab
        channel.postMessage({ type: "tab_open", matchId });

        channel.onmessage = (event) => {
            if (event.data?.type === "tab_open" && event.data?.matchId === matchId) {
                handleViolation("multi_tab", "Multiple tabs detected for same match");
            }
        };

        return () => {
            channel.close();
            broadcastRef.current = null;
        };
    }, [isLive, matchId, handleViolation]);

    // ---------- Session Persistence ----------
    const saveSession = useCallback(
        (code: string, language: string) => {
            if (typeof window === "undefined") return;
            try {
                sessionStorage.setItem(SESSION_CODE_KEY, code);
                sessionStorage.setItem(SESSION_LANG_KEY, language);
                sessionStorage.setItem(SESSION_MATCH_KEY, matchId);
            } catch {
                // sessionStorage may be full or unavailable
            }
        },
        [matchId]
    );

    const restoreSession = useCallback((): { code: string; language: string } | null => {
        if (typeof window === "undefined") return null;
        try {
            const savedMatch = sessionStorage.getItem(SESSION_MATCH_KEY);
            if (savedMatch !== matchId) return null;

            const code = sessionStorage.getItem(SESSION_CODE_KEY);
            const language = sessionStorage.getItem(SESSION_LANG_KEY);
            if (code && language) {
                return { code, language };
            }
        } catch {
            // Ignore
        }
        return null;
    }, [matchId]);

    const clearSession = useCallback(() => {
        if (typeof window === "undefined") return;
        try {
            sessionStorage.removeItem(SESSION_CODE_KEY);
            sessionStorage.removeItem(SESSION_LANG_KEY);
            sessionStorage.removeItem(SESSION_MATCH_KEY);
        } catch {
            // Ignore
        }
    }, []);

    const dismissWarning = useCallback(() => {
        setState((prev) => ({ ...prev, showWarningBanner: false }));
    }, []);

    return {
        violations: state.violations,
        warnings: state.warnings,
        showWarningBanner: state.showWarningBanner,
        isFullscreen: state.isFullscreen,
        requestFullscreen,
        saveSession,
        restoreSession,
        clearSession,
        dismissWarning,
        warningThreshold: WARNING_THRESHOLD,
        autoSubmitThreshold: AUTO_SUBMIT_THRESHOLD
    };
}
