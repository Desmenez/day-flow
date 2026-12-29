import { createContext } from 'react';

/** The cover, or a task's place in the document. */
export type PhotoPlace = 'cover' | number;

/** Asks the user for a picture. */
export type AskForPhoto = (place: PhotoPlace, hasPhoto: boolean) => void;

/** Put around a MarkdownView, it gives every task on a card a tile to add a picture. */
export const PhotoEditContext = createContext<AskForPhoto | null>(null);
