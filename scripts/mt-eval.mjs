// Translates the 30-sentence fixture with the offline model and prints a
// Markdown report (PLAN.md Phase 2). Needs `npm run models` first.
// Run with: npm run mt-eval > docs/mt-eval-output.md
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env, pipeline } from '@huggingface/transformers';
import { MODEL_ID, REVISION } from './mt-config.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
env.allowRemoteModels = false;
env.localModelPath = `${join(root, '.cache', 'mt', REVISION)}/`;

const fixture = JSON.parse(
  await readFile(join(root, 'tests', 'fixtures', 'mt-sentences.json'), 'utf8'),
);
const translator = await pipeline('translation', MODEL_ID, { dtype: 'q8' });
const cell = (text) => text.replaceAll('|', '\\|');

for (const [name, sentences] of Object.entries(fixture)) {
  console.log(`\n### ${name[0].toUpperCase()}${name.slice(1)}\n`);
  console.log('| # | Chinese | Model output | Reference | ms |');
  console.log('| --- | --- | --- | --- | --- |');
  let index = 1;
  for (const { zh, ref } of sentences) {
    const t0 = performance.now();
    const [{ translation_text: out }] = await translator(zh, { max_new_tokens: 256 });
    const ms = Math.round(performance.now() - t0);
    console.log(
      `| ${String(index++)} | ${cell(zh)} | ${cell(out.trim())} | ${cell(ref)} | ${String(ms)} |`,
    );
  }
}
