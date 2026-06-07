export function formatRelativeDate(value: string) {
    const date = new Date(value);
    return date.toLocaleString();
}
