/**
 * Flashcards in and out: Anki text files (tab-separated, with Anki's own
 * header lines), Pleco flashcard text, and plain word lists. Exports carry
 * the words, not the review history; imports start new cards.
 */

export interface FlashcardWord {
  simplified: string;
  traditional: string;
  /** Pinyin with tone marks or numbers. */
  pinyin: string;
  jyutping: string;
  gloss: string;
  sentence: string;
  source: string;
  tags: readonly string[];
}

/** Tabs and line breaks would split a field, so they become spaces. */
function field(value: string): string {
  return value.replace(/[\t\r\n]+/g, ' ').trim();
}

const ANKI_COLUMNS = [
  'Simplified',
  'Traditional',
  'Pinyin',
  'Jyutping',
  'Meaning',
  'Sentence',
  'Source',
  'Tags',
];

/** A text file Anki 2.1.55 or later imports as notes, one per word. */
export function toAnkiTsv(words: readonly FlashcardWord[]): string {
  const lines = [
    '#separator:tab',
    '#html:false',
    `#columns:${ANKI_COLUMNS.join('\t')}`,
    `#tags column:${String(ANKI_COLUMNS.length)}`,
  ];
  for (const word of words) {
    lines.push(
      [
        word.simplified,
        word.traditional,
        word.pinyin,
        word.jyutping,
        word.gloss,
        word.sentence,
        word.source,
        word.tags.map((tag) => tag.replace(/\s+/g, '_')).join(' '),
      ]
        .map(field)
        .join('\t'),
    );
  }
  return `${lines.join('\n')}\n`;
}

/** Pleco's flashcard import format: a category line, then "简[繁]<tab>pinyin<tab>meaning". */
export function toPlecoText(words: readonly FlashcardWord[], category: string): string {
  const lines = [`//${field(category)}`];
  for (const word of words) {
    const hanzi =
      word.traditional && word.traditional !== word.simplified
        ? `${word.simplified}[${word.traditional}]`
        : word.simplified;
    lines.push([hanzi, word.pinyin, word.gloss].map(field).join('\t'));
  }
  return `${lines.join('\n')}\n`;
}

export interface ImportedWord {
  word: string;
  /** The other script's form, when the file gives one. */
  traditional?: string;
  reading?: string;
  gloss?: string;
}

const HAN = /\p{Script=Han}/u;
const HAN_RUN = /\p{Script=Han}+/gu;
/** Pinyin or Jyutping: Latin letters with tone numbers or marks, nothing else. */
const READING =
  /^[a-zA-ZüÜāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ:]+[1-6]?(?:[\s'-]+[a-zA-ZüÜāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ:]+[1-6]?)*$/;

/** Splits one line of CSV or similar, honouring double quotes. */
export function splitLine(line: string, separator: string): string[] {
  if (separator === '\t' || !line.includes('"')) {
    return line.split(separator);
  }
  const out: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i] ?? '';
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        current += char;
      }
    } else if (char === '"' && current.trim() === '') {
      quoted = true;
      current = '';
    } else if (char === separator) {
      out.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  out.push(current);
  return out;
}

const SEPARATORS: Record<string, string> = {
  tab: '\t',
  comma: ',',
  semicolon: ';',
  pipe: '|',
  space: ' ',
  colon: ':',
};

function detectSeparator(lines: readonly string[]): string | null {
  const sample = lines.slice(0, 20);
  for (const separator of ['\t', ';', ',']) {
    if (sample.some((line) => line.includes(separator))) {
      return separator;
    }
  }
  return null;
}

/** "工作[工作]" or "学习[學習]" as Pleco writes it. */
function splitForms(value: string): { word: string; traditional?: string } {
  const match = /^([^[\]]+)\[([^[\]]+)\]$/.exec(value.trim());
  if (match?.[1] && match[2]) {
    return { word: match[1].trim(), traditional: match[2].trim() };
  }
  return { word: value.trim() };
}

function stripHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fromFields(
  fields: readonly string[],
  named: readonly string[] | null,
): ImportedWord | null {
  const cells = fields.map(stripHtml);
  if (named) {
    const at = (name: string): string => {
      const index = named.findIndex((column) => column.toLowerCase() === name);
      return index >= 0 ? (cells[index] ?? '') : '';
    };
    const simplified = at('simplified') || at('hanzi') || at('word');
    if (HAN.test(simplified)) {
      const out: ImportedWord = { word: simplified };
      const traditional = at('traditional');
      const reading = at('pinyin') || at('jyutping');
      const gloss = at('meaning') || at('definition') || at('english');
      if (traditional) out.traditional = traditional;
      if (reading) out.reading = reading;
      if (gloss) out.gloss = gloss;
      return out;
    }
  }
  const hanIndex = cells.findIndex((cell) => HAN.test(cell));
  const hanCell = cells[hanIndex];
  if (hanCell === undefined) {
    return null;
  }
  const forms = splitForms(hanCell);
  const out: ImportedWord = { word: forms.word };
  if (forms.traditional !== undefined && forms.traditional !== forms.word) {
    out.traditional = forms.traditional;
  }
  const rest = cells.filter((cell, i) => i !== hanIndex && cell !== '');
  const next = cells[hanIndex + 1] ?? '';
  // A second Chinese column right after the first is the traditional form.
  if (out.traditional === undefined && HAN.test(next) && !READING.test(next)) {
    if (next !== forms.word && Array.from(next).length === Array.from(forms.word).length) {
      out.traditional = next;
    }
  }
  const reading = rest.find(
    (cell) => READING.test(cell) && /[1-6āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(cell),
  );
  if (reading) {
    out.reading = reading;
  }
  const gloss = rest.find((cell) => cell !== reading && !HAN.test(cell) && /[a-zA-Z]/.test(cell));
  if (gloss) {
    out.gloss = gloss;
  }
  return out;
}

/**
 * Reads words from an Anki export, a Pleco flashcard file, a CSV/TSV sheet or
 * a plain list. Rows without Chinese are skipped; each word is kept once.
 */
export function parseWordList(text: string): ImportedWord[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  let separator: string | null = null;
  let named: string[] | null = null;
  const body: string[] = [];
  for (const line of lines) {
    if (line.startsWith('#')) {
      const header = /^#(\w[\w ]*):(.*)$/.exec(line);
      if (header?.[1] === 'separator') {
        const name = (header[2] ?? '').trim().toLowerCase();
        separator = SEPARATORS[name] ?? (name.length === 1 ? name : separator);
      } else if (header?.[1] === 'columns') {
        named = (header[2] ?? '').split(separator ?? '\t').map((column) => column.trim());
      }
      continue;
    }
    if (line.startsWith('//') || line.trim() === '') {
      continue;
    }
    body.push(line);
  }
  separator ??= detectSeparator(body);
  if (named && separator !== '\t' && named.length === 1) {
    named = named[0]?.split(separator ?? ',').map((column) => column.trim()) ?? null;
  }
  const seen = new Set<string>();
  const out: ImportedWord[] = [];
  const keep = (word: ImportedWord | null): void => {
    if (word && word.word !== '' && !seen.has(word.word)) {
      seen.add(word.word);
      out.push(word);
    }
  };
  for (const line of body) {
    if (separator === null || (named === null && !/[a-zA-Z]/.test(line))) {
      // A plain list: every run of Chinese characters is a word.
      for (const run of line.match(HAN_RUN) ?? []) {
        keep({ word: run });
      }
    } else {
      keep(fromFields(splitLine(line, separator), named));
    }
  }
  return out;
}

/** File name for an export made now, e.g. chinese-words-anki-2026-12-11.txt. */
export function flashcardFileName(kind: 'anki' | 'pleco', now: Date): string {
  return `chinese-words-${kind}-${now.toISOString().slice(0, 10)}.txt`;
}
