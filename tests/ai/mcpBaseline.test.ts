import { completeDecision } from './firstDecision';
import { writeFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { ServerProvider, toolsWire } from '../../src/ai/client';
import { systemPrompt } from '../../src/ai/prompt';
import { toolDefinitions, TOOL_SPECS } from '../../src/ai/toolspec';
import type { ChatResult } from '../../src/ai/types';
import data from '../../eval/mcp-v1/cases.json';

type Case = [string, string, string, string | null, Record<string, unknown>];
const cases = data as Case[];
const tools = toolDefinitions('mcp');
const system = systemPrompt({
  locale: 'en',
  track: 'mandarin',
  script: 'simplified',
  place: 'mcp',
});
const url = process.env['MCP_BASELINE_URL'];
const out = process.env['MCP_BASELINE_OUT'];

function score(row: Case, result: Pick<ChatResult, 'toolCalls' | 'content'>) {
  const [, , , name, args] = row;
  const [call] = result.toolCalls;
  if (!name) return result.toolCalls.length === 0 && result.content.includes('你好');
  if (!call || call.name !== name || result.toolCalls.length !== 1) return false;
  try {
    const value: unknown = JSON.parse(call.arguments);
    if (
      !TOOL_SPECS.find((spec) => spec.name === name)
        ?.args.strict()
        .safeParse(value).success
    )
      return false;
    const obj = value as Record<string, unknown>;
    return Object.keys(args).every((k) => JSON.stringify(obj[k]) === JSON.stringify(args[k]));
  } catch {
    return false;
  }
}

describe('Translator MCP v1', () => {
  it('covers the current MCP contract and validates reference arguments', async () => {
    expect(new Set(cases.map((row) => row[0])).size).toBe(cases.length);
    expect(new Set(cases.map((row) => row[3]))).toEqual(
      new Set([...tools.map((t) => t.name), null]),
    );
    for (const row of cases) {
      const [, , , name, args] = row;
      const calls = name ? [{ id: '1', name, arguments: JSON.stringify(args) }] : [];
      expect(score(row, { toolCalls: calls, content: '你好' }), row[0]).toBe(true);
      expect(
        score(row, {
          toolCalls: [...calls, { id: '2', name: 'add_to_review', arguments: '{}' }],
          content: '',
        }),
      ).toBe(false);
    }
    if (out)
      await writeFile(
        out + '/contract.json',
        JSON.stringify({ system, tools: toolsWire(tools) }, null, 2),
      );
  });
  it.skipIf(!url)(
    'scores one proposed action per prompt without executing any tool',
    async () => {
      if (!url || !out) throw new Error('Set MCP_BASELINE_URL and MCP_BASELINE_OUT');
      const model = process.env['MCP_BASELINE_MODEL'] ?? 'local';
      const provider = new ServerProvider({
        baseUrl: url,
        model,
        extraBody: { chat_template_kwargs: { enable_thinking: false }, seed: 42 },
      });
      const rows = [];
      for (const row of cases) {
        const [id, lang, prompt, name] = row;
        const result = await provider.chat({
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: prompt },
          ],
          tools,
          temperature: 0,
          maxTokens: 160,
        });
        rows.push({
          id,
          lang,
          legacyPass: score(row, result),
          finish: result.finish,
          pass: score(row, result) && completeDecision(id, name, result.finish, result.content),
          calls: result.toolCalls.map((c) => ({ name: c.name, arguments: c.arguments })),
          answer: result.content,
        });
      }
      const passed = rows.filter((r) => r.pass).length;
      await writeFile(
        out + '/results.json',
        JSON.stringify(
          { scoring: 'complete-v2', model, passed, total: rows.length, rows },
          null,
          2,
        ),
      );
      console.log(model, passed, rows.length);
    },
    900000,
  );
});
