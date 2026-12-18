import { useCallback, useEffect, useState, type JSX } from 'react';
import { Link } from 'react-router';
import { useShellMessages } from '../../app/shellMessages';
import { PageHeader, Section } from '../../design/controls';
import { useLocale } from '../../i18n/context';
import { useSettings } from '../../app/settings';
import { useSyncMessages } from '../../offline/messages';
import {
  formatBytes,
  readLibrary,
  removeItem,
  storageUse,
  type LibraryItem,
  type LibraryItemId,
  type StorageUse,
} from './library';
import { PackSection } from './Packs';
import { SyncPanel } from './SyncPanel';

const CONFIRM_MS = 4000;

function useLibrary(): {
  items: LibraryItem[] | null;
  use: StorageUse | null | undefined;
  version: number;
  refresh: () => void;
} {
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  const [use, setUse] = useState<StorageUse | null | undefined>(undefined);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    void Promise.all([readLibrary(globalThis.caches), storageUse(navigator.storage)]).then(
      ([nextItems, nextUse]) => {
        if (live) {
          setItems(nextItems);
          setUse(nextUse);
        }
      },
    );
    return () => {
      live = false;
    };
  }, [version]);
  const refresh = useCallback(() => {
    setVersion((now) => now + 1);
  }, []);
  return { items, use, version, refresh };
}

function usePersisted(): { persisted: boolean | null; request: () => void } {
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const manager = typeof navigator === 'undefined' ? undefined : navigator.storage;
  useEffect(() => {
    if (typeof manager?.persisted !== 'function') {
      return;
    }
    let live = true;
    void manager
      .persisted()
      .then((value) => {
        if (live) {
          setPersisted(value);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [manager]);
  const request = useCallback(() => {
    if (typeof manager?.persist !== 'function') {
      return;
    }
    void manager
      .persist()
      .then(setPersisted)
      .catch(() => {
        setPersisted(false);
      });
  }, [manager]);
  return { persisted, request };
}

function ItemRow({ item, onRemoved }: { item: LibraryItem; onRemoved: () => void }): JSX.Element {
  const t = useShellMessages();
  const names: Record<LibraryItemId, [string, string]> = {
    app: [t.offline.appShell, t.offline.appShellDetail],
    speech: [t.offline.speech, t.offline.speechDetail],
    translation: [t.offline.translation, t.offline.translationDetail],
    voices: [t.offline.voices, t.offline.voicesDetail],
  };
  const [title, detail] = names[item.id];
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
    <li className="library-row">
      <span className="stack tight">
        <span className="field-label">{title}</span>
        <span className="muted small">{detail}</span>
        <span className="row tight">
          <span className={item.ready ? 'chip mastered' : 'chip'}>
            {item.ready ? t.offline.ready : t.offline.notDownloaded}
          </span>
          {item.ready && <span className="muted small">{t.offline.files(item.files)}</span>}
        </span>
      </span>
      {item.ready && item.cacheName !== null && (
        <button
          type="button"
          className={confirming ? 'btn danger' : 'btn ghost'}
          aria-label={
            confirming ? `${t.common.confirmRemove}: ${title}` : `${t.common.remove}: ${title}`
          }
          onClick={() => {
            if (!confirming) {
              setConfirming(true);
              return;
            }
            void removeItem(globalThis.caches, item).then(onRemoved);
          }}
        >
          {confirming ? t.common.confirmRemove : t.common.remove}
        </button>
      )}
    </li>
  );
}

export default function OfflinePage(): JSX.Element {
  const t = useShellMessages();
  const locale = useLocale();
  const sync = useSyncMessages();
  const auto = useSettings((settings) => settings.offlineAuto);
  const { items, use, version, refresh } = useLibrary();
  const { persisted, request } = usePersisted();
  const share = use ? Math.min(1, use.used / Math.max(1, use.quota)) : 0;

  return (
    <main className="page split">
      <p className="back-link">
        <Link to="/me">← {t.common.back}</Link>
      </p>
      <PageHeader title={t.offline.title} lead={t.offline.lead} />

      <div className="split-main">
        <SyncPanel onSaved={refresh} />

        <div className="panel stack">
          {use === undefined ? (
            <span className="muted">{t.common.checking}</span>
          ) : use === null ? (
            <span className="muted">{t.offline.storageUnknown}</span>
          ) : (
            <>
              <span>
                {t.offline.storage(formatBytes(use.used, locale), formatBytes(use.quota, locale))}
              </span>
              <div
                className="meter accent"
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(share * 100)}
                aria-label={t.offline.title}
              >
                <span style={{ width: `${String(Math.max(share * 100, 1))}%` }} />
              </div>
            </>
          )}
          {persisted === true ? (
            <span className="chip mastered">{t.offline.kept}</span>
          ) : (
            <div className="stack tight">
              <button type="button" className="btn" onClick={request}>
                {t.offline.keep}
              </button>
              <span className="muted small">
                {persisted === false ? t.offline.notKept : t.offline.keepDetail}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="split-side">
        <PackSection version={version} onChange={refresh} />
        <Section title={t.transfer.onDevice} className="flush">
          {items === null ? (
            <p className="muted">{t.common.checking}</p>
          ) : (
            <ul className="link-list">
              {items.map((item) => (
                <ItemRow key={item.id} item={item} onRemoved={refresh} />
              ))}
            </ul>
          )}
        </Section>
        {auto && <p className="muted small">{sync.removeNote}</p>}
        <p className="muted small">
          {t.offline.manage} <Link to="/translate">{t.common.openTranslator}</Link>
        </p>
      </div>
    </main>
  );
}
