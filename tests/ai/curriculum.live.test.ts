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
    const more = process.env['MO_ACADEMY'] === '1';
    const verified = more
      ? (JSON.parse(await readFile(out + '/verified.json', 'utf8')) as Record<
          string,
          { traditional: string; jyutping: string }
        >)
      : {};
    const dictionary = await fileContentStore('public/content').dictionary();
    const db = new LearnDatabase('mo-curriculum-' + String(Math.random()));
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
        const scenarios = more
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
        for (const [topic, ...words] of themes) {
          const dev = topic === 'nature' || topic === 'family';
          for (const [index, a] of words.entries()) {
            for (const [variant, flow] of scenarios.entries()) {
              const yue = ['jyutping', 'both', 'recite', 'tones'].includes(flow);
              if (yue && !verified[a]) continue;
              const b = required(words[(index + 1 + (variant % 8)) % words.length]);
              const cn = (index + variant + (place === 'app' ? 0 : 1)) % 2 === 1;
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
                String(100 + index + variant * 10 + themes.findIndex((t) => t[0] === topic) * 200);
              const gloss = async (word: string) => {
                const text = await lookup(word);
                return cn ? word + '的拼音是' + read(word) + '。' : text;
              };
              if (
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
              if (variant < flows.length) {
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
    if (more) {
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
