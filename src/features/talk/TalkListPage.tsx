import type { JSX } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../app/settings';
import type { Scenario } from '../../content/talk';
import { PageHeader } from '../../design/controls';
import { Buddy } from '../buddy/Buddy';
import { DEFAULT_OUTFIT, itemOf, useBuddy } from '../buddy/buddyData';
import { COURSE } from '../learn/courseData';
import { useLearnProgress } from '../learn/useLearn';
import { RecogniserNote } from '../speak/parts';
import { useRecogniser } from '../speak/useRecogniser';
import { useVoice } from '../words/voiceContext';
import { useTalkMessages } from './messages';
import { scenariosFor, talkProgressId } from './scenarios';
import { useBuddyPack } from '../buddy/useBuddyPack';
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

export default function TalkListPage(): JSX.Element {
  const t = useTalkMessages();
  const settings = useSettings();
  const buddy = useBuddy();
  const voice = useVoice();
  const recogniser = useRecogniser();
  const progress = useLearnProgress();
  const pack = useBuddyPack();
  const scenarios = scenariosFor(settings.track);
  const groups = (['zh-Hans', 'zh-HK'] as const)
    .map((lang) => ({ lang, items: scenarios.filter((scenario) => scenario.lang === lang) }))
    .filter((group) => group.items.length > 0);
  const anyVoice = voice.canSpeak('mandarin') || voice.canSpeak('cantonese');

  return (
    <main className="page narrow talk-list-page">
      <PageHeader title={t.talk.title} lead={t.talk.lead} />
      {settings.buddy !== 'off' && (
        <div className="talk-intro">
          <Buddy
            outfit={buddy?.outfit ?? DEFAULT_OUTFIT}
            itemOf={itemOf}
            mood="idle"
            speech={null}
            mode={settings.buddy === '3d' && pack === 'ready' ? '3d' : '2d'}
            size="large"
            label={t.talk.buddyLabel}
          />
          <div className="stack tight">
            <p className="muted small">{t.talk.disclosure}</p>
            <p>
              <Link className="btn ghost" to="/me/buddy">
                {t.talk.dress}
              </Link>
            </p>
            {settings.buddy === '3d' && pack === 'missing' && (
              <p className="muted small">
                {t.talk.needs3d} <Link to="/me/offline">{t.talk.offline}</Link>
              </p>
            )}
          </div>
        </div>
      )}
      {settings.buddy === 'off' && <p className="muted small">{t.talk.disclosure}</p>}

      <RecogniserNote recogniser={recogniser} />
      {!anyVoice && (
        <p className="notice">
          {t.talk.noVoice} <Link to="/me/offline">{t.talk.offline}</Link>
        </p>
      )}

      {groups.map((group) => (
        <section key={group.lang} className="stack tight" aria-labelledby={`talk-${group.lang}`}>
          <h2 className="section-title" id={`talk-${group.lang}`}>
            {group.lang === 'zh-HK' ? t.talk.cantonese : t.talk.mandarin}
          </h2>
          <ul className="talk-cards">
            {group.items.map((scenario) => (
              <ScenarioCard
                key={scenario.id}
                scenario={scenario}
                done={progress.rows.get(talkProgressId(scenario.id))?.status === 'done'}
              />
            ))}
          </ul>
        </section>
      ))}
      <p className="muted small">{t.talk.honest}</p>
    </main>
  );
}
