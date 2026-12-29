import { listTasks } from './list-tasks';
import { parseMarkdown } from './parse-markdown';

/** Writes ticks into the text, in order, and changes nothing else in it. */
export function writeTicks(markdown: string, checked: readonly boolean[]): string {
  let result = '';
  let written = 0;
  listTasks(parseMarkdown(markdown)).forEach((task, position) => {
    const isChecked = checked[position] ?? task.checked;
    const start = task.node.position?.start.offset;
    if (isChecked === task.checked || start === undefined) return;
    // Nothing before the box, such as "- " or "1. ", can have a bracket.
    const box = markdown.indexOf('[', start) + 1;
    result += markdown.slice(written, box) + (isChecked ? 'x' : ' ');
    written = box + 1;
  });
  return result + markdown.slice(written);
}
