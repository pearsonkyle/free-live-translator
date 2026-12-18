import { useState, type JSX } from 'react';
import { Link } from 'react-router';
import { useLocale } from '../i18n/context';
import { useShellMessages } from './shellMessages';
import { PageHeader } from '../design/controls';
import { ChevronIcon } from '../design/navIcons';

const icons: Record<string, string> = {
  '/clips': 'clapper',
  '/interactive': 'robot',
  '/feed': 'tv',
  '/tones?sounds': 'mic',
  '/tones': 'tuning',
  '/talk': 'radio',
  '/speak': 'headphones',
  '/dictionary': 'dictionary',
  '/read': 'book',
  '/practice/lookalikes': 'lens',
  '/learn': 'bag',
  '/learn/placement': 'clipboard',
  '/plan': 'calendar',
  '/review': 'cards',
  '/notes': 'notebook',
  '/me/offline': 'disk',
  '/me/settings': 'gear',
  '/me/habits': 'hourglass',
  '/me/transfer': 'transfer',
  '/me/ai': 'robot',
  '/me/achievements': 'trophy',
  '/about': 'help',
};
const chinese: Record<string, string> = {
  '/clips': '动画短片',
  '/interactive': '互动课堂',
  '/feed': '为你推荐',
  '/tones?sounds': '拼音发音',
  '/tones': '声调练习',
  '/talk': '情景对话',
  '/speak': '跟读',
  '/dictionary': '词典',
  '/read': '阅读器',
  '/practice/lookalikes': '形近字',
  '/learn': '课程与故事',
  '/learn/placement': '水平测试',
  '/plan': '学习计划',
  '/review': '复习',
  '/notes': '笔记',
  '/me/offline': '离线资源',
  '/me/settings': '设置',
  '/me/habits': '学习习惯',
  '/me/transfer': '备份与恢复',
  '/me/ai': '智能助手',
  '/me/achievements': '成就',
  '/about': '关于',
};
export default function Explore(): JSX.Element {
  const locale = useLocale();
  const { me, nav } = useShellMessages();
  const [query, setQuery] = useState('');
  const tr = (english: string, simple: string, traditional = simple) =>
    locale === 'en' ? english : locale === 'zh-Hans' ? simple : traditional;
  const groups: [string, [string, string, string][]][] = [
    [
      tr('Watch & speak', '看与说', '看與說'),
      [
        [
          '/clips',
          tr('Anime clips', '动画短片', '動畫短片'),
          'scenes videos movies shows film watch dialogue',
        ],
        ['/feed', nav.feed, 'feed quiz'],
        [
          '/interactive',
          tr('Interactive Pages', '互动课堂', '互動課堂'),
          'AI quiz game custom lesson Mo playground',
        ],
        [
          '/tones?sounds',
          tr('Pinyin sounds', '拼音发音', '拼音發音'),
          'pronunciation mandarin initials finals frequency spectrogram',
        ],
        [
          '/tones',
          tr('Tone practice', '声调练习', '聲調練習'),
          'jyutping cantonese pitch tones pronunciation recording 粤拼 粵拼',
        ],
        ['/talk', tr('Role-play', '情景对话', '情景對話'), 'talk speaking conversation chat'],
        ['/speak', tr('Shadowing', '跟读', '跟讀'), 'repeat listen speech practice'],
      ],
    ],
    [
      tr('Read & study', '阅读与学习', '閱讀與學習'),
      [
        [
          '/dictionary',
          tr('Dictionary', '词典', '詞典'),
          'writing write stroke order characters lookup 字典',
        ],
        ['/read', tr('Text reader', '阅读器', '閱讀器'), 'paste chinese text'],
        ['/practice/lookalikes', tr('Similar characters', '形近字'), 'lookalikes hanzi'],
        ['/learn', tr('Lessons & stories', '课程与故事', '課程與故事'), 'course hsk learn'],
        ['/learn/placement', tr('Level check', '水平测试', '水平測試'), 'placement test'],
        ['/plan', tr('Study plan', '学习计划', '學習計劃'), 'year weekly goals'],
        ['/review', nav.review, 'flashcards my words saved phrases'],
        ['/notes', me.notes, 'notebook'],
      ],
    ],
    [
      tr('Your app', '我的应用', '我的應用'),
      [
        ['/me/offline', me.offline, 'install download voices models audio'],
        ['/me/settings', me.settings, 'language theme display motion anime appearance settings'],
        ['/me/habits', me.habits, 'goals reminders'],
        ['/me/transfer', me.transfer, 'import export backup restore'],
        ['/me/ai', tr('AI assistant', 'AI 助手'), 'model chat'],
        ['/me/achievements', tr('Achievements', '成就'), 'progress badges'],
        ['/about', me.about, 'help privacy'],
      ],
    ],
  ];
  const terms = query.trim().toLowerCase().split(/\s+/);
  const visible = groups
    .map(([title, items]) => ({
      title,
      items: items.filter(([path, name, keywords]) =>
        terms.every((word) =>
          (name + ' ' + (chinese[path] ?? '') + ' ' + keywords + ' ' + path)
            .toLowerCase()
            .includes(word),
        ),
      ),
    }))
    .filter((g) => g.items.length);
  const search = tr('Find a tool or activity', '搜索工具或活动', '搜尋工具或活動');
  return (
    <main className="page explore">
      <PageHeader title={nav.explore} />
      <input
        className="tool-search"
        type="search"
        placeholder={search}
        aria-label={search}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
      />
      {visible.length === 0 && (
        <p role="status">
          {tr(
            'No matches. Try a shorter search.',
            '没有结果，请缩短关键词。',
            '沒有結果，請縮短關鍵詞。',
          )}{' '}
          <button
            className="btn"
            type="button"
            onClick={() => {
              setQuery('');
            }}
          >
            {tr('Clear', '清除')}
          </button>
        </p>
      )}
      {visible.map(({ title, items }) => (
        <section key={title} className="stack tight">
          <h2 className="section-title">{title}</h2>
          <div className="explore-grid">
            {items.map(([to, name]) => (
              <Link key={to} className="panel" to={to}>
                <img
                  alt=""
                  src={import.meta.env.BASE_URL + 'scenes/prop-' + (icons[to] ?? 'help') + '.webp'}
                  width="48"
                  height="48"
                />
                <span>
                  {name}
                  {locale === 'en' && (
                    <small lang="zh-Hans" aria-hidden="true" className="topic-hanzi">
                      {chinese[to]}
                    </small>
                  )}
                </span>
                <ChevronIcon />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
