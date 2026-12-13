import type { JSX } from 'react';
import { Link } from 'react-router';
import { aiReady, useAi } from '../../ai/config';
import { useSettings } from '../../app/settings';
import type { Scenario } from '../../content/talk';
import { Fold, PageHeader } from '../../design/controls';
import { COURSE } from '../learn/courseData';
import { useLearnMessages } from '../learn/messages';
import { useLearnProgress } from '../learn/useLearn';
import { RecogniserNote } from '../speak/parts';
import { useRecogniser } from '../speak/useRecogniser';
import { useVoice } from '../words/voiceContext';
import { useTalkMessages } from './messages';
import { scenariosFor, talkProgressId } from './scenarios';
import { WaveGlyph } from './VoiceWave';
import '../../design/learn.css';
import './talk.css';

function ScenarioCard({ scenario, done }: { scenario: Scenario; done: boolean }): JSX.Element {
  const t = useTalkMessages().talk;
  const unit = COURSE.units.find((candidate) => candidate.id === scenario.unit);
  return (
    <li>
      <Link className="talk-card" to={`/talk/${scenario.id}`}>
        <span className="talk-card-zh hz" lang={scenario.lang}>
          {scenario.title.zh}
        </span>
        <span className="stack tight talk-card-text">
          <span className="field-label">{scenario.title.en}</span>
          <span className="muted small">{scenario.goal}</span>
          {unit && (
            <span className="muted small">{t.goesWith(`${unit.label} · ${unit.title}`)}</span>
          )}
        </span>
        {done && <span className="chip mastered">{t.done}</span>}
      </Link>
    </li>
  );
}

const levelOf = (scenario: Scenario): string =>
  COURSE.units.find((unit) => unit.id === scenario.unit)?.level ?? '';

/**
 * Conversations one level at a time, as on Learn: the first level with one
 * still to do is open, every other level is a line with its count.
 */
function ScenarioList({
  scenarios,
  isDone,
}: {
  scenarios: readonly Scenario[];
  isDone: (scenario: Scenario) => boolean;
}): JSX.Element {
  const t = useTalkMessages().talk;
  const levels = useLearnMessages().page.levels;
  const groups: { level: string; items: Scenario[] }[] = [];
  for (const scenario of scenarios) {
    const level = levelOf(scenario);
    const group = groups.find((candidate) => candidate.level === level);
    if (group) {
      group.items.push(scenario);
    } else {
      groups.push({ level, items: [scenario] });
    }
  }
  const cards = (items: readonly Scenario[]): JSX.Element => (
    <ul className="talk-cards">
      {items.map((scenario) => (
        <ScenarioCard key={scenario.id} scenario={scenario} done={isDone(scenario)} />
      ))}
    </ul>
  );
  if (groups.length < 2) {
    return cards(scenarios);
  }
  const open = Math.max(
    0,
    groups.findIndex((group) => group.items.some((scenario) => !isDone(scenario))),
  );
  return (
    <div className="level-groups">
      {groups.map((group, index) => (
        <Fold
          key={group.level}
          className="level-group"
          open={index === open}
          summary={
            <>
              <span className="level-name">{levels[group.level] ?? group.level}</span>
              <span className="muted small">
                {t.levelSummary(group.items.length, group.items.filter(isDone).length)}
              </span>
            </>
          }
        >
          {cards(group.items)}
        </Fold>
      ))}
    </div>
  );
}

export default function TalkListPage(): JSX.Element {
  const t = useTalkMessages();
  const settings = useSettings();
  const voice = useVoice();
  const recogniser = useRecogniser();
  const progress = useLearnProgress();
  const scenarios = scenariosFor(settings.track);
  const groups = (['zh-Hans', 'zh-HK'] as const)
    .map((lang) => ({ lang, items: scenarios.filter((scenario) => scenario.lang === lang) }))
    .filter((group) => group.items.length > 0);
  const anyVoice = voice.canSpeak('mandarin') || voice.canSpeak('cantonese');
  const modelReady = useAi((state) => aiReady(state));
  const isDone = (scenario: Scenario): boolean =>
    progress.rows.get(talkProgressId(scenario.id))?.status === 'done';

  return (
    <main className="page narrow talk-list-page">
      <PageHeader title={t.talk.title} lead={t.talk.lead} />
      <div className="talk-intro">
        <WaveGlyph size={48} />
        <p className="muted small">{t.talk.disclosure}</p>
      </div>

      <RecogniserNote recogniser={recogniser} />
      {!anyVoice && (
        <p className="notice">
          {t.talk.noVoice} <Link to="/me/offline">{t.talk.offline}</Link>
        </p>
      )}

      <Link className="talk-card talk-free-card" to="/talk/free">
        <span className="talk-card-zh hz" lang="zh-Hans">
          聊天
        </span>
        <span className="stack tight talk-card-text">
          <span className="field-label">{t.free.card}</span>
          <span className="muted small">{modelReady ? t.free.cardDetail : t.free.setup}</span>
        </span>
      </Link>

      {groups.map((group) => (
        <section key={group.lang} className="stack tight" aria-labelledby={`talk-${group.lang}`}>
          <h2 className="section-title" id={`talk-${group.lang}`}>
            {group.lang === 'zh-HK' ? t.talk.cantonese : t.talk.mandarin}
          </h2>
          <ScenarioList scenarios={group.items} isDone={isDone} />
        </section>
      ))}
      <p className="muted small">{t.talk.honest}</p>
    </main>
  );
}
