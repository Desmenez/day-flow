import type {
  Activity,
  ActivityRepository,
  OwnContent,
} from '@/db/repositories/activity-repository';
import { occurrenceId, readOccurrenceId } from '@/db/repositories/occurrences';
import { OWN_REVISION } from '@/db/schema';
import { listTasks } from '@/features/markdown/list-tasks';
import { parseMarkdown } from '@/features/markdown/parse-markdown';
import { dateOf, shiftDate } from '@/utils/wall-time';

import { writtenTicks } from './match-ticks';
import { isEventChoice, planMoments, planOf, type PlanChoice, type PlanTarget } from './plan';
import { unticked } from './reuse';

/** Changes to an activity that the user made on a form. Without React or the app's database. */

const readTasks = (markdown: string) => listTasks(parseMarkdown(markdown));

/**
 * Changes the time, reminder, pattern and kind of an activity, one date of a repeat, or a repeat
 * from this date on. Returns the ID of what it now is.
 */
export function changeTimeIn(
  repository: ActivityRepository,
  id: string,
  target: PlanTarget,
  choice: PlanChoice,
  now = new Date(),
): string {
  const { plan, reminder, repeat, isAlarm } = choice;
  const isEvent = isEventChoice(choice);
  if (target === 'activity' && repeat) {
    return repository.startRepeating(id, plan, reminder, repeat, isEvent, isAlarm);
  }
  if (target !== 'repeat') {
    repository.changePlan(id, plan, reminder, isEvent, isAlarm);
    return id;
  }
  if (!repeat) {
    repository.stopRepeating(id, plan, reminder, isEvent, isAlarm);
    return id;
  }
  const key = readOccurrenceId(id);
  if (!key) throw new Error('This activity does not repeat');
  const first = dateOf(plan.start);
  const activity = repository.get(id);
  const saved = activity && planOf(activity);
  // One that has begun stays when the new time is over for that day. It would be gone otherwise.
  const staysBehind = first > key.date && saved && planMoments(saved).start <= now;
  const from = staysBehind ? shiftDate(key.date, 1) : key.date;
  repository.changeSeriesPlan(key.seriesId, from, plan, reminder, repeat, isEvent, isAlarm);
  return occurrenceId(key.seriesId, first);
}

/** What the user changed. The other one is left out, and stays as it is. */
export type OwnChanges = {
  content?: OwnContent;
  choice?: PlanChoice;
  /** The text is for the dates of the repeat from here on too, with nothing ticked. */
  alsoFrom?: string;
};

/**
 * Changes an activity that the user wrote. The new text says which steps are ticked. Use it in a
 * transaction if both the text and the time change. Returns the ID of what it now is.
 */
export function changeOwnIn(
  repository: ActivityRepository,
  activity: Activity,
  target: PlanTarget,
  { content, choice, alsoFrom }: OwnChanges,
): string {
  const { id, seriesId, occurrenceDate } = activity;
  // The text first, because a new pattern can begin on a later date.
  if (content && target === 'repeat' && seriesId && occurrenceDate) {
    repository.changeOwnSeries(seriesId, occurrenceDate, content);
  } else if (content) {
    const items = writtenTicks({
      oldTasks: readTasks(activity.markdown),
      oldItems: repository.listItems(id),
      newTasks: readTasks(content.markdown),
      now: new Date(),
    });
    repository.changeOwn(id, content, items);
    if (seriesId && alsoFrom) {
      const markdown = unticked({ templateRevision: OWN_REVISION, markdown: content.markdown });
      repository.changeOwnSeries(seriesId, alsoFrom, { ...content, markdown });
    }
  }
  return choice ? changeTimeIn(repository, id, target, choice) : id;
}
