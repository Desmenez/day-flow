/** What the user has typed so far. The keyboard only has numbers, so the colon is added. */
export type TypedTime = {
  /** For example "21:3". */
  text: string;
  /** For example "21:37". Empty while it isn't a time. */
  time?: string;
  /** Nothing more can be typed, and it isn't a time. */
  isWrong: boolean;
};

/** Reads "2137" and "21:37" as 21:37, "930" as 09:30 and "9" as 09:00. */
export function readTypedTime(typed: string): TypedTime {
  const digits = typed.replace(/\D/g, '').slice(0, 4);
  const hourLength = digits.length > 2 ? digits.length - 2 : digits.length;
  const [hour, minute] = [digits.slice(0, hourLength), digits.slice(hourLength)];
  const isTime = digits !== '' && Number(hour) < 24 && Number(minute) < 60;
  return {
    text: minute ? `${hour}:${minute}` : hour,
    time: isTime ? `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}` : undefined,
    isWrong: digits.length === 4 && !isTime,
  };
}
