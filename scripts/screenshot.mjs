// Takes the README screenshots of the real app: the production build with both
// models loaded, listening to a recorded Chinese clip through Chrome's fake
// microphone, plus one typed English sentence shown in Chinese (app.png); the
// settings sheet (settings.png); the voices with the Mandarin voice downloaded
// (voices.png); and the main screen in Traditional Chinese (app-zh-hant.png).
// Needs `npm run models`, `npm run build` and a 16-bit WAV clip.
// Run with: SCREENSHOT_WAV=clip.wav npm run screenshot
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const PORT = 4174;
const URL = `http://127.0.0.1:${String(PORT)}/free-live-translator/`;
const SENTENCE = 'Where is the train station?';
const LINES_WANTED = 2;
const OUTPUT = resolve(process.env.SCREENSHOT_OUT ?? 'docs/images/app.png');
const WAV = process.env.SCREENSHOT_WAV;

/** Waits for the settings sheet's open or close animation to finish. */
async function settled(page) {
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
        .map((animation) => animation.finished),
    ),
  );
  await page.waitForTimeout(300);
}

/** Path of an extra screenshot, saved next to the main one. */
function shot(name) {
  const path = resolve(dirname(OUTPUT), name);
  console.log(`Saving ${path}`);
  return path;
}

if (!WAV || !existsSync(WAV)) {
  console.error('Set SCREENSHOT_WAV to a WAV file of Chinese speech.');
  process.exit(1);
}

const preview = spawn(
  'npx',
  ['vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
  {
    stdio: 'ignore',
    detached: true,
  },
);

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt++) {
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

let browser;
let failed = false;
try {
  await waitForServer();
  browser = await chromium.launch({
    channel: process.env.CHROME_PATH ? undefined : 'chrome',
    executablePath: process.env.CHROME_PATH,
    args: [
      '--no-sandbox',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${resolve(WAV)}`,
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
  // iPhone 13-sized viewport, the app's main target.
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    permissions: ['microphone'],
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => {
    console.log('[pageerror]', error.message);
  });
  await page.goto(URL);
  await page.getByRole('button', { name: 'Download models' }).click();
  // Both models are loaded once their progress card is gone.
  await page.waitForFunction(() => document.querySelector('.card.loading') === null, null, {
    timeout: 300_000,
  });
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('button')].some(
        (button) => button.textContent === 'Start listening' && !button.disabled,
      ),
    undefined,
    { timeout: 300_000 },
  );

  // Settings: the top of the sheet, then the voices with the Mandarin voice downloaded.
  await page.getByRole('button', { name: 'Settings' }).click();
  const sheet = page.locator('.sheet-body');
  await sheet.waitFor();
  await page
    .getByLabel('Translate my English into')
    .selectOption({ label: 'Mandarin (Simplified)' });
  await settled(page);
  await page.screenshot({ path: shot('settings.png') });
  await page.getByRole('button', { name: 'Download Huayan' }).click();
  await page.getByRole('button', { name: 'Delete Huayan' }).waitFor({ timeout: 300_000 });
  await page.getByRole('heading', { name: 'Voices' }).evaluate((heading) => {
    heading.scrollIntoView({ block: 'start' });
  });
  await settled(page);
  await page.screenshot({ path: shot('voices.png') });
  await page.getByRole('button', { name: 'Close' }).click();
  await settled(page);

  await page.getByRole('button', { name: 'Start listening' }).click();
  // Wait for spoken lines whose English translation has arrived.
  await page.waitForFunction(
    (wanted) => document.querySelectorAll('.transcript li .english:not(.note)').length >= wanted,
    LINES_WANTED,
    { timeout: 180_000 },
  );
  await page.getByRole('button', { name: 'Stop' }).click();

  const input = page.getByLabel('Type English to show in Chinese');
  await input.fill(SENTENCE);
  await page.getByRole('button', { name: 'Show in Chinese', exact: true }).click();
  await page.locator('.transcript .text.shown').waitFor({ timeout: 180_000 });
  await input.fill('');
  await input.blur();
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  for (const line of await page.locator('.transcript li').allInnerTexts()) {
    console.log(line.replace(/\n/g, ' | '));
  }
  await page.screenshot({ path: OUTPUT, fullPage: true });
  console.log(`Saved ${OUTPUT}`);

  // The same screen with the interface in Traditional Chinese.
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: '繁體中文' }).click();
  await page.getByRole('button', { name: '關閉' }).click();
  await settled(page);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await page.screenshot({ path: shot('app-zh-hant.png'), fullPage: true });
} catch (error) {
  failed = true;
  console.error(error);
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
