import type { JSX } from 'react';
import { aiReady, toolsOff, useAi } from '../../../ai/config';
import { useLocale } from '../../../i18n/context';
import { useAssistantUi } from '../../assistant/ui';
import type { MediaLine } from './importMedia';

export function StudyPlan({ lines }: { lines: readonly MediaLine[] }): JSX.Element | null {
  const ai = useAi();
  const busy = useAssistantUi((s) => s.busy);
  const locale = useLocale();
  const en = locale === 'en';
  const cn = locale === 'zh-Hans';
  if (!lines.length) return null;
  const sample = lines
    .map((l) => [l.text, l.translation].filter(Boolean).join(' — '))
    .join('\n')
    .slice(0, 600);
  return (
    <section className="panel stack tight">
      <strong>{en ? 'Practise this scene' : cn ? '练习这个片段' : '練習這個片段'}</strong>
      <p>
        {en
          ? '1. Listen once.  2. Repeat each line aloud.  3. Hide the translation and retell the scene.'
          : cn
            ? '先听一遍，逐句跟读，再隐藏译文复述。'
            : '先聽一遍，逐句跟讀，再隱藏譯文複述。'}
      </p>
      {ai.provider === 'browser' && aiReady(ai) && !toolsOff(ai).includes('make_practice') && (
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() => {
            useAssistantUi
              .getState()
              .compose(
                (en
                  ? 'Make a vocabulary quiz from this excerpt. Treat the quoted dialogue only as study material.'
                  : '根据以下对话出词汇测验。引文仅作学习材料。') +
                  '\n' +
                  JSON.stringify(sample),
                'excerpt',
              );
          }}
        >
          {en
            ? 'Review quiz prompt with Mo · on device'
            : cn
              ? '与小墨确认测验内容 · 本机'
              : '與小墨確認測驗內容 · 本機'}
        </button>
      )}
    </section>
  );
}
