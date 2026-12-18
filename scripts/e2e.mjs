// End-to-end check of the production build in headless Chrome: loads both
// models from the local preview server and turns a typed English sentence into
// Chinese, in Simplified and then Hong Kong Traditional characters, then
// downloads the Mandarin voice and reads the Chinese aloud, then switches the
// interface to Chinese and turns typed Chinese into English.
// Needs `npm run models` and `npm run build` first. Run with: npm run e2e
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const PORT = 4173;
const URL = `http://localhost:${String(PORT)}${process.env.BASE_PATH || '/free-live-translator/'}`;
const SENTENCE = 'Hello, where is the train station?';

// Its own process group, so stopping it also stops the server npx started.
const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
  stdio: 'ignore',
  detached: true,
});

function stopPreview() {
  try {
    process.kill(-preview.pid, 'SIGTERM');
  } catch {
    // already gone
  }
}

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
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage();
  page.on('pageerror', (error) => {
    console.log('[pageerror]', error.message);
  });
  page.on('console', (message) => {
    if (message.type() === 'error') {
      console.log('[console error]', message.text());
    }
  });
  // Records each clip the app plays, so speech output can be checked without speakers.
  await page.addInitScript(() => {
    // This test downloads models and the voice by hand. The offline saver would
    // store them in the background first (e2e-offline.mjs checks that), so it is off here.
    if (localStorage.getItem('learn-settings') === null) {
      localStorage.setItem('learn-settings', JSON.stringify({ offlineAuto: false }));
    }
    window.__played = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.__played.push(this.buffer ? this.buffer.duration : 0);
      return start.apply(this, args);
    };
  });
  await page.goto(URL + 'index.html?entry=static#home');
  await page.getByRole('tab', { name: 'For you', exact: true }).waitFor();
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Translate' })
    .click();
  await page.getByRole('button', { name: 'Download models' }).click();
  // Both models are loaded once their progress card is gone.
  await page.waitForFunction(() => document.querySelector('.card.loading') === null, null, {
    timeout: 300_000,
  });
  await page.getByRole('button', { name: 'Start listening' }).isEnabled({ timeout: 180_000 });

  await page.getByLabel('Type English to show in Chinese').fill(SENTENCE);
  await page.getByRole('button', { name: 'Show in Chinese', exact: true }).click();
  const chinese = page.locator('.transcript .text.shown');
  await chinese.waitFor({ timeout: 180_000 });
  const text = (await chinese.innerText()).trim();
  console.log(`${SENTENCE} -> ${text}`);
  if (!/[一-鿿]{2,}/.test(text)) {
    throw new Error(`Unexpected translation: ${text}`);
  }

  // Speech output: check Huayan on the Mandarin line before switching to Cantonese.
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Download Huayan' }).click();
  await page.getByRole('button', { name: 'Delete Huayan' }).waitFor({ timeout: 300_000 });
  await page.getByRole('button', { name: 'Close' }).click();
  const started = Date.now();
  await page.locator('.transcript li').first().getByRole('button', { name: 'Read aloud' }).click();
  await page.waitForFunction(() => window.__played.length > 0, null, { timeout: 120_000 });
  const seconds = await page.evaluate(() => window.__played[0]);
  console.log(
    `Read aloud: ${seconds.toFixed(1)} s of speech, started after ${String(Date.now() - started)} ms (includes loading the voice)`,
  );
  if (!(seconds > 0.5)) {
    throw new Error(`Expected speech, got ${String(seconds)} s`);
  }
  // Cantonese readers get the same sentence in Hong Kong Traditional characters
  // (车 becomes 車), which loads the conversion tables in the translation worker.
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Translate my English into').selectOption('cantonese');
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByLabel('Type English to show in Chinese').fill(SENTENCE);
  await page.getByRole('button', { name: 'Show in Chinese', exact: true }).click();
  const newest = page.locator('.transcript li').first().locator('.text.shown');
  await newest.waitFor({ timeout: 60_000 });
  const traditional = (await newest.innerText()).trim();
  console.log(`${SENTENCE} -> ${traditional} (Cantonese readers)`);
  if (traditional === text || !/[一-鿿]{2,}/.test(traditional)) {
    throw new Error(`Expected Traditional characters, got: ${traditional}`);
  }

  // A one-word greeting once made the model repeat 嗨 until its length cap.
  await page.getByLabel('Type English to show in Chinese').fill('Hi');
  await page.getByRole('button', { name: 'Show in Chinese', exact: true }).click();
  const greeting = page.locator('.transcript li').first().locator('.text.shown');
  await page.waitForFunction(
    (before) => {
      const shown = document.querySelector('.transcript li .text.shown');
      return shown !== null && shown.textContent.trim() !== before;
    },
    traditional,
    { timeout: 60_000 },
  );
  const hi = (await greeting.innerText()).trim();
  console.log(`Hi -> ${hi} (Cantonese readers)`);
  if (!/[一-鿿]/.test(hi) || Array.from(hi.replace(/\s/g, '')).length > 6) {
    throw new Error(`Expected a short greeting, got: ${hi}`);
  }

  // In a Chinese interface the typing box takes Chinese and shows it as large English.
  const typedChinese = [
    {
      from: 'Settings',
      to: '简体中文',
      close: '关闭',
      label: '输入中文，显示为英文',
      send: '显示英文',
      text: '请问火车站在哪里？',
    },
    {
      from: '设置',
      to: '繁體中文',
      close: '關閉',
      label: '輸入中文，顯示為英文',
      send: '顯示英文',
      text: '請問火車站在哪裡？',
    },
  ];
  for (const step of typedChinese) {
    await page.getByRole('button', { name: step.from }).click();
    await page.getByRole('button', { name: step.to, exact: true }).click();
    await page.getByRole('button', { name: step.close }).click();
    await page.getByLabel(step.label).fill(step.text);
    await page.getByRole('button', { name: step.send, exact: true }).click();
    const english = page.locator('.transcript li').first().locator('.text.shown');
    await english.waitFor({ timeout: 60_000 });
    const result = (await english.innerText()).trim();
    console.log(`${step.text} -> ${result} (${step.to} interface)`);
    if (!/station/i.test(result)) {
      throw new Error(`Expected English about a station, got: ${result}`);
    }
  }
  // And back: the English interface takes English again.
  await page.getByRole('button', { name: '設定' }).click();
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByLabel('Type English to show in Chinese').waitFor();

  const offOrigin = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((entry) => entry.name)
      .filter((name) => !name.startsWith(location.origin) && !name.startsWith('blob:')),
  );
  if (offOrigin.length > 0) {
    throw new Error(`Page loaded resources from other origins: ${offOrigin.join(', ')}`);
  }
  console.log('e2e passed');
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  await browser?.close();
  stopPreview();
}
process.exit(failed ? 1 : 0);
