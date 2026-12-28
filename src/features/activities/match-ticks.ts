import type { ChecklistItem, ChecklistItemInput } from '@/db/repositories/activity-repository';
import type { Task } from '@/features/markdown/list-tasks';

type MatchTicksOptions = {
  oldTasks: Task[];
  /** The saved state of `oldTasks`. */
  oldItems: ChecklistItem[];
  newTasks: Task[];
  now: Date;
};

export type MatchedTicks = {
  /** One for each new task, in order. */
  items: ChecklistItemInput[];
  /** Ticked steps with no certain match in the new text. */
  lostTicks: number;
};

const placeOf = (task: Task) => JSON.stringify([task.sections, task.parents, task.text]);

/**
 * Carries ticks over to an edited checklist.
 *
 * A step matches one with the same text in the same place, and identical steps are
 * paired in order. A step that moved matches only if its text appears once in both
 * versions. Anything else starts as written, because showing a step as done when it
 * may not be is worse than losing a tick.
 */
export function matchTicks({ oldTasks, oldItems, newTasks, now }: MatchTicksOptions): MatchedTicks {
  const itemsByPosition = new Map(oldItems.map((item) => [item.position, item]));
  const available = new Map<string, number[]>();
  oldTasks.forEach((task, position) => {
    const place = placeOf(task);
    available.set(place, [...(available.get(place) ?? []), position]);
  });

  const matches = newTasks.map((task) => available.get(placeOf(task))?.shift());
  const used = new Set(matches);

  const oldByText = groupByText(oldTasks);
  const newByText = groupByText(newTasks);
  newTasks.forEach(({ text }, position) => {
    if (matches[position] !== undefined) return;
    const [candidate, ...others] = oldByText.get(text) ?? [];
    const isCertain = others.length === 0 && newByText.get(text)?.length === 1;
    if (candidate === undefined || !isCertain || used.has(candidate)) return;
    matches[position] = candidate;
    used.add(candidate);
  });

  return {
    items: newTasks.map((task, position) => {
      const match = matches[position];
      const item = match === undefined ? undefined : itemsByPosition.get(match);
      return item
        ? { id: item.id, checkedAt: item.checkedAt }
        : { checkedAt: task.checked ? now : null };
    }),
    lostTicks: oldItems.filter((item) => item.checkedAt && !used.has(item.position)).length,
  };
}

/**
 * The checklist of a text whose editor showed the ticks, so the new text decides what is ticked.
 * A step that was already ticked keeps its time.
 */
export function writtenTicks(options: MatchTicksOptions): ChecklistItemInput[] {
  const { newTasks, now } = options;
  return matchTicks(options).items.map((item, position) => ({
    ...item,
    checkedAt: newTasks[position]?.checked ? (item.checkedAt ?? now) : null,
  }));
}

function groupByText(tasks: Task[]): Map<string, number[]> {
  const positions = new Map<string, number[]>();
  tasks.forEach(({ text }, position) => {
    positions.set(text, [...(positions.get(text) ?? []), position]);
  });
  return positions;
}
