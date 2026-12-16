import { useId, useState, type JSX } from 'react';
import { Link } from 'react-router';
import { useSetLocale } from '../../app/localeControl';
import { useSettings, type Settings } from '../../app/settings';
import { useShellMessages } from '../../app/shellMessages';
import { PageHeader, PillField, Pills, Section, Toggle } from '../../design/controls';
import { THEME_IDS, THEMES, type ThemeChoice } from '../../design/themes';
import { useLocale } from '../../i18n/context';
import { LOCALES, type Locale } from '../../i18n/locale';
import { useSyncMessages } from '../../offline/messages';
import { browserModel } from '../../ai/browser/catalog';
import { normaliseBaseUrl } from '../../ai/client';
import { type AiConfig, useAi } from '../../ai/config';
import { type AiMessages, useAiMessages } from '../../ai/messages';
import { ClearActivity } from '../habits/ClearActivity';
import { SceneArt } from '../clips/scene/SceneArt';
import type { Speaker } from '../../content/clips';
import { SettingLink } from './SettingLink';

const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  'zh-Hans': '简体中文',
  'zh-Hant': '繁體中文',
};

function ThemePicker({
  value,
  onChange,
}: {
  value: ThemeChoice;
  onChange: (theme: ThemeChoice) => void;
}): JSX.Element {
  const t = useShellMessages().me;
  const detailId = useId();
  const paper = THEMES.paper;
  const ink = THEMES.ink;
  return (
    <div className="field">
      <span className="field-label">{t.theme}</span>
      <div className="theme-grid" role="group" aria-label={t.theme}>
        <button
          type="button"
          className="swatch auto"
          aria-pressed={value === 'auto'}
          aria-describedby={detailId}
          style={{
            background: `linear-gradient(90deg, ${paper.surface} 0 64%, ${ink.surface} 64% 100%)`,
            color: paper.ink,
            border: `2px solid ${paper.ink}`,
          }}
          onClick={() => {
            onChange('auto');
          }}
        >
          <span className="dot" style={{ background: paper.accent }} />
          <span>{t.auto}</span>
        </button>
        {THEME_IDS.map((id) => {
          const palette = THEMES[id];
          return (
            <button
              key={id}
              type="button"
              className="swatch"
              aria-pressed={value === id}
              style={{
                background: palette.surface,
                color: palette.ink,
                border: `2px solid ${palette.ink}`,
              }}
              onClick={() => {
                onChange(id);
              }}
            >
              <span className="dot" style={{ background: palette.accent }} />
              <span>{t.themes[id]}</span>
            </button>
          );
        })}
      </div>
      <span className="muted small" id={detailId}>
        {t.autoDetail}
      </span>
    </div>
  );
}

/** 工作 drawn with the current reading, tone and size settings. */
function Preview({ settings }: { settings: Settings }): JSX.Element {
  const t = useShellMessages().me;
  const [revealed, setRevealed] = useState(false);
  const syllables = [
    { hanzi: '工', pinyin: 'gōng', jyutping: 'gung1', tone: 1, cantoneseTone: 1 },
    { hanzi: '作', pinyin: 'zuò', jyutping: 'zok3', tone: 4, cantoneseTone: 3 },
  ];
  const cantonese = settings.track === 'cantonese';
  const showReading =
    settings.romanisation === 'always' || (settings.romanisation === 'tap' && revealed);
  const word = (
    <span className="hz preview-word" lang={cantonese ? 'zh-HK' : 'zh-Hans'}>
      {syllables.map((syllable) => {
        const tone = cantonese ? syllable.cantoneseTone : syllable.tone;
        return (
          <ruby key={syllable.hanzi} className={settings.toneColours ? `t${String(tone)}` : ''}>
            {syllable.hanzi}
            <rt className={showReading ? '' : 'rt-hidden'}>
              {cantonese ? syllable.jyutping : syllable.pinyin}
            </rt>
          </ruby>
        );
      })}
    </span>
  );
  return (
    <div className="preview" aria-label={t.preview}>
      <span className="mono-label">{t.preview}</span>
      {settings.romanisation === 'tap' ? (
        <button
          type="button"
          className="preview-tap"
          aria-pressed={revealed}
          onClick={() => {
            setRevealed((now) => !now);
          }}
        >
          {word}
        </button>
      ) : (
        word
      )}
      {settings.track === 'both' && (
        <span className="mono-label" lang="zh-HK">
          gung1 zok3
        </span>
      )}
      <span className="muted">{t.previewGloss}</span>
    </div>
  );
}

/** The café, for showing the chosen scene style. */
const PREVIEW_SPEAKERS: readonly Speaker[] = [
  { id: 'ming', name: 'Xiaoming', zh: '小明', spot: 'left', look: { hair: 'short', top: 1 } },
  { id: 'waiter', name: 'Waiter', zh: '服务员', spot: 'right', look: { hair: 'cap', top: 4 } },
];

