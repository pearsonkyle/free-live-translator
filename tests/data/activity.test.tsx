import { act, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearActivity, entryFrom, outcomeTally, saveActivity } from '../../src/data/activity';
import { createBackup, mergeBackup, parseBackup } from '../../src/data/backup';
import { LearnDatabase, setDatabase } from '../../src/data/db';
import { mergeTables, emptyTables } from '../../src/data/merge';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import { useActivity } from '../../src/features/activity/useActivity';
import { activity } from './rows';

let database: LearnDatabase;

beforeEach(() => {
  database = new LearnDatabase(`activity-test-${String(Math.random())}`);
  setDatabase(database);
});

afterEach(async () => {
  vi.useRealTimers();
  setDatabase(null);
  await database.delete();
});

describe('the activity log', () => {
  it('keeps visits that were finished or lasted a few seconds, at most an hour', async () => {
    expect(await saveActivity(database, activity(1, { finished: false, seconds: 3 }))).toBe(false);
    expect(await saveActivity(database, activity(2, { finished: true, seconds: 1 }))).toBe(true);
    expect(await saveActivity(database, activity(3, { finished: false, seconds: 9000 }))).toBe(
      true,
    );
    const rows = await database.activity.orderBy('startedAt').toArray();
    expect(rows.map((row) => [row.startedAt, row.seconds])).toEqual([
      [2, 1],
      [3, 3600],
    ]);
    await clearActivity(database);
    expect(await database.activity.count()).toBe(0);
  });

  it('knows where a page was opened from, and counts answers and mistakes', () => {
    expect(entryFrom({ from: 'feed' })).toBe('feed');
    expect(entryFrom({ from: 'somewhere' })).toBe('link');
    expect(entryFrom(null)).toBe('link');
    expect(outcomeTally(['right', 'wrong', null, 'hinted', 'wrong'])).toEqual({
      answers: 4,
      mistakes: 2,
    });
  });

  it('travels in backups and merges row by row', async () => {
    await database.activity.put(activity(10));
    const backup = parseBackup(
      JSON.parse(JSON.stringify(await createBackup(database, DEFAULT_SETTINGS, 99))),
    );
    expect(backup.tables.activity).toHaveLength(1);
    // A backup from before 0.29 has no activity and still reads.
    const old = parseBackup({ ...backup, tables: { ...backup.tables, activity: undefined } });
    expect(old.tables.activity).toEqual([]);

    const ours = { ...emptyTables(), activity: [activity(10), activity(20)] };
    const theirs = { ...emptyTables(), activity: [activity(20, { seconds: 50, updatedAt: 30 })] };
    expect(mergeTables(ours, theirs).activity.map((row) => row.seconds)).toEqual([300, 50]);

    const other = new LearnDatabase(`activity-other-${String(Math.random())}`);
    await mergeBackup(other, { ...backup, tables: { ...emptyTables(), activity: [activity(5)] } });
    expect(await other.activity.count()).toBe(1);
    await other.delete();
  });
});

function Probe({ onFinish }: { onFinish: (finish: () => void) => void }): null {
  const { finish } = useActivity('lesson', 'hsk1-u1-l1');
  onFinish(() => {
    finish({ answers: 8, mistakes: 1 });
  });
  return null;
}

describe('useActivity', () => {
  it('saves the visible time, where it came from and whether it was finished', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(1_000_000);
    let finish = (): void => undefined;
    const view = render(
      <MemoryRouter initialEntries={[{ pathname: '/learn/x', state: { from: 'feed' } }]}>
        <Probe
          onFinish={(next) => {
            finish = next;
          }}
        />
      </MemoryRouter>,
    );
    vi.setSystemTime(1_000_000 + 42_000);
    act(() => {
      finish();
    });
    vi.setSystemTime(1_000_000 + 50_000);
    view.unmount();
    await vi.waitFor(async () => {
      const rows = await database.activity.toArray();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        kind: 'lesson',
        ref: 'hsk1-u1-l1',
        entry: 'feed',
        finished: true,
        answers: 8,
        mistakes: 1,
        seconds: 50,
      });
    });
  });

  it('does not keep a visit that only passed through', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(2_000_000);
    const view = render(
      <MemoryRouter>
        <Probe onFinish={() => undefined} />
      </MemoryRouter>,
    );
    vi.setSystemTime(2_000_000 + 2000);
    view.unmount();
    await new Promise((done) => setTimeout(done, 20));
    expect(await database.activity.count()).toBe(0);
  });
});
