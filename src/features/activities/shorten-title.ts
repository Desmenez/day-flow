const MAX_TITLE_LENGTH = 80;

/** For a title the user didn't write as one, such as the first line of a text. */
export const shortenTitle = (title: string): string =>
  title.length > MAX_TITLE_LENGTH ? `${title.slice(0, MAX_TITLE_LENGTH).trimEnd()}…` : title;
