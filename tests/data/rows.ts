import type {
  ActivityRow,
  CardRow,
  DayStatsRow,
  ReviewLogRow,
  SavedWordRow,
} from '../../src/data/db';

export function card(word: string, updatedAt: number, patch: Partial<CardRow> = {}): CardRow {
  return {
    id: `${word}|recognise`,
    word,
    face: 'recognise',
    decks: ['hsk1'],
    lang: 'zh-Hans',
    due: 0,
    stability: 0,
    difficulty: 0,
    elapsedDays: 0,
    scheduledDays: 0,
    learningSteps: 0,
    reps: 0,
    lapses: 0,
    state: 0,
    lastReview: null,
    suspended: false,
    createdAt: 1,
    updatedAt,
    ...patch,
  };
}

export function log(id: string, cardId: string, reviewedAt: number): ReviewLogRow {
  return { id, cardId, rating: 3, reviewedAt, source: 'review', updatedAt: reviewedAt };
}

export function day(date: string, patch: Partial<DayStatsRow> = {}): DayStatsRow {
  return { day: date, xp: 0, reviews: 0, lessons: 0, seconds: 0, updatedAt: 1, ...patch };
}

export function word(
  id: string,
  updatedAt: number,
  patch: Partial<SavedWordRow> = {},
): SavedWordRow {
  return {
    id,
    romanisation: '',
    gloss: '',
    lang: 'zh-Hans',
    sentence: '',
    translation: '',
    source: 'reader',
    time: null,
    status: 'inbox',
    savedAt: updatedAt,
    updatedAt,
    ...patch,
  };
}

export function activity(startedAt: number, patch: Partial<ActivityRow> = {}): ActivityRow {
  const kind = patch.kind ?? 'lesson';
  const ref = patch.ref ?? 'hsk1-u1-l1';
  return {
    id: `${String(startedAt)}:${kind}:${ref}`,
    kind,
    ref,
    startedAt,
    seconds: 300,
    finished: true,
    entry: 'link',
    answers: 10,
    mistakes: 2,
    updatedAt: startedAt,
    ...patch,
  };
}
