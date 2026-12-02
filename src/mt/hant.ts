import { HK_CHARACTERS, HK_PHRASES, ST_CHARACTERS, ST_PHRASES } from './hantData';

/** A replacement table, matched longest first. */
export interface Table {
  map: Map<string, string>;
  /** Longest key, in code points. */
  maxLength: number;
}

/** Reads one or more "from to|from to" lists; later lists win on a clash. */
export function parseTable(...sources: string[]): Table {
  const map = new Map<string, string>();
  let maxLength = 1;
  for (const source of sources) {
    for (const entry of source.split('|')) {
      const [from, to] = entry.split(' ');
      if (from && to) {
        map.set(from, to);
        maxLength = Math.max(maxLength, Array.from(from).length);
      }
    }
  }
  return { map, maxLength };
}

/** Replaces the longest matching key at each position, left to right. */
export function convertWith(text: string, table: Table): string {
  // Code points, not UTF-16 units: the tables include characters outside the BMP.
  const chars = Array.from(text);
  let out = '';
  let i = 0;
  while (i < chars.length) {
    let matched = false;
    for (let length = Math.min(table.maxLength, chars.length - i); length > 0; length--) {
      const replacement = table.map.get(chars.slice(i, i + length).join(''));
      if (replacement !== undefined) {
        out += replacement;
        i += length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      out += chars[i] ?? '';
      i++;
    }
  }
  return out;
}

let tables: { traditional: Table; hongKong: Table } | null = null;

/**
 * Simplified Chinese to Hong Kong Traditional, as OpenCC's s2hk does: phrases
 * first so that 头发 becomes 頭髮 but 出发 becomes 出發, then Hong Kong forms.
 * The tables are built on first use (about 14,000 entries).
 */
export function toHongKong(text: string): string {
  tables ??= {
    traditional: parseTable(ST_CHARACTERS, ST_PHRASES),
    hongKong: parseTable(HK_CHARACTERS, HK_PHRASES),
  };
  return convertWith(convertWith(text, tables.traditional), tables.hongKong);
}
