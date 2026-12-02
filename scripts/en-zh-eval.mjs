// Translates the English fixture with the offline English to Chinese model,
// once per target-language tag, and prints a Markdown table. The opus-mt
// en-zh model is multi-target: a leading >>tag<< picks the output variety.
// Needs `npm run models` first. Run with: node scripts/en-zh-eval.mjs
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env, pipeline } from '@huggingface/transformers';
import { MODELS } from './mt-config.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const model = MODELS[1];
env.allowRemoteModels = false;
env.localModelPath = `${join(root, '.cache', 'mt', model.revision)}/`;

const sentences = JSON.parse(
  await readFile(join(root, 'tests', 'fixtures', 'en-sentences.json'), 'utf8'),
);
const translator = await pipeline('translation', model.id, { dtype: 'q8' });
const tags = (process.argv[2] ?? ',cmn_Hans,cmn_Hant,yue_Hans,yue_Hant,yue').split(',');
const cell = (text) => text.replaceAll('|', '\\|');

console.log(`| English | ${tags.map((t) => t || '(no tag)').join(' | ')} |`);
console.log(`| --- | ${tags.map(() => '---').join(' | ')} |`);
for (const en of sentences) {
  const outs = [];
  for (const tag of tags) {
    const input = tag ? `>>${tag}<< ${en}` : en;
    const [{ translation_text: out }] = await translator(input, { max_new_tokens: 256 });
    outs.push(cell(out.trim()));
  }
  console.log(`| ${cell(en)} | ${outs.join(' | ')} |`);
}
