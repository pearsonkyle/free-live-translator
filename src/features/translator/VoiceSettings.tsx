import { useId, type JSX } from 'react';
import { useMessages } from '../../i18n/context';
import type { MyEnglish } from '../../lib/preferences';
import { ToggleSetting } from './SettingsSheet';
import type { SpeechOutput, VoiceEntry } from './useSpeechOutput';

const MB = 1048576;

function megabytes(bytes: number): string {
  return String(Math.max(1, Math.round(bytes / MB)));
}

function VoiceRow({ entry, speech }: { entry: VoiceEntry; speech: SpeechOutput }): JSX.Element {
  const t = useMessages();
  const { voice, bytes, status } = entry;
  const kind = t.voiceKind(
    t.voiceLanguages[voice.language],
    voice.id === 'zh-cast'
      ? [t.voiceGenders.female, t.voiceGenders.male].join(' / ')
      : t.voiceGenders[voice.gender],
  );
  const state =
    status.state === 'downloading'
      ? status.total > 0
        ? t.voiceProgress(megabytes(status.loaded), megabytes(status.total))
        : t.voiceProgress('0', megabytes(bytes))
      : status.state === 'stored'
        ? `${t.voiceStored} · ${t.voiceSize(megabytes(bytes))}`
        : t.voiceSize(megabytes(bytes));
  return (
    <div className="setting-row voice-row">
      <span className="setting-text">
        <span className="setting-label">{voice.name}</span>
        <span className="setting-detail">
          {`${kind} · ${state}`}
          {voice.realTimeFactor > 1 && <span className="setting-note">{t.voiceSlowNote}</span>}
        </span>
      </span>
      {status.state === 'stored' ? (
        <button
          type="button"
          className="secondary small"
          aria-label={t.deleteVoiceNamed(voice.name)}
          onClick={() => {
            speech.remove(voice.id);
          }}
        >
          {t.deleteVoice}
        </button>
      ) : (
        <button
          type="button"
          className="secondary small"
          aria-label={t.downloadVoiceNamed(voice.name)}
          disabled={status.state === 'downloading'}
          onClick={() => {
            speech.unlock();
            speech.download(voice.id);
          }}
        >
          {t.downloadVoice}
        </button>
      )}
    </div>
  );
}

/** The Voices settings: downloads, the English voice and reading aloud. */
export function VoiceSettings({
  speech,
  myEnglish,
  owner,
}: {
  speech: SpeechOutput;
  myEnglish: MyEnglish;
  /** Who reads aloud what: an English owner's Chinese, or a Chinese owner's English. */
  owner: 'en' | 'zh';
}): JSX.Element {
  const t = useMessages();
  const englishLabelId = useId();
  if (!speech.available) {
    return (
      <div className="setting-row column">
        <p className="setting-detail">{speech.failed ? t.voicesUnavailable : t.preparing}</p>
      </div>
    );
  }
  const storedEnglish = speech.voices.filter(
    (entry) => entry.voice.language === 'en' && entry.status.state === 'stored',
  );
  const anyStored = speech.voices.some((entry) => entry.status.state === 'stored');
  const chineseVoice = speech.voiceFor(myEnglish === 'cantonese' ? 'cantonese' : 'mandarin');
  const englishChoice = speech.voiceFor('en');
  return (
    <>
      <div className="setting-row column">
        <p className="setting-detail">
          {t.voicesIntro}
          {!anyStored && ` ${t.voiceEngineNote(megabytes(speech.engineBytes))}`}
        </p>
      </div>
      {speech.voices.map((entry) => (
        <VoiceRow key={entry.voice.id} entry={entry} speech={speech} />
      ))}
      {storedEnglish.length > 1 && (
        <label className="setting-row">
          <span className="setting-text">
            <span className="setting-label" id={englishLabelId}>
              {t.englishVoice}
            </span>
          </span>
          <select
            aria-labelledby={englishLabelId}
            value={englishChoice?.id ?? speech.englishVoice}
            onChange={(event) => {
              speech.setEnglishVoice(event.target.value);
            }}
          >
            {storedEnglish.map(({ voice }) => (
              <option key={voice.id} value={voice.id}>
                {voice.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <ToggleSetting
        label={owner === 'zh' ? t.readEnglishAloud : t.readAloud}
        detail={owner === 'zh' ? t.readEnglishAloudDetail : t.readAloudDetail}
        note={
          owner === 'zh'
            ? englishChoice === null
              ? t.readAloudNeedsEnglishVoice
              : undefined
            : chineseVoice === null
              ? myEnglish === 'cantonese'
                ? t.mandarinReadsCantonese
                : t.readAloudNeedsVoice
              : undefined
        }
        checked={speech.readAloud}
        onChange={(on) => {
          speech.unlock();
          speech.setReadAloud(on);
        }}
      />
    </>
  );
}
