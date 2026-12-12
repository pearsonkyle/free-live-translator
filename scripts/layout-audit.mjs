// Layout audit: opens every page of the built app at phone, tablet, desktop and
// ultrawide sizes, in a light and a dark theme and at a large text size, and
// flags what looks broken: sideways scrolling, text cut off, buttons whose label
// wraps, small tap targets, lone tiles, very long lines, headings that leave one
// word on a line, and wide screens with a narrow column of content.
//
// Run after a build: npm run build && node scripts/layout-audit.mjs [--out DIR] [--only ROUTE]
// It starts `vite preview` itself (or use --url to point at a running server),
// seeds a few weeks of made-up progress in each browser, and writes
// report.json, screenshots and contact sheets to the output folder.
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(name);
  return at >= 0 && args[at + 1] ? args[at + 1] : fallback;
};
const OUT = resolve(option('--out', 'layout-audit'));
const ONLY = option('--only', null);
const PORT = Number(option('--port', '4320'));
const GIVEN_URL = option('--url', null);
const BASE = (GIVEN_URL ?? `http://127.0.0.1:${PORT}`) + '/free-live-translator/';
const WORKERS = Number(option('--workers', '4'));

export const ROUTES = [
  ['translator', ''],
  ['learn', 'learn'],
  ['placement', 'learn/placement'],
  ['lesson', 'learn/hsk1-u1-l1'],
  ['story', 'learn/story/hsk1-hello'],
  ['test', 'learn/test/hsk1'],
  ['feed', 'feed'],
  ['review', 'review'],
  ['dictionary', 'dictionary'],
  ['word', `dictionary/${encodeURIComponent('工作')}`],
  ['char', `char/${encodeURIComponent('工')}`],
  ['write', `write/${encodeURIComponent('工')}`],
  ['reader', 'read'],
  ['lookalikes', 'practice/lookalikes'],
  ['tones', 'tones'],
  ['speak', 'speak'],
  ['clips', 'clips'],
  ['clip', 'clips/cafe'],
  ['online', 'clips/online'],
  ['talk', 'talk'],
  ['talk-cafe', 'talk/cafe'],
  ['me', 'me'],
  ['achievements', 'me/achievements'],
  ['offline', 'me/offline'],
  ['transfer', 'me/transfer'],
  ['about', 'about'],
  ['missing', 'no-such-page'],
];

const VIEWPORTS = [
  ['phone-se', 320, 568, true],
  ['phone-s', 360, 740, true],
  ['phone', 390, 844, true],
  ['phone-l', 430, 932, true],
  ['phone-land', 844, 390, true],
  ['tablet', 768, 1024, true],
  ['tablet-land', 1024, 768, true],
  ['laptop', 1280, 800, false],
  ['desktop', 1440, 900, false],
  ['full-hd', 1920, 1080, false],
  ['ultrawide', 2560, 1080, false],
];

/** Light at every size; dark and large text at a phone and a laptop. */
const VARIANTS = [
  ...VIEWPORTS.map((viewport) => ({ viewport, theme: 'paper', text: 'm' })),
  ...VIEWPORTS.filter(([name]) => name === 'phone' || name === 'desktop').map((viewport) => ({
    viewport,
    theme: 'ink',
    text: 'm',
  })),
  ...VIEWPORTS.filter(([name]) => name === 'phone-s' || name === 'laptop').map((viewport) => ({
    viewport,
    theme: 'paper',
    text: 'xl',
  })),
];

/** Screenshots for the contact sheets: light theme, normal text. */
const SHOTS = new Set(['phone', 'phone-land', 'tablet', 'desktop', 'ultrawide']);

const DAY = 86_400_000;

