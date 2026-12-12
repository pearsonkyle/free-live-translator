import { useEffect, useState } from 'react';
import { ContentMissingError, contentStore, type ContentStore } from '../../content/store';
import type { CharTable } from '../../engines/chars/chars';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import type { ShapeIndex } from '../../engines/shapes/lookalikes';
import type { Pictures } from '../../content/store';

export type Loaded<T> =
  | { status: 'loading' }
  | { status: 'ready'; value: T }
  | { status: 'missing' }
  | { status: 'error'; message: string };

/** Loads from the content store, again whenever a pack is added or removed. */
export function useContent<T>(load: (store: ContentStore) => Promise<T>, key: string): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ status: 'loading' });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const store = contentStore();
    return store.subscribe(() => {
      setVersion((now) => now + 1);
    });
  }, []);
  useEffect(() => {
    let live = true;
    load(contentStore()).then(
      (value) => {
        if (live) {
          setState({ status: 'ready', value });
        }
      },
      (error: unknown) => {
        if (live) {
          setState(
            error instanceof ContentMissingError
              ? { status: 'missing' }
              : {
                  status: 'error',
                  message: error instanceof Error ? error.message : String(error),
                },
          );
        }
      },
    );
    return () => {
      live = false;
    };
    // `load` is identified by `key`; callers pass inline functions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);
  return state;
}

export function useDictionary(): Loaded<Dictionary> {
  return useContent((store) => store.dictionary(), 'dictionary');
}

export function useChars(): Loaded<CharTable> {
  return useContent((store) => store.chars(), 'chars');
}

export function usePictures(): Loaded<Pictures> {
  return useContent((store) => store.pictures(), 'pictures');
}

/** Look-alikes and search by drawing; null in builds without them. */
export function useShapes(): Loaded<ShapeIndex | null> {
  return useContent((store) => store.shapes(), 'shapes');
}

export function valueOf<T>(loaded: Loaded<T>): T | null {
  return loaded.status === 'ready' ? loaded.value : null;
}
