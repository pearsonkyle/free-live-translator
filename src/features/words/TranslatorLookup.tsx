import { useEffect, type JSX } from 'react';
import '../../design/words.css';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { segment } from '../../engines/dictionary/segment';
import { useDictionary, valueOf } from './useContent';
import { VoiceContext, type VoiceApi } from './voiceContext';
import { useWords } from './wordsContext';
import { WordsProvider } from './WordsProvider';

export interface LookupRequest {
  /** The whole line, as shown. */
  text: string;
  /** Offset of the tapped character in the line, or null to start at its first word. */
  offset: number | null;
}

/** Opens the word under the tap once the dictionary has loaded. */
function Opener({
  request,
  dictionary,
}: {
  request: LookupRequest;
  dictionary: Dictionary | null;
}): null {
  const { open } = useWords();
  useEffect(() => {
    if (!dictionary) {
      return;
    }
    const words = segment(request.text, dictionary).filter((token) => token.han);
    const { offset } = request;
    const tapped =
      offset === null
        ? undefined
        : (words.find(
            (token) => offset >= token.start && offset < token.start + token.text.length,
          ) ?? words.find((token) => token.start >= offset));
    const word = tapped ?? words[0];
    if (word) {
      open({ word: word.text, sentence: request.text, source: 'translator' });
    }
  }, [request, dictionary, open]);
  return null;
}

/**
 * The word sheet for the translator, loaded on the first tap on a Chinese
 * line. It speaks with the translator's own voice, so no second voice is
 * loaded.
 */
export default function TranslatorLookup({
  request,
  voice,
}: {
  request: LookupRequest;
  voice: VoiceApi;
}): JSX.Element {
  const dictionary = valueOf(useDictionary());
  return (
    <VoiceContext value={voice}>
      <WordsProvider>
        <Opener request={request} dictionary={dictionary} />
      </WordsProvider>
    </VoiceContext>
  );
}
