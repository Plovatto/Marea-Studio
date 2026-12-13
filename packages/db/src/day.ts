export const utcDay = (now: number) => new Date(now).toISOString().slice(0, 10);

export const startOfUtcDay = (now: number) => Date.parse(utcDay(now));
