import type { Table } from 'mdast';

import { parseMarkdown } from '@/features/markdown/parse-markdown';
import { readNumber, readNutrition } from '@/features/markdown/plan-parts';

/** What the name of the energy can be in a nutrition table. Texts without any have no calories. */
export const ENERGY_WORDS = ['kcal', 'calor', 'energy', 'พลังงาน', 'แคลอรี'];

const KJ_PER_KCAL = 4.184;

/**
 * The lines of a text that can be a table. Reading a whole plan takes much longer, and a month
 * can have a hundred of them.
 */
function* possibleTables(markdown: string): Generator<string> {
  let lines: string[] = [];
  for (const line of [...markdown.split(/\r?\n/), '']) {
    if (line.includes('|')) lines.push(line.trim());
    else {
      if (lines.length > 2) yield lines.join('\n');
      lines = [];
    }
  }
}

const known = new Map<string, number | undefined>();
const MAX_KNOWN = 300;

/**
 * The calories of one serving, from the first nutrition table of a plan. Remembers its answers,
 * because the dates of a repeat all have the same text.
 */
export function readEnergy(markdown: string): number | undefined {
  if (known.has(markdown)) return known.get(markdown);
  if (known.size >= MAX_KNOWN) known.clear();
  const energy = findEnergy(markdown);
  known.set(markdown, energy);
  return energy;
}

function findEnergy(markdown: string): number | undefined {
  for (const text of possibleTables(markdown)) {
    const table = parseMarkdown(text).children.find((node): node is Table => node.type === 'table');
    const energy = table && readNutrition(table)?.energy;
    if (!energy) continue;
    const amount = readNumber(energy.amount);
    if (amount === undefined) continue;
    return /^(kj|กิโลจูล)/i.test(energy.unit) ? amount / KJ_PER_KCAL : amount;
  }
  return undefined;
}
