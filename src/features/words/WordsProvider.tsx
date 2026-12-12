import { useCallback, useMemo, useState, type JSX, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { CharSummary } from './CharSummary';
import { useWordsMessages } from './messages';
import { Sheet } from './Sheet';
import { WordDetails, type WordRequest } from './WordDetails';
import { WordsContext, type WordsApi } from './wordsContext';

/**
 * Opens the word sheet and the enlarged-character overlay for any page inside
 * it. Both close when the page changes.
 */
export function WordsProvider({ children }: { children: ReactNode }): JSX.Element {
  const t = useWordsMessages();
  const { pathname } = useLocation();
  const [request, setRequest] = useState<WordRequest | null>(null);
  const [enlarged, setEnlarged] = useState<string | null>(null);
  const [page, setPage] = useState(pathname);
  if (page !== pathname) {
    // A link in a sheet was followed: close both.
    setPage(pathname);
    setRequest(null);
    setEnlarged(null);
  }

  const open = useCallback((next: WordRequest) => {
    setEnlarged(null);
    setRequest(next);
  }, []);
  const enlarge = useCallback((char: string) => {
    setEnlarged(char);
  }, []);
  const api = useMemo<WordsApi>(() => ({ open, enlarge }), [open, enlarge]);
  const sheet = request;

  return (
    <WordsContext value={api}>
      {children}
      {sheet && (
        <Sheet
          title={t.word}
          closeLabel={t.close}
          className="word-sheet"
          onClose={() => {
            setRequest(null);
          }}
        >
          <WordDetails
            request={sheet}
            showEntryLink
            onWord={(word) => {
              setRequest({ ...sheet, word });
            }}
            onEnlarge={enlarge}
          />
        </Sheet>
      )}
      {enlarged !== null && (
        <Sheet
          title={t.char.title}
          closeLabel={t.close}
          className="enlarge-sheet"
          onClose={() => {
            setEnlarged(null);
          }}
        >
          <CharSummary char={enlarged} onEnlarge={enlarge} />
        </Sheet>
      )}
    </WordsContext>
  );
}
