import { createContext } from 'react';

/**
 * Around the text of something that is saved. Only there may online parts ask a website, so an
 * answer or file that the user is still checking sends nothing.
 */
export const OnlineContext = createContext<{ /** When it is planned. */ date?: string } | null>(
  null,
);