/** A few weeks of made-up study: known words, due cards, finished lessons, study days. */
async function seedRows() {
  const course = (name) =>
    readFile(join('content', 'course', `${name}.json`), 'utf8').then(JSON.parse);
  const units = await Promise.all(['hsk1-u1', 'hsk1-u2', 'hsk1-u3'].map(course));
  const foundations = await Promise.all(['f1', 'f2', 'f3', 'f4', 'f5'].map(course));
  const now = Date.now();
  const words = units.flatMap((unit) => unit.lessons.flatMap((lesson) => lesson.words));
  const cards = words.map((entry, i) => {
    const known = i < 30;
    return {
      id: `${entry.word}|recognise|zh-Hans`,
      word: entry.word,
      face: 'recognise',
      decks: ['course'],
      lang: 'zh-Hans',
      due: known ? now + ((i % 9) - 3) * DAY : now - DAY,
      stability: known ? 4 + i : 0,
      difficulty: 5,
      elapsedDays: 2,
      scheduledDays: known ? 4 : 0,
      learningSteps: 0,
      reps: known ? 4 : 0,
      lapses: i % 7 === 0 ? 1 : 0,
      state: known ? 2 : 0,
      lastReview: known ? now - 2 * DAY : null,
      suspended: false,
      createdAt: now - 20 * DAY,
      updatedAt: now - 2 * DAY,
    };
  });
  const done = (id, kind) => ({
    id,
    kind,
    status: 'done',
    score: 90,
    best: 90,
    attempts: 1,
    completedAt: now - 3 * DAY,
    updatedAt: now - 3 * DAY,
  });
  const progress = [
    ...foundations.flatMap((unit) =>
      unit.lessons.map((lesson) => done(`lesson:${lesson.id}`, 'lesson')),
    ),
    ...units[0].lessons.map((lesson) => done(`lesson:${lesson.id}`, 'lesson')),
    done('talk:cafe', 'scenario'),
  ];
  const dayKey = (time) => new Date(time).toISOString().slice(0, 10);
  const stats = Array.from({ length: 24 }, (_, i) => i)
    .filter((i) => i % 5 !== 3)
    .map((i) => ({
      day: dayKey(now - i * DAY),
      xp: 15 + ((i * 7) % 25),
      reviews: 10 + (i % 6) * 3,
      lessons: i % 3 === 0 ? 1 : 0,
      seconds: 600 + i * 30,
      goal: 20,
      updatedAt: now - i * DAY,
    }));
  const saved = ['咖啡', '我想喝茶。', '同事'].map((word, i) => ({
    id: word,
    romanisation: '',
    gloss: 'saved',
    lang: 'zh-Hans',
    sentence: word,
    translation: '',
    source: 'translator',
    time: null,
    status: 'inbox',
    savedAt: now - i * DAY,
    updatedAt: now - i * DAY,
  }));
  return {
    cards,
    progress,
    stats,
    words: saved,
    meta: [{ key: 'achievements.seen', value: [], updatedAt: now }],
  };
}

/** Runs in the page: puts the rows straight into the app's database. */
async function seedInPage(rows) {
  const open = () =>
    new Promise((done, fail) => {
      const request = indexedDB.open('learn');
      request.onsuccess = () => done(request.result);
      request.onerror = () => fail(request.error);
    });
  const database = await open();
  const names = Object.keys(rows).filter((name) => database.objectStoreNames.contains(name));
  await new Promise((done, fail) => {
    const tx = database.transaction(names, 'readwrite');
    for (const name of names) {
      for (const row of rows[name]) {
        tx.objectStore(name).put(row);
      }
    }
    tx.oncomplete = done;
    tx.onerror = () => fail(tx.error);
  });
  database.close();
  return names;
}

