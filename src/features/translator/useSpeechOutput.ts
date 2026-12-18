import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  readEnglishVoice,
  readReadAloud,
  saveEnglishVoice,
  saveReadAloud,
} from '../../lib/preferences';
import { safeLocalStorage } from '../../lib/sessionMarker';
import { PARTIAL_SUFFIX } from '../../models/downloader';
import { useSyncState } from '../../offline/syncState';
import { runtimeBytes, type TtsManifest } from '../../tts/manifest';
import type { Player } from '../../tts/player';
import { deleteVoice, loadTtsManifest, openTtsCache, storedVoices } from '../../tts/store';
import { prepareForSpeech } from '../../tts/text';
import {
  MAX_SPEAK_LENGTH,
  MAX_SPEED,
  MIN_SPEED,
  parseTtsResponse,
  type TtsRequest,
} from '../../tts/types';
import {
  DEFAULT_ENGLISH_VOICE,
  findVoice,
  pickVoice,
  VOICES,
  type SpokenLanguage,
  type Voice,
} from '../../tts/voices';
import type { WorkerLike } from './workerLike';

export interface SpeechDeps {
  /** Directory the voice manifest is served from. */
  baseUrl: string;
  createWorker: () => WorkerLike<TtsRequest>;
  player: Player;
  caches?: CacheStorage | undefined;
  fetchFn?: typeof fetch;
}

export type VoiceStatus =
  | { state: 'absent' }
  | { state: 'downloading'; loaded: number; total: number }
  | { state: 'stored' };

export interface VoiceEntry {
  voice: Voice;
  bytes: number;
  status: VoiceStatus;
}

/** What is happening to the line being read aloud. */
export interface Reading {
  key: number;
  phase: 'preparing' | 'playing';
}

export interface SpeechOutput {
  /** False until the voice list has loaded (and always without deps). */
  available: boolean;
  /** True if the voice list could not be loaded. */
  failed: boolean;
  voices: VoiceEntry[];
  engineBytes: number;
  englishVoice: string;
  setEnglishVoice: (id: string) => void;
  readAloud: boolean;
  setReadAloud: (on: boolean) => void;
  reading: Reading | null;
  error: string | null;
  download: (id: string) => void;
  remove: (id: string) => void;
  /** The voice that would read this language now, if any is stored. */
  voiceFor: (language: SpokenLanguage) => Voice | null;
  /** Reads text aloud; `key` names the line (one line at a time). Speed 1 is normal. */
  speak: (
    key: number,
    text: string,
    language: SpokenLanguage,
    speed?: number,
    pitch?: number,
    sid?: number,
  ) => void;
  /**
   * Plays audio made elsewhere (a recorded word) as line `key`, through the
   * same player: it replaces whatever was being read, and stop() stops it.
   * `load` may take a moment; null means there is nothing to play.
   */
  playAudio: (
    key: number,
    load: () => Promise<{ samples: Float32Array; sampleRate: number } | null>,
    onMissing?: () => void,
  ) => void;
  stop: () => void;
  /** Call from taps so iOS allows audio later on. */
  unlock: () => void;
  /** True while the app's own speech is playing, plus a short tail. */
  isOutputActive: () => boolean;
}

/** After this long without speaking, the loaded voice is unloaded to free memory. */
export const IDLE_UNLOAD_MS = 3 * 60_000;
/** The mic keeps ignoring input this long after speech ends (room echo). */
export const OUTPUT_TAIL_MS = 500;

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Speech output: the voice list and downloads, and reading lines aloud with
 * one loaded voice held in a worker. Changing voice replaces the worker, so
 * only one voice is ever in memory, and an idle voice is unloaded.
 */
