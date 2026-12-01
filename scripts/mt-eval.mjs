// Translates the 30-sentence fixture with the offline model and prints a
// Markdown report (PLAN.md Phase 2). Needs `npm run models` first.
// Run with: npm run mt-eval > docs/mt-eval-output.md
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env, pipeline } from '@huggingface/transformers';
import { normaliseCantonese } from '../src/mt/normalize.ts';
import { MODEL_ID, REVISION } from './mt-config.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
env.allowRemoteModels = false;
env.localModelPath = `${join(root, '.cache', 'mt', REVISION)}/`;

const fixture = JSON.parse(
  await readFile(join(root, 'tests', 'fixtures', 'mt-sentences.json'), 'utf8'),
);
const translator = await pipeline('translation', MODEL_ID, { dtype: 'q8' });
const cell = (text) => text.replaceAll('|', '\\|');

const translate = async (text) => {
  const [{ translation_text: out }] = await translator(text, { max_new_tokens: 256 });
  return out.trim();
};

for (const [name, sentences] of Object.entries(fixture)) {
  const cantonese = name.startsWith('cantonese');
  console.log(`\n### ${name}\n`);
  if (cantonese) {
    console.log(
      '| # | Chinese | Raw output | Normalised to Mandarin | Output after normalising | Reference |',
    );
    console.log('| --- | --- | --- | --- | --- | --- |');
  } else {
    console.log('| # | Chinese | Model output | Reference |');
    console.log('| --- | --- | --- | --- |');
  }
  let index = 1;
  for (const { zh, ref } of sentences) {
    const raw = await translate(zh);
    if (cantonese) {
      const normalised = normaliseCantonese(zh);
      const fixed = await translate(normalised);
      console.log(
        `| ${String(index++)} | ${cell(zh)} | ${cell(raw)} | ${cell(normalised)} | ${cell(fixed)} | ${cell(ref)} |`,
      );
    } else {
      console.log(`| ${String(index++)} | ${cell(zh)} | ${cell(raw)} | ${cell(ref)} |`);
    }
  }
}
