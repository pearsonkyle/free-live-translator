import { useEffect, useRef, useState, type JSX } from 'react';
import { useNavigate } from 'react-router';
import { useSettings, type Persona, type Settings } from '../../app/settings';
import { personaDefaults, personaStart } from './persona';
import { useShellMessages } from '../../app/shellMessages';
import { db } from '../../data/db';
import { START_KEY } from '../../data/lessons';
import { PageHeader } from '../../design/controls';
import { clock } from '../../lib/clock';
import { useLearnMessages } from './messages';

const GOALS: readonly Settings['dailyGoal'][] = [0, 10, 20, 30, 50];

function Choice({
  title,
  detail,
  chosen,
  onChoose,
}: {
  title: string;
  detail: string;
  chosen: boolean;
  onChoose: () => void;
}): JSX.Element {
  return (
    <li>
      <button type="button" className="choice-card" aria-pressed={chosen} onClick={onChoose}>
        <span className="field-label">{title}</span>
        <span className="muted small">{detail}</span>
      </button>
    </li>
  );
}

/** The first visit to Learn: a few questions, then the path (or the placement test). */
export function Onboarding(): JSX.Element {
  const t = useLearnMessages().onboarding;
  const shell = useShellMessages();
  const settings = useSettings();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [persona, setPersona] = useState<Persona | null>(settings.persona);
  const heading = useRef<HTMLHeadingElement>(null);
  const total = 5;

  useEffect(() => {
    if (step > 0) {
      heading.current?.focus();
    }
  }, [step]);

  const done = async (placement: boolean): Promise<void> => {
    const start = personaStart(persona, settings.track);
    if (start) {
      await db().meta.put({ key: START_KEY, value: start, updatedAt: clock.now() });
    }
    settings.update({
      ...(persona ? personaDefaults(persona) : {}),
      persona,
      onboarded: true,
    });
    if (placement) {
      void navigate('/learn/placement');
    }
  };

  const next = (): void => {
    setStep((now) => Math.min(total - 1, now + 1));
  };

  const questions: { title: string; body: JSX.Element }[] = [
    {
      title: t.who,
      body: (
        <ul className="choice-list">
          {(['ear', 'eye', 'heritage', 'traveller'] as const).map((id) => (
            <Choice
              key={id}
              title={t.personas[id].title}
              detail={t.personas[id].detail}
              chosen={persona === id}
              onChoose={() => {
                setPersona(id);
                next();
              }}
            />
          ))}
        </ul>
      ),
    },
    {
      title: t.track,
      body: (
        <ul className="choice-list">
          {(['mandarin', 'cantonese', 'both'] as const).map((id) => (
            <Choice
              key={id}
              title={t.tracks[id].title}
              detail={t.tracks[id].detail}
              chosen={settings.track === id}
              onChoose={() => {
                settings.update({
                  track: id,
                  ...(id === 'cantonese' ? { script: 'traditional' as const } : {}),
                });
                next();
              }}
            />
          ))}
        </ul>
      ),
    },
    {
      title: t.style,
      body: (
        <ul className="choice-list">
          {(['playful', 'classic'] as const).map((id) => (
            <Choice
              key={id}
              title={t.styles[id].title}
              detail={t.styles[id].detail}
              chosen={settings.experience === id}
              onChoose={() => {
                settings.update({ experience: id });
                next();
              }}
            />
          ))}
        </ul>
      ),
    },
    {
      title: t.goal,
      body: (
        <div className="stack">
          <p className="muted">{t.goalDetail}</p>
          <div className="pills" role="group" aria-label={t.goal}>
            {GOALS.map((goal) => (
              <button
                key={goal}
                type="button"
                className="pill"
                aria-pressed={settings.dailyGoal === goal}
                onClick={() => {
                  settings.update({ dailyGoal: goal });
                  next();
                }}
              >
                {goal === 0 ? t.goalNone : `${String(goal)} XP`}
              </button>
            ))}
          </div>
        </div>
      ),
    },
    {
      title: t.place,
      body: (
        <div className="stack">
          <p className="muted">{t.placeDetail}</p>
          <button type="button" className="btn primary block" onClick={() => void done(true)}>
            {t.takePlacement}
          </button>
          <button type="button" className="btn block" onClick={() => void done(false)}>
            {t.begin}
          </button>
        </div>
      ),
    },
  ];
  const question = questions[step] ?? questions[0];

  return (
    <main className="page narrow onboarding">
      <PageHeader title={shell.learn.title} lead={t.lead} />
      <section className="panel stack" aria-labelledby="onboarding-question">
        <span className="mono-label">{t.step(step + 1, total)}</span>
        <h2 className="display" id="onboarding-question" tabIndex={-1} ref={heading}>
          {question?.title}
        </h2>
        {question?.body}
      </section>
      <div className="row">
        {step > 0 && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setStep(step - 1);
            }}
          >
            {t.back}
          </button>
        )}
        <span className="spacer" />
        <button type="button" className="btn ghost" onClick={() => void done(false)}>
          {t.skip}
        </button>
      </div>
    </main>
  );
}
