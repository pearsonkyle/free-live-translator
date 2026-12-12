import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import {
  BACKUP_APP,
  backupFileName,
  createBackup,
  decodeBackup,
  encodeBackup,
  mergeBackup,
  parseBackup,
  readTables,
} from '../../src/data/backup';
import { LearnDatabase } from '../../src/data/db';
import { card, day, log, word } from './rows';

let count = 0;
const opened: LearnDatabase[] = [];

function freshDatabase(): LearnDatabase {
  count += 1;
  const database = new LearnDatabase(`backup-test-${String(count)}`);
  opened.push(database);
  return database;
}

describe('backups', () => {
  afterEach(async () => {
    await Promise.all(opened.splice(0).map((database) => database.delete()));
  });

  it('round-trips every table and the settings through a compressed file', async () => {
    const phone = freshDatabase();
    await phone.cards.bulkPut([card('工作', 10), card('同事', 20)]);
    await phone.logs.put(log('a', '工作|recognise', 10));
    await phone.words.put(word('老板', 5));
    await phone.stats.put(day('2026-12-11', { xp: 20 }));
    await phone.meta.put({ key: 'unlocked', value: ['scarf'], updatedAt: 3 });

    const backup = await createBackup(phone, { ...DEFAULT_SETTINGS, theme: 'jade' }, 1234);
    const bytes = await encodeBackup(backup);
    expect([bytes[0], bytes[1]]).toEqual([0x1f, 0x8b]);

    const restored = await decodeBackup(bytes);
    expect(restored.app).toBe(BACKUP_APP);
    expect(restored.exportedAt).toBe(1234);
    expect(restored.settings?.theme).toBe('jade');
    expect(restored.tables).toEqual(await readTables(phone));
  });

  it('combines a backup with what the device already has', async () => {
    const phone = freshDatabase();
    await phone.cards.bulkPut([card('工作', 300, { reps: 4 }), card('同事', 20)]);
    const backup = await createBackup(phone, DEFAULT_SETTINGS);

    const laptop = freshDatabase();
    await laptop.cards.bulkPut([card('工作', 100, { reps: 1 }), card('开会', 50)]);
    await mergeBackup(laptop, backup);

    const cards = await laptop.cards.orderBy('id').toArray();
    expect(cards.map((row) => row.word)).toEqual(['同事', '工作', '开会']);
    expect(cards.find((row) => row.word === '工作')?.reps).toBe(4);

    // Importing the same file again changes nothing.
    await mergeBackup(laptop, backup);
    expect(await laptop.cards.count()).toBe(3);
  });

  it('reads plain JSON backups too', async () => {
    const json = JSON.stringify({
      app: BACKUP_APP,
      version: 1,
      exportedAt: 5,
      tables: { cards: [card('你好', 1)] },
    });
    const backup = await decodeBackup(new TextEncoder().encode(json));
    expect(backup.tables.cards).toHaveLength(1);
    expect(backup.tables.logs).toEqual([]);
    expect(backup.settings).toBeUndefined();
  });

  it('refuses files that are not backups', async () => {
    await expect(decodeBackup(new TextEncoder().encode('hello'))).rejects.toThrow(/not JSON/);
    await expect(decodeBackup(new TextEncoder().encode('{"app":"other"}'))).rejects.toThrow(
      /not a Free Live Translator backup/,
    );
    expect(() =>
      parseBackup({
        app: BACKUP_APP,
        version: 1,
        exportedAt: 1,
        tables: { stats: [{ day: 'yesterday', xp: 1 }] },
      }),
    ).toThrow(/tables\.stats/);
  });

  it('names files by date', () => {
    const date = new Date('2026-12-11T10:00:00Z');
    expect(backupFileName(date, true)).toBe('learn-chinese-2026-12-11.json.gz');
    expect(backupFileName(date, false)).toBe('learn-chinese-2026-12-11.json');
  });
});