/** Runs in the page: what looks broken. */
function inspect() {
  const vw = window.innerWidth;
  const issues = [];
  const add = (kind, el, detail) => {
    const text = (el?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 48);
    const cls =
      typeof el?.className === 'string' ? el.className.split(' ').slice(0, 3).join('.') : '';
    issues.push({
      kind,
      where: el ? `${el.tagName.toLowerCase()}${cls ? '.' + cls : ''}` : 'page',
      text,
      detail,
    });
  };
  const shown = (el) => {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
      return false;
    }
    const box = el.getBoundingClientRect();
    // 1 px boxes are text for screen readers only.
    return box.width > 1 && box.height > 1;
  };
  const scrollerAbove = (el) => {
    for (let node = el.parentElement; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (/(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1) {
        return true;
      }
    }
    return false;
  };
  const hiddenAbove = (el) => {
    for (let node = el; node; node = node.parentElement) {
      if (
        node.classList?.contains('visually-hidden') ||
        (node.getAttribute?.('aria-hidden') === 'true' && node.tagName === 'svg')
      ) {
        return true;
      }
    }
    return false;
  };
  /** The text boxes of a node, grouped into lines by where they start. */
  const lineBoxes = (node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()]
      .filter((rect) => rect.width > 2 && rect.height > 2)
      .sort((a, b) => a.top - b.top);
    const rows = [];
    for (const rect of rects) {
      const row = rows.at(-1);
      if (row && rect.top - row.top <= 6) {
        row.width += rect.width;
      } else {
        rows.push({ top: rect.top, width: rect.width });
      }
    }
    return rows;
  };
  const lines = (node) => lineBoxes(node).length;
  const textNodes = (el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.textContent.trim() !== '' && !hiddenAbove(node.parentElement)) {
        nodes.push(node);
      }
    }
    return nodes;
  };
  /**
   * A control whose parts are stacked on purpose (an icon over a label, a
   * character over its pinyin) is only wrapped if one piece of its text wraps.
   */
  const stacked = (el) => {
    const style = getComputedStyle(el);
    if (
      /grid/.test(style.display) ||
      (/flex/.test(style.display) && style.flexDirection.startsWith('column'))
    ) {
      return true;
    }
    return [...el.children].some((child) => {
      const display = getComputedStyle(child).display;
      return display === 'block' || display === 'flex' || display === 'grid' || display === 'ruby';
    });
  };
  const wrapped = (el) => (stacked(el) ? Math.max(0, ...textNodes(el).map(lines)) : lines(el));

  const root = document.documentElement;
  if (root.scrollWidth > vw + 1) {
    add('overflow-x', null, `page is ${root.scrollWidth}px wide in a ${vw}px window`);
  }

  const all = [...document.querySelectorAll('#root *')].filter(
    (el) => !(el instanceof SVGElement) || el.tagName === 'svg',
  );
  for (const el of all) {
    if (!shown(el) || hiddenAbove(el)) {
      continue;
    }
    const box = el.getBoundingClientRect();
    if (box.right > vw + 1 && !scrollerAbove(el) && getComputedStyle(el).position !== 'fixed') {
      add('off-screen', el, `right edge at ${Math.round(box.right)} of ${vw}`);
    }
    const style = getComputedStyle(el);
    if (
      el.children.length === 0 &&
      el.textContent.trim() !== '' &&
      /(hidden|clip)/.test(style.overflowX) &&
      el.scrollWidth > el.clientWidth + 2 &&
      style.textOverflow !== 'ellipsis'
    ) {
      add('clipped', el, `${el.scrollWidth} > ${el.clientWidth}`);
    }
  }

  const controls = document.querySelectorAll(
    'button, a.btn, .pill, .chip, [role="tab"], .tabbar a, .appnav a, label.toggle',
  );
  for (const el of controls) {
    if (!shown(el) || hiddenAbove(el)) {
      continue;
    }
    const text = el.textContent.trim();
    const count = wrapped(el);
    if (text.length > 1 && !el.closest('.talk-bubble, .clip-line, .reader-text') && count > 1) {
      add('wrapped-control', el, `${count} lines`);
    }
  }

  const targets = document.querySelectorAll(
    'button, a[href], input, select, textarea, summary, [role="button"], [role="switch"], [role="tab"]',
  );
  // WCAG 2.5.8: targets of at least 24 px, except links and words inside a line of text.
  const inText = (el) => {
    const display = getComputedStyle(el).display;
    if (!display.startsWith('inline') || el.classList.contains('btn')) {
      return false;
    }
    const parent = el.parentElement;
    return parent !== null && parent.textContent.trim().length > el.textContent.trim().length;
  };
  for (const el of targets) {
    if (!shown(el) || el.type === 'hidden' || hiddenAbove(el) || inText(el)) {
      continue;
    }
    // A switch or checkbox is pressed through its whole label.
    const target = el.matches('input') ? (el.closest('label') ?? el) : el;
    const box = target.getBoundingClientRect();
    if (box.height < 24 || box.width < 24) {
      add('small-target', target, `${Math.round(box.width)}×${Math.round(box.height)}`);
    }
  }

  for (const heading of document.querySelectorAll('h1, h2, h3')) {
    if (!shown(heading)) {
      continue;
    }
    const count = lines(heading);
    if (count > 1) {
      const range = document.createRange();
      range.selectNodeContents(heading);
      const rects = [...range.getClientRects()].filter((rect) => rect.width > 2);
      const lastTop = Math.max(...rects.map((rect) => rect.top));
      const lastWidth = rects
        .filter((rect) => rect.top >= lastTop - 6)
        .reduce((sum, rect) => sum + rect.width, 0);
      const box = heading.getBoundingClientRect();
      if (lastWidth < box.width * 0.22) {
        add(
          'orphan',
          heading,
          `last line ${Math.round(lastWidth)}px of ${Math.round(box.width)}px`,
        );
      }
    }
  }

  // Lines of running text longer than about 95 characters are hard to read.
  for (const para of document.querySelectorAll('main p, main li')) {
    if (!shown(para) || stacked(para)) {
      continue;
    }
    const rows = lineBoxes(para);
    if (rows.length < 2) {
      continue;
    }
    const total = rows.reduce((sum, row) => sum + row.width, 0);
    const perChar = total / para.textContent.replace(/\s+/g, ' ').trim().length;
    const widest = Math.max(...rows.map((row) => row.width)) / perChar;
    if (widest > 95) {
      add('long-lines', para, `${Math.round(widest)} characters a line`);
    }
  }

  for (const grid of document.querySelectorAll('main *')) {
    const style = getComputedStyle(grid);
    if (style.display !== 'grid' || !shown(grid)) {
      continue;
    }
    const kids = [...grid.children].filter(shown);
    if (kids.length < 3) {
      continue;
    }
    const tops = kids.map((kid) => Math.round(kid.getBoundingClientRect().top));
    const columns = tops.filter((top) => top === tops[0]).length;
    const last = tops.filter((top) => top === tops[tops.length - 1]).length;
    // A last tile set in the middle of its row is a choice, not an accident.
    const lone = kids.at(-1).getBoundingClientRect();
    const area = grid.getBoundingClientRect();
    const centred =
      Math.abs(lone.left + lone.width / 2 - (area.left + area.width / 2)) < area.width * 0.1;
    if (columns >= 3 && last === 1 && !centred) {
      add('lone-tile', grid, `${kids.length} items in rows of ${columns}`);
    }
  }

  // Narrow pages (a lesson, a review session) and the translator's transcript
  // are a single column on purpose.
  const main = document.querySelector('main');
  if (main && vw >= 1200 && !main.matches('.narrow, .spike-feed')) {
    const box = main.getBoundingClientRect();
    const boxes = [...main.children].filter(shown).map((el) => el.getBoundingClientRect());
    const content =
      boxes.length === 0
        ? 0
        : Math.max(...boxes.map((b) => b.right)) - Math.min(...boxes.map((b) => b.left));
    const nav = document.querySelector('.appnav');
    const navWidth = nav && shown(nav) ? nav.getBoundingClientRect().width : 0;
    const room = vw - navWidth;
    if (content / room < 0.45) {
      add('narrow', main, `content ${Math.round(content)}px in ${Math.round(room)}px`);
    }
    if (box.height < window.innerHeight * 0.5 && document.body.scrollHeight <= window.innerHeight) {
      add('sparse', main, `content ${Math.round(box.height)}px tall`);
    }
  }
  return issues;
}

