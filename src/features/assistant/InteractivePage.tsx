import './assistant.css';
import { useState, type JSX } from 'react';
import { Link } from 'react-router';
import { aiReady, toolsOff, useAi } from '../../ai/config';
import { buildPractice } from '../../ai/practice';
import { PageHeader } from '../../design/controls';
import { useLocale } from '../../i18n/context';
import { useDictionary, valueOf } from '../words/useContent';
import { PracticeCard } from './PracticeCard';
import { Playground } from './Playground';
import { useAssistant } from './store';
import { useAssistantUi } from './ui';

export default function InteractivePage(): JSX.Element {
  const locale = useLocale();
  const tr = (en: string, cn: string, hk = cn) =>
    locale === 'en' ? en : locale === 'zh-Hans' ? cn : hk;
  const ai = useAi();
  const items = useAssistant((s) => s.items);
  const compose = useAssistantUi((s) => s.compose);
  const busy = useAssistantUi((s) => s.busy);
  const [topic, setTopic] = useState('');
  const [selected, select] = useState<number | null>(null);
  const [space, setSpace] = useState(false);
  const dictionary = valueOf(useDictionary());
  const title = space
    ? tr('Space vocabulary', '太空词汇', '太空詞彙')
    : tr('At the café', '在咖啡馆', '在咖啡館');
  const words = space
    ? ['地球', '太阳', '月亮', '星星', '宇宙']
    : ['咖啡', '牛奶', '茶', '水', '糖'];
  const practice =
    dictionary && buildPractice({ kind: 'match', title, words }, dictionary, [], words);
  const pages = items.flatMap((item) =>
    item.kind === 'action' &&
    (item.action.kind === 'practice' || (item.action.kind === 'playground' && ai.playground))
      ? [item.action]
      : [],
  );
  const off = toolsOff(ai);
  return (
    <main className="page stack interactive-lessons">
      <PageHeader title={tr('Interactive Pages', '互动课堂', '互動課堂')} />
      <section className="panel stack">
        <h2>{tr('Create with Mo', '和小墨一起创作', '和小墨一起創作')}</h2>
        {aiReady(ai) && (
          <label className="stack tight">
            {tr('What would you like to practise?', '想练习什么？', '想練習什麼？')}
            <input
              className="tool-search"
              maxLength={160}
              placeholder={tr('Ordering tea, counting planets…', '点茶、数行星…', '點茶、數行星…')}
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
              }}
            />
          </label>
        )}
        {aiReady(ai) && (
          <div className="row wrap">
            {!off.includes('make_practice') && (
              <button
                className="btn primary"
                disabled={busy}
                onClick={() => {
                  compose(
                    tr(
                      'Make a dictionary quiz about ',
                      '请用词典出一道小测验，主题是',
                      '請用詞典出一道小測驗，主題是',
                    ) + (topic.trim() || title),
                    'quiz',
                  );
                }}
              >
                {tr('Draft a quiz', '设计测验', '設計測驗')}
              </button>
            )}
            {!off.includes('make_playground') && (
              <button
                className="btn"
                disabled={busy}
                onClick={() => {
                  compose(
                    tr(
                      'Write a self-contained interactive HTML game with feedback to teach ',
                      '请写一个有反馈的独立互动网页游戏，教我',
                      '請寫一個有回饋的獨立互動網頁遊戲，教我',
                    ) + (topic.trim() || title),
                    'game',
                  );
                }}
              >
                {tr('Draft a game', '设计游戏', '設計遊戲')}
              </button>
            )}
          </div>
        )}
        <p className="muted small">
          {!aiReady(ai)
            ? tr(
                'Set up Mo to turn a topic into a quiz. Custom code stays off until you enable it.',
                '设置小墨，按主题生成测验。自定义代码默认关闭。',
                '設定小墨，依主題產生測驗。自訂程式碼預設關閉。',
              )
            : tr(
                'Review the prompt in chat before sending. Custom code runs in an isolated frame and is off by default.',
                '在聊天中确认后发送。自定义代码在隔离环境中运行，默认关闭。',
                '在聊天中確認後傳送。自訂程式碼在隔離環境中執行，預設關閉。',
              )}
        </p>
        <Link className="tap-link" to="/me/ai">
          {tr('Set up Mo and interactive code', '设置小墨与互动代码', '設定小墨與互動程式碼')}
        </Link>
      </section>
      {pages.length > 0 && (
        <section className="stack">
          <h2>{tr('From this chat', '本次聊天', '本次聊天')}</h2>
          {pages.map((page, i) =>
            selected !== i ? (
              <button
                type="button"
                className="btn"
                key={i}
                onClick={() => {
                  select(i);
                }}
              >
                {page.kind === 'practice' ? page.practice.title : page.title}
              </button>
            ) : page.kind === 'practice' ? (
              <PracticeCard key={i} practice={page.practice} />
            ) : ai.playground ? (
              <Playground key={i} title={page.title} html={page.html} />
            ) : null,
          )}
        </section>
      )}
      <section className="panel stack">
        <h2>{tr('Try a word match offline', '离线词语配对', '離線詞語配對')}</h2>
        <div className="row wrap">
          {[false, true].map((v) => (
            <button
              type="button"
              className="btn"
              key={String(v)}
              aria-pressed={space === v}
              onClick={() => {
                setSpace(v);
              }}
            >
              <img
                alt=""
                width="54"
                height="54"
                style={{ objectFit: 'cover', borderRadius: 10 }}
                src={import.meta.env.BASE_URL + 'scenes/' + (v ? 'captain' : 'cafe') + '.webp'}
              />
              {v ? tr('Space', '太空') : tr('Café', '咖啡馆', '咖啡館')}
            </button>
          ))}
        </div>
        {practice?.ok && <PracticeCard key={title} practice={practice.practice} />}
      </section>
    </main>
  );
}
