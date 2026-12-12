import { describe, expect, it } from 'vitest';
import { scenarioSchema, slotsIn, type Scenario } from '../../src/content/talk';
import {
  bestMatch,
  fillTemplate,
  MATCH_THRESHOLD,
  similarity,
  splitSyllables,
  toneless,
  units,
  type MatchContext,
} from '../../src/engines/dialogue/match';
import {
  acceptSuggestion,
  fillLine,
  nodeOf,
  respond,
  startDialogue,
  suggestions,
} from '../../src/engines/dialogue/run';
import {
  SCENARIOS,
  findScenario,
  nextScenario,
  scenariosFor,
} from '../../src/features/talk/scenarios';

const SOUNDS: Record<string, string> = {
  我: 'wo3',
  要: 'yao4',
  药: 'yao4',
  咬: 'yao3',
  想: 'xiang3',
  喝: 'he1',
  咖: 'ka1',
  啡: 'fei1',
  茶: 'cha2',
  水: 'shui3',
  杯: 'bei1',
  两: 'liang3',
  是: 'shi4',
  事: 'shi4',
  不: 'bu4',
  叫: 'jiao4',
  大: 'da4',
  卫: 'wei4',
  你: 'ni3',
  好: 'hao3',
};
const soundOf = (char: string): string | null => SOUNDS[char] ?? null;
const noSounds = (): null => null;

function context(scenario: Scenario, sounds = soundOf): MatchContext {
  return { soundOf: sounds, slots: scenario.slots };
}

const cafe = (): Scenario => {
  const found = findScenario('cafe');
  if (!found) {
    throw new Error('no cafe scenario');
  }
  return found;
};

describe('matching', () => {
  it('splits speech and typed syllables', () => {
    expect(units('我要，咖啡！', soundOf).map((unit) => unit.char)).toEqual([
      '我',
      '要',
      '咖',
      '啡',
    ]);
    expect(units('wǒ yao4 ka fei', soundOf).map((unit) => unit.sound)).toEqual([
      'wo',
      'yao',
      'ka',
      'fei',
    ]);
    expect(units('20块', noSounds).map((unit) => unit.char)).toEqual(['20', '块']);
    expect(toneless('lǜ')).toBe('lv');
    expect(toneless('gwong2')).toBe('gwong');
    expect(splitSyllables('xiexie')).toEqual(['xie', 'xie']);
    expect(splitSyllables('zhongguo')).toEqual(['zhong', 'guo']);
    expect(splitSyllables('mgoi')).toEqual(['mgoi']);
  });

  it('scores exact, homophone, typed and padded answers', () => {
    const target = units('我要咖啡', soundOf);
    expect(similarity(units('我要咖啡', soundOf), target)).toBe(1);
    // A tone slip the recogniser wrote as another character.
    expect(similarity(units('我咬咖啡', soundOf), target)).toBeGreaterThan(0.9);
    expect(similarity(units('wo yao ka fei', soundOf), target)).toBe(1);
    expect(similarity(units('wǒ yào kāfēi', soundOf), target)).toBe(1);
    expect(similarity(units('woyao kafei', soundOf), target)).toBe(1);
    expect(similarity(units('你好我要咖啡', soundOf), target)).toBeGreaterThan(0.8);
    expect(similarity(units('茶', soundOf), target)).toBeLessThan(0.3);
    expect(similarity([], target)).toBe(0);
  });

  it('fills list, number and name slots', () => {
    const scenario = cafe();
    const items = nodeOf(scenario, 'greet').intents;
    const drink = bestMatch('我想喝茶', items, (intent) => intent.accept, context(scenario));
    expect(drink?.score).toBe(1);
    expect(drink?.slots).toEqual({ drink: '茶' });
    const cups = bestMatch(
      '我要三杯',
      nodeOf(scenario, 'howmany').intents,
      (intent) => intent.accept,
      context(scenario),
    );
    expect(cups?.slots).toEqual({ number: '三' });
    expect(cups?.score).toBe(1);
    const intro = findScenario('intro');
    if (!intro) {
      throw new Error('no intro');
    }
    const name = bestMatch(
      '我叫大卫',
      nodeOf(intro, 'name').intents,
      (intent) => intent.accept,
      context(intro),
    );
    expect(name?.slots).toEqual({ name: '大卫' });
    const typed = bestMatch(
      'wo jiao Anna',
      nodeOf(intro, 'name').intents,
      (intent) => intent.accept,
      context(intro),
    );
    expect(typed?.score).toBe(1);
    expect(typed?.slots).toEqual({ name: 'Anna' });
  });

  it('does not take a drink the café does not have', () => {
    const scenario = cafe();
    const match = bestMatch(
      '我想喝牛奶',
      nodeOf(scenario, 'greet').intents,
      (intent) => intent.accept,
      context(scenario),
    );
    expect(match?.score ?? 0).toBeLessThan(MATCH_THRESHOLD);
  });

  it('fills templates', () => {
    expect(fillTemplate('好的，{drink}。', { drink: '茶' })).toBe('好的，茶。');
    expect(fillTemplate('{missing}', {})).toBe('{missing}');
    expect(slotsIn('我要{number}杯{drink}')).toEqual(['number', 'drink']);
  });
});

