// Compare two projectors with the same decoder. Uses only fixed public course assets.
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
const [base, model, out] = process.argv.slice(2);
if (!base || !model || !out)
  throw Error('Usage: node scripts/translator-media-eval.mjs URL MODEL OUTPUT');
const smoke = [
  ['image', 21, 'cat|kitten|猫'],
  ['image', 20, 'dog|puppy|狗'],
  ['image', 4, 'apple|苹果'],
  ['image', 14, 'fish|鱼'],
  ['image', 5, 'computer|laptop|电脑'],
  ['image', 19, 'basketball|篮球'],
  ['audio', 'food', '吃鱼'],
  ['audio', 'job', '数学'],
  ['audio', 'family', '几口人'],
  ['audio', 'sum', '一加一|1加1|1\\+1'],
  ['audio', 'free', '名字'],
  ['audio', 'bye', '再见'],
];
const transcripts = process.argv.includes('--transcripts');
const cases = transcripts
  ? Object.entries(JSON.parse(await readFile('src/ai/moLines.json', 'utf8'))).map(
      ([id, [line]]) => ['audio', id, line],
    )
  : smoke;
// Ignore only spacing and punctuation. Keep names, numeral forms and script differences.
const normalize = (s) => s.replace(/[\p{P}\s]/gu, '');
const results = [];
for (const [kind, id, expected] of cases) {
  const image = kind === 'image';
  const file = image ? 'word-' + id + '.webp' : 'audio/chat-mo-' + id + '.mp3';
  const data = execFileSync('ffmpeg', [
    '-v',
    'error',
    '-i',
    'public/scenes/' + file,
    ...(image ? ['-f', 'image2pipe', '-vcodec', 'png'] : ['-ar', '16000', '-ac', '1', '-f', 'wav']),
    '-',
  ]).toString('base64');
  const input = image
    ? { type: 'image_url', image_url: { url: 'data:image/png;base64,' + data } }
    : { type: 'input_audio', input_audio: { data, format: 'wav' } };
  const text = image
    ? 'Identify the main subject in English in at most five words.'
    : '请用简体中文逐字转录这段录音。只输出录音内容。';
  const response = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      temperature: 0,
      seed: 42,
      max_tokens: 64,
      chat_template_kwargs: { enable_thinking: false },
      messages: [{ role: 'user', content: [input, { type: 'text', text }] }],
    }),
  });
  if (!response.ok) throw Error((await response.text()).slice(0, 350));
  const answer = (await response.json()).choices[0].message.content ?? '';
  const pass = transcripts
    ? normalize(answer) === normalize(expected)
    : new RegExp(expected, 'iu').test(answer.replace(/\s/gu, ''));
  results.push({ file, kind, expected, answer, pass });
  console.log(file, pass, answer.slice(0, 80));
}
await writeFile(out, JSON.stringify(results, null, 2));
