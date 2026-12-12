/**
 * Tap-to-learn in the transcript: finds which character of a line was tapped,
 * without changing the line's markup (it stays plain text).
 */

interface CaretDocument {
  caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  caretRangeFromPoint?: (x: number, y: number) => Range | null;
}

/** The node and offset under a point, in browsers that can tell. */
function caretAt(doc: Document, x: number, y: number): { node: Node; offset: number } | null {
  const caret = doc as unknown as CaretDocument;
  if (typeof caret.caretPositionFromPoint === 'function') {
    const position = caret.caretPositionFromPoint(x, y);
    return position ? { node: position.offsetNode, offset: position.offset } : null;
  }
  if (typeof caret.caretRangeFromPoint === 'function') {
    const range = caret.caretRangeFromPoint(x, y);
    return range ? { node: range.startContainer, offset: range.startOffset } : null;
  }
  return null;
}

/**
 * The offset in `element`'s text of the character at (x, y). Null when the
 * browser cannot tell or the point is outside the element.
 */
export function textOffsetAt(element: Element, x: number, y: number): number | null {
  const doc = element.ownerDocument;
  const caret = caretAt(doc, x, y);
  if (!caret || !element.contains(caret.node)) {
    return null;
  }
  const range = doc.createRange();
  range.selectNodeContents(element);
  range.setEnd(caret.node, caret.offset);
  return range.toString().length;
}

/** The Chinese text element tapped inside a transcript row, if any. */
export function chineseTarget(target: EventTarget | null, row: Element): HTMLElement | null {
  if (!(target instanceof Element) || target.closest('button, a') !== null) {
    return null;
  }
  const element = target.closest<HTMLElement>('[lang]');
  if (!element || element === row || !row.contains(element) || !element.lang.startsWith('zh')) {
    return null;
  }
  return element;
}
