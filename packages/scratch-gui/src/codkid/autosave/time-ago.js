/**
 * "just now", "5 min ago", … for My saves.
 * @param {number} time - ms.
 * @param {number} now - ms.
 * @returns {{id: string, n: number}} which message (justNow, minAgo, hoursAgo, daysAgo) and the number.
 */
const timeAgo = (time, now) => {
    const minutes = Math.floor(Math.max(0, now - time) / 60000);
    if (minutes < 1) return {id: 'justNow', n: 0};
    if (minutes < 60) return {id: 'minAgo', n: minutes};
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return {id: 'hoursAgo', n: hours};
    return {id: 'daysAgo', n: Math.floor(hours / 24)};
};

export {timeAgo};
