// Read-only smoke test on the public origin. No physical microphone or learner profile.
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from 'playwright-core';

const root = new URL(process.argv[2]);
assert(root.protocol === 'https:' && root.pathname.endsWith('/'));
const revision = process.argv[3];
if (revision) {
  for (let retry = 0; ; retry++) {
    try {
      const response = await fetch(new URL('revision.txt?t=' + Date.now(), root), {
        signal: AbortSignal.timeout(15000),
      });
      if (response.ok && (await response.text()).trim() === revision) break;
    } catch (error) {
      console.warn(error.message);
    }
    if (retry === 39) throw new Error('Expected revision has not reached ' + root.href);
    await wait(15000);
  }
}
const browser = await chromium.launch({
  channel: process.env.CHROME_PATH ? undefined : 'chrome',
  executablePath: process.env.CHROME_PATH,
  args: ['--use-fake-device-for-media-stream'],
});
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await context.grantPermissions(['microphone'], { origin: root.origin });
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  const response = await page.goto(new URL('learn/story/lore-mo', root).href, {
    waitUntil: 'domcontentloaded',
  });
  assert(response.ok(), 'Cold story link returned ' + response.status());
  await page.locator('#story-questions').waitFor({ state: 'attached' });
  assert(new URL(page.url()).pathname.replace(/\/$/, '').endsWith('/learn/story/lore-mo'));
  await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 300000 });
  const report = await page.evaluate(async () => {
    const media = await navigator.mediaDevices.getUserMedia({ audio: true });
    const microphone = media.getAudioTracks().some((t) => t.readyState === 'live');
    media.getTracks().forEach((t) => t.stop());
    const adapter = await navigator.gpu?.requestAdapter().catch(() => null);
    return {
      microphone,
      webgpu: !!adapter,
      scope: (await navigator.serviceWorker.ready).scope,
      caches: await caches.keys(),
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  console.log(root.href, report);
  assert(report.microphone && report.caches.length && report.overflow <= 1);
  assert.equal(report.scope, root.href);
  await page.setViewportSize({ width: 1440, height: 900 });
  await context.setOffline(true);
  const offline = await page.goto(new URL('learn', root).href, { waitUntil: 'domcontentloaded' });
  assert(offline.ok() && offline.fromServiceWorker());
  await page.locator('h1').first().waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
} finally {
  await browser.close();
}
