import { describe, expect, it } from 'vitest';
import { directParts, parseIds } from '../../src/engines/chars/chars';
import { fixtureChars } from './fixtures';

describe('characters', () => {
  it('parses ideographic description sequences', () => {
    expect(parseIds('⿰女子')).toEqual({ op: '⿰', parts: [{ char: '女' }, { char: '子' }] });
    expect(parseIds('⿱⿰木木木')).toEqual({
      op: '⿱',
      parts: [{ op: '⿰', parts: [{ char: '木' }, { char: '木' }] }, { char: '木' }],
    });
    expect(parseIds('⿲彳亍？')).toEqual({
      op: '⿲',
      parts: [{ char: '彳' }, { char: '亍' }, { char: '？' }],
    });
    expect(parseIds('')).toBeNull();
  });

  it('reads character data', () => {
    const chars = fixtureChars();
    const good = chars.get('好');
    expect(good?.etymology).toEqual({
      type: 'ideographic',
      hint: 'A woman with a son',
      semantic: '',
      phonetic: '',
    });
    expect(good?.pinyin).toEqual(['hǎo', 'hào']);
    expect(good && directParts(good)).toEqual(['女', '子']);
    const work = chars.get('工');
    expect(work && directParts(work)).toEqual(['一']);
  });

  it('lists the characters built from a part, most common first', () => {
    const chars = fixtureChars();
    expect(chars.containing('女')).toEqual(['好', '她', '妈']);
    expect(chars.containing('马')).toEqual(['妈']);
    expect(chars.allParts('妈')).toEqual(['女', '马']);
    expect(chars.containing('火')).toEqual([]);
  });
});