function startServer() {
  if (GIVEN_URL) {
    return null;
  }
  const server = spawn(
    'npx',
    ['vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  return server;
}

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const response = await fetch(BASE);
      if (response.ok) {
        return;
      }
    } catch {
      // not yet
    }
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error(`No server at ${BASE}`);
}

async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => undefined);
  await page
    .waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: 5000 })
    .catch(() => undefined);
  await page.waitForTimeout(250);
}

async function newSeededContext(browser, mobile, rows) {
  const context = await browser.newContext({
    viewport: { width: mobile ? 390 : 1280, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  await page.goto(BASE + 'learn');
  await settle(page);
  await page.evaluate(() => {
    localStorage.setItem('ui-language', 'en');
  });
  await page.evaluate(seedInPage, rows);
  return { context, page, errors };
}

async function main() {
  await mkdir(join(OUT, 'shots'), { recursive: true });
  const server = startServer();
  try {
    await waitForServer();
    const browser = await chromium.launch();
    const rows = await seedRows();
    const routes = ONLY ? ROUTES.filter(([name]) => ONLY.split(',').includes(name)) : ROUTES;
    const jobs = VARIANTS.flatMap((variant) => routes.map((route) => ({ ...variant, route })));
    const results = [];
    let next = 0;
    const worker = async () => {
      const contexts = {
        true: await newSeededContext(browser, true, rows),
        false: await newSeededContext(browser, false, rows),
      };
      for (;;) {
        const job = jobs[next++];
        if (!job) {
          break;
        }
        const [vpName, width, height, mobile] = job.viewport;
        const [routeName, path] = job.route;
        const { page, errors } = contexts[String(mobile)];
        await page.setViewportSize({ width, height });
        await page.evaluate(
          ({ theme, text }) => {
            const stored = JSON.parse(localStorage.getItem('learn-settings') ?? '{}');
            localStorage.setItem(
              'learn-settings',
              JSON.stringify({
                ...stored,
                theme,
                textSize: text,
                onboarded: true,
                motion: 'reduce',
              }),
            );
          },
          { theme: job.theme, text: job.text },
        );
        errors.length = 0;
        await page.goto(BASE + path);
        await settle(page);
        const issues = await page.evaluate(inspect);
        const id = `${routeName}@${vpName}${job.theme === 'paper' ? '' : '-' + job.theme}${job.text === 'm' ? '' : '-' + job.text}`;
        let shot = null;
        if (SHOTS.has(vpName) && job.theme === 'paper' && job.text === 'm') {
          shot = join('shots', `${routeName}@${vpName}.png`);
          await page.screenshot({
            path: join(OUT, shot),
            fullPage: true,
            clip: undefined,
          });
        }
        results.push({
          id,
          route: routeName,
          viewport: vpName,
          theme: job.theme,
          text: job.text,
          issues,
          errors: [...errors],
          shot,
        });
        process.stdout.write('.');
      }
      await contexts.true.context.close();
      await contexts.false.context.close();
    };
    await Promise.all(Array.from({ length: WORKERS }, worker));
    process.stdout.write('\n');
    await browser.close();

    results.sort((a, b) => a.id.localeCompare(b.id));
    await writeFile(join(OUT, 'report.json'), JSON.stringify(results, null, 1));
    await contactSheets(results);

    // A summary: each problem once, with the sizes it shows up at.
    const grouped = new Map();
    for (const result of results) {
      for (const issue of result.issues) {
        const key = `${issue.kind} | ${result.route} | ${issue.where} | ${issue.text}`;
        const entry = grouped.get(key) ?? { ...issue, route: result.route, at: [] };
        entry.at.push(
          result.viewport +
            (result.theme === 'paper' ? '' : `/${result.theme}`) +
            (result.text === 'm' ? '' : `/${result.text}`),
        );
        grouped.set(key, entry);
      }
      for (const error of result.errors) {
        const key = `error | ${result.route} | ${error}`;
        const entry = grouped.get(key) ?? {
          kind: 'console-error',
          route: result.route,
          where: '',
          text: error.slice(0, 120),
          at: [],
        };
        entry.at.push(result.viewport);
        grouped.set(key, entry);
      }
    }
    const summary = [...grouped.values()].sort(
      (a, b) => a.kind.localeCompare(b.kind) || a.route.localeCompare(b.route),
    );
    await writeFile(join(OUT, 'summary.json'), JSON.stringify(summary, null, 1));
    const counts = {};
    for (const entry of summary) {
      counts[entry.kind] = (counts[entry.kind] ?? 0) + 1;
    }
    console.log(`${results.length} pages checked; problems by kind:`, counts);
    for (const entry of summary) {
      console.log(
        `${entry.kind.padEnd(16)} ${entry.route.padEnd(13)} ${entry.where.slice(0, 40).padEnd(40)} “${entry.text}” ${entry.detail ?? ''} @ ${entry.at.slice(0, 6).join(', ')}${entry.at.length > 6 ? ` +${entry.at.length - 6}` : ''}`,
      );
    }
  } finally {
    server?.kill();
  }
}

/** One picture per viewport with every page side by side, for looking over by eye. */
async function contactSheets(results) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
  for (const viewport of SHOTS) {
    const shots = results.filter((result) => result.shot && result.viewport === viewport);
    const tiles = shots
      .map(
        (result) =>
          `<figure><img src="${result.shot}"><figcaption>${result.route}${result.issues.length ? ` · ${result.issues.length} flagged` : ''}</figcaption></figure>`,
      )
      .join('');
    const wide = ['desktop', 'ultrawide', 'phone-land', 'tablet'].includes(viewport);
    await writeFile(
      join(OUT, `sheet-${viewport}.html`),
      `<!doctype html><style>body{margin:8px;font:12px sans-serif;display:grid;grid-template-columns:repeat(${wide ? 4 : 7},1fr);gap:8px;align-items:start}figure{margin:0}img{width:100%;max-height:${wide ? 700 : 900}px;object-fit:cover;object-position:top;border:1px solid #999}figcaption{padding:2px}</style>${tiles}`,
    );
    await page.goto(`file://${join(OUT, `sheet-${viewport}.html`)}`);
    await page.waitForLoadState('load');
    await page.screenshot({ path: join(OUT, `sheet-${viewport}.png`), fullPage: true });
  }
  await browser.close();
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
