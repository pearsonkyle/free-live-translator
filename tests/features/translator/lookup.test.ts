import { afterEach, describe, expect, it } from 'vitest';
import { chineseTarget, textOffsetAt } from '../../../src/features/translator/lookup';

function row(html: string): HTMLLIElement {
  const li = document.createElement('li');
  li.innerHTML = html;
  document.body.append(li);
  return li;
}

afterEach(() => {
  document.body.replaceChildren();
  delete (document as unknown as { caretPositionFromPoint?: unknown }).caretPositionFromPoint;
});

describe('tap-to-learn in the transcript', () => {
  it('finds Chinese text, but not buttons or English', () => {
    const li = row(
      '<span class="text" lang="zh">我们在银行工作</span><span class="english" lang="en">We work</span><button><span lang="zh">读</span></button>',
    );
    const [chinese, english] = li.querySelectorAll('span');
    expect(chineseTarget(chinese ?? null, li)).toBe(chinese);
    expect(chineseTarget(english ?? null, li)).toBeNull();
    expect(chineseTarget(li.querySelector('button span'), li)).toBeNull();
  });

  it('measures the tapped offset from the caret under the point', () => {
    const li = row('<span lang="zh-Hans">我们在银行工作</span>');
    const span = li.querySelector('span');
    const node = span?.firstChild;
    if (!span || !node) {
      throw new Error('no text');
    }
    (document as unknown as Record<string, unknown>)['caretPositionFromPoint'] = () => ({
      offsetNode: node,
      offset: 4,
    });
    expect(textOffsetAt(span, 10, 10)).toBe(4);
  });

  it('gives up when the browser cannot place the caret', () => {
    const li = row('<span lang="zh">你好</span>');
    const span = li.querySelector('span');
    expect(span && textOffsetAt(span, 1, 1)).toBeNull();
  });
});
