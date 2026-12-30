/** A day that the user chose before asking the AI, and the time if they chose that too. */
export type ChosenTime = {
  date: string;
  time?: string;
  end?: string;
  /** Only if it ends on another day. */
  endDate?: string;
};

/** When the user wants to do it. Empty if the AI decides, or if their own words say it. */
export type When = 'today' | 'week' | ChosenTime;

/** For example "Today, 14:00–15:00", or "1 Jan, 09:00 – 3 Jan, 18:00" for several days. */
export function describeChosen(
  { date, time, end, endDate }: ChosenTime,
  describeDay: (date: string) => string,
): string {
  if (!time) return describeDay(date);
  const start = `${describeDay(date)}, ${time}`;
  if (!end) return start;
  return endDate ? `${start} – ${describeDay(endDate)}, ${end}` : `${start}–${end}`;
}
