// Takes the README's pictures of the learning side of the app (docs/images):
// the production build at phone size, Paper theme, with a few weeks of made-up
// progress (scripts/app-pages.mjs). The app saves its voice and speech
// recogniser for offline first, as it does for anyone, so Talk shows no notices.
// The translator's pictures come from scripts/screenshot.mjs.
// Needs `npm run models` and `npm run build`. Run with: npm run readme-shots
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { seedInPage, seedRows } from './app-pages.mjs';

const PORT = 4175;
const URL = `http://127.0.0.1:${String(PORT)}/free-live-translator/`;
const OUT = resolve(process.env.SCREENSHOT_DIR ?? 'docs/images');
/** The lesson pictured answering a question, and its words. */
const LESSON = { unit: 'hsk1-u2', id: 'hsk1-u2-l1' };

const preview = spawn(
  'npx',
  ['vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
  {
    stdio: 'ignore',
    detached: true,
  },
);

async function waitForServer() {
  for (let attempt = 0; attempt < 300; attempt++) {
    try {
      if ((await fetch(URL)).ok) {
        return;
      }
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Preview server did not start');
}

async function shoot(page, name) {
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished)),
  );
  await page.waitForTimeout(400);
  const path = resolve(OUT, name);
  await page.screenshot({ path });
  console.log(`Saved ${path}`);
}

async function open(page, path) {
  await page.goto(URL + path);
  await page.locator('h1').first().waitFor();
  await page.waitForTimeout(600);
}

/** Waits until the app has saved everything for offline, as it does after a first visit. */
async function waitForOffline(page) {
  await page.waitForFunction(
    () => ['done', 'failed'].includes(document.querySelector('.sync-status')?.dataset.phase ?? ''),
    null,
    { timeout: 10 * 60_000, polling: 2000 },
  );
  const phase = await page.locator('.sync-status').getAttribute('data-phase');
  if (phase !== 'done') {
    throw new Error(`Saving for offline ended with "${String(phase)}"`);
  }
}

/** Steps through a lesson to its first "what does it mean?" question and answers it right. */
async function answerAQuestion(page) {
  const unit = JSON.parse(await readFile(`content/course/${LESSON.unit}.json`, 'utf8'));
  const lesson = unit.lessons.find((one) => one.id === LESSON.id);
  const glosses = new Map(lesson.words.map((word) => [word.word, word.gloss]));
  await open(page, `learn/${LESSON.id}`);
  await page.getByRole('button', { name: 'Start' }).click();
  for (let step = 0; step < 30; step++) {
    await page.waitForTimeout(300);
    // Answer buttons start with their number key ("1dad"); readings sit between the characters.
    const buttons = page.locator('main button');
    const options = (await buttons.allTextContents()).map((text) => text.replace(/^\d+/, ''));
    const han = (await page.locator('main').innerText()).replace(/[^\p{Script=Han}]/gu, '');
    // A question offers meanings as buttons; the word pages before it do not.
    const asked = [...glosses.keys()].find(
      (word) => han.includes(word) && options.includes(glosses.get(word)),
    );
    if (asked) {
      await buttons.nth(options.indexOf(glosses.get(asked))).click();
      const check = page.getByRole('button', { name: 'Check' });
      if (await check.count()) {
        await check.click();
      }
      return;
    }
    await page.getByRole('button', { name: /^(Next|Start the practice)$/ }).click();
  }
  throw new Error('No meaning question found in the lesson');
}

let browser;
let failed = false;
try {
  await waitForServer();
  browser = await chromium.launch({
    channel: process.env.CHROME_PATH ? undefined : 'chrome',
    executablePath: process.env.CHROME_PATH,
    args: ['--no-sandbox'],
  });
  // iPhone 13-sized viewport, the app's main target.
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  await context.addInitScript(() => {
    const stored = JSON.parse(localStorage.getItem('learn-settings') ?? '{}');
    localStorage.setItem(
      'learn-settings',
      JSON.stringify({ ...stored, theme: 'paper', onboarded: true, motion: 'reduce' }),
    );
    localStorage.setItem('ui-language', 'en');
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => {
    console.error(`Page error: ${String(error)}`);
  });
  await open(page, 'learn');
  await page.evaluate(seedInPage, await seedRows());
  await waitForOffline(page);

  await open(page, 'learn');
  await shoot(page, 'learn.png');

  await answerAQuestion(page);
  await shoot(page, 'lesson.png');

  await open(page, 'review');
  await page.getByRole('button', { name: /^Review \d+ cards?/ }).click();
  await page.getByRole('button', { name: 'Show answer' }).click();
  await shoot(page, 'review.png');

  await open(page, 'talk/cafe');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('.talk-turn.from-buddy').first().waitFor();
  await page
    .getByText(/^Loading the speech recogniser/)
    .waitFor({ state: 'detached', timeout: 120_000 });
  await page.waitForTimeout(1000);
  await shoot(page, 'talk.png');

  await open(page, 'feed');
  await shoot(page, 'feed.png');

  for (const name of [
    'explore',
    'clips',
    'tones?sounds',
    'clips/taxi',
    'clips/family',
    'clips/metro',
    'clips/canyou',
  ]) {
    await open(page, name);
    await shoot(page, name.replace('/', '-').replace('?', '-') + '.png');
  }
  await open(page, 'clips/cafe');
  await shoot(page, 'clip.png');

  await open(page, 'me');
  await shoot(page, 'me.png');
} catch (error) {
  console.error(error);
  failed = true;
} finally {
  await browser?.close();
  // npx starts vite as a child: stop the whole group, or the next preview finds it running.
  try {
    process.kill(-preview.pid);
  } catch {
    // already gone
  }
}
process.exit(failed ? 1 : 0);
