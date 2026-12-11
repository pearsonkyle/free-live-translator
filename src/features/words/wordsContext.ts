import { createContext, use } from 'react';
import type { WordRequest } from './WordDetails';

export interface WordsApi {
  /** Shows the word sheet. */
  open: (request: WordRequest) => void;
  /** Shows one character enlarged, with its stroke order. */
  enlarge: (char: string) => void;
}

const NONE: WordsApi = { open: () => undefined, enlarge: () => undefined };

export const WordsContext = createContext<WordsApi>(NONE);

export function useWords(): WordsApi {
  return use(WordsContext);
}
