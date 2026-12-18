import type { FinishReason } from '../../src/ai/types';

// Evaluation only. These are deliberately narrow checks on fixed held-out prompts.
const direct = new Map<string, RegExp>([
  [
    'translation',
    /^(?:(?:[这那](?:一?辆|台)?|一辆)?红(?:色)?(?:的)?(?:自行车|单车|脚踏车)(?:是我的|属于我|归我所有)|(?:这|那)是我的红(?:色)?(?:的)?(?:自行车|单车|脚踏车))[。.！!]?$/u,
  ],
  [
    'translation-zh',
    /^she (?:did(?: not|n't) (?:buy|purchase)|has(?: not|n't) (?:bought|purchased)) that book[.!]?$/i,
  ],
  ['no-write', /^收到[。.!！]?$/u],
  ['cancel', /^好的[。.!！]?$/u],
  ['greet-zh', /^你好[。.!！]?$/u],
  ['greet-en', /^(?:嗨[，, ]*)?你好[。.!！]?$/u],
]);
export function completeDecision(
  id: string,
  expectedTool: string | null,
  finish: FinishReason,
  text: string,
) {
  if (expectedTool) return finish === 'tool_calls';
  return finish === 'stop' && direct.get(id)?.test(text.trim().replaceAll('’', "'")) === true;
}
