import type { CardRow } from '../../data/db';
import type { Segment } from '../../design/charts';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { DECK_IDS, DECK_LANG, deckHealth, deckWords, OWN_DECKS, type DeckHealth } from './decks';
import type { ReviewMessages } from './messages';

/** Deck health as chart parts, in the learning-state colours. */
export function healthSegments(health: DeckHealth, t: ReviewMessages['decks']): Segment[] {
  return [
    { key: 'mature', value: health.mature, label: t.stages.mature, tone: 'mastered' },
    { key: 'young', value: health.young, label: t.stages.young, tone: 'learning' },
    { key: 'learning', value: health.learning, label: t.stages.learning, tone: 'due' },
    { key: 'relearning', value: health.relearning, label: t.stages.relearning, tone: 'lapsed' },
    { key: 'notStarted', value: health.notStarted, label: t.stages.notStarted, tone: 'track' },
  ];
}

export function healthLegend(
  t: ReviewMessages['decks'],
): { tone: Segment['tone']; label: string }[] {
  return [
    { tone: 'mastered', label: t.stages.mature },
    { tone: 'learning', label: t.stages.young },
    { tone: 'due', label: t.stages.learning },
    { tone: 'lapsed', label: t.stages.relearning },
    { tone: 'track', label: t.stages.notStarted },
  ];
}

export function healthLabel(health: DeckHealth, name: string, t: ReviewMessages['decks']): string {
  return `${name}: ${healthSegments(health, t)
    .map((segment) => `${segment.label} ${String(segment.value)}`)
    .join(', ')}`;
}

/** Every deck with something in it: the list decks, then the learner's own. */
export function allDeckHealth(
  cards: readonly CardRow[],
  dictionary: Dictionary | null,
): DeckHealth[] {
  const lists = DECK_IDS.map((id) =>
    deckHealth(id, cards, deckWords(id, dictionary), DECK_LANG[id]),
  ).filter((health) => health.total > 0);
  const own = OWN_DECKS.map((id) => deckHealth(id, cards, null, null)).filter(
    (health) => health.total > 0,
  );
  return [...lists, ...own];
}
