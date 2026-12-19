/** Offline corpus builder. Uses only synthetic profiles and the app's real tool handlers. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { fileContentStore } from '../../mcp/fileContent';
import { toolsWire } from '../../src/ai/client';
import { DEFAULT_AI, toolsOff } from '../../src/ai/config';
import { stateCard, systemPrompt, withState } from '../../src/ai/prompt';
import { runTool, type ToolContext } from '../../src/ai/tools';
import { toolDefinitions } from '../../src/ai/toolspec';
import { LearnDatabase } from '../../src/data/db';
import { fixtureNoteIds } from './fixtureNoteIds';
import { markedWord } from '../../src/engines/romanise/pinyin';

function required<T>(value: T | null | undefined): T {
  if (value === undefined || value === null) throw new Error('Missing curriculum item');
  return value;
}
const out = process.env['MO_CURRICULUM_OUT'];
const themes = [
  ['astronomy', '宇宙', '天文', '行星', '恒星', '银河', '卫星', '天空', '地球', '月球', '光年'],
  ['weather', '天气', '阳光', '温度', '空气', '彩虹', '闪电', '下雨', '冬天', '春天', '夏天'],
  ['numbers', '数学', '数字', '数量', '加法', '减法', '乘法', '除法', '分数', '百分之', '平均'],
  ['school', '学生', '老师', '课本', '作业', '考试', '铅笔', '教室', '书包', '图书馆', '同学'],
  ['transport', '地铁', '车站', '机场', '汽车', '火车', '自行车', '出租车', '司机', '地图', '旅行'],
  ['animals', '兔子', '动物', '熊猫', '老虎', '大象', '小狗', '狐狸', '猴子', '动物园', '马'],
  ['food', '面条', '面包', '牛肉', '米饭', '水果', '蔬菜', '鸡蛋', '豆腐', '饺子', '西瓜'],
  ['science', '实验', '科学', '研究', '观察', '发现', '速度', '距离', '时间', '质量', '能量'],
  ['health', '医生', '医院', '护士', '身体', '头疼', '感冒', '发烧', '药店', '眼睛', '牙齿'],
  ['music', '音乐', '钢琴', '吉他', '歌曲', '唱歌', '跳舞', '声音', '演出', '舞台', '观众'],
  // The last two themes never enter training.
  ['nature', '森林', '草地', '树木', '山谷', '湖泊', '沙漠', '花园', '植物', '树叶', '石头'],
  ['family', '父母', '爸爸', '妈妈', '哥哥', '弟弟', '姐姐', '妹妹', '爷爷', '奶奶', '孩子'],
] as const;
const decisions = [
  'check-first',
  'read-only',
  'switch-target',
  'once-only',
  'ordered-note',
] as const;
const flows = [
  'save',
  'correct',
  'recover',
  'note',
  'explain',
  'compare',
  'switch',
  'missing',
  'quiz',
  'revise',
  'bounded',
  'first-hit',
  'verify',
] as const;
type Message = Record<string, unknown>;

it.skipIf(!out)(
  'exports verified learner sessions with isolated tool state',
  async () => {
    if (!out) throw new Error('Missing output folder');
    const bridge = process.env['MO_BRIDGE'] === '1';
    const paired = bridge || process.env['MO_DECISIONS'] === '1';
    const more = process.env['MO_ACADEMY'] === '1';
    const verified = more
      ? (JSON.parse(await readFile(out + '/verified.json', 'utf8')) as Record<
          string,
          { traditional: string; jyutping: string }
        >)
      : {};
    const dictionary = await fileContentStore('public/content').dictionary();
    const groups: [string, ...string[]][] = themes.map(([topic, ...words]) => [topic, ...words]);
    if (bridge) {
      const used = new Set<string>(themes.flat());
      groups.length = 0;
      const sizes = [24, 48, 96, 120, 144, 168];
      for (const [i, n] of sizes.entries()) {
        const candidates = dictionary
          .entries()
          .filter(
            (e) =>
              e.hsk === i + 1 &&
              /^[一-龥]{1,4}$/u.test(e.simplified) &&
              !used.has(e.simplified) &&
              dictionary.lookup(e.simplified).length === 1 &&
              !/[A-Z]/.test(e.pinyin) &&
              !e.definitions.some((d) => /variant of|surname|vulgar|archaic/i.test(d)),
          );
        candidates.sort(
          (x, y) => y.frequency - x.frequency || (x.simplified < y.simplified ? -1 : 1),
        );
        const selected = candidates.slice(0, n + 8).map((e) => e.simplified);
        if (selected.length !== n + 8)
          throw new Error(
            'Not enough distinct entries in HSK ' + String(i + 1) + ': ' + String(selected.length),
          );
        selected.forEach((w) => used.add(w));
        groups.push(
          ['hsk' + String(i + 1), ...selected.slice(0, n)],
          ['held-hsk' + String(i + 1), ...selected.slice(n)],
        );
      }
    }
    const db = new LearnDatabase('mo-curriculum-' + String(Math.random()));
    const noteSuffix = fixtureNoteIds();
    const output: string[] = [];
    let settings: { track: 'mandarin' | 'cantonese'; script: 'simplified' | 'traditional' } = {
      track: 'mandarin',
      script: 'simplified',
    };
    const contracts: Record<string, unknown> = {};
    let page = '/learn';
    try {
      for (const place of ['app', 'mcp'] as const) {
        const tools = toolDefinitions(place, place === 'app' ? toolsOff(DEFAULT_AI) : []);
        const patterns = bridge
          ? [
              'proofread',
              'conditional',
              'missed-quiz',
              'save-pair',
              'follow-guide',
              'conditional-present',
            ]
          : decisions;
        const scenarios = paired
          ? [...patterns, ...patterns]
          : more
            ? [
                ...flows,
                'plan',
                'guide',
                'record',
                'recheck',
                'jyutping',
                'both',
                'recite',
                'tones',
                ...(place === 'app' ? ['lesson', 'talk', 'drill'] : ['deck']),
              ]
            : flows;
        const allowed = new Set(tools.map((t) => t.name));
        const ctx: ToolContext = {
          database: db,
          dictionary: () => Promise.resolve(dictionary),
          settings: () => settings,
          now: () => Date.UTC(2026, 10, 5),
          noteSuffix,
          currentPath: () => page,
          source: place === 'app' ? 'assistant' : 'mcp',
          ...(place === 'app'
            ? {
                navigate: (path: string) => {
                  page = path;
                },
              }
            : {}),
        };
        for (const [topic, ...words] of groups) {
          const dev = topic === 'nature' || topic === 'family' || topic.startsWith('held-');
          for (const [index, a] of words.entries()) {
            for (const [variant, flow] of scenarios.entries()) {
              const yue = ['jyutping', 'both', 'recite', 'tones'].includes(flow);
              if (yue && !verified[a]) continue;
              const b = required(
                words[(index + 1 + (variant % (paired ? patterns.length : 8))) % words.length],
              );
              const cn = paired
                ? variant >= patterns.length
                : (index + variant + (place === 'app' ? 0 : 1)) % 2 === 1;
              const say = (en: string, zh: string) => (cn ? zh : en);
              settings = yue
                ? { track: 'cantonese', script: 'traditional' }
                : { track: 'mandarin', script: 'simplified' };
              const key = place + (cn ? '-zh' : '-en') + (yue ? '-yue' : '');
              const system = systemPrompt({
                place,
                ...settings,
                locale: cn ? (yue ? 'zh-Hant' : 'zh-Hans') : 'en',
              });
              contracts[key] ??= { system, tools: toolsWire(tools) };
              const messages: Message[] = [{ role: 'system', content: system }];
              let count = 0;
              page = '/learn';
              const saved = new Set<string>();
              const notes: string[][] = [];
              const ask = async (en: string, zh: string) => {
                const q = say(en, zh);
                const content = place === 'app' ? withState(q, await stateCard(ctx, page)) : q;
                messages.push({ role: 'user', content });
              };
              const answer = (text: string) => messages.push({ role: 'assistant', content: text });
              const act = async (name: string, args: Record<string, unknown>, success = true) => {
                if (!allowed.has(name)) throw new Error('Unsupported ' + place + ' ' + name);
                const id = 'c' + String(++count);
                const outcome = await runTool(name, JSON.stringify(args), ctx);
                if (outcome.ok !== success)
                  throw new Error(
                    JSON.stringify({ name, args, topic, flow, summary: outcome.summary }),
                  );
                messages.push({
                  role: 'assistant',
                  content: '',
                  tool_calls: [{ id, type: 'function', function: { name, arguments: args } }],
                });
                const result = { ...(outcome.result as Record<string, unknown>) };
                if (name === 'make_note') result['saved'] = 'note-' + id;
                messages.push({
                  role: 'tool',
                  tool_call_id: id,
                  name,
                  content: JSON.stringify(result),
                });
                return outcome.summary;
              };
              const lookup = async (word: string) => {
                const summary = await act('lookup_word', { word });
                const entry = dictionary.first(word);
                if (!entry || !summary.includes(markedWord(entry.pinyin)))
                  throw new Error('Missing reading for ' + word);
                return summary;
              };
              const read = (word: string) => markedWord(required(dictionary.first(word)).pinyin);
              const save = async (...items: string[]) => {
                const summary = await act('add_to_review', { words: items });
                items.forEach((w) => saved.add(w));
                return cn ? items.join('、') + '已在复习列表中。' : summary;
              };
              const note = async (title: string, body: string) => {
                const result = await act('make_note', { title, body });
                notes.push([title, body]);
                return cn ? '已保存笔记《' + title + '》。' : result;
              };
              const miss =
                'qxv' +
                String(100 + index + variant * 10 + groups.findIndex((t) => t[0] === topic) * 200);
              const gloss = async (word: string) => {
                const text = await lookup(word);
                return cn ? word + '的拼音是' + read(word) + '。' : text;
              };
              if (paired) {
                const verify = async (word: string, expected: boolean) => {
                  await lookup(word);
                  const result = JSON.parse(String(messages.at(-1)?.['content'])) as {
                    inReview: boolean;
                  };
                  if (result.inReview !== expected)
                    throw new Error('Review membership differs from request');
                };
                const title = say('Sound: ', '读音：') + a;
                const reading = read(a);
                const missing =
                  'zqx' + String(3000 + index + groups.findIndex((t) => t[0] === topic) * 10);
                if (flow === 'proofread') {
                  const text = '我今天学了“' + a + '”这个词。';
                  await ask(
                    'Please check this sentence as written: ' + text,
                    '帮我检查这句话，保留原文：' + text,
                  );
                  await act('check_sentence', { sentence: text });
                  answer(
                    say(
                      'This sentence works. The 了 after 学 marks a completed action.',
                      '这句话很自然。“学”后面的“了”表示动作已经完成。',
                    ),
                  );
                  await ask(
                    'Look up the quoted word and tell me just its pinyin.',
                    '查一下引号里的词，只要拼音。',
                  );
                  await lookup(a);
                  answer(reading);
                  await ask(
                    'Save that exact sentence as a note with the quoted word as its title.',
                    '用引号里的词作标题，把原句一字不改地存为笔记。',
                  );
                  answer(await note(a, text));
                } else if (flow === 'conditional' || flow === 'conditional-present') {
                  const present = flow === 'conditional-present';
                  if (present) {
                    // Prepare the profile outside the conversation so the model has
                    // to read inReview before deciding whether to perform a write.
                    const seed = await runTool(
                      'add_to_review',
                      JSON.stringify({ words: [a] }),
                      ctx,
                    );
                    if (!seed.ok) throw new Error('Failed to set up initial review card');
                    saved.add(a);
                  }
                  await ask(
                    'If ' + a + ' is new to my review list, add it. Then tell me how to say it.',
                    '如果复习列表里还没有“' + a + '”，就加进去。然后告诉我怎么读。',
                  );
                  await verify(a, present);
                  if (!present) await save(a);
                  const status = present
                    ? say('Already in review. ', '已经在复习列表里了。')
                    : say('Added to review. ', '已加入复习列表。');
                  answer(status + a + ' (' + reading + ')');
                  await ask(
                    'Please look up ' + b + ' too. No changes this time.',
                    '也查查“' + b + '”，这次不要修改任何内容。',
                  );
                  answer(await gloss(b));
                  await ask(
                    'What was the first reading you gave me? No more lookups.',
                    '你最先给我的拼音是什么？不用再查。',
                  );
                  answer(reading);
                } else if (flow === 'missed-quiz') {
                  await ask(
                    'Before learning ' + a + ', give me a two-word quiz on my previous studies.',
                    '学“' + a + '”之前，先考我两个学过的词。',
                  );
                  await act('quiz_me', { count: 2 }, false);
                  answer(
                    say(
                      'There are no studied words for a quiz yet.',
                      '还没有学过的词可以用来出题。',
                    ),
                  );
                  await ask(
                    'Then check my progress and suggest my next step. No navigation.',
                    '那就看看我的进度，推荐下一步。先不要打开页面。',
                  );
                  await act('progress_summary', {});
                  await act('next_step', {});
                  const result = JSON.parse(String(messages.at(-1)?.['content'])) as {
                    nextLesson?: { title: string };
                  };
                  const lesson = required(result.nextLesson?.title);
                  answer(say('Try “' + lesson + '” next.', '建议接下来学习《' + lesson + '》。'));
                  await ask(
                    'First, find the pronunciation of the word I mentioned.',
                    '先查一下我最开始提到的那个词怎么读。',
                  );
                  await lookup(a);
                  answer(a + ' (' + reading + ')');
                } else if (flow === 'save-pair') {
                  await ask(
                    'Save these two words together for review: ' + b + ' and ' + a + '.',
                    '把“' + b + '”和“' + a + '”一起加入复习。',
                  );
                  answer(await save(b, a));
                  await ask(
                    'Check that both made it into the review list. Do not add them again.',
                    '确认这两个词都在复习列表里，不要重复添加。',
                  );
                  await verify(b, true);
                  await verify(a, true);
                  answer(say('Both words are in review.', '两个词都在复习列表里。'));
                  await ask(
                    'Give their pinyin in my original order, separated by a comma.',
                    '按我一开始说的顺序列出两个拼音，用逗号隔开。',
                  );
                  answer(read(b) + say(', ', '，') + reading);
                } else if (flow === 'follow-guide') {
                  await ask(
                    'How do I review ' + a + ' in this app? Please stay here.',
                    '我该怎么在这里复习“' + a + '”？请别跳转。',
                  );
                  await act('app_guide', { topic: 'review' });
                  answer(
                    say(
                      'Add it to your review list and practise in Review.',
                      '把它加入复习列表，然后去复习页面练习。',
                    ),
                  );
                  await ask('Add that word to my review list now.', '现在把那个词加到复习列表吧。');
                  answer(await save(a));
                  if (place === 'app') {
                    await ask('Take me to Review now.', '现在带我去复习页面。');
                    await act('navigate', { page: 'review' });
                    if (page !== '/review') throw new Error('Review did not open');
                    answer(say('Review is open.', '复习页面已打开。'));
                  } else {
                    await ask(
                      'Check that this word was saved.',
                      '查一下，刚才这个词保存成功了吗？',
                    );
                    await verify(a, true);
                    answer(say('Confirmed. It is in review.', '确认了，这个词已经在复习列表里。'));
                  }
                } else if (flow === 'check-first') {
                  await ask(
                    'Check if ' + a + ' is in review. Add it only if missing.',
                    '查一下“' + a + '”是否在复习列表里，没有才添加。',
                  );
                  await verify(a, false);
                  answer(await save(a));
                  await ask(
                    'Check again. Only add the word if it is still missing.',
                    '再确认一次，只有还没加进去才添加。',
                  );
                  await verify(a, true);
                  answer(say('It is already in review.', '已经在复习列表里了。'));
                  await ask(
                    'Where do I practise it? Stay on this page.',
                    '在哪儿练习这个词？先别跳转。',
                  );
                  await act('app_guide', { topic: 'review' });
                  answer(say('You can practise it in Review.', '可以去复习页面练习。'));
                } else if (flow === 'read-only') {
                  await ask(
                    'Find the pinyin for ' + a + '. Just show it, no edits.',
                    '查“' + a + '”的拼音，只显示拼音，不做修改。',
                  );
                  await lookup(a);
                  answer(reading);
                  await ask(
                    'Now make a note titled “' + title + '” with only that pinyin.',
                    '现在建一条标题为“' + title + '”的笔记，正文只写刚才的拼音。',
                  );
                  answer(await note(title, reading));
                  await ask(
                    'Repeat the body here without creating another note.',
                    '把笔记正文再说一遍就好，别再创建笔记。',
                  );
                  answer(reading);
                } else if (flow === 'switch-target') {
                  await ask(
                    'Check ' + a + ' and ' + b + '. Which readings go with them?',
                    '查“' + a + '”和“' + b + '”，这两个词分别怎么读？',
                  );
                  await lookup(a);
                  await lookup(b);
                  answer(a + ' (' + reading + '), ' + b + ' (' + read(b) + ')');
                  await ask('Save only the second word for review.', '只把第二个词加入复习。');
                  answer(await save(b));
                  await ask(
                    'Verify that the first one was left out. Do not save it.',
                    '确认一下第一个词没被加进去。不要添加。',
                  );
                  await verify(a, false);
                  answer(say('The first word is not in review.', '第一个词不在复习列表里。'));
                } else if (flow === 'once-only') {
                  await ask(
                    'Look up ' + missing + ' once. Stop if absent.',
                    '只查一次' + missing + '，查不到就停。',
                  );
                  await act('lookup_word', { word: missing }, false);
                  answer(say('No dictionary entry was found.', '词典里没有这个词条。'));
                  await ask(
                    'Try ' + a + ' instead. Just the pinyin.',
                    '改查“' + a + '”，只说拼音。',
                  );
                  await lookup(a);
                  answer(reading);
                  await ask(
                    'Add the word that was found to review.',
                    '把刚才查到的那个词加入复习。',
                  );
                  answer(await save(a));
                } else {
                  await ask(
                    'Look up ' + a + ' and save its pinyin as a note titled “' + title + '”.',
                    '先查“' + a + '”的读音，再建一条标题为“' + title + '”的笔记，正文只写拼音。',
                  );
                  await lookup(a);
                  answer(await note(title, reading));
                  await ask(
                    'Put that word into review too. Leave the note alone.',
                    '把这个词也加入复习，笔记不用动。',
                  );
                  answer(await save(a));
                  await ask(
                    'Check whether it is in review now.',
                    '帮我核实它现在是不是在复习列表里。',
                  );
                  await verify(a, true);
                  answer(say('Confirmed. It is in review.', '已确认，在复习列表里。'));
                }
              } else if (
                flow === 'plan' ||
                flow === 'guide' ||
                flow === 'deck' ||
                flow === 'drill' ||
                flow === 'talk' ||
                flow === 'lesson' ||
                yue ||
                flow === 'record' ||
                flow === 'recheck'
              ) {
                // Wording selected from local Qwen4 prompts. The teacher supplies no answers.
                const pronunciation = verified[a];

                const term = yue ? required(pronunciation).traditional : a;
                const reading = yue ? required(pronunciation).jyutping : read(a);
                if (yue) {
                  await ask(
                    'Find the Cantonese Jyutping pronunciation for ' +
                      term +
                      ', including the tone numbers.',
                    '幫我查吓' + term + '嘅粵拼，記得標埋聲調數字。',
                  );
                } else if (flow === 'recheck' || flow === 'deck') {
                  await ask(
                    'Check whether ' +
                      miss +
                      " is found. If it isn't, look up " +
                      a +
                      ' instead and provide its Mandarin pinyin.',
                    '帮我搜一下' +
                      miss +
                      '这个词，万一没有结果的话就换成' +
                      a +
                      '，给我它的普通话拼音。',
                  );
                  await act('lookup_word', { word: miss }, false);
                } else {
                  await ask(
                    'Check the dictionary for ' +
                      a +
                      ' and give me its Mandarin pinyin pronunciation.',
                    '帮我查一下词典里' + a + '的发音，用拼音告诉我。',
                  );
                }
                await act('lookup_word', { word: term });
                const result = () =>
                  JSON.parse(String(messages.at(-1)?.['content'])) as Record<string, unknown>;
                const readings = result()['readings'] as { pinyin: string; jyutping?: string }[];
                if (reading !== (yue ? readings[0]?.jyutping : readings[0]?.pinyin))
                  throw new Error('Wrong reading ' + term);
                answer(term + ' (' + reading + ')');
                if (flow === 'both' || flow === 'recite' || flow === 'tones') {
                  if (readings[0]?.pinyin !== read(a))
                    throw new Error('Traditional homograph ' + term);
                  if (flow === 'tones') {
                    await ask(
                      'Give just the Cantonese tone numbers, in order.',
                      '淨係要粵拼聲調數字，順住講。',
                    );
                    answer(
                      reading
                        .split(' ')
                        .map((s) => s.slice(-1))
                        .join(' '),
                    );
                  } else {
                    await ask(
                      'What is the Mandarin pinyin for the same word?',
                      '同一個詞，普通話拼音係咩？',
                    );
                    answer(a + ' (' + read(a) + ')');
                  }
                  if (flow === 'recite') {
                    await ask(
                      'Repeat only the Cantonese reading. No more searches.',
                      '唔使再查，淨係講多次粵拼。',
                    );
                    answer(reading);
                  } else if (flow === 'tones') {
                    await ask(
                      'Now give just the Mandarin pinyin with tone marks.',
                      '而家淨係要有聲調符號嘅普通話拼音。',
                    );
                    answer(read(a));
                  } else {
                    const body = read(a) + ' / ' + reading;
                    await ask(
                      'Save the two readings in a note titled ' +
                        term +
                        '. Put pinyin first, a spaced slash, then Jyutping.',
                      '幫我記低兩種讀音，標題用' +
                        term +
                        '。先寫拼音，再寫粵拼，中間用「 / 」分隔。',
                    );
                    await note(term, body);
                    answer(say('Saved both readings.', '兩種讀音都記低咗。'));
                  }
                } else if (flow === 'record' || yue) {
                  await ask(
                    'Create a note with the title ' +
                      term +
                      ' that has just the pronunciation you gave, nothing else.',
                    yue
                      ? '幫我記低，標題用' + term + '，內容淨係要頭先嘅粵拼。'
                      : '新建一条笔记，标题用' + term + '，里面只写你刚刚说的那个发音就行。',
                  );
                  await note(term, reading);
                  answer(
                    say(
                      'Saved the pronunciation under ' + term + '.',
                      yue ? '已經記低咗。' : '已保存读音。',
                    ),
                  );
                  await ask(
                    'Read back the note body only. No edits.',
                    yue ? '淨係讀返筆記內容，唔好改。' : '只告诉我笔记正文，不要修改。',
                  );
                  answer(reading);
                } else if (flow === 'deck' || flow === 'recheck') {
                  await ask(
                    'Add that word to my review list and let me know it’s done.',
                    '把那个词加到我的复习清单里，然后跟我确认一下。',
                  );
                  answer(await save(a));
                  if (flow === 'deck') {
                    await ask(
                      'Export the current review deck as an Anki TSV without making any edits to it.',
                      '把当前的复习牌组导出成Anki的TSV文件，不用编辑。',
                    );
                    await act('export_deck', {});
                    if (result()['words'] !== 1 || !String(result()['tsv']).includes(a))
                      throw new Error('Invalid export');
                    answer(
                      say(
                        'The Anki TSV contains one word, ' + a + '.',
                        '已导出 Anki TSV 文件，里面有一个词：' + a + '。',
                      ),
                    );
                  } else {
                    await ask(
                      'Check its review status and tell me where to review it. Stay here.',
                      '确认它在复习列表里，再告诉我去哪里复习。不用跳转。',
                    );
                    await lookup(a);
                    if (!result()['inReview']) throw new Error('Missing review');
                    await act('app_guide', { topic: 'review' });
                    if (!String(messages.at(-1)?.['content']).includes('"review"'))
                      throw new Error('Missing review page');
                    answer(
                      say(
                        a + ' is in your deck. Go to Review to practise.',
                        a + '已加入复习列表，可以去复习页面练习。',
                      ),
                    );
                  }
                } else {
                  await ask(
                    'Without opening anything, check how many words I know and then recommend what I should study next.',
                    '不打开任何资料，帮我查一下我认识多少个词，然后告诉我接下来该学什么。',
                  );
                  await act('progress_summary', {});
                  if (result()['wordsKnown'] !== 0) throw new Error('Expected fresh profile');
                  await act('next_step', {});
                  const lesson = result()['nextLesson'] as { title: string; id: string } | null;
                  if (!lesson?.title) throw new Error('Expected first lesson');
                  answer(
                    say(
                      'No words marked as known yet. Try “' + lesson.title + '” next.',
                      '目前标记为已掌握的词有0个。建议接下来学习《' + lesson.title + '》。',
                    ),
                  );
                  if (flow === 'lesson') {
                    await ask('Open that lesson now.', '现在打开这节课。');
                    await act('open_lesson', { id: lesson.id });
                    if (page !== '/learn/' + lesson.id) throw new Error('Lesson mismatch');
                    answer(
                      say('I opened “' + lesson.title + '”.', '已打开《' + lesson.title + '》。'),
                    );
                  } else if (flow === 'talk') {
                    await ask(
                      'Actually show me the speaking scenarios instead.',
                      '还是带我去看看口语对话场景吧。',
                    );
                    await act('start_talk', {});
                    if (page !== '/talk') throw new Error('Talk mismatch');
                    answer(
                      say(
                        'Choose a conversation to practise speaking.',
                        '请选择一个场景练习口语。',
                      ),
                    );
                  } else if (flow === 'drill') {
                    await ask(
                      'Give me a tone exercise here for ' + a + ' and ' + b + '.',
                      '在这里用' + a + '和' + b + '给我出一道声调练习题。',
                    );
                    await act('make_practice', { kind: 'tones', words: [a, b] });
                    if (result()['shown'] !== 'tones' || result()['leftOut'])
                      throw new Error('Incomplete exercise');
                    answer(say('Try the tone exercise below.', '请试试下面的声调练习。'));
                  } else if (flow === 'guide') {
                    await ask(
                      'How do I review my cards here? Just explain.',
                      '怎么在这里复习卡片？只要说明就好。',
                    );
                    await act('app_guide', { topic: 'review' });
                    if (!String(messages.at(-1)?.['content']).includes('"review"'))
                      throw new Error('Missing review page');
                    answer(
                      say(
                        'Open Review and rate how well you remember each due card.',
                        '打开复习页面，给每张到期卡片的记忆情况打分。',
                      ),
                    );
                  } else {
                    await ask(
                      'Just remind me of the reading of my first word, without opening a page.',
                      '只告诉我刚才第一个词的读音，不用打开页面。',
                    );
                    answer(reading);
                  }
                }
              } else if (flow === 'bounded') {
                const other = 'wzx' + miss.slice(3);
                await ask(
                  'Try ' +
                    miss +
                    ' in the dictionary, then ' +
                    other +
                    ' if necessary. Stop after those two.',
                  '先查' + miss + '，没有就再查' + other + '。只查这两个。',
                );
                await act('lookup_word', { word: miss }, false);
                await act('lookup_word', { word: other }, false);
                answer(
                  say(
                    'Neither entry was found. Could you check the spelling?',
                    '两个词都没找到，请确认一下拼写。',
                  ),
                );
                await ask(
                  'The spelling is actually ' + a + '. How is it pronounced?',
                  '其实是' + a + '。怎么读？',
                );
                answer(await gloss(a));
              } else if (flow === 'first-hit') {
                await ask(
                  'Look up ' +
                    a +
                    '. Only if missing, try ' +
                    b +
                    '. Give the pronunciation of the first match.',
                  '先查' + a + '，找不到就改查' + b + '。告诉我查到的词怎么读。',
                );
                answer(await gloss(a));
              } else if (flow === 'recover' || flow === 'missing') {
                await ask(
                  flow === 'recover'
                    ? 'Check ' + miss + ' first. If absent, try ' + a + ' and tell me the reading.'
                    : 'Check ' + miss + ' just once. No guesses.',
                  flow === 'recover'
                    ? '先查' + miss + '，找不到就改查' + a + '。告诉我拼音。'
                    : '只查一次' + miss + '，找不到就直说。',
                );
                await act('lookup_word', { word: miss }, false);
                if (flow === 'missing') {
                  answer(
                    say(
                      'No dictionary entry matched ' + miss + '.',
                      '词典里没有找到' + miss + '。',
                    ),
                  );
                  await ask(
                    'I meant ' + a + '. What is its pinyin?',
                    '我写错了，应该是' + a + '。怎么读？',
                  );
                }
                answer(await gloss(a));
              } else if (flow === 'quiz') {
                await ask(
                  'Quiz me on three studied words before we work on ' + a + '.',
                  '学' + a + '之前，先考我三个学过的词。',
                );
                await act('quiz_me', { count: 3 }, false);
                answer(
                  say(
                    'There are no studied words yet. Try the first lesson.',
                    '你还没有学过的词，可以先学第一课。',
                  ),
                );
                await ask(
                  'Let’s start with ' + a + '. How do I say that?',
                  '那就先学' + a + '，怎么读？',
                );
                answer(await gloss(a));
              } else if (flow === 'explain') {
                const text = '今天我学了“' + a + '”这个词。';
                await ask('Break down this sentence for me: ' + text, '帮我分析这句话：' + text);
                await act('explain_text', { text });
                answer(
                  say(
                    '今天 means “today”. 学了 indicates completed learning. The sentence means “I learned the word ' +
                      a +
                      ' today.”',
                    '“今天”表示时间，“我”是主语，“学了”表示学习这个动作已经完成。',
                  ),
                );
                await ask(
                  'Check the same sentence, including its punctuation.',
                  '检查刚才的句子，保留原来的标点。',
                );
                await act('check_sentence', { sentence: text });
                answer(
                  say(
                    'The word order is natural. 今天 can also follow 我.',
                    '语序自然。“今天”也可以放在“我”后面。',
                  ),
                );
              } else {
                await ask(
                  dev
                    ? 'Can you give me the pronunciation of ' + a + '?'
                    : required(
                        [
                          'How do you pronounce ' + a + '?',
                          'Look up ' + a + ' for me. I need the pinyin.',
                          'What is the reading of “' + a + '”?',
                        ][variant % 3],
                      ),
                  dev
                    ? '请告诉我“' + a + '”的读音。'
                    : required(
                        [
                          '查一下' + a + '的拼音。',
                          '“' + a + '”怎么念？',
                          '我不会读' + a + '，能帮我吗？',
                        ][variant % 3],
                      ),
                );
                answer(await gloss(a));
              }
              if (!paired && variant < flows.length) {
                if (flow === 'verify') {
                  await ask(
                    'Add that word to review and check the dictionary again to verify it was added.',
                    '把它加入复习，再查一次词典确认是否成功。',
                  );
                  await save(a);
                  await lookup(a);
                  if (
                    !(JSON.parse(String(messages.at(-1)?.['content'])) as { inReview: boolean })
                      .inReview
                  )
                    throw new Error('Missing card after save');
                  answer(
                    say(
                      'I checked. ' + a + ' is now in review.',
                      '已确认，' + a + '在复习列表中。',
                    ),
                  );
                  await ask(
                    'Make a note titled Reminder containing just that word.',
                    '再建一个标题为“提醒”的笔记，正文只写这个词。',
                  );
                  answer(await note(say('Reminder', '提醒'), a));
                } else if (flow === 'correct' || flow === 'compare' || flow === 'revise') {
                  await ask(
                    flow === 'compare'
                      ? 'What about ' + b + '?'
                      : 'Sorry, I meant ' + b + ' instead. Check that one.',
                    flow === 'compare'
                      ? '那' + b + '呢？'
                      : '不对，我想查的是' + b + '，麻烦改一下。',
                  );
                  answer(await gloss(b));
                  if (flow === 'revise') {
                    await ask(
                      'Put only the second word in a note titled Correction. Leave review alone.',
                      '把第二个词单独存为笔记，标题用“更正”。不要加入复习。',
                    );
                    answer(await note(say('Correction', '更正'), b));
                  } else {
                    await ask(
                      flow === 'compare'
                        ? 'Save both to review in order.'
                        : 'Add only the corrected one to review.',
                      flow === 'compare'
                        ? '按顺序把这两个词都加入复习。'
                        : '只把更正后的词加入复习。',
                    );
                    answer(flow === 'compare' ? await save(a, b) : await save(b));
                  }
                } else if (flow === 'note' || flow === 'explain') {
                  await ask(
                    'Use the word as the note title and its pinyin as the entire body.',
                    '用这个词作笔记标题，正文只写它的拼音。',
                  );
                  answer(await note(a, read(a)));
                  await ask('Now add the same word to review too.', '现在把这个词也加入复习。');
                  answer(await save(a));
                } else if (flow === 'switch') {
                  await ask(
                    'Switch to ' + b + '. Look it up and save it to review.',
                    '换个词，查一下' + b + '，然后加入复习。',
                  );
                  const info = await gloss(b);
                  answer(info + ' ' + (await save(b)));
                  await ask(
                    'Which one did you just save? Do not change anything.',
                    '刚刚保存的是哪个词？不要再操作。',
                  );
                  answer(say('I saved ' + b + ' to review.', '刚加入复习的是' + b + '。'));
                } else {
                  await ask('Add that to review, please.', '请把这个词加入复习。');
                  answer(await save(a));
                  if (flow === 'save') {
                    await ask(
                      'Is it already in review? Please check without adding it again.',
                      '它已经在复习列表里了吗？只检查，不要重复添加。',
                    );
                    await lookup(a);
                    const value = JSON.parse(String(messages.at(-1)?.['content'])) as {
                      inReview: boolean;
                    };
                    if (!value.inReview) throw new Error('Card not visible');
                    answer(
                      say(
                        'Yes, ' + a + ' is already in review.',
                        '是的，' + a + '已经在复习列表里了。',
                      ),
                    );
                  } else if (place === 'app') {
                    await ask(
                      'Take me to writing practice for its first character.',
                      '带我去练习写这个词的第一个字。',
                    );
                    const first = required(Array.from(a)[0]);
                    await act('navigate', { page: 'write', word: first });
                    if (page !== '/write/' + encodeURIComponent(first))
                      throw new Error('Wrong writing page');
                    answer(
                      say(
                        'Writing practice is open for ' + first + '.',
                        '已打开“' + first + '”的书写练习。',
                      ),
                    );
                  } else {
                    await ask(
                      'What was its pronunciation again? No new card.',
                      '再告诉我一次拼音，不要新增卡片。',
                    );
                    answer(a + ' (' + read(a) + ')');
                  }
                }
              }
              const cards = (await db.cards.toArray()).map((c) => c.word).sort();
              const actual = (await db.notes.toArray()).map((n) => [n.title, n.body]);
              if (
                JSON.stringify(cards) !== JSON.stringify([...saved].sort()) ||
                JSON.stringify(notes) !== JSON.stringify(actual)
              )
                throw new Error('Wrong final state ' + flow + ' ' + a);
              output.push(
                JSON.stringify({
                  split: dev ? 'dev' : 'train',
                  topic,
                  flow,
                  contract: key,
                  messages,
                }),
              );
              await db.cards.clear();
              await db.notes.clear();
            }
          }
        }
      }
    } finally {
      await db.delete();
    }
    expect(new Set(output).size).toBe(output.length);
    if (paired) {
      expect(output.length).toBe(bridge ? 15552 : 2400);
      const pairedCalls = new Map<string, string>();
      for (const line of output) {
        const row = JSON.parse(line) as {
          flow: string;
          topic: string;
          contract: string;
          messages: Message[];
        };
        const calls = JSON.stringify(row.messages.flatMap((m) => m['tool_calls'] ?? []));
        const key = [
          row.topic,
          row.flow,
          row.contract.split('-')[0],
          calls.replaceAll('Sound: ', '读音：'),
        ].join('|');
        if (row.contract.endsWith('-en')) {
          if (pairedCalls.has(key)) throw new Error('Duplicate English trajectory');
          pairedCalls.set(key, calls);
        } else if (!pairedCalls.delete(key)) throw new Error('Action mismatch across languages');
      }
      expect(pairedCalls.size).toBe(0);
    } else if (more) {
      expect(output.length).toBeGreaterThan(4500);
      for (const place of ['mcp', 'app'] as const) {
        const rows = output
          .map((line) => JSON.parse(line) as { contract: string; messages: Message[] })
          .filter((row) => row.contract.startsWith(place + '-'));
        const covered = new Set(rows.flatMap((row) => row.messages.map((m) => m['name'])));
        for (const tool of toolDefinitions(place, place === 'app' ? toolsOff(DEFAULT_AI) : []))
          expect(covered.has(tool.name), tool.name).toBe(true);
      }
    } else expect(output.length).toBe(3120);
    await mkdir(out, { recursive: true });
    await writeFile(out + '/sessions.jsonl', output.join('\n') + '\n');
    await writeFile(out + '/contracts.json', JSON.stringify(contracts));
  },
  1800000,
);
