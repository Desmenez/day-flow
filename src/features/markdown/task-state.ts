import type { ListItem } from 'mdast';
import { createContext } from 'react';

export type TaskState = {
  /** Whether each checkbox is ticked, in document order. */
  checked: readonly boolean[];
  /** Called with the checkbox's place in the document. Without it, checkboxes are locked. */
  onToggle?: (position: number) => void;
  /** Unticks these. Without it, nothing offers to. */
  onClear?: (positions: readonly number[]) => void;
};

/**
 * Put this around a MarkdownView to control its checkboxes. The view reports taps
 * but doesn't know how they are saved. Without it, checkboxes show their written state.
 */
export const TaskStateContext = createContext<TaskState | null>(null);

/** Set by MarkdownView: each checkbox's place in the document. */
export const TaskPositionsContext = createContext<ReadonlyMap<ListItem, number>>(new Map());
