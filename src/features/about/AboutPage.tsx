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
    name: 'CC-CEDICT',
    use: 'dictionary meanings and pinyin, combined with the sources below',
    licence: 'CC BY-SA 4.0',
    url: 'https://cc-cedict.org/wiki/',
  },
  {
    name: 'HSK 3.0 word list (ivankra/hsk30)',
    use: 'HSK levels',
    licence: 'MIT',
    url: 'https://github.com/ivankra/hsk30',
  },
  {
    name: 'jieba',
    use: 'word frequencies for splitting text into words',
    licence: 'MIT',
    url: 'https://github.com/fxsjy/jieba',
  },
  {
    name: 'Make Me a Hanzi',
    use: 'character parts and origins',
    licence: 'LGPL-3.0-or-later',
    url: 'https://github.com/skishore/makemeahanzi',
  },
  {
    name: 'Hanzi Writer and hanzi-writer-data',
    use: 'stroke order, and the look-alike shapes computed from it (MIT; stroke data under the Arphic Public License)',
    licence: 'Arphic PL',
    url: 'https://github.com/chanind/hanzi-writer',
  },
  {
    name: 'OpenMoji',
    use: 'word pictures',
    licence: 'CC BY-SA 4.0',
    url: 'https://openmoji.org',
  },
  {
    name: 'to-jyutping',
    use: 'Cantonese readings',
    licence: 'BSD-2-Clause',
    url: 'https://github.com/CanCLID/to-jyutping',
  },
  {
    name: 'GNM head (Google)',
    use: 'the study buddy’s 3D face, a synthetic average head, served unchanged',
    licence: 'Apache-2.0',
    url: 'https://github.com/google/GNM',
  },
  {
    name: 'threejs-talking-avatar',
    use: 'the packaged buddy head, and the approach to lip-sync and mouth shading',
    licence: 'Apache-2.0',
    url: 'https://github.com/majidmanzarpour/threejs-talking-avatar',
  },
  {
    name: 'three.js',
    use: 'drawing the 3D buddy and its clothes',
    licence: 'MIT',
    url: 'https://threejs.org',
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
        <p className="muted small">
          {about.licenceFiles}{' '}
          <a href={`${import.meta.env.BASE_URL}content/licences/README.txt`}>README.txt</a>
        </p>
      </Section>

      <p className="muted small">{about.version(__APP_VERSION__)}</p>
    </main>
  );
}
