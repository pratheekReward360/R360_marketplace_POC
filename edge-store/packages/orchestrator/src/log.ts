export type Level = 'info' | 'warn' | 'error';
/** One event and its facts. Never put a key, a token or anything about a member in `facts`. */
export type Log = (level: Level, event: string, facts?: Record<string, unknown>) => void;

/** One JSON object per line, which log tools read as it is. */
export const jsonLog: Log = (level, event, facts) => console[level](JSON.stringify({ at: new Date().toISOString(), level, event, ...facts }));
