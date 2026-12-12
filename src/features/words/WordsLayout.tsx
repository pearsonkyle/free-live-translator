import type { JSX } from 'react';
import { Outlet } from 'react-router';
import '../../design/words.css';
import { VoiceProvider } from './voice';
import { WordsProvider } from './WordsProvider';

/**
 * Around the learning pages: one voice and one word sheet, kept while moving
 * between them so that a loaded voice stays loaded.
 */
export default function WordsLayout(): JSX.Element {
  return (
    <VoiceProvider>
      <WordsProvider>
        <Outlet />
      </WordsProvider>
    </VoiceProvider>
  );
}
