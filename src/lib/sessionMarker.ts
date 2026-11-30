const KEY = 'spike.session';

interface Stored {
  startedAt: number;
  lastBeatAt: number;
}

function parseStored(raw: string | null): Stored | null {
  if (raw === null) {
    return null;
  }
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) {
      return null;
    }
    const { startedAt, lastBeatAt } = value as Record<string, unknown>;
    return typeof startedAt === 'number' &&
      typeof lastBeatAt === 'number' &&
      Number.isFinite(startedAt) &&
      Number.isFinite(lastBeatAt) &&
      lastBeatAt >= startedAt
      ? { startedAt, lastBeatAt }
      : null;
  } catch {
    return null;
  }
}

/**
 * Detects sessions that ended without a clean stop (iOS killing the tab for
 * memory, most likely). A marker is written while listening and removed on
 * stop; finding one at startup means the previous session died.
 */
export class SessionMarker {
  constructor(private readonly storage: Storage) {}

  begin(now: number): void {
    this.write({ startedAt: now, lastBeatAt: now });
  }

  beat(now: number): void {
    const current = parseStored(this.storage.getItem(KEY));
    if (current) {
      this.write({ startedAt: current.startedAt, lastBeatAt: now });
    }
  }

  end(): void {
    this.storage.removeItem(KEY);
  }

  /** Returns details of an unclean previous session, once, then clears it. */
  takeCrash(): { ranForSec: number } | null {
    const raw = this.storage.getItem(KEY);
    this.storage.removeItem(KEY);
    const stored = parseStored(raw);
    return stored ? { ranForSec: Math.round((stored.lastBeatAt - stored.startedAt) / 1000) } : null;
  }

  private write(value: Stored): void {
    this.storage.setItem(KEY, JSON.stringify(value));
  }
}
