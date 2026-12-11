import { afterEach, beforeEach } from 'vitest';
import { DEFAULT_SETTINGS, useSettings } from '../../../src/app/settings';
import { setContentStore } from '../../../src/content/store';
import { LearnDatabase, setDatabase } from '../../../src/data/db';
import { fakeContent } from '../../content/fakeContent';

/**
 * Fixture content, a fresh database and default settings for each test of
 * the learning pages.
 */
export function learningFixtures(): {
  readonly content: ReturnType<typeof fakeContent>;
  readonly database: LearnDatabase;
} {
  let content = fakeContent();
  let database = new LearnDatabase('unused');
  beforeEach(() => {
    localStorage.clear();
    content = fakeContent();
    setContentStore(content.store);
    database = new LearnDatabase(`learn-test-${String(Math.random())}`);
    setDatabase(database);
    useSettings.getState().replace({ ...DEFAULT_SETTINGS });
  });
  afterEach(async () => {
    setContentStore(null);
    setDatabase(null);
    await database.delete();
  });
  return {
    get content() {
      return content;
    },
    get database() {
      return database;
    },
  };
}
