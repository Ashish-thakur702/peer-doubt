export function formatDurationHours(hours) {
    if (!Number.isFinite(hours) || hours < 0) return 'N/A';
    if (hours < 24) {
        const rounded = Math.round(hours * 10) / 10;
        return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} h`;
    }
    const wholeHours = Math.floor(hours);
    const days = Math.floor(wholeHours / 24);
    const remainingHours = wholeHours % 24;
    return remainingHours ? `${days} d ${remainingHours} h` : `${days} d`;
}
