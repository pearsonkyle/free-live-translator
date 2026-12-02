// Takes the README screenshot of the real app: the production build with both
// models loaded, listening to a recorded Chinese clip through Chrome's fake
// microphone, plus one typed English sentence shown in Chinese.
// Needs `npm run models`, `npm run build` and a 16-bit WAV clip.
// Run with: SCREENSHOT_WAV=clip.wav npm run screenshot
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const PORT = 4174;
const URL = `http://localhost:${String(PORT)}/translation-website/`;
const SENTENCE = 'Where is the train station?';
const LINES_WANTED = 2;
const OUTPUT = resolve(process.env.SCREENSHOT_OUT ?? 'docs/images/app.png');
const WAV = process.env.SCREENSHOT_WAV;

if (!WAV || !existsSync(WAV)) {
  console.error('Set SCREENSHOT_WAV to a WAV file of Chinese speech.');
  process.exit(1);
}

const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
  stdio: 'ignore',
});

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
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  await browser?.close();
  preview.kill();
}
process.exit(failed ? 1 : 0);