export function useSpeechOutput(
  deps: SpeechDeps | undefined,
  options: {
    onOutputStart?: () => void;
    /** The audio of a line, just before it plays. */
    onAudio?: (key: number, samples: Float32Array, sampleRate: number) => void;
  } = {},
): SpeechOutput {
  const [manifest, setManifest] = useState<TtsManifest | null>(null);
  const [failed, setFailed] = useState(false);
  const [stored, setStored] = useState<ReadonlySet<string>>(new Set());
  const [progress, setProgress] = useState<Record<string, { loaded: number; total: number }>>({});
  const [englishVoice, setEnglishVoiceState] = useState(
    () =>
      readEnglishVoice(safeLocalStorage(), (id) => findVoice(id)?.language === 'en') ??
      DEFAULT_ENGLISH_VOICE,
  );
  const [readAloud, setReadAloudState] = useState(() => readReadAloud(safeLocalStorage()));
  const [reading, setReading] = useState<Reading | null>(null);
  const [error, setError] = useState<string | null>(null);

  const storedRef = useRef(stored);
  const englishVoiceRef = useRef(englishVoice);
  const onOutputStartRef = useRef(options.onOutputStart);
  const onAudioRef = useRef(options.onAudio);
  useEffect(() => {
    onOutputStartRef.current = options.onOutputStart;
    onAudioRef.current = options.onAudio;
  }, [options.onOutputStart, options.onAudio]);

  const speakerRef = useRef<{ worker: WorkerLike<TtsRequest>; voiceId: string } | null>(null);
  const downloadsRef = useRef(new Map<string, WorkerLike<TtsRequest>>());
  /** The newest speak request; replies to older ones are dropped. */
  const latestRef = useRef<{ id: number; key: number; pitch?: number } | null>(null);
  const nextIdRef = useRef(0);
  const activeUntilRef = useRef(0);
  const playingRef = useRef(false);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshStored = useCallback(
    async (current: TtsManifest): Promise<void> => {
      if (!deps) {
        return;
      }
      const cache = await openTtsCache(deps.caches);
      const found = await storedVoices(current, deps.baseUrl, cache);
      storedRef.current = found;
      setStored(found);
    },
    [deps],
  );

  // The voice list: network first, the stored copy when offline.
  useEffect(() => {
    if (!deps) {
      return;
    }
    const run = { cancelled: false };
    void (async (): Promise<void> => {
      try {
        const cache = await openTtsCache(deps.caches);
        const loaded = await loadTtsManifest(deps.baseUrl, cache, deps.fetchFn);
        if (!run.cancelled) {
          setManifest(loaded);
          await refreshStored(loaded);
        }
      } catch {
        if (!run.cancelled) {
          setFailed(true);
        }
      }
    })();
    return () => {
      run.cancelled = true;
    };
  }, [deps, refreshStored]);

  // The offline saver stores voices in the background, after the list above
  // was read: look again each time it finishes one, so Play works without a reload.
  useEffect(() => {
    if (!manifest) {
      return undefined;
    }
    let seen = 0;
    return useSyncState.subscribe((sync) => {
      const saved = sync.items.filter(
        (item) => item.id.startsWith('voice-') && item.state === 'ready',
      ).length;
      if (saved !== seen) {
        seen = saved;
        void refreshStored(manifest);
      }
    });
  }, [manifest, refreshStored]);

  const unloadVoice = useCallback((): void => {
    if (idleTimerRef.current !== null) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    speakerRef.current?.worker.terminate();
    speakerRef.current = null;
  }, []);

  const scheduleUnload = useCallback((): void => {
    if (idleTimerRef.current !== null) {
      clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = setTimeout(unloadVoice, IDLE_UNLOAD_MS);
  }, [unloadVoice]);

  const stop = useCallback((): void => {
    latestRef.current = null;
    deps?.player.stop();
    setReading(null);
  }, [deps]);

  useEffect(() => {
    const downloads = downloadsRef.current;
    return () => {
      unloadVoice();
      for (const worker of downloads.values()) {
        worker.terminate();
      }
      downloads.clear();
      deps?.player.stop();
    };
  }, [deps, unloadVoice]);

  const play = useCallback(
    async (key: number, samples: Float32Array, sampleRate: number): Promise<void> => {
      if (!deps) {
        return;
      }
      playingRef.current = true;
      onOutputStartRef.current?.();
      onAudioRef.current?.(key, samples, sampleRate);
      setReading({ key, phase: 'playing' });
      try {
        await deps.player.play(samples, sampleRate);
      } catch (error) {
        setError(errorText(error));
      } finally {
        playingRef.current = false;
        activeUntilRef.current = Date.now() + OUTPUT_TAIL_MS;
        setReading((current) => (current?.key === key ? null : current));
        scheduleUnload();
      }
    },
    [deps, scheduleUnload],
  );

  const startSpeaker = useCallback(
    (voiceId: string): WorkerLike<TtsRequest> | null => {
      if (!deps) {
        return null;
      }
      if (speakerRef.current?.voiceId === voiceId) {
        return speakerRef.current.worker;
      }
      unloadVoice();
      const worker = deps.createWorker();
      speakerRef.current = { worker, voiceId };
      worker.onmessage = (event): void => {
        const message = parseTtsResponse(event.data);
        if (!message) {
          return;
        }
        const latest = latestRef.current;
        switch (message.type) {
          case 'audio':
            if (latest !== null && message.id === latest.id) {
              latestRef.current = null;
              void play(
                latest.key,
                message.samples,
                Math.round(message.sampleRate * (latest.pitch ?? 1)),
              );
            }
            break;
          case 'error':
            if (message.id === undefined || message.id === latest?.id) {
              latestRef.current = null;
              setReading(null);
              setError(message.message);
            }
            // The voice did not load, or its engine failed mid-sentence and
            // may be broken: start afresh next time.
            unloadVoice();
            break;
          default:
            break;
        }
      };
      worker.onerror = (event): void => {
        if (speakerRef.current?.worker === worker) {
          unloadVoice();
        }
        latestRef.current = null;
        setReading(null);
        setError(event.message || 'the voice worker crashed');
      };
      worker.postMessage({ type: 'load', baseUrl: deps.baseUrl, voiceId });
      return worker;
    },
    [deps, play, unloadVoice],
  );

  const voiceFor = useCallback(
    (language: SpokenLanguage): Voice | null => pickVoice(language, stored, englishVoice),
    [stored, englishVoice],
  );

  const speak = useCallback(
    (
      key: number,
      text: string,
      language: SpokenLanguage,
      speed = 1,
      pitch = 1,
      sid?: number,
    ): void => {
      const cast = language === 'mandarin' && sid !== undefined && storedRef.current.has('zh-cast');
      const english =
        language === 'en' && sid !== undefined
          ? sid === 1
            ? 'en-ryan'
            : 'en-lessac'
          : englishVoiceRef.current;
      const voice = cast ? findVoice('zh-cast') : pickVoice(language, storedRef.current, english);
      const trimmed = prepareForSpeech(text, language).slice(0, MAX_SPEAK_LENGTH);
      if (!deps || !voice || trimmed === '') {
        return;
      }
      deps.player.stop();
      const worker = startSpeaker(voice.id);
      if (!worker) {
        return;
      }
      if (idleTimerRef.current !== null) {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      const id = nextIdRef.current++;
      latestRef.current = { id, key, pitch: cast ? 1 : pitch };
      setError(null);
      setReading({ key, phase: 'preparing' });
      // Compensate for the change of sample rate so pace stays independent of pitch.
      const rate = Math.min(MAX_SPEED, Math.max(MIN_SPEED, speed / (cast ? 1 : pitch)));
      worker.postMessage({
        type: 'speak',
        id,
        text: trimmed,
        speed: rate,
        ...(cast ? { sid } : {}),
      });
    },
    [deps, startSpeaker],
  );

  const playAudio = useCallback(
    (
      key: number,
      load: () => Promise<{ samples: Float32Array; sampleRate: number } | null>,
      onMissing?: () => void,
    ): void => {
      if (!deps) {
        return;
      }
      deps.player.stop();
      const id = nextIdRef.current++;
      latestRef.current = { id, key };
      setError(null);
      setReading({ key, phase: 'preparing' });
      void load().then(
        (audio) => {
          if (latestRef.current?.id !== id) {
            return;
          }
          latestRef.current = null;
          if (audio) {
            void play(key, audio.samples, audio.sampleRate);
          } else {
            setReading(null);
          }
        },
        (reason: unknown) => {
          if (latestRef.current?.id === id) {
            latestRef.current = null;
            setReading(null);
            if (onMissing) onMissing();
            else setError(errorText(reason));
          }
        },
      );
    },
    [deps, play],
  );

  const download = useCallback(
    (voiceId: string): void => {
      if (!deps || !manifest || downloadsRef.current.has(voiceId)) {
        return;
      }
      const worker = deps.createWorker();
      downloadsRef.current.set(voiceId, worker);
      const finish = (): void => {
        worker.terminate();
        downloadsRef.current.delete(voiceId);
        setProgress((current) =>
          Object.fromEntries(Object.entries(current).filter(([id]) => id !== voiceId)),
        );
        void refreshStored(manifest);
      };
      worker.onmessage = (event): void => {
        const message = parseTtsResponse(event.data);
        if (message?.type === 'progress') {
          setProgress((current) => ({
            ...current,
            [voiceId]: { loaded: message.loaded, total: message.total },
          }));
        } else if (message?.type === 'downloaded') {
          finish();
        } else if (message?.type === 'error') {
          setError(message.message);
          finish();
        }
      };
      worker.onerror = (event): void => {
        setError(event.message || 'the download worker crashed');
        finish();
      };
      setError(null);
      setProgress((current) => ({ ...current, [voiceId]: { loaded: 0, total: 0 } }));
      worker.postMessage({ type: 'download', baseUrl: deps.baseUrl, voiceId });
    },
    [deps, manifest, refreshStored],
  );

  const remove = useCallback(
    (voiceId: string): void => {
      if (!deps || !manifest) {
        return;
      }
      if (speakerRef.current?.voiceId === voiceId) {
        stop();
        unloadVoice();
      }
      void (async (): Promise<void> => {
        try {
          const cache = await openTtsCache(deps.caches);
          await deleteVoice(manifest, deps.baseUrl, voiceId, cache, PARTIAL_SUFFIX);
        } catch (err) {
          setError(errorText(err));
        }
        await refreshStored(manifest);
      })();
    },
    [deps, manifest, refreshStored, stop, unloadVoice],
  );

  const setEnglishVoice = useCallback((id: string): void => {
    if (findVoice(id)?.language !== 'en') {
      return;
    }
    englishVoiceRef.current = id;
    setEnglishVoiceState(id);
    saveEnglishVoice(safeLocalStorage(), id);
  }, []);

  const setReadAloud = useCallback((on: boolean): void => {
    setReadAloudState(on);
    saveReadAloud(safeLocalStorage(), on);
  }, []);

  const unlock = useCallback((): void => {
    deps?.player.unlock();
  }, [deps]);

  const isOutputActive = useCallback(
    (): boolean => playingRef.current || Date.now() < activeUntilRef.current,
    [],
  );

  const voices = useMemo(
    (): VoiceEntry[] =>
      manifest === null
        ? []
        : VOICES.flatMap((voice) => {
            const bundle = manifest.voices.find((v) => v.id === voice.id);
            if (!bundle) {
              return [];
            }
            const downloading = progress[voice.id];
            const status: VoiceStatus = downloading
              ? { state: 'downloading', ...downloading }
              : stored.has(voice.id)
                ? { state: 'stored' }
                : { state: 'absent' };
            return [{ voice, bytes: bundle.bundle.size, status }];
          }),
    [manifest, progress, stored],
  );

  return {
    available: manifest !== null,
    failed,
    voices,
    engineBytes: manifest ? runtimeBytes(manifest) : 0,
    englishVoice,
    setEnglishVoice,
    readAloud,
    setReadAloud,
    reading,
    error,
    download,
    remove,
    voiceFor,
    speak,
    playAudio,
    stop,
    unlock,
    isOutputActive,
  };
}
