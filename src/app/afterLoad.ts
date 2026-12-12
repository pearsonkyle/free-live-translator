/**
 * Runs a task once the page has loaded and the browser is idle, so that
 * background work (noting achievements, saving things for offline) never
 * competes with the first paint or the first tap.
 */
export function afterLoad(task: () => void, target: Window = window): void {
  const idle = (): void => {
    if (typeof target.requestIdleCallback === 'function') {
      target.requestIdleCallback(task, { timeout: 4000 });
    } else {
      target.setTimeout(task, 1500);
    }
  };
  if (target.document.readyState === 'complete') {
    idle();
  } else {
    target.addEventListener('load', idle, { once: true });
  }
}
