import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LearnDatabase, setDatabase } from '../../../src/data/db';
import { isSaved, saveWord, statusesOf, unsaveWord } from '../../../src/features/words/saved';

let database: LearnDatabase;

beforeEach(() => {
  database = new LearnDatabase(`saved-test-${String(Math.random())}`);
  setDatabase(database);
});

afterEach(async () => {
  setDatabase(null);
  await database.delete();
});

const request = {
  word: '银行',
  romanisation: 'yín háng',
  gloss: 'bank',
  lang: 'zh-Hans' as const,
  sentence: '我们在银行工作。',
  source: 'reader',
};

describe('saved words', () => {
  it('saves a word with its sentence, then keeps it as dismissed when unsaved', async () => {
    await saveWord(request, 1000);
    expect(await database.words.get('银行')).toMatchObject({
      status: 'inbox',
      sentence: '我们在银行工作。',
      savedAt: 1000,
      updatedAt: 1000,
    });
    await unsaveWord('银行', 2000);
    const row = await database.words.get('银行');
    expect(row).toMatchObject({ status: 'dismissed', updatedAt: 2000 });
    expect(isSaved(row)).toBe(false);
  });

  it('keeps the first save time and sentence when saved again from elsewhere', async () => {
    await saveWord(request, 1000);
    await saveWord({ ...request, sentence: undefined, source: 'dictionary' }, 3000);
    expect(await database.words.get('银行')).toMatchObject({
      savedAt: 1000,
      sentence: '我们在银行工作。',
      source: 'dictionary',
      updatedAt: 3000,
    });
  });

  it('underlines saved words only', async () => {
    await saveWord(request, 1000);
    await saveWord({ ...request, word: '工作' }, 1000);
    await unsaveWord('工作', 2000);
    const rows = new Map((await database.words.toArray()).map((row) => [row.id, row]));
    expect([...statusesOf(rows)]).toEqual([['银行', 'learning']]);
  });
});
