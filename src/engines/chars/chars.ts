/** One character, from Make Me a Hanzi with HSK levels and Cantonese readings. */
export interface CharInfo {
  char: string;
  definition: string;
  pinyin: string[];
  /** Ideographic description sequence, e.g. "⿰亻尔"; "" when unknown. */
  decomposition: string;
  radical: string;
  etymology: {
    type: 'ideographic' | 'pictographic' | 'pictophonetic' | '';
    hint: string;
    semantic: string;
    phonetic: string;
  };
  /** HSK 3.0 character level (reading), 0 when not on the list. */
  hsk: number;
  /** HSK 3.0 level at which the character should be written by hand. */
  hskWriting: number;
  jyutping: string[];
  frequency: number;
}

type Row = [
  string,
  string[],
  string,
  string,
  string,
  string,
  string,
  string,
  number,
  number,
  string[],
  number,
];

const IDS_OPERATORS = '⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻';
const TERNARY = '⿲⿳';

export type IdsNode = { op: string; parts: IdsNode[] } | { char: string };

/** Parses an ideographic description sequence into a tree. Unknown parts are "？". */
export function parseIds(ids: string): IdsNode | null {
  const symbols = Array.from(ids);
  let at = 0;
  const read = (): IdsNode => {
    const symbol = symbols[at] ?? '？';
    at += 1;
    if (IDS_OPERATORS.includes(symbol)) {
      const count = TERNARY.includes(symbol) ? 3 : 2;
      const parts: IdsNode[] = [];
      for (let i = 0; i < count; i += 1) {
        parts.push(read());
      }
      return { op: symbol, parts };
    }
    return { char: symbol };
  };
  if (symbols.length === 0) {
    return null;
  }
  return read();
}

/** The parts a character is drawn from, one level down: "好" → 女, 子. */
export function directParts(info: CharInfo): string[] {
  const tree = parseIds(info.decomposition);
  if (!tree || 'char' in tree) {
    return [];
  }
  const out: string[] = [];
  const visit = (node: IdsNode): void => {
    if ('char' in node) {
      if (node.char !== '？' && node.char !== info.char) {
        out.push(node.char);
      }
    } else {
      node.parts.forEach(visit);
    }
  };
  visit(tree);
  return out;
}

export class CharTable {
  private readonly table = new Map<string, CharInfo>();
  private containsIndex: Map<string, string[]> | null = null;

  constructor(infos: Iterable<CharInfo>) {
    for (const info of infos) {
      this.table.set(info.char, info);
    }
  }

  get(char: string): CharInfo | null {
    return this.table.get(char) ?? null;
  }

  get size(): number {
    return this.table.size;
  }

  /** Every part, all the way down: "鸭" → 甲, 鸟 and their parts. */
  allParts(char: string, seen = new Set<string>()): string[] {
    const info = this.table.get(char);
    if (!info) {
      return [];
    }
    const out: string[] = [];
    for (const part of directParts(info)) {
      if (!seen.has(part)) {
        seen.add(part);
        out.push(part, ...this.allParts(part, seen));
      }
    }
    return out;
  }

  /** Characters built from this one, most common first: "女" → 好, 她, 妈… */
  containing(char: string, limit = 24): string[] {
    if (!this.containsIndex) {
      this.containsIndex = new Map();
      for (const other of this.table.keys()) {
        for (const part of new Set(this.allParts(other))) {
          const list = this.containsIndex.get(part);
          if (list) {
            list.push(other);
          } else {
            this.containsIndex.set(part, [other]);
          }
        }
      }
      for (const list of this.containsIndex.values()) {
        list.sort(
          (a, b) => (this.table.get(b)?.frequency ?? 0) - (this.table.get(a)?.frequency ?? 0),
        );
      }
    }
    return (this.containsIndex.get(char) ?? []).slice(0, limit);
  }
}

/** Reads core/chars.json from the content build. */
export function parseChars(json: unknown): CharTable {
  const record = json as { chars?: Record<string, Row> };
  const infos: CharInfo[] = [];
  for (const [char, row] of Object.entries(record.chars ?? {})) {
    const [
      definition,
      pinyin,
      decomposition,
      radical,
      type,
      hint,
      semantic,
      phonetic,
      hsk,
      hskWriting,
      jyutping,
      frequency,
    ] = row;
    infos.push({
      char,
      definition,
      pinyin,
      decomposition,
      radical,
      etymology: {
        type: (['ideographic', 'pictographic', 'pictophonetic'].includes(type)
          ? type
          : '') as CharInfo['etymology']['type'],
        hint,
        semantic,
        phonetic,
      },
      hsk,
      hskWriting,
      jyutping,
      frequency,
    });
  }
  return new CharTable(infos);
}
