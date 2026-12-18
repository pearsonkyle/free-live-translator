// The pages of the built app and a few weeks of made-up progress, shared by the
// layout audit (scripts/layout-audit.mjs) and the airplane-mode check
// (scripts/e2e-offline.mjs).
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const ROUTES = [
  ['translator', 'translate'],
  ['interactive', 'interactive'],
  ['learn', 'learn'],
  ['placement', 'learn/placement'],
  ['lesson', 'learn/hsk1-u1-l1'],
  ['word-set', 'learn/hsk1-u1-w1'],
  ['story', 'learn/story/hsk1-hello'],
  ['cast-story', 'learn/story/lore-mo'],
  ['count', 'clips/count-01'],
  ['orbit', 'clips/orbit-01'],
  ['river', 'clips/river-01'],
  ['echo', 'clips/echo-06'],
  ['test', 'learn/test/hsk1'],
  ['explore', 'explore'],
  ['pinyin', 'tones?sounds'],
  ['feed', 'feed'],
  ['review', 'review'],
  ['dictionary', 'dictionary'],
  ['word', `dictionary/${encodeURIComponent('工作')}`],
  ['char', `char/${encodeURIComponent('工')}`],
  ['write', `write/${encodeURIComponent('工')}`],
  ['reader', 'read'],
  ['lookalikes', 'practice/lookalikes'],
  ['tones', 'tones'],
  ['speak', 'speak'],
  ['clips', 'clips'],
  ['clip', 'clips/cafe'],
  ['clip-doctor', 'clips/doctor'],
  ['online', 'clips/online'],
  ['talk', 'talk'],
  ['talk-cafe', 'talk/cafe'],
  ['talk-free', 'talk/free'],
  ['notes', 'notes'],
  ['me', 'me'],
  ['achievements', 'me/achievements'],
  ['habits', 'me/habits'],
  ['plan', 'plan'],
  ['settings', 'me/settings'],
  ['ai', 'me/ai'],
  ['offline', 'me/offline'],
  ['transfer', 'me/transfer'],
  ['about', 'about'],
  ['missing', 'no-such-page'],
];

const DAY = 86_400_000;

/** A few weeks of made-up study: known words, due cards, finished lessons, study days. */
export async function seedRows() {
  const course = (name) =>
    readFile(join('content', 'course', `${name}.json`), 'utf8').then(JSON.parse);
  const units = await Promise.all(['hsk1-u1', 'hsk1-u2', 'hsk1-u3'].map(course));
  const foundations = await Promise.all(['f1', 'f2', 'f3', 'f4', 'f5'].map(course));
  const now = Date.now();
  const words = units.flatMap((unit) => unit.lessons.flatMap((lesson) => lesson.words));
  const cards = words.map((entry, i) => {
    const known = i < 30;
    return {
      id: `${entry.word}|recognise|zh-Hans`,
      word: entry.word,
      face: 'recognise',
      decks: ['course'],
      lang: 'zh-Hans',
      due: known ? now + ((i % 9) - 3) * DAY : now - DAY,
      stability: known ? 4 + i : 0,
      difficulty: 5,
      elapsedDays: 2,
      scheduledDays: known ? 4 : 0,
      learningSteps: 0,
      reps: known ? 4 : 0,
      lapses: i % 7 === 0 ? 1 : 0,
      state: known ? 2 : 0,
      lastReview: known ? now - 2 * DAY : null,
      suspended: false,
      createdAt: now - 20 * DAY,
      updatedAt: now - 2 * DAY,
    };
  });
  const done = (id, kind) => ({
    id,
    kind,
    status: 'done',
    score: 90,
    best: 90,
    attempts: 1,
    completedAt: now - 3 * DAY,
    updatedAt: now - 3 * DAY,
  });
  const progress = [
    ...foundations.flatMap((unit) =>
      unit.lessons.map((lesson) => done(`lesson:${lesson.id}`, 'lesson')),
    ),
    ...units[0].lessons.map((lesson) => done(`lesson:${lesson.id}`, 'lesson')),
    done('talk:cafe', 'scenario'),
  ];
  const dayKey = (time) => new Date(time).toISOString().slice(0, 10);
  const stats = Array.from({ length: 24 }, (_, i) => i)
    .filter((i) => i % 5 !== 3)
    .map((i) => ({
      day: dayKey(now - i * DAY),
      xp: 15 + ((i * 7) % 25),
      reviews: 10 + (i % 6) * 3,
      lessons: i % 3 === 0 ? 1 : 0,
      seconds: 600 + i * 30,
      goal: 20,
      updatedAt: now - i * DAY,
    }));
  const saved = ['咖啡', '我想喝茶。', '同事'].map((word, i) => ({
    id: word,
    romanisation: '',
    gloss: 'saved',
    lang: 'zh-Hans',
    sentence: word,
    translation: '',
    source: 'translator',
    time: null,
    status: 'inbox',
    savedAt: now - i * DAY,
    updatedAt: now - i * DAY,
  }));
  // Answers at a few usual times of day, with an "Again" now and then.
  const logs = stats.flatMap((day, d) =>
    Array.from({ length: 12 }, (_, i) => {
      const at = Date.parse(`${day.day}T00:00:00`) + ([8, 12, 21][i % 3] * 60 + i * 3) * 60_000;
      const card = cards[(d * 12 + i) % cards.length];
      return {
        id: `seed-${day.day}-${String(i)}`,
        cardId: card.id,
        rating: (d + i) % 6 === 0 ? 1 : 3,
        reviewedAt: at,
        source: 'review',
        state: i < 2 ? 0 : 2,
        updatedAt: at,
      };
    }),
  );
  const kinds = ['lesson', 'review', 'clip', 'lesson', 'story', 'drill', 'tones', 'scenario'];
  const activity = Array.from({ length: 30 }, (_, i) => {
    const kind = kinds[i % kinds.length];
    const startedAt = now - (i + 1) * 0.7 * DAY;
    return {
      id: `${String(startedAt)}:${kind}:seed${String(i)}`,
      kind,
      ref: `seed${String(i)}`,
      startedAt,
      seconds: 120 + (i % 5) * 90,
      finished: i % 4 !== 1,
      entry: i % 3 === 0 ? 'feed' : 'link',
      answers: 10,
      mistakes: i % 3,
      updatedAt: startedAt,
    };
  });
  return {
    cards,
    logs,
    activity,
    progress,
    stats,
    words: saved,
    meta: [{ key: 'achievements.seen', value: [], updatedAt: now }],
  };
}

/** Runs in the page: puts the rows straight into the app's database. */
export async function seedInPage(rows) {
  const open = () =>
    new Promise((done, fail) => {
      const request = indexedDB.open('learn');
      request.onsuccess = () => done(request.result);
      request.onerror = () => fail(request.error);
    });
  const database = await open();
  const names = Object.keys(rows).filter((name) => database.objectStoreNames.contains(name));
  await new Promise((done, fail) => {
    const tx = database.transaction(names, 'readwrite');
    for (const name of names) {
      for (const row of rows[name]) {
        tx.objectStore(name).put(row);
      }
    }
    tx.oncomplete = done;
    tx.onerror = () => fail(tx.error);
  });
  database.close();
  return names;
}
