// Builds the learning content the app serves from its own origin:
//
//   public/content/manifest.json        every file below, with size and SHA-256
//   public/content/core/...             precached: HSK words + common words,
//                                       all characters, pictures, stroke order
//                                       for the HSK 1-4 characters
//   public/content/dictionary/...       optional pack: the rest of CC-CEDICT
//   public/content/strokes/...          optional pack: stroke order for every character
//   public/content/core/shapes.*        look-alikes and shape search, common characters
//   public/content/lookalikes/...       optional pack: the same for every character
//   public/content/sounds/...           optional pack: recorded word sounds, copied
//                                       from content/sounds/zh (scripts/sounds/)
//   public/content/licences/...         licence texts of the data sources
//
// Sources are pinned (commit or version + SHA-256) and cached in .cache/content.
// Nothing here is committed to git. Run with: npm run content
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildShapes, CONFUSABLES } from './shapes.mjs';
import { fixCharacterJyutping } from './jyutping-readings.mjs';

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = join(root, '.cache', 'content');
const outDir = join(root, 'public', 'content');

/** Bump when the output format changes, so that the app knows. */
const FORMAT = 1;

const HSK_COMMIT = '4ff9e3915ce87baaecd7ebe263085573a4ea3192';
const JIEBA_COMMIT = '67fa2e36e72f69d9134b8a1037b83fbb070b9775';
const MMAH_COMMIT = 'bddc96d41bef78427ed0e034e9f7e31d71fd1b92';
const OPENMOJI_COMMIT = '2626daf9a485dae485c32dbcd01bc51b742c3009';

const raw = (repo, commit, path) => `https://raw.githubusercontent.com/${repo}/${commit}/${path}`;

const SOURCES = {
  cedict: {
    url: 'https://registry.npmjs.org/cc-cedict/-/cc-cedict-1.1.1.tgz',
    sha256: '50e6cca2c2dd84057d618fa8e1a50dc7ef7c6e273d4c5e69df032ecfc358f1d3',
    file: 'cc-cedict-1.1.1.tgz',
  },
  hsk: {
    url: raw('ivankra/hsk30', HSK_COMMIT, 'hsk30.csv'),
    sha256: '8c2b73f74776240bcf154624730fc6fb2c42c254d5c5d0f88943878b8e575b9b',
    file: 'hsk30.csv',
  },
  hskChars: {
    url: raw('ivankra/hsk30', HSK_COMMIT, 'hsk30-chars.csv'),
    sha256: '8c5957108e6dafd120be10518a827a4d834ea3ce29acbfedeff1022cd7d05280',
    file: 'hsk30-chars.csv',
  },
  hskLicence: {
    url: raw('ivankra/hsk30', HSK_COMMIT, 'LICENSE'),
    sha256: '9cd70c000ea23c899e71b2cbe7c28e18c60937f6e74d1b344d2923f6bddae44a',
    file: 'hsk30-LICENSE',
  },
  jieba: {
    url: raw('fxsjy/jieba', JIEBA_COMMIT, 'jieba/dict.txt'),
    sha256: '7197c3211ddd98962b036cdf40324d1ea2bfaa12bd028e68faa70111a88e12a8',
    file: 'jieba-dict.txt',
  },
  jiebaLicence: {
    url: raw('fxsjy/jieba', JIEBA_COMMIT, 'LICENSE'),
    sha256: '18ba0984839f85853b29fadaf992f7dba8fd0ca0fbeae34de2b8735222dc7a37',
    file: 'jieba-LICENSE',
  },
  mmah: {
    url: raw('skishore/makemeahanzi', MMAH_COMMIT, 'dictionary.txt'),
    sha256: '744bb05d5b0742e9ee35c37791f94d56a173349b3367569e7ca11e510364d203',
    file: 'makemeahanzi-dictionary.txt',
  },
  mmahCopying: {
    url: raw('skishore/makemeahanzi', MMAH_COMMIT, 'COPYING'),
    sha256: '26fa6b699b32401de4b75a4af574c2e0a99b3df6cb12df9313d257ee4634359c',
    file: 'makemeahanzi-COPYING',
  },
  mmahLgpl: {
    url: raw('skishore/makemeahanzi', MMAH_COMMIT, 'LGPL'),
    sha256: 'eeb6fd06beac4a94a12ffb66876ecd6af68d5b6f38650d5f11aa90125933098b',
    file: 'makemeahanzi-LGPL',
  },
};

