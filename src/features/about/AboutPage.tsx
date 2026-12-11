import type { JSX } from 'react';
import { Link } from 'react-router';
import { useShellMessages } from '../../app/shellMessages';
import { PageHeader, Section } from '../../design/controls';

/** Names stay as their projects write them, in every interface language. */
const CREDITS: { name: string; use: string; licence: string | null; url: string }[] = [
  {
    name: 'SenseVoice small',
    use: 'speech recognition, run with sherpa-onnx (Apache-2.0)',
    licence: null,
    url: 'https://github.com/FunAudioLLM/SenseVoice',
  },
  {
    name: 'Opus-MT zh-en, en-zh',
    use: 'translation, run with transformers.js',
    licence: 'CC BY 4.0',
    url: 'https://github.com/Helsinki-NLP/Opus-MT',
  },
  {
    name: 'OpenCC',
    use: 'Hong Kong characters',
    licence: 'Apache-2.0',
    url: 'https://github.com/BYVoid/OpenCC',
  },
  {
    name: 'Piper and VITS voices',
    use: 'reading aloud; each voice has its own licence',
    licence: null,
    url: 'https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models',
  },
  {
    name: 'Lilita One',
    use: 'headings',
    licence: 'SIL OFL 1.1',
    url: 'https://fonts.google.com/specimen/Lilita+One',
  },
  {
    name: 'Source Sans 3',
    use: 'text',
    licence: 'SIL OFL 1.1',
    url: 'https://github.com/adobe-fonts/source-sans',
  },
  {
    name: 'IBM Plex Mono',
    use: 'labels and romanisation',
    licence: 'SIL OFL 1.1',
    url: 'https://github.com/IBM/plex',
  },
];

export default function AboutPage(): JSX.Element {
  const t = useShellMessages();
  const about = t.about;
  return (
    <main className="page narrow">
      <p>
        <Link to="/me">← {t.common.back}</Link>
      </p>
      <PageHeader title={about.title} lead={about.lead} />

      <Section title={about.principles}>
        <ol className="principles">
          {about.principleList.map((principle) => (
            <li key={principle.title}>
              <strong>{principle.title}</strong>
              <span className="muted">{principle.detail}</span>
            </li>
          ))}
        </ol>
      </Section>

      <Section title={about.privacy}>
        <p>{about.privacyDetail}</p>
      </Section>

      <Section title={about.credits}>
        <p className="muted">{about.creditsDetail}</p>
        <ul className="credits" lang="en">
          {CREDITS.map((credit) => (
            <li key={credit.name}>
              <a href={credit.url} target="_blank" rel="noreferrer">
                {credit.name}
              </a>{' '}
              <span className="muted">
                {credit.use}
                {credit.licence !== null && ` · ${credit.licence}`}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <p className="muted small">{about.version(__APP_VERSION__)}</p>
    </main>
  );
}