describe('a conversation', () => {
  it('plays the café from start to end', () => {
    const scenario = cafe();
    let state = startDialogue(scenario);
    expect(state.turns[0]?.text).toBe('你好！你想喝什么？');
    const say = (text: string, helped = false): string => {
      const result = respond(scenario, state, text, context(scenario), { helped });
      state = result.state;
      return result.outcome.kind;
    };
    expect(say('我想喝茶')).toBe('matched');
    expect(state.turns[state.turns.length - 1]?.text).toBe('好的，茶。你要几杯？');
    expect(say('两杯')).toBe('matched');
    expect(say('不要，谢谢')).toBe('matched');
    expect(state.node).toBe('price');
    expect(say('多少钱', true)).toBe('matched');
    expect(state.node).toBe('price-again');
    expect(state.helped).toEqual(['对不起，多少钱？']);
    expect(say('好的')).toBe('matched');
    expect(state.done).toBe(true);
    expect(say('你好')).toBe('silent');
  });

  it('asks "did you mean" below the threshold, and takes the suggestion', () => {
    const scenario = cafe();
    let state = startDialogue(scenario);
    const result = respond(scenario, state, '我想喝牛奶', context(scenario));
    expect(result.outcome.kind).toBe('unsure');
    state = result.state;
    expect(state.misses).toBe(1);
    expect(state.turns[state.turns.length - 1]).toMatchObject({ who: 'learner', unsure: true });
    expect(state.node).toBe('greet');
    if (result.outcome.kind !== 'unsure') {
      throw new Error('expected unsure');
    }
    state = acceptSuggestion(scenario, state, result.outcome.suggestion);
    expect(state.node).toBe('howmany');
    expect(state.helped).toEqual(['我想喝咖啡。']);
    expect(state.turns[state.turns.length - 2]).toMatchObject({
      helped: true,
      text: '我想喝咖啡。',
    });
    expect(respond(scenario, state, '  ', context(scenario)).outcome.kind).toBe('silent');
  });

  it('remembers the name and drops an empty one', () => {
    const intro = findScenario('intro');
    if (!intro) {
      throw new Error('no intro');
    }
    let state = startDialogue(intro);
    state = respond(intro, state, '你好', context(intro)).state;
    state = respond(intro, state, '我叫大卫', context(intro)).state;
    expect(state.turns[state.turns.length - 1]?.text).toBe('你好，大卫！你是学生吗？');
    expect(fillLine(intro, '你好，{name}！', {})).toBe('你好，！');
    expect(suggestions(intro, state).map((item) => item.text)).toEqual([
      '是，我是学生。',
      '不是，我不是学生。',
    ]);
  });
});

describe('the scenarios', () => {
  it('come in course order, Mandarin first, each language in its own run', () => {
    const orders = SCENARIOS.map((scenario) => scenario.order);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    expect(new Set(orders).size).toBe(orders.length);
    expect(SCENARIOS.slice(0, 4).map((scenario) => scenario.id)).toEqual([
      'intro',
      'cafe',
      'work',
      'birthday-dinner',
    ]);
    expect(scenariosFor('cantonese').map((scenario) => scenario.id)).toEqual(['dimsum', 'taxi-hk']);
    expect(scenariosFor('both')).toHaveLength(SCENARIOS.length);
    expect(nextScenario('cafe')?.id).toBe('work');
    expect(nextScenario('morning-chat')?.id).toBe('shopping');
    expect(nextScenario('taxi-hk')).toBeNull();
  });

  it('reject broken graphs', () => {
    const broken = {
      id: 'broken',
      title: { en: 'Broken', zh: '坏' },
      goal: 'x',
      lang: 'zh-Hans',
      unit: 'hsk1-u1',
      order: 9,
      start: 'a',
      nodes: {
        a: {
          buddy: { text: '你好', translation: 'Hi' },
          intents: [
            { id: 'x', accept: ['你好'], next: 'b', model: '你好', modelTranslation: 'Hi' },
          ],
        },
        b: { buddy: { text: '好', translation: 'OK' }, intents: [] },
        c: { buddy: { text: '{drink}', translation: 'x' }, end: true },
      },
    };
    const result = scenarioSchema.safeParse(broken);
    expect(result.success).toBe(false);
    const messages = result.error?.issues.map((issue) => issue.message).join('\n') ?? '';
    expect(messages).toContain('node "b" has no intents');
    expect(messages).toContain('node "c" cannot be reached');
    expect(messages).toContain('unknown slot {drink}');
  });

  // Without any help from sounds, every phrasing must lead to its own intent and
  // every model answer must match: the content can be trusted however the
  // learner's device reads characters.
  for (const scenario of SCENARIOS) {
    it(`${scenario.id}: every phrasing reaches its own intent`, () => {
      const plain = context(scenario, noSounds);
      const sample = (template: string): string =>
        fillTemplate(template, {
          number: '两',
          time: '三点',
          name: '大卫',
          ...Object.fromEntries(
            Object.entries(scenario.slots).map(([name, values]) => [name, values[0] ?? '']),
          ),
        });
      for (const [id, item] of Object.entries(scenario.nodes)) {
        for (const intent of item.intents) {
          for (const phrasing of [...intent.accept, intent.model]) {
            const said = sample(phrasing);
            const match = bestMatch(said, item.intents, (choice) => choice.accept, plain);
            expect(match?.item.id, `${id}: "${said}"`).toBe(intent.id);
            expect(match?.score ?? 0, `${id}: "${said}"`).toBeGreaterThanOrEqual(0.9);
          }
        }
      }
    });
  }
});
