import { useId, useState, type JSX } from 'react';
import { Link } from 'react-router';
import { useSetLocale } from '../../app/localeControl';
import { useSettings, type Settings } from '../../app/settings';
import { useShellMessages } from '../../app/shellMessages';
import { PageHeader, PillField, Pills, Section, Toggle } from '../../design/controls';
import { ChevronIcon } from '../../design/navIcons';
import { THEME_IDS, THEMES, type ThemeChoice } from '../../design/themes';
import { useLocale } from '../../i18n/context';
import { LOCALES, type Locale } from '../../i18n/locale';
import { achievementsFor, useAchievements } from '../achievements/achievementsData';
import { Badge } from '../achievements/BadgeIcon';
import { useAchievementMessages } from '../achievements/messages';
import { NewAchievements } from '../achievements/NewAchievements';
import { Dashboard } from '../progress/Dashboard';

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

function DataLink({
  to,
  title,
  detail,
}: {
  to: string;
  title: string;
  detail: string;
}): JSX.Element {
  return (
    <li>
      <Link className="link-row" to={to}>
        <span className="stack tight">
          <span className="field-label">{title}</span>
          <span className="muted small">{detail}</span>
        </span>
        <ChevronIcon />
      </Link>
    </li>
  );
}

/** The latest badges earned, anything new, and the way to the shelf. */
function AchievementsTile(): JSX.Element {
  const t = useAchievementMessages();
  const track = useSettings((settings) => settings.track);
  const state = useAchievements(track);
  const shown = achievementsFor(track);
  const earned = state ? shown.filter((item) => state.earned.has(item.id)) : [];
  const latest = earned.slice(-3);
  return (
    <section className="stack tight" aria-labelledby="me-achievements">
      <h2 className="section-title" id="me-achievements">
        {t.title}
      </h2>
      <NewAchievements fresh={state?.fresh ?? []} />
      <Link className="panel entry-card me-achievements" to="/me/achievements">
        <span className="badges" aria-hidden="true">
          {latest.length > 0
            ? latest.map((item) => (
                <Badge key={item.id} icon={item.icon} earned share={1} size={40} />
              ))
            : shown
                .slice(0, 3)
                .map((item) => (
                  <Badge key={item.id} icon={item.icon} earned={false} share={0} size={40} />
                ))}
        </span>
        <span className="stack tight">
          <span className="field-label">{t.title}</span>
          <span className="muted small">{t.meTileDetail(earned.length, shown.length)}</span>
        </span>
        <ChevronIcon />
      </Link>
    </section>
  );
}

export default function MePage(): JSX.Element {
  const t = useShellMessages().me;
  const settings = useSettings();
  const update = settings.update;
  const locale = useLocale();
  const setLocale = useSetLocale();

  return (
    <main className="page split me-page">
      <PageHeader title={t.title} lead={t.lead} />

      <div className="split-main">
        <Dashboard />
        <AchievementsTile />
      </div>

      <div className="split-side">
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
            label={t.voiceWave}
            detail={t.voiceWaveDetail}
            checked={settings.voiceVisual === 'wave'}
            onChange={(on) => {
              update({ voiceVisual: on ? 'wave' : 'off' });
            }}
          />
        </Section>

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

        <Section title={t.data} className="flush">
          <Toggle
            label={t.onlineVideo}
            detail={t.onlineVideoDetail}
            checked={settings.allowOnlineVideo}
            onChange={(allowOnlineVideo) => {
              update({ allowOnlineVideo });
            }}
          />
          <ul className="link-list">
            <DataLink to="/me/offline" title={t.offline} detail={t.offlineDetail} />
            <DataLink to="/me/transfer" title={t.transfer} detail={t.transferDetail} />
            <DataLink to="/about" title={t.about} detail={t.aboutDetail} />
          </ul>
        </Section>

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
