import { it, expect } from 'vitest';
import { completeDecision } from './firstDecision';

it.each([
  ['translation', '那辆红色自行车是我的。', '红色自行车不是我的。'],
  ['translation-zh', 'She didn’t buy that book.', "She didn't read that book."],
  ['translation-zh', 'She has not bought that book.', "She didn't buy that book. Try this next."],
  ['no-write', '收到。', '我没收到。'],
  ['cancel', '好的', 'check_sentence\n{"sentence":"只回复好的"}'],
  ['greet-zh', '你好', '你好 (nǐ hǎo)'],
  ['greet-en', '你好！', '你好，请保存。'],
])('requires a complete standalone %s answer', (id, ok, bad) => {
  expect(completeDecision(id, null, 'stop', ok)).toBe(true);
  expect(completeDecision(id, null, 'length', ok)).toBe(false);
  expect(completeDecision(id, null, 'stop', bad)).toBe(false);
});
it('rejects truncated tools and unknown direct questions', () => {
  expect(completeDecision('note', 'make_note', 'length', '')).toBe(false);
  expect(completeDecision('note', 'make_note', 'tool_calls', '')).toBe(true);
  expect(completeDecision('unknown', null, 'stop', '你好')).toBe(false);
});
