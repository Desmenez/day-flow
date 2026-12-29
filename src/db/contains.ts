import { sql, type SQL } from 'drizzle-orm';
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core';

const patternOf = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

/** Matches the text anywhere. Suits Thai, which has no spaces between words. */
export function contains(column: SQLiteColumn, text: string): SQL {
  return sql`${column} LIKE ${patternOf(text)} ESCAPE '\\'`;
}

/**
 * The same for the text of a plan, but not within the code of its first mini app: a word such as
 * "start" is in nearly every one. Its title counts. See `mini-app.ts` for how one is written.
 */
export function containsInPlan(column: SQLiteColumn, text: string): SQL {
  const line = sql`char(10)`;
  const start = sql`instr(${column}, '\`\`\`html mini app:')`;
  const rest = sql`substr(${column}, ${start} + 3)`;
  // Without an end, "substr" from 0 gives everything, so nothing is missed.
  const words = sql`CASE WHEN ${start} = 0 THEN ${column} ELSE
    substr(${column}, 1, ${start} - 1) || substr(${rest}, 1, instr(${rest}, ${line}))
    || substr(${rest}, instr(${rest}, ${line} || '\`\`\`')) END`;
  return sql`(${words}) LIKE ${patternOf(text)} ESCAPE '\\'`;
}
