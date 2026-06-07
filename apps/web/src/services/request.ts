export async function readApiErrorMessage(response: Response) {
    const raw = await response.text();

    if (!raw) {
        return "Request failed";
    }

    try {
        const parsed = JSON.parse(raw) as { message?: string; details?: string };
        return parsed.message || parsed.details || raw;
    } catch {
        return raw;
    }
}