import { useSyncExternalStore } from 'react';

import type { CalendarView } from './calendar';

type Position = {
  view: CalendarView;
  /** Empty means today, so an open calendar moves on at midnight. */
  date?: string;
};

/** What the calendar shows until the app closes. Here, so that other screens can change it. */
let position: Position = { view: 'day' };
const subscribers = new Set<() => void>();

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => void subscribers.delete(notify);
}

export function setCalendarPosition(next: Position): void {
  position = next;
  subscribers.forEach((notify) => notify());
}

/** Moves the calendar to a date, and keeps its view. */
export const showInCalendar = (date: string): void => setCalendarPosition({ ...position, date });

export const getCalendarPosition = (): Position => position;

export const useCalendarPosition = (): Position =>
  useSyncExternalStore(subscribe, getCalendarPosition);
