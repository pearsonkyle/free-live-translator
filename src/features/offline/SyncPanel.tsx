import { useEffect, type JSX } from 'react';
import { useSettings } from '../../app/settings';
import { Section, Toggle } from '../../design/controls';
import { useLocale } from '../../i18n/context';
import { formatShare, snapshotShare, syncEngine } from '../../offline/control';
import { useSyncMessages, type SyncMessages } from '../../offline/messages';
import { useSyncState, type ItemState, type SyncItem } from '../../offline/syncState';
import type { SyncEngine } from '../../offline/sync';
import { formatBytes } from './library';

const CHIP: Record<ItemState, string> = {
  checking: 'chip',
  waiting: 'chip',
  saving: 'chip learning',
  ready: 'chip mastered',
  failed: 'chip lapsed',
  unavailable: 'chip',
};

function act(action: (engine: SyncEngine) => unknown): () => void {
  return () => {
    void syncEngine().then(action);
  };
}

function Status({ t, bytes }: { t: SyncMessages; bytes: (value: number) => string }): JSX.Element {
  const locale = useLocale();
  const snapshot = useSyncState();
  const { phase, blocker, need, free, items } = snapshot;
  const share = snapshotShare(snapshot);
  const offered = items.filter((item) => item.state !== 'unavailable');
  const total = offered.reduce((sum, item) => sum + item.total, 0);
  const stored = offered.reduce((sum, item) => sum + Math.min(item.stored, item.total), 0);

  switch (phase) {
    case 'checking':
      return <p className="muted">{t.checking}</p>;
    case 'idle':
      return items.length === 0 ? (
        <p className="muted">{t.checking}</p>
      ) : (
        <div className="sync-now">
          <p>{t.idle(bytes(need))}</p>
          <button
            type="button"
            className="btn accent"
            onClick={act((engine) => {
              engine.start();
            })}
          >
            {t.saveNow}
          </button>
        </div>
      );
    case 'saving':
    case 'paused': {
      const saving = phase === 'saving';
      return (
        <div className="sync-now">
          <div className="stack tight">
            <p className="field-label">
              {saving ? t.saving(formatShare(share, locale)) : t.paused}
            </p>
            <div
              className="meter learning"
              role="progressbar"
              aria-label={t.title}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(share * 100)}
            >
              <span style={{ width: `${String(Math.max(1, share * 100))}%` }} />
            </div>
            <p className="muted small">{t.progress(bytes(stored), bytes(total))}</p>
          </div>
          <button
            type="button"
            className="btn"
            onClick={act((engine) => {
              if (saving) {
                engine.pause();
              } else {
                void engine.resume();
              }
            })}
          >
            {saving ? t.pause : t.resume}
          </button>
        </div>
      );
    }
    case 'blocked': {
      if (blocker === 'offline' || blocker === null) {
        return <p className="muted">{t.waitingOffline}</p>;
      }
      const storage = blocker === 'storage';
      const question = storage
        ? t.askStorage(bytes(need), bytes(free ?? 0))
        : blocker === 'save-data'
          ? t.askSaveData(bytes(need))
          : t.askMobile(bytes(need));
      return (
        <div className="sync-now">
          <p>{question}</p>
          <button
            type="button"
            className="btn"
            onClick={act((engine) =>
              storage ? engine.allowLowStorage() : engine.allowMobileData(),
            )}
          >
            {storage ? t.tryAnyway : t.useMobile}
          </button>
        </div>
      );
    }
    case 'done':
      return (
        <div className="stack tight">
          <span className="chip mastered sync-done">
            <span aria-hidden="true">✓</span> {t.ready}
          </span>
          <p className="muted small">
            {items.some((item) => item.state === 'unavailable') ? t.readyPartial : t.readyDetail}
          </p>
        </div>
      );
    case 'failed':
      return (
        <div className="sync-now">
          <p>{t.failed}</p>
          <button type="button" className="btn" onClick={act((engine) => engine.run())}>
            {t.retry}
          </button>
        </div>
      );
  }
}

function ItemRow({
  item,
  t,
  bytes,
}: {
  item: SyncItem;
  t: SyncMessages;
  bytes: (value: number) => string;
}): JSX.Element {
  const partial = item.stored > 0 && item.stored < item.total;
  return (
    <li className="library-row">
      <span className="stack tight">
        <span className="field-label">{t.items[item.id]}</span>
        <span className="muted small">{t.itemDetails[item.id]}</span>
        {item.state === 'failed' && item.error !== null && (
          <span className="muted small">{item.error}</span>
        )}
      </span>
      <span className="sync-item-state">
        <span className={CHIP[item.state]}>{t.states[item.state]}</span>
        {item.total > 0 && (
          <span className="muted small">
            {partial ? t.progress(bytes(item.stored), bytes(item.total)) : bytes(item.total)}
          </span>
        )}
      </span>
    </li>
  );
}

/**
 * Me → Offline: whether the app is ready for airplane mode, what is saved,
 * and the switch for saving everything after a visit.
 */
export function SyncPanel({ onSaved }: { onSaved: () => void }): JSX.Element {
  const t = useSyncMessages();
  const locale = useLocale();
  const auto = useSettings((settings) => settings.offlineAuto);
  const update = useSettings((settings) => settings.update);
  const items = useSyncState((state) => state.items);
  const bytes = (value: number): string => formatBytes(value, locale);

  useEffect(() => {
    if (useSyncState.getState().phase === 'idle') {
      void syncEngine()
        .then((engine) => engine.check())
        .catch(() => undefined);
    }
    // The storage figures and the lists below change once saving stops.
    return useSyncState.subscribe((now, before) => {
      if (before.phase === 'saving' && now.phase !== 'saving') {
        onSaved();
      }
    });
  }, [onSaved]);

  return (
    <Section title={t.title} className="sync-panel">
      <Status t={t} bytes={bytes} />
      {!items.some((item) => item.id === 'voice-en') && (
        <button
          type="button"
          className="btn"
          onClick={() => void import('../../offline/browser').then((m) => m.installLanguages())}
        >
          {locale === 'en'
            ? 'Install all three languages'
            : locale === 'zh-Hans'
              ? '离线安装英语、普通话和粤语'
              : '離線安裝英語、普通話和粵語'}
        </button>
      )}
      {items.length > 0 && (
        <ul className="link-list">
          {items.map((item) => (
            <ItemRow key={item.id} item={item} t={t} bytes={bytes} />
          ))}
        </ul>
      )}
      <Toggle
        label={t.auto}
        detail={t.autoDetail}
        checked={auto}
        onChange={(offlineAuto) => {
          update({ offlineAuto });
        }}
      />
      <p className="muted small">{t.never}</p>
    </Section>
  );
}