const SECTIONS = ['appearance', 'learning', 'voice', 'ai', 'offline', 'data', 'language'] as const;

/**
 * Me → Settings: every choice in one place, in sections. Two columns on wide
 * screens; on phones a row of links jumps to each section.
 */
export default function SettingsPage(): JSX.Element {
  const t = useShellMessages().me;
  const sync = useSyncMessages();
  const ai = useAiMessages();
  const aiConfig = useAi();
  const settings = useSettings();
  const update = settings.update;
  const locale = useLocale();
  const setLocale = useSetLocale();
  const titles: Record<(typeof SECTIONS)[number], string> = {
    appearance: t.appearance,
    learning: t.learning,
    voice: t.voice,
    ai: ai.title,
    offline: t.offlineSection,
    data: t.data,
    language: t.language,
  };

  return (
    <main className="page split settings-page">
      <p className="back-link">
        <Link to="/me">← {t.title}</Link>
      </p>
      <PageHeader title={t.settings} lead={t.settingsLead} />

      <nav className="settings-jump" aria-label={t.jump}>
        {SECTIONS.map((id) => (
          <a key={id} className="pill" href={`#settings-${id}`}>
            {titles[id]}
          </a>
        ))}
      </nav>

      <div className="split-main">
        <div id="settings-appearance" className="settings-anchor">
          <Section title={t.appearance}>
            <ThemePicker
              value={settings.theme}
              onChange={(theme) => {
                update({ theme });
              }}
            />
            <Toggle
              label={t.calm}
              detail={t.calmDetail}
              checked={settings.calm}
              onChange={(calm) => {
                update({ calm });
              }}
            />
            <PillField
              label={t.motion}
              value={settings.motion}
              options={[
                { value: 'system', label: t.motionSystem },
                { value: 'reduce', label: t.motionReduce },
                { value: 'full', label: t.motionFull },
              ]}
              onChange={(motion) => {
                update({ motion });
              }}
            />
            <PillField
              label={t.sceneStyle}
              detail={t.sceneStyleDetail}
              value={settings.sceneStyle}
              options={[
                { value: 'retro', label: t.sceneRetro },
                { value: 'flat', label: t.sceneFlat },
                { value: 'storybook', label: t.sceneStorybook },
              ]}
              onChange={(sceneStyle) => {
                update({ sceneStyle });
              }}
            />
            <div className="scene-style-preview">
              <SceneArt scene="cafe" speakers={PREVIEW_SPEAKERS} speaking={null} still />
            </div>
            <div className="grid-2 sizes">
              <PillField
                label={t.textSize}
                value={settings.textSize}
                options={sizeOptions(t.sizes)}
                onChange={(textSize) => {
                  update({ textSize });
                }}
              />
              <PillField
                label={t.hanziSize}
                value={settings.hanziSize}
                options={sizeOptions(t.sizes)}
                onChange={(hanziSize) => {
                  update({ hanziSize });
                }}
              />
            </div>
            <Preview settings={settings} />
          </Section>
        </div>

        <div id="settings-learning" className="settings-anchor">
          <Section title={t.learning}>
            <PillField
              label={t.experience}
              detail={settings.experience === 'playful' ? t.playfulDetail : t.classicDetail}
              value={settings.experience}
              options={[
                { value: 'playful', label: t.playful },
                { value: 'classic', label: t.classic },
              ]}
              onChange={(experience) => {
                update({ experience });
              }}
            />
            {settings.experience === 'playful' && (
              <PillField
                label={t.dailyGoal}
                value={settings.dailyGoal}
                options={[
                  { value: 0, label: t.noGoal },
                  ...([10, 20, 30, 50] as const).map((xp) => ({ value: xp, label: t.goal(xp) })),
                ]}
                onChange={(dailyGoal) => {
                  update({ dailyGoal });
                }}
              />
            )}
            <PillField
              label={t.track}
              value={settings.track}
              options={[
                { value: 'mandarin', label: t.mandarin },
                { value: 'cantonese', label: t.cantonese },
                { value: 'both', label: t.both },
              ]}
              onChange={(track) => {
                update({ track });
              }}
            />
            <PillField
              label={t.script}
              value={settings.script}
              options={[
                { value: 'simplified', label: `${t.simplified} 简`, lang: 'zh-Hans' },
                { value: 'traditional', label: `${t.traditional} 繁`, lang: 'zh-Hant' },
              ]}
              onChange={(script) => {
                update({ script });
              }}
            />
            <PillField
              label={t.romanisation}
              value={settings.romanisation}
              options={[
                { value: 'always', label: t.romanisationAlways },
                { value: 'tap', label: t.romanisationTap },
                { value: 'never', label: t.romanisationNever },
              ]}
              onChange={(romanisation) => {
                update({ romanisation });
              }}
            />
            <Toggle
              label={t.toneColours}
              detail={t.toneColoursDetail}
              checked={settings.toneColours}
              onChange={(toneColours) => {
                update({ toneColours });
              }}
            />
            <Toggle
              label={t.underlines}
              detail={t.underlinesDetail}
              checked={settings.statusUnderlines}
              onChange={(statusUnderlines) => {
                update({ statusUnderlines });
              }}
            />
            <PillField
              label={t.newPerDay}
              detail={t.newPerDayDetail}
              value={settings.newPerDay}
              options={([0, 5, 10, 15, 20, 30] as const).map((value) => ({
                value,
                label: String(value),
              }))}
              onChange={(newPerDay) => {
                update({ newPerDay });
              }}
            />
          </Section>
        </div>
      </div>

      <div className="split-side">
        <div id="settings-voice" className="settings-anchor">
          <Section title={t.voice}>
            <Toggle
              label={t.voiceWave}
              detail={t.voiceWaveDetail}
              checked={settings.voiceVisual === 'wave'}
              onChange={(on) => {
                update({ voiceVisual: on ? 'wave' : 'off' });
              }}
            />
            <div className="field">
              <span className="field-label">{t.voiceRange}</span>
              <span className="muted small">
                {settings.voiceRange
                  ? t.voiceRangeSet(
                      Math.round(settings.voiceRange.low),
                      Math.round(settings.voiceRange.high),
                    )
                  : t.voiceRangeUnset}
              </span>
              <Link className="tap-link" to="/tones">
                {t.voiceRangeLink}
              </Link>
            </div>
          </Section>
        </div>

        <div id="settings-ai" className="settings-anchor">
          <Section title={ai.title} className="flush">
            <ul className="link-list">
              <SettingLink to="/me/ai" title={ai.title} detail={aiStatus(ai, aiConfig)} />
            </ul>
          </Section>
        </div>

        <div id="settings-offline" className="settings-anchor">
          <Section title={t.offlineSection} className="flush">
            <Toggle
              label={sync.auto}
              detail={sync.autoDetail}
              checked={settings.offlineAuto}
              onChange={(offlineAuto) => {
                update({ offlineAuto });
              }}
            />
            <ul className="link-list">
              <SettingLink to="/me/offline" title={t.offline} detail={t.offlineDetail} />
            </ul>
          </Section>
        </div>

        <div id="settings-data" className="settings-anchor">
          <Section title={t.data} className="flush">
            <Toggle
              label={t.onlineVideo}
              detail={t.onlineVideoDetail}
              checked={settings.allowOnlineVideo}
              onChange={(allowOnlineVideo) => {
                update({ allowOnlineVideo });
              }}
            />
            <div className="field">
              <span className="field-label">{t.activity}</span>
              <span className="muted small">{t.activityDetail}</span>
              <ClearActivity />
            </div>
            <ul className="link-list">
              <SettingLink to="/me/habits" title={t.habits} detail={t.habitsDetail} />
              <SettingLink to="/me/transfer" title={t.transfer} detail={t.transferDetail} />
              <SettingLink to="/about" title={t.about} detail={t.aboutDetail} />
            </ul>
          </Section>
        </div>

        <div id="settings-language" className="settings-anchor">
          <Section title={t.language}>
            <Pills
              label={t.language}
              value={locale}
              options={LOCALES.map((choice) => ({
                value: choice,
                label: LOCALE_NAMES[choice],
                lang: choice,
              }))}
              onChange={setLocale}
            />
          </Section>
        </div>

        <p className="muted small">{t.privacyNote}</p>
      </div>
    </main>
  );
}

function sizeOptions(names: Record<Settings['textSize'], string>): {
  value: Settings['textSize'];
  label: string;
  name: string;
}[] {
  return (['s', 'm', 'l', 'xl'] as const).map((size) => ({
    value: size,
    label: size.toUpperCase(),
    name: names[size],
  }));
}

/** One line on how the helper is set up, under its link. */
function aiStatus(t: AiMessages, config: AiConfig): string {
  if (config.provider === 'server' && config.baseUrl !== '') {
    const base = normaliseBaseUrl(config.baseUrl);
    let host = config.baseUrl;
    try {
      host = base ? new URL(base).host : host;
    } catch {
      // Shown as typed.
    }
    return t.status.server(host);
  }
  if (config.provider === 'browser') {
    const model = browserModel(config.browserModel);
    if (model) {
      return t.status.browser(model.name);
    }
  }
  return t.status.off;
}
