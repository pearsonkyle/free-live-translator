import { useCallback, useEffect, useState, type JSX } from 'react';
import { useShellMessages } from '../../app/shellMessages';
import { Section } from '../../design/controls';
import { useLocale } from '../../i18n/context';
import {
  availablePacks,
  PACK_IDS,
  type ContentManifest,
  type PackId,
} from '../../content/manifest';
import { downloadPack, packStatus, removePack, type PackStatus } from '../../content/packs';
import { ContentMissingError, contentStore } from '../../content/store';
import { formatBytes } from './library';

const CONFIRM_MS = 4000;

type Packs =
  | { state: 'loading' }
  | { state: 'missing' }
  | { state: 'ready'; manifest: ContentManifest; statuses: Record<PackId, PackStatus> };

interface Active {
  id: PackId;
  done: number;
  total: number;
  controller: AbortController;
}

function usePacks(outside: number): { packs: Packs; refresh: () => void } {
  const [packs, setPacks] = useState<Packs>({ state: 'loading' });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const run = { live: true };
    const isLive = (): boolean => run.live;
    const store = contentStore();
    void (async () => {
      try {
        const manifest = await store.manifest();
        const list = await Promise.all(
          PACK_IDS.map((id) => packStatus(manifest, id, store.environment)),
        );
        const statuses = Object.fromEntries(list.map((status) => [status.id, status])) as Record<
          PackId,
          PackStatus
        >;
        if (isLive()) {
          setPacks({ state: 'ready', manifest, statuses });
        }
      } catch (error) {
        if (isLive()) {
          setPacks({ state: error instanceof ContentMissingError ? 'missing' : 'loading' });
        }
      }
    })();
    return () => {
      run.live = false;
    };
  }, [version, outside]);
  const refresh = useCallback(() => {
    setVersion((now) => now + 1);
  }, []);
  return { packs, refresh };
}

function RemoveButton({ title, onRemove }: { title: string; onRemove: () => void }): JSX.Element {
  const t = useShellMessages().common;
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!confirming) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setConfirming(false);
    }, CONFIRM_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [confirming]);
  return (
    <button
      type="button"
      className={confirming ? 'btn danger' : 'btn ghost'}
      aria-label={confirming ? `${t.confirmRemove}: ${title}` : `${t.remove}: ${title}`}
      onClick={() => {
        if (confirming) {
          onRemove();
        } else {
          setConfirming(true);
        }
      }}
    >
      {confirming ? t.confirmRemove : t.remove}
    </button>
  );
}

/**
 * The learning downloads, each with its size, progress and a remove button.
 * Saving everything at once is the offline saver's job (SyncPanel).
 */
export function PackSection({
  version,
  onChange,
}: {
  /** Changes when something else (the offline saver) stored packs. */
  version: number;
  onChange: () => void;
}): JSX.Element {
  const t = useShellMessages();
  const o = t.offline;
  const locale = useLocale();
  const { packs, refresh } = usePacks(version);
  const [active, setActive] = useState<Active | null>(null);
  const [error, setError] = useState('');
  const bytes = (value: number): string => formatBytes(value, locale);

  if (packs.state !== 'ready') {
    return (
      <Section title={o.packs}>
        <p className="muted">{packs.state === 'missing' ? o.packsMissing : t.common.checking}</p>
      </Section>
    );
  }
  const { manifest, statuses } = packs;
  const store = contentStore();
  const remaining = (id: PackId): number => statuses[id].size - statuses[id].stored;
  const offered = availablePacks(manifest);

  const finished = (): void => {
    store.packsChanged();
    refresh();
    onChange();
  };

  const download = async (ids: readonly PackId[]): Promise<void> => {
    setError('');
    const manager = typeof navigator === 'undefined' ? undefined : navigator.storage;
    if (typeof manager?.persist === 'function') {
      void manager.persist().catch(() => false);
    }
    const controller = new AbortController();
    try {
      for (const id of ids) {
        setActive({ id, done: 0, total: remaining(id), controller });
        await downloadPack(manifest, id, {
          ...store.environment,
          signal: controller.signal,
          onProgress: (delta) => {
            setActive((now) => (now?.id === id ? { ...now, done: now.done + delta } : now));
          },
        });
      }
    } catch (reason) {
      if (!controller.signal.aborted) {
        setError(o.downloadFailed(reason instanceof Error ? reason.message : String(reason)));
      }
    } finally {
      setActive(null);
      finished();
    }
  };

  const names: Record<PackId, [string, string]> = {
    dictionary: [
      o.dictionaryPack,
      o.dictionaryPackDetail(
        manifest.packs.dictionary.words
          .reduce((sum, file) => sum + file.count, 0)
          .toLocaleString(locale),
      ),
    ],
    strokes: [o.strokesPack, o.strokesPackDetail],
    lookalikes: [o.lookalikesPack, o.lookalikesPackDetail],
    sounds: [
      o.soundsPack,
      o.soundsPackDetail((manifest.packs.sounds?.clips ?? 0).toLocaleString(locale)),
    ],
  };

  return (
    <Section title={o.packs} className="flush">
      <p className="muted small">{o.packsDetail}</p>
      <ul className="link-list">
        {offered.map((id) => {
          const status = statuses[id];
          const [title, detail] = names[id];
          const running = active?.id === id ? active : null;
          return (
            <li key={id} className="library-row">
              <span className="stack tight pack-text">
                <span className="field-label">{title}</span>
                <span className="muted small">{detail}</span>
                {running ? (
                  <span className="stack tight">
                    <span className="small" aria-live="polite">
                      {o.downloading(bytes(running.done), bytes(running.total))}
                    </span>
                    <span className="meter learning">
                      <span
                        style={{
                          width: `${String(Math.min(100, (running.done / Math.max(1, running.total)) * 100))}%`,
                        }}
                      />
                    </span>
                  </span>
                ) : (
                  <span className="row tight">
                    <span className={status.ready ? 'chip mastered' : 'chip'}>
                      {status.ready ? o.ready : o.notDownloaded}
                    </span>
                    <span className="muted small">
                      {status.stored > 0 && !status.ready
                        ? o.partial(bytes(status.stored), bytes(status.size))
                        : bytes(status.size)}
                    </span>
                  </span>
                )}
              </span>
              {running ? (
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => {
                    running.controller.abort();
                  }}
                >
                  {t.common.cancel}
                </button>
              ) : status.ready ? (
                <RemoveButton
                  title={title}
                  onRemove={() => {
                    void removePack(manifest, id, store.environment).then(finished);
                  }}
                />
              ) : (
                <button
                  type="button"
                  className="btn"
                  disabled={active !== null}
                  aria-label={`${o.download}: ${title}`}
                  onClick={() => {
                    void download([id]);
                  }}
                >
                  {o.download}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {error !== '' && (
        <p className="muted" role="alert">
          {error}
        </p>
      )}
    </Section>
  );
}
