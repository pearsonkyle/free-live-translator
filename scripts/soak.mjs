// Long-run memory check of the production build in headless Chrome.
// Needs `npm run models` and `npm run build` first.
//   SOAK_TRANSLATIONS=200 node scripts/soak.mjs        type English N times
//   SOAK_WAV=/abs/speech.wav SOAK_MINUTES=10 node scripts/soak.mjs
//                                                      loop a 16-bit WAV as the microphone
// Prints the renderer processes' resident memory (Linux only) as it goes;
// a leak shows as a figure that keeps climbing.
import { execFileSync, spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const PORT = 4174;
const URL = `http://localhost:${String(PORT)}/free-live-translator/`;
const TRANSLATIONS = Number(process.env.SOAK_TRANSLATIONS ?? 0);
const MINUTES = Number(process.env.SOAK_MINUTES ?? 0);
const WAV = process.env.SOAK_WAV;
const SENTENCES = [
  'Where is the nearest subway station?',
  'How much does this cost?',
  'I would like a table for two, please.',
  'Can you help me find my hotel?',
  'Thank you very much for your help today.',
];

/** Resident memory of all Chrome renderer processes, in MB. */
function rendererMb() {
  const out = execFileSync('ps', ['-eo', 'rss=,args='], { encoding: 'utf8', maxBuffer: 1 << 26 });
  let kb = 0;
  for (const line of out.split('\n')) {
    if (line.includes('--type=renderer')) {
      kb += Number(line.trim().split(/\s+/)[0]);
    }
  }
  return Math.round(kb / 1024);
}

/** CPU seconds used so far by all Chrome renderer processes. */
function rendererCpuSec() {
  const out = execFileSync('ps', ['-eo', 'cputimes=,args='], {
    encoding: 'utf8',
    maxBuffer: 1 << 26,
  });
  let sec = 0;
  for (const line of out.split('\n')) {
    if (line.includes('--type=renderer')) {
      sec += Number(line.trim().split(/\s+/)[0]);
    }
  }
  return sec;
}

/** JavaScript heap in use on the page and in each worker, in MB. */
async function jsHeapMb(page) {
  const used = () => Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576);
  const workers = await Promise.all(page.workers().map((worker) => worker.evaluate(used)));
  return `js heap page ${String(await page.evaluate(used))} MB, workers ${workers.join('/')} MB`;
}

const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
  stdio: 'ignore',
});
let browser;
let failed = false;
try {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      if ((await fetch(URL)).ok) {
        break;
      }
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  const args = ['--no-sandbox', '--use-fake-ui-for-media-stream', '--js-flags=--expose-gc'];
  if (WAV) {
    args.push('--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${WAV}`);
  }
  browser = await chromium.launch({
    channel: process.env.CHROME_PATH ? undefined : 'chrome',
    executablePath: process.env.CHROME_PATH,
    args,
  });
  const page = await browser.newPage();
  page.on('pageerror', (error) => {
    failed = true;
    console.log('[pageerror]', error.message);
  });
  await page.goto(URL);
  await page.getByRole('button', { name: 'Download models' }).click();
  await page.getByRole('button', { name: 'Start listening' }).waitFor();
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('button')].some(
        (b) => b.textContent === 'Start listening' && !b.disabled,
      ),
    null,
    { timeout: 300_000 },
  );
  console.log(`models loaded: renderers ${String(rendererMb())} MB`);

  if (TRANSLATIONS > 0) {
    // Both models are loaded once their progress card is gone.
    await page.waitForFunction(() => document.querySelector('.card.loading') === null, null, {
      timeout: 300_000,
    });
    const input = page.getByLabel('Type English to show in Chinese');
    for (let i = 1; i <= TRANSLATIONS; i++) {
      await input.fill(`${SENTENCES[i % SENTENCES.length]} (${String(i)})`);
      await input.press('Enter');
      await page.waitForFunction(
        () => document.querySelector('.transcript li .note') === null,
        null,
        { timeout: 300_000 },
      );
      if (i === 1 || i % 25 === 0) {
        const rows = await page.locator('.transcript li').count();
        console.log(
          `translation ${String(i)}: renderers ${String(rendererMb())} MB, rows ${String(rows)}`,
        );
      }
    }
    console.log('last:', await page.locator('.transcript li').first().innerText());
  }

  if (MINUTES > 0) {
    await page.getByRole('button', { name: 'Start listening' }).click();
    const cpuStart = rendererCpuSec();
    for (let minute = 1; minute <= MINUTES; minute++) {
      await page.waitForTimeout(60_000);
      const rows = await page.locator('.transcript li').count();
      await page.getByRole('button', { name: 'Settings' }).click();
      const stats = await page.locator('.stats').innerText();
      await page.getByRole('button', { name: 'Close' }).click();
      console.log(
        `minute ${String(minute)}: renderers ${String(rendererMb())} MB, ${await jsHeapMb(page)}, rows ${String(rows)}, ${stats.replace(/\s+/g, ' ')}`,
      );
    }
    console.log(
      `CPU while listening: ${String(rendererCpuSec() - cpuStart)} s over ${String(MINUTES * 60)} s`,
    );
    await page.getByRole('button', { name: 'Stop' }).click();
  }
  // Memory that a forced collection gives back was garbage, not a leak.
  const collect = () => globalThis.gc?.();
  await page.evaluate(collect);
  await Promise.all(page.workers().map((worker) => worker.evaluate(collect)));
  await page.waitForTimeout(3000);
  console.log(`after forced collection: renderers ${String(rendererMb())} MB`);
  const alerts = await page.locator('[role=alert]').allInnerTexts();
  if (alerts.length > 0) {
    console.log('alerts:', alerts);
  }
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  await browser?.close();
  preview.kill();
}
process.exit(failed ? 1 : 0);
