import { expect, it } from 'vitest';
import type { ChatMessage } from '../../../src/ai/types';
import { recentPair, wordChoice } from '../../../src/features/assistant/wordChoice';
import { fixtureDictionary } from '../../engines/fixtures';

function user(content: string): ChatMessage {
  return { role: 'user', content };
}
const question =
  'Which of those two characters means silver? Give just that character and its pinyin.';
const history: ChatMessage[] = [
  user('What does 银 mean?'),
  { role: 'assistant', content: '银 means silver. Compare 银行.' },
  user('And 国?'),
  { role: 'assistant', content: 'A country.' },
];

it('reads only the two most recent learner turns, even with tool activity', () => {
  const terms = recentPair(question, [
    user('日'),
    ...history,
    { role: 'tool', toolCallId: 'lookup', name: 'lookup_word', content: '行' },
  ]);
  expect(terms?.words).toEqual(['国', '银']);
  expect(terms && wordChoice(terms, fixtureDictionary())?.system).toContain('银 (yín) = silver');
});
it.each([
  'Which of three means silver?',
  'Which one means silver? Save it.',
  'Which one means silver? Give me a quiz.',
  'Which one means silver? Include Jyutping.',
  'Which one means silver? Show the stroke order.',
])('leaves other intents to the general route %s', (q) => {
  expect(recentPair(q, history)).toBeUndefined();
});
it('does not infer a pair through a topic change or from an assistant suggestion', () => {
  for (const messages of [
    history.slice(0, 2),
    [...history, user('New topic')],
    [user('国 or 银 or 你')],
    [user('银 and 银')],
  ])
    expect(recentPair(question, messages)).toBeUndefined();
});
it.each(['行 and 银', '国 and 你好', '银 and 罕见词'])(
  'avoids missing and ambiguous entries %s',
  (text) => {
    const terms = recentPair(question, [user(text)]);
    expect(terms).toBeDefined();
    expect(terms && wordChoice(terms, fixtureDictionary())).toBeUndefined();
  },
);
it('declines a gloss shared by both words', () => {
  const terms = recentPair('Which one means work?', [user('工 or 工作')]);
  expect(terms && wordChoice(terms, fixtureDictionary())).toBeUndefined();
});
