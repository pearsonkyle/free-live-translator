import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useId, useRef, useState, type JSX } from 'react';
import { Link } from 'react-router';
import { parseSettings, pickSettings, useSettings } from '../../app/settings';
import { useShellMessages } from '../../app/shellMessages';
import {
  backupFileName,
  createBackup,
  decodeBackup,
  encodeBackup,
  mergeBackup,
  readTables,
  type Backup,
} from '../../data/backup';
import { db, TABLES, type TableName } from '../../data/db';
import { previewMerge, type MergePreview } from '../../data/merge';
import { PageHeader, Section } from '../../design/controls';
import { useLocale } from '../../i18n/context';
import { download } from '../../lib/download';
import { Flashcards } from './Flashcards';
import { QrTransfer } from './QrTransfer';
import '../../design/review.css';

/** Tables shown as tiles on this page, in order. */
const TILES: TableName[] = ['cards', 'words', 'progress', 'stats'];

async function backupFile(): Promise<File> {
  const backup = await createBackup(db(), pickSettings(useSettings.getState()));
  const bytes = await encodeBackup(backup);
  const compressed = bytes[0] === 0x1f && bytes[1] === 0x8b;
  return new File([bytes as BlobPart], backupFileName(new Date(), compressed), {
    type: compressed ? 'application/gzip' : 'application/json',
  });
}

async function backupBytes(): Promise<Uint8Array> {
  return encodeBackup(await createBackup(db(), pickSettings(useSettings.getState())));
}

function canShareFiles(): boolean {
  return typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
}

interface Pending {
  backup: Backup;
  preview: MergePreview[];
}

export default function TransferPage(): JSX.Element {
  const t = useShellMessages();
  const locale = useLocale();
  const counts = useLiveQuery(
    async () => {
      const values = await Promise.all(TABLES.map((name) => db().table(name).count()));
      return Object.fromEntries(TABLES.map((name, i) => [name, values[i] ?? 0])) as Record<
        TableName,
        number
      >;
    },
    [],
    null,
  );
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [useBackupSettings, setUseBackupSettings] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const pendingPanel = useRef<HTMLDivElement>(null);
  const fileInputId = useId();

  // A backup read from QR codes lands here, further up the page: bring it into view.
  useEffect(() => {
    const panel = pendingPanel.current;
    if (panel && 'scrollIntoView' in panel) {
      panel.scrollIntoView({ block: 'nearest' });
    }
  }, [pending]);

  const save = async (share: boolean): Promise<void> => {
    setBusy(true);
    try {
      const file = await backupFile();
      if (share && canShareFiles() && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: file.name });
      } else {
        download(file);
      }
      setStatus(t.transfer.saved);
    } catch (error) {
      // Closing the share sheet is not an error worth showing.
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setStatus(error instanceof Error ? error.message : String(error));
      }
    } finally {
      setBusy(false);
    }
  };

  const openBytes = useCallback(
    async (bytes: Uint8Array): Promise<void> => {
      setBusy(true);
      setStatus(t.transfer.reading);
      setPending(null);
      try {
        const backup = await decodeBackup(bytes);
        const preview = previewMerge(await readTables(db()), backup.tables);
        setPending({ backup, preview });
        setUseBackupSettings(false);
        setStatus('');
      } catch {
        setStatus(t.transfer.unreadable);
      } finally {
        setBusy(false);
      }
    },
    [t],
  );

  const open = async (file: File): Promise<void> => {
    try {
      await openBytes(new Uint8Array(await file.arrayBuffer()));
    } finally {
      if (fileInput.current) {
        fileInput.current.value = '';
      }
    }
  };

  const combine = async (): Promise<void> => {
    if (!pending) {
      return;
    }
    setBusy(true);
    try {
      await mergeBackup(db(), pending.backup);
      if (useBackupSettings && pending.backup.settings) {
        const current = pickSettings(useSettings.getState());
        const next = parseSettings(JSON.stringify({ ...current, ...pending.backup.settings }));
        useSettings.getState().replace(next);
      }
      const changed = pending.preview.reduce((sum, row) => sum + row.added + row.updated, 0);
      setStatus(t.transfer.combined(changed));
      setPending(null);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const changes = pending?.preview.filter((row) => row.added + row.updated > 0) ?? [];
  const date = pending
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(pending.backup.exportedAt)
    : '';

  return (
    <main className="page split">
      <p className="back-link">
        <Link to="/me">← {t.common.back}</Link>
      </p>
      <PageHeader title={t.transfer.title} lead={t.transfer.lead} />

      <div className="split-main">
        <section className="stack" aria-label={t.transfer.onDevice}>
          <span className="mono-label">{t.transfer.onDevice}</span>
          <div className="grid-2 wide-4">
            {TILES.map((name, i) => (
              <div key={name} className={i === 0 ? 'tile key' : 'tile'}>
                <div className="mono-label">{t.transfer.tables[name]}</div>
                <div className="tile-value">{counts ? String(counts[name]) : '–'}</div>
              </div>
            ))}
          </div>
        </section>

        <Section title={t.transfer.saveTitle}>
          <p className="muted">{t.transfer.saveDetail}</p>
          <div className="row">
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void save(false)}
            >
              {t.transfer.save}
            </button>
            {canShareFiles() && (
              <button type="button" className="btn" disabled={busy} onClick={() => void save(true)}>
                {t.transfer.share}
              </button>
            )}
          </div>
        </Section>

        <Section title={t.transfer.restoreTitle}>
          <p className="muted">{t.transfer.restoreDetail}</p>
          <label className="btn file-button" htmlFor={fileInputId}>
            {t.transfer.choose}
          </label>
          <input
            ref={fileInput}
            id={fileInputId}
            className="visually-hidden"
            type="file"
            accept=".gz,.json,application/gzip,application/json"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void open(file);
              }
            }}
          />
          {pending && (
            <div className="panel flat highlight stack" ref={pendingPanel}>
              {changes.length === 0 ? (
                <p>{t.transfer.nothingNew}</p>
              ) : (
                <>
                  <p>{t.transfer.preview(date)}</p>
                  <ul className="change-list">
                    {changes.map((row) => (
                      <li key={row.table}>
                        <span>{t.transfer.tables[row.table]}</span>
                        <span className="row tight">
                          {row.added > 0 && (
                            <span className="chip learning">{t.transfer.added(row.added)}</span>
                          )}
                          {row.updated > 0 && (
                            <span className="chip">{t.transfer.updated(row.updated)}</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {pending.backup.settings && (
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={useBackupSettings}
                    onChange={(event) => {
                      setUseBackupSettings(event.target.checked);
                    }}
                  />
                  <span>{t.transfer.alsoSettings}</span>
                </label>
              )}
              <div className="row">
                <button
                  type="button"
                  className="btn primary"
                  disabled={busy || (changes.length === 0 && !useBackupSettings)}
                  onClick={() => void combine()}
                >
                  {t.transfer.combine}
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={busy}
                  onClick={() => {
                    setPending(null);
                  }}
                >
                  {t.common.cancel}
                </button>
              </div>
            </div>
          )}
        </Section>

        <p className="sr-status" role="status" aria-live="polite">
          {status}
        </p>
      </div>

      <div className="split-side">
        <QrTransfer
          makeBytes={backupBytes}
          onBytes={(bytes) => {
            void openBytes(bytes);
          }}
        />

        <Flashcards />
      </div>
    </main>
  );
}
