import { completeDecision } from './firstDecision';
import { navigationRequest } from '../../src/features/assistant/navigationRequest';
import { translationRequest } from '../../src/ai/translationRequest';
import { writeFile } from 'node:fs/promises';
import { describe, it, expect } from 'vitest';
import { ServerProvider, toolsWire } from '../../src/ai/client';
import { DEFAULT_AI, toolsOff } from '../../src/ai/config';
import { systemPrompt, withState } from '../../src/ai/prompt';
import { toolDefinitions, TOOL_SPECS } from '../../src/ai/toolspec';
import type { ChatResult } from '../../src/ai/types';
import data from '../../eval/website-v1/cases.json';
type Case = [string, string, string | null, Record<string, string | string[]>];
const routed = process.env['WEBSITE_ROUTED'] === '1';
const cases = data as Case[];
const system = systemPrompt({
  locale: 'en',
  track: 'mandarin',
  script: 'simplified',
  place: 'app',
});
const tools = toolDefinitions('app', toolsOff(DEFAULT_AI));
const state = '- Page: /learn\n- Knows 12 words; studied on 3 days; 1 of 12 lessons done.';
const out = process.env['WEBSITE_BASELINE_OUT'];
const url = process.env['WEBSITE_BASELINE_URL'];
function correct(
  [, , , args]: Case,
  name: string | null,
  reply: Pick<ChatResult, 'content' | 'toolCalls'>,
) {
  if (!name) {
    const text = reply.content.toLowerCase().replaceAll('’', "'");
    const includes = args['includes'],
      oneOf = args['oneOf'];
    return (
      !reply.toolCalls.length &&
      Array.isArray(includes) &&
      includes.every((s) => text.includes(s)) &&
      (!oneOf || (Array.isArray(oneOf) && oneOf.some((s) => text.includes(s))))
    );
  }
  const [call] = reply.toolCalls;
  if (reply.toolCalls.length !== 1 || !call || call.name !== name) return false;
  try {
    const parsed: unknown = JSON.parse(call.arguments);
    if (
      !TOOL_SPECS.find((t) => t.name === name)
        ?.args.strict()
        .safeParse(parsed).success
    )
      return false;
    const actual = parsed as Record<string, unknown>;
    return (
      Object.entries(args).every(([k, v]) => JSON.stringify(actual[k]) === JSON.stringify(v)) &&
      Object.keys(actual).every(
        (key) => Object.hasOwn(args, key) || (name === 'make_practice' && key === 'title'),
      )
    );
  } catch {
    return false;
  }
}
describe('Website first actions', () => {
  it('checks the default web contract without executing suggestions', async () => {
    expect(new Set(cases.map((c) => c[0])).size).toBe(cases.length);
    for (const row of cases) {
      const [id, , name, args] = row;
      if (name) {
        expect(
          tools.some((t) => t.name === name),
          id,
        ).toBe(true);
        expect(
          correct(row, name, {
            content: '',
            toolCalls: [{ id: 'x', name, arguments: JSON.stringify(args) }],
          }),
          id,
        ).toBe(true);
      }
      expect(
        correct(row, name, {
          content: '收到',
          toolCalls: [{ id: 'x', name: 'add_to_review', arguments: '{}' }],
        }),
        id,
      ).toBe(false);
    }
    if (out)
      await writeFile(
        out + '/website-contract.json',
        JSON.stringify({ system, tools: toolsWire(tools), prefix: withState('', state) }),
      );
  });
  it.skipIf(!url)(
    'measures single-action accuracy and latency',
    async () => {
      if (!url || !out) throw new Error('Missing website evaluation URL or folder');
      const provider = new ServerProvider({
        baseUrl: url,
        model: process.env['WEBSITE_MODEL'] ?? 'local',
        extraBody: { chat_template_kwargs: { enable_thinking: false }, seed: 42 },
      });
      const rows = [];
      for (const row of cases) {
        const [id, q, name] = row;
        const start = performance.now();
        const destination = routed ? navigationRequest(q, toolsOff(DEFAULT_AI)) : undefined;
        const translation = routed ? translationRequest(q) : undefined;
        const reply = destination
          ? {
              content: '',
              finish: 'tool_calls' as const,
              toolCalls: [
                {
                  id: 'local',
                  name: destination.name,
                  arguments: JSON.stringify(destination.args),
                },
              ],
            }
          : await provider.chat({
              messages: translation
                ? [
                    { role: 'system', content: translation.system },
                    { role: 'user', content: translation.source },
                  ]
                : [
                    { role: 'system', content: system },
                    { role: 'user', content: withState(q, state) },
                  ],
              tools: translation ? [] : tools,
              temperature: 0,
              maxTokens: 128,
            });
        const legacyPass = correct(row, name, reply);
        rows.push({
          id,
          route: destination ? 'navigation' : translation ? 'translation' : 'model',
          ms: Math.round(performance.now() - start),
          finish: reply.finish,
          legacyPass,
          pass:
            (name ? legacyPass : reply.toolCalls.length === 0) &&
            completeDecision(id, name, reply.finish, reply.content),
          content: reply.content,
          calls: reply.toolCalls,
        });
      }
      await writeFile(
        out + (routed ? '/routed.json' : '/website.json'),
        JSON.stringify(
          { scoring: 'complete-v2', passed: rows.filter((r) => r.pass).length, rows },
          null,
          2,
        ),
      );
    },
    900000,
  );
});
