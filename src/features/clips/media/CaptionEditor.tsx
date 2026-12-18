import { useState, type JSX } from 'react';
import type { LessonLang } from '../../../content/course';
import { useLocale } from '../../../i18n/context';
import { useHongKong } from '../../words/useHongKong';
import { nearbyLine } from './captionMatch';
import type { MediaLine } from './importMedia';

export function CaptionEditor({
  lines,
  lang,
  save,
  session = false,
}: {
  lines: readonly MediaLine[];
  lang: LessonLang;
  save: (line: MediaLine, change: MediaLine, lang: LessonLang) => Promise<void>;
  session?: boolean;
}): JSX.Element | null {
  const locale = useLocale();
  const tr = (en: string, zh: string, hk = zh) =>
    locale === 'en' ? en : locale === 'zh-Hans' ? zh : hk;
  const [draft, edit] = useState<{
    line: MediaLine;
    zh: string;
    en: string;
    language: LessonLang;
  } | null>(null);
  const [failed, fail] = useState(false);
  const [busy, setBusy] = useState(false);
  const convert = useHongKong(draft?.language === 'zh-HK');
  if (!lines.length) return null;
  const suggestion = draft && nearbyLine(convert?.(draft.zh) ?? draft.zh, draft.language);
  return (
    <details className="panel">
      <summary className="tap-link">
        {tr('Check or edit captions', '检查或修改字幕', '檢查或修改字幕')}
      </summary>
      <div className="stack tight">
        <p className="muted small">
          {session
            ? tr(
                'Changes last for this video session.',
                '修改仅在本次播放中有效。',
                '修改僅在本次播放中有效。',
              )
            : tr('Changes are saved on this device.', '修改保存在本机。', '修改儲存在本機。')}
        </p>
        {lines.map((line, i) =>
          draft?.line === line ? (
            <form
              key={i}
              className="stack tight"
              onSubmit={(event) => {
                event.preventDefault();
                if (!draft.zh.trim() || busy) return;
                setBusy(true);
                save(
                  line,
                  { ...line, text: draft.zh.trim(), translation: draft.en.trim() },
                  draft.language,
                )
                  .then(
                    () => {
                      edit(null);
                    },
                    () => {
                      fail(true);
                    },
                  )
                  .finally(() => {
                    setBusy(false);
                  });
              }}
            >
              <label className="stack tight">
                {tr('Readings for this video', '本视频的注音', '本影片的注音')}
                <select
                  className="tool-search"
                  value={draft.language}
                  onChange={(e) => {
                    edit({ ...draft, language: e.target.value === 'zh-HK' ? 'zh-HK' : 'zh-Hans' });
                  }}
                >
                  <option value="zh-Hans">
                    {tr('Mandarin · Pinyin', '普通话 · 拼音', '普通話 · 拼音')}
                  </option>
                  <option value="zh-HK">
                    {tr('Cantonese · Jyutping', '粤语 · 粤拼', '粵語 · 粵拼')}
                  </option>
                </select>
              </label>
              <label className="stack tight">
                {tr('Chinese', '中文')}
                <textarea
                  required
                  maxLength={2000}
                  value={draft.zh}
                  onChange={(e) => {
                    edit({ ...draft, zh: e.target.value });
                  }}
                />
              </label>
              <label className="stack tight">
                {tr('English', '英语', '英語')}
                <textarea
                  maxLength={2000}
                  value={draft.en}
                  onChange={(e) => {
                    edit({ ...draft, en: e.target.value });
                  }}
                />
              </label>
              {suggestion && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    edit({ ...draft, zh: suggestion.zh, en: suggestion.en });
                  }}
                >
                  {tr('Use similar clip line', '采用相似台词', '採用相似台詞')} · {suggestion.zh}{' '}
                  {suggestion.en}
                </button>
              )}
              {failed && (
                <p role="alert">
                  {tr('Could not save. Try again.', '保存失败，请重试。', '儲存失敗，請重試。')}
                </p>
              )}
              <div className="row wrap">
                <button className="btn primary" disabled={busy || !draft.zh.trim()}>
                  {tr('Save caption', '保存字幕', '儲存字幕')}
                </button>
                <button
                  className="btn"
                  disabled={busy}
                  type="button"
                  onClick={() => {
                    edit(null);
                  }}
                >
                  {tr('Cancel', '取消')}
                </button>
              </div>
            </form>
          ) : (
            <button
              key={i}
              className="btn caption-edit"
              disabled={busy}
              type="button"
              onClick={() => {
                fail(false);
                const han = /\p{Script=Han}/u.test(line.text);
                edit({
                  line,
                  language: lang,
                  zh: han ? line.text : '',
                  en: han ? line.translation : line.text,
                });
              }}
            >
              {i + 1} · {line.text}
            </button>
          ),
        )}
      </div>
    </details>
  );
}