/** Words kept in the precached core besides every HSK word and character. */
const CORE_COMMON_WORDS = 30000;
/** Core word files are split so each stays well under the service worker's 2 MiB limit. */
const WORDS_PER_FILE = 12000;
const PACK_WORDS_PER_FILE = 25000;
const CORE_STROKE_BUCKETS = 16;
const PACK_STROKE_BUCKETS = 64;
/** HSK character levels whose stroke order is in the core. */
const CORE_STROKE_LEVEL = 4;
/** Look-alikes in the core: this many of the most frequent characters, plus HSK ones. */
const CORE_SHAPE_CHARS = 3500;

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

async function fetchSource({ url, sha256: expected, file }) {
  const path = join(cacheDir, file);
  if (existsSync(path) && sha256(await readFile(path)) === expected) {
    return path;
  }
  console.log(`Downloading ${url}`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${response.status}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  const actual = sha256(bytes);
  if (actual !== expected) {
    throw new Error(`${url}: SHA-256 ${actual}, expected ${expected}`);
  }
  await writeFile(path, bytes);
  return path;
}

/** RFC 4180 CSV: quoted fields may hold commas, newlines and doubled quotes. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') {
        i += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows;
  return body
    .filter((cells) => cells.length > 1)
    .map((cells) => Object.fromEntries(header.map((name, i) => [name, cells[i] ?? ''])));
}

const HAN = /\p{Script=Han}/u;

/** "愛好|爱好[ai4 hao4]" → { simplified: "爱好", pinyin: "ai4 hao4" }. */
function parseCedictRef(ref) {
  const match = /^([^|[]+)\|([^[]+)\[([^\]]+)\]$/.exec(ref.trim());
  return match ? { simplified: match[2], pinyin: match[3].toLowerCase() } : null;
}

function hskLevel(value) {
  return value === '7-9' ? 7 : Number(value);
}

async function loadCedict() {
  const tarball = await fetchSource(SOURCES.cedict);
  const dir = join(cacheDir, 'cc-cedict');
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  execFileSync('tar', ['-xzf', tarball, '-C', dir, 'package/data/all.js']);
  const module = await import(pathToFileURL(join(dir, 'package', 'data', 'all.js')).href);
  return module.default.all.map(([traditional, simplified, pinyin, definitions]) => ({
    traditional,
    simplified,
    pinyin: pinyin.trim(),
    definitions: (Array.isArray(definitions) ? definitions : [definitions])
      .map((text) => text.replaceAll('/', ';').replaceAll('\t', ' ').trim())
      .filter(Boolean),
  }));
}

async function loadFrequencies() {
  const text = await readFile(await fetchSource(SOURCES.jieba), 'utf8');
  const frequencies = new Map();
  for (const line of text.split('\n')) {
    const [word, count] = line.split(' ');
    if (word && count) {
      frequencies.set(word, Math.max(frequencies.get(word) ?? 0, Number(count)));
    }
  }
  return frequencies;
}

async function loadHsk() {
  const rows = parseCsv(await readFile(await fetchSource(SOURCES.hsk), 'utf8'));
  /** "simplified pinyin" or "simplified" → level. */
  const levels = new Map();
  const note = (key, level) => {
    if (!levels.has(key) || levels.get(key) > level) {
      levels.set(key, level);
    }
  };
  for (const row of rows) {
    const level = hskLevel(row.Level);
    const refs = row.CEDICT ? row.CEDICT.split(/[,，]\s*/) : [];
    for (const ref of refs) {
      const parsed = parseCedictRef(ref);
      if (parsed) {
        note(`${parsed.simplified} ${parsed.pinyin}`, level);
        note(parsed.simplified, level);
      }
    }
    for (const simplified of row.Simplified.split('|')) {
      note(simplified.trim(), level);
    }
  }
  const charRows = parseCsv(await readFile(await fetchSource(SOURCES.hskChars), 'utf8'));
  const charLevels = new Map(
    charRows.map((row) => [row.Hanzi, [hskLevel(row.Level), hskLevel(row.WritingLevel || '0')]]),
  );
  return { levels, charLevels };
}

const NOISE =
  /^(?:(?:old |archaic |erhua |japanese |unofficial |\(old\) )?variant of|used in|see |surname )/i;

/** Order a word's readings: the HSK one first, then everyday ones before names and variants. */
function rankReading(entry, hskKeyLevel) {
  let score = 0;
  if (hskKeyLevel !== undefined) {
    // Readings on the HSK list come first, the earliest level first.
    score -= 200 - hskKeyLevel * 10;
  }
  if (/^[A-Z]/.test(entry.pinyin)) {
    score += 20;
  }
  if (entry.definitions.every((text) => NOISE.test(text))) {
    score += 40;
  }
  return score - Math.min(entry.definitions.length, 9);
}

function jyutpingFor(ToJyutping, word) {
  const list = ToJyutping.getJyutpingList(word);
  const syllables = [];
  for (const [char, reading] of list) {
    if (!HAN.test(char)) {
      continue;
    }
    if (!reading) {
      return '';
    }
    syllables.push(reading);
  }
  return syllables.join(' ');
}

const tsvLine = (entry) =>
  [
    entry.simplified,
    entry.traditional === entry.simplified ? '' : entry.traditional,
    entry.pinyin,
    entry.jyutping,
    entry.frequency || '',
    entry.hsk || '',
    entry.definitions.join('/'),
  ].join('\t');

function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

const written = [];

/** Writes a file named after its own hash; returns its manifest entry. */
async function emit(dir, stem, ext, data) {
  const bytes = Buffer.from(data);
  const hash = sha256(bytes);
  const path = `${dir}/${stem}.${hash.slice(0, 10)}.${ext}`;
  await mkdir(join(outDir, dir), { recursive: true });
  await writeFile(join(outDir, path), bytes);
  written.push(bytes.length);
  return { path, size: bytes.length, sha256: hash };
}

// ---------------------------------------------------------------------------
// Pictures: OpenMoji outlines, reduced to a few safe SVG elements.

const SVG_TAGS = new Set(['g', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect']);
const SVG_ATTRIBUTES = new Set([
  'd',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'width',
  'height',
  'points',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'transform',
  'fill-rule',
]);

function colour(value) {
  if (value === 'none') {
    return 'none';
  }
  const hex = value.toLowerCase();
  // The outline set is black lines on white fills; lines take the text colour, fills the surface.
  return hex === '#fff' || hex === '#ffffff' ? 'surface' : 'ink';
}

/** Parses the outline SVG into [tag, attributes, children] nodes, keeping only drawing elements. */
export function svgShapes(svg) {
  const rootNode = ['svg', {}, []];
  const stack = [rootNode];
  const tagPattern = /<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g;
  for (const match of svg.matchAll(tagPattern)) {
    const [, closing, tag, attributeText, selfClosing] = match;
    if (closing) {
      if (stack.length > 1 && stack.at(-1)[0] === tag) {
        stack.pop();
      }
      continue;
    }
    if (!SVG_TAGS.has(tag)) {
      continue;
    }
    const attributes = {};
    for (const [, name, value] of attributeText.matchAll(/([a-zA-Z][a-zA-Z0-9-]*)="([^"]*)"/g)) {
      if (SVG_ATTRIBUTES.has(name)) {
        attributes[name] = name === 'fill' || name === 'stroke' ? colour(value) : value;
      }
    }
    const node = [tag, attributes, []];
    stack.at(-1)[2].push(node);
    if (!selfClosing && tag === 'g') {
      stack.push(node);
    }
  }
  const compact = (node) => {
    const [tag, attributes, children] = node;
    return children.length ? [tag, attributes, children.map(compact)] : [tag, attributes];
  };
  return rootNode[2].map(compact);
}

function emojiFileNames(emoji) {
  const codes = [...emoji].map((ch) => ch.codePointAt(0).toString(16).toUpperCase());
  const withoutVariation = codes.filter((code) => code !== 'FE0F');
  return [...new Set([withoutVariation.join('-'), codes.join('-')])];
}

async function fetchPicture(emoji) {
  const dir = join(cacheDir, 'openmoji');
  await mkdir(dir, { recursive: true });
  for (const name of emojiFileNames(emoji)) {
    const path = join(dir, `${name}.svg`);
    if (existsSync(path)) {
      return { name, svg: await readFile(path, 'utf8') };
    }
    const response = await fetch(
      raw('hfg-gmuend/openmoji', OPENMOJI_COMMIT, `black/svg/${name}.svg`),
    );
    if (response.ok) {
      const svg = await response.text();
      await writeFile(path, svg);
      return { name, svg };
    }
  }
  throw new Error(`No OpenMoji outline for ${emoji} (${emojiFileNames(emoji).join(', ')})`);
}

async function buildPictures() {
  const curated = JSON.parse(await readFile(join(root, 'content', 'pictures.json'), 'utf8'));
  const shapes = {};
  const words = {};
  for (const [word, emoji] of Object.entries(curated.pictures)) {
    const { name, svg } = await fetchPicture(emoji);
    shapes[name] ??= svgShapes(svg);
    words[word] = name;
  }
  return { words, shapes };
}

// ---------------------------------------------------------------------------

async function main() {
  await mkdir(cacheDir, { recursive: true });
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  // Packs that are no longer built (the 0.26 study buddy) must not be served from an old checkout.
  await rm(join(outDir, 'buddy'), { recursive: true, force: true });
  const ToJyutping = require('to-jyutping').default ?? require('to-jyutping');

  console.log('Reading sources...');
  const [cedict, frequencies, hsk] = await Promise.all([
    loadCedict(),
    loadFrequencies(),
    loadHsk(),
  ]);

  // Words: CC-CEDICT with frequency, HSK level and Jyutping.
  const entries = cedict
    .filter((entry) => HAN.test(entry.simplified) && entry.definitions.length > 0)
    .map((entry, index) => {
      const key = `${entry.simplified} ${entry.pinyin.toLowerCase()}`;
      const exactLevel = hsk.levels.get(key);
      return {
        ...entry,
        index,
        frequency: frequencies.get(entry.simplified) ?? 0,
        hsk: exactLevel ?? 0,
        exactHsk: exactLevel,
      };
    });
  // A word on the HSK list whose reading did not match still counts at the word level.
  const bySimplified = new Map();
  for (const entry of entries) {
    const list = bySimplified.get(entry.simplified) ?? [];
    list.push(entry);
    bySimplified.set(entry.simplified, list);
  }
  for (const [simplified, list] of bySimplified) {
    const level = hsk.levels.get(simplified);
    if (level !== undefined && !list.some((entry) => entry.hsk)) {
      const best = [...list].sort((a, b) => rankReading(a) - rankReading(b))[0];
      best.hsk = level;
      best.exactHsk = level;
    }
    list.sort(
      (a, b) => rankReading(a, a.exactHsk) - rankReading(b, b.exactHsk) || a.index - b.index,
    );
  }

  console.log('Adding Jyutping...');
  for (const entry of entries) {
    entry.jyutping = jyutpingFor(ToJyutping, entry.traditional);
  }
  const fixed = fixCharacterJyutping(entries, (char) => {
    const readings = ToJyutping.getJyutpingCandidates(char)?.[0]?.[1] ?? [];
    return Array.isArray(readings) ? readings : [readings];
  });
  console.log(`  ${String(fixed)} character readings take the Jyutping of their own words`);

  // Characters: Make Me a Hanzi, with HSK levels and Cantonese readings.
  const mmahText = await readFile(await fetchSource(SOURCES.mmah), 'utf8');
  const chars = {};
  for (const line of mmahText.split('\n')) {
    if (!line.trim()) {
      continue;
    }
    const item = JSON.parse(line);
    const char = item.character;
    if (!HAN.test(char)) {
      continue;
    }
    const [level, writingLevel] = hsk.charLevels.get(char) ?? [0, 0];
    const etymology = item.etymology ?? {};
    const jyutping = ToJyutping.getJyutpingCandidates(char)?.[0]?.[1] ?? [];
    chars[char] = [
      item.definition ?? '',
      item.pinyin ?? [],
      item.decomposition && item.decomposition !== '？' ? item.decomposition : '',
      item.radical ?? '',
      etymology.type ?? '',
      etymology.hint ?? '',
      etymology.semantic ?? '',
      etymology.phonetic ?? '',
      level,
      writingLevel,
      (Array.isArray(jyutping) ? jyutping : [jyutping]).slice(0, 3),
      frequencies.get(char) ?? 0,
    ];
  }

  // Core: every HSK word, every character, and the most common words.
  const sortedByUse = [...entries].sort((a, b) => b.frequency - a.frequency || a.index - b.index);
  const common = new Set(
    sortedByUse
      .filter((entry) => !entry.hsk && [...entry.simplified].length > 1)
      .slice(0, CORE_COMMON_WORDS),
  );
  const isCore = (entry) =>
    entry.hsk > 0 ||
    common.has(entry) ||
    ([...entry.simplified].length === 1 && (chars[entry.simplified] || entry.frequency > 0));
  const ordered = [...bySimplified.values()].flat();
  const coreEntries = ordered.filter(isCore);
  const packEntries = ordered.filter((entry) => !isCore(entry));

  const header = '# simplified\ttraditional\tpinyin\tjyutping\tfrequency\thsk\tdefinitions\n';
  const coreWords = [];
  for (const [i, part] of chunk(coreEntries, WORDS_PER_FILE).entries()) {
    coreWords.push({
      ...(await emit('core', `words-${i}`, 'tsv', header + part.map(tsvLine).join('\n'))),
      count: part.length,
    });
  }
  const packWords = [];
  for (const [i, part] of chunk(packEntries, PACK_WORDS_PER_FILE).entries()) {
    packWords.push({
      ...(await emit('dictionary', `words-${i}`, 'tsv', header + part.map(tsvLine).join('\n'))),
      count: part.length,
    });
  }

  const charsFile = await emit(
    'core',
    'chars',
    'json',
    JSON.stringify({
      fields: [
        'definition',
        'pinyin',
        'decomposition',
        'radical',
        'etymology',
        'hint',
        'semantic',
        'phonetic',
        'hsk',
        'hskWriting',
        'jyutping',
        'frequency',
      ],
      chars,
    }),
  );

  console.log('Fetching pictures...');
  const pictures = await buildPictures();
  const picturesFile = await emit('core', 'pictures', 'json', JSON.stringify(pictures));

  // Stroke order from hanzi-writer-data, bucketed by code point so a lookup reads one file.
  console.log('Bucketing stroke data...');
  const strokeDir = dirname(require.resolve('hanzi-writer-data/package.json'));
  const coreChars = new Set(
    Object.entries(chars)
      .filter(([, info]) => info[8] > 0 && info[8] <= CORE_STROKE_LEVEL)
      .map(([char]) => char),
  );
  for (const entry of coreEntries) {
    if (entry.hsk > 0 && entry.hsk <= CORE_STROKE_LEVEL) {
      for (const char of entry.simplified) {
        coreChars.add(char);
      }
    }
  }
  const coreBuckets = Array.from({ length: CORE_STROKE_BUCKETS }, () => ({}));
  const packBuckets = Array.from({ length: PACK_STROKE_BUCKETS }, () => ({}));
  let strokeChars = 0;
  const shapeEntries = [];
  for (const char of Object.keys(chars)) {
    const path = join(strokeDir, `${char}.json`);
    if (!existsSync(path)) {
      continue;
    }
    const data = JSON.parse(await readFile(path, 'utf8'));
    shapeEntries.push([char, data.medians]);
    const value = { strokes: data.strokes, medians: data.medians };
    if (data.radStrokes) {
      value.radStrokes = data.radStrokes;
    }
    const code = char.codePointAt(0);
    packBuckets[code % PACK_STROKE_BUCKETS][char] = value;
    if (coreChars.has(char)) {
      coreBuckets[code % CORE_STROKE_BUCKETS][char] = value;
    }
    strokeChars += 1;
  }
  const coreStrokes = [];
  for (const [i, bucket] of coreBuckets.entries()) {
    coreStrokes.push(await emit('core/strokes', `s${i}`, 'json', JSON.stringify(bucket)));
  }
  const packStrokes = [];
  for (const [i, bucket] of packBuckets.entries()) {
    packStrokes.push(await emit('strokes', `s${i}`, 'json', JSON.stringify(bucket)));
  }

  // Look-alikes: shape features, PCA embeddings and neighbours (scripts/shapes.mjs).
  console.log('Finding look-alikes...');
  const frequent = new Set(
    Object.entries(chars)
      .sort((a, b) => b[1][11] - a[1][11])
      .slice(0, CORE_SHAPE_CHARS)
      .map(([char]) => char),
  );
  const coreShapes = new Set([
    ...frequent,
    ...coreChars,
    ...Object.keys(chars).filter((char) => chars[char][8] > 0),
    ...CONFUSABLES.join(''),
  ]);
  const shapes = buildShapes(
    shapeEntries,
    (char) => coreShapes.has(char),
    (char) => chars[char]?.[2],
    (line) => console.log(line),
  );
  const coreShapeFiles = {
    index: await emit('core', 'shapes', 'json', shapes.core.json),
    data: await emit('core', 'shapes', 'bin', shapes.core.bin),
  };
  const packShapeFiles = [
    await emit('lookalikes', 'shapes', 'json', shapes.all.json),
    await emit('lookalikes', 'shapes', 'bin', shapes.all.bin),
  ];

  // Recorded word sounds: committed in content/sounds/zh, renamed by hash here.
  const sounds = await soundsPack();

  // Licence texts travel with the data.
  const licenceDir = join(outDir, 'licences');
  await mkdir(licenceDir, { recursive: true });
  const licences = ['hskLicence', 'jiebaLicence', 'mmahCopying', 'mmahLgpl'];
  for (const key of licences) {
    await copyFile(await fetchSource(SOURCES[key]), join(licenceDir, `${SOURCES[key].file}.txt`));
  }
  await copyFile(
    join(strokeDir, 'ARPHICPL.TXT'),
    join(licenceDir, 'hanzi-writer-data-ARPHICPL.txt'),
  );
  await writeFile(
    join(licenceDir, 'README.txt'),
    [
      'Data used by the learning pages, and their licences:',
      '',
      'CC-CEDICT (dictionary/, core/words-*): Creative Commons Attribution-ShareAlike 4.0,',
      '  https://cc-cedict.org/wiki/ and https://www.mdbg.net/chinese/dictionary?page=cc-cedict',
      'HSK 3.0 word list (hsk levels in core/words-*): MIT, https://github.com/ivankra/hsk30',
      'jieba word frequencies (frequency columns): MIT, https://github.com/fxsjy/jieba',
      'Make Me a Hanzi dictionary.txt (core/chars.*): GNU LGPL 3.0 or later,',
      '  https://github.com/skishore/makemeahanzi; this file is derived from it and may be',
      '  replaced or modified under the same licence.',
      'hanzi-writer-data stroke order (core/strokes/, strokes/, and the look-alikes in',
      '  core/shapes.*, lookalikes/, computed from it): Arphic Public License,',
      '  https://github.com/chanind/hanzi-writer-data',
      'OpenMoji pictures (core/pictures.*): Creative Commons Attribution-ShareAlike 4.0,',
      '  https://openmoji.org',
      'Cantonese readings: to-jyutping, BSD-2-Clause, https://github.com/CanCLID/to-jyutping',
      'Word sounds (sounds/): recorded with the Matcha-TTS Baker voice of sherpa-onnx',
      '  (matcha-icefall-zh-baker, Apache-2.0, https://github.com/k2-fsa/sherpa-onnx) and the',
      '  vocos-22khz-univ vocoder. The voice learned from the Baker Chinese Standard Mandarin',
      '  Speech Corpus (https://en.data-baker.com/datasets/freeDatasets/), which is for',
      '  non-commercial use only; so are these recordings. The few words and syllables',
      '  Baker says wrong were recorded with Kokoro v1.1-zh (Apache-2.0,',
      '  https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh, sherpa-onnx kokoro-multi-lang-v1_1).',
      '',
    ].join('\n'),
  );

  const total = (files) => files.reduce((sum, file) => sum + file.size, 0);
  const manifest = {
    format: FORMAT,
    core: {
      words: coreWords,
      chars: charsFile,
      pictures: picturesFile,
      strokes: { buckets: CORE_STROKE_BUCKETS, files: coreStrokes },
      shapes: coreShapeFiles,
    },
    packs: {
      dictionary: { size: total(packWords), words: packWords },
      strokes: { size: total(packStrokes), buckets: PACK_STROKE_BUCKETS, files: packStrokes },
      lookalikes: { size: total(packShapeFiles), files: packShapeFiles },
      ...(sounds
        ? {
            sounds: {
              size: total([sounds.index, ...sounds.files]),
              index: sounds.index,
              files: sounds.files,
              clips: sounds.clips,
            },
          }
        : {}),
    },
  };
  await writeFile(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 1));

  const mb = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;
  console.log(
    `Core: ${coreEntries.length} words, ${Object.keys(chars).length} characters, ` +
      `${coreChars.size} with stroke order, ${Object.keys(pictures.words).length} pictures: ` +
      mb(
        total([
          ...coreWords,
          charsFile,
          picturesFile,
          ...coreStrokes,
          coreShapeFiles.index,
          coreShapeFiles.data,
        ]),
      ),
  );
  console.log(`Dictionary pack: ${packEntries.length} words, ${mb(total(packWords))}`);
  console.log(`Stroke pack: ${strokeChars} characters, ${mb(total(packStrokes))}`);
  console.log(`Look-alikes pack: ${shapeEntries.length} characters, ${mb(total(packShapeFiles))}`);
  console.log(
    sounds
      ? `Word sounds pack: ${sounds.clips} clips, ${mb(total([sounds.index, ...sounds.files]))}`
      : 'Word sounds pack: none (content/sounds/zh is empty)',
  );
}

/** The word sounds pack from content/sounds/zh, or null when it is not there. */
async function soundsPack() {
  const dir = join(root, 'content', 'sounds', 'zh');
  const indexPath = join(dir, 'index.json');
  if (!existsSync(indexPath)) {
    return null;
  }
  const index = JSON.parse(await readFile(indexPath, 'utf8'));
  const files = [];
  for (const [i, name] of index.files.entries()) {
    files.push(await emit('sounds', `clips-${i}`, 'bin', await readFile(join(dir, name))));
  }
  return {
    index: await emit('sounds', 'index', 'json', JSON.stringify(index)),
    files,
    clips: Object.keys(index.clips).length,
  };
}

// Run when called as a script; tests import the helpers above without building.
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
