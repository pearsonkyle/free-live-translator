import { describe, expect, it, vi } from 'vitest';
import { Turns } from '../../../src/features/translator/turns';
import { MAX_SOURCE_LENGTH, type MtRequest } from '../../../src/mt/types';

const english = (id: number, text = 'Where is the station?') => ({
  id,
  text,
  lang: 'en' as const,
  target: 'cantonese' as const,
});
const answer = (id: number, text = '車站在哪裡？') => ({
  type: 'translation' as const,
  id,
  text,
  ms: 30,
});

describe('bilingual turns', () => {
  it('retains ten cold-start turns without overrunning the worker', () => {
    const turns = new Turns();
    const sent: MtRequest[] = [];
    for (let id = 0; id < 10; id++) turns.add(english(id));
    turns.ready((message) => {
      sent.push(message);
    });
    expect(sent).toHaveLength(3);
    for (let id = 0; id < 10; id++) {
      expect(sent[id]).toMatchObject({ id, direction: 'en-zh', target: 'cantonese' });
      expect(turns.receive(answer(id), vi.fn())).toEqual(answer(id));
    }
    expect(sent).toHaveLength(10);
  });
  it('supersedes drafts across languages and never revives a cleared turn', () => {
    const turns = new Turns();
    const sent = vi.fn();
    const show = vi.fn();
    turns.ready(sent);
    turns.update(english(0));
    turns.update(english(1));
    turns.update({ id: 2, lang: 'yue', text: '唔該', target: null });
    expect(sent).toHaveBeenCalledTimes(1);
    turns.receive(answer(0), show);
    expect(show).not.toHaveBeenCalled();
    expect(sent).toHaveBeenLastCalledWith(expect.objectContaining({ id: 2, direction: 'zh-en' }));
    turns.receive(answer(2, 'Thank you'), show);
    expect(show).toHaveBeenCalledWith('Thank you');
    turns.add(english(3));
    turns.clear();
    expect(turns.receive(answer(3), show)).toBeNull();
  });
  it('assembles long utterances on the original row', () => {
    const turns = new Turns();
    const sent = vi.fn();
    turns.ready(sent);
    turns.add(english(9, 'a'.repeat(MAX_SOURCE_LENGTH - 2) + '. More'));
    expect(turns.receive(answer(9, '第一。'), vi.fn())).toBeNull();
    expect(sent).toHaveBeenLastCalledWith(expect.objectContaining({ id: 9, text: 'More' }));
    expect(turns.receive(answer(9, '第二。'), vi.fn())).toMatchObject({
      id: 9,
      text: '第一。第二。',
      ms: 60,
    });
  });
});
