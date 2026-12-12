import { useEffect, useEffectEvent, useRef, useState, type JSX } from 'react';
import { useSettings } from '../../app/settings';
import { FrameCollector, makeFrames, transferId, type Collected } from '../../data/qrFrames';
import { useReviewMessages } from '../review/messages';

/** A QR code as one SVG path of dark modules, with the quiet zone around it. */
interface Code {
  size: number;
  path: string;
}

async function drawCodes(frames: readonly string[]): Promise<Code[]> {
  const QRCode = await import('qrcode');
  return frames.map((text) => {
    const { modules } = QRCode.create(text, { errorCorrectionLevel: 'L' });
    let path = '';
    for (let y = 0; y < modules.size; y += 1) {
      for (let x = 0; x < modules.size; x += 1) {
        if (modules.get(y, x)) {
          path += `M${String(x)} ${String(y)}h1v1h-1z`;
        }
      }
    }
    return { size: modules.size, path };
  });
}

function prefersSlow(settings: { calm: boolean; motion: string }): boolean {
  if (settings.calm || settings.motion === 'reduce') {
    return true;
  }
  return (
    settings.motion === 'system' &&
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Shows the backup as a loop of QR codes for another device to read. */
function Sender({
  makeBytes,
  onStop,
}: {
  makeBytes: () => Promise<Uint8Array>;
  onStop: () => void;
}): JSX.Element {
  const t = useReviewMessages().qr;
  const settings = useSettings();
  const [codes, setCodes] = useState<Code[] | null>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState('');
  const slow = prefersSlow(settings);
  const make = useEffectEvent(() => makeBytes());

  useEffect(() => {
    const run = { live: true };
    const isLive = (): boolean => run.live;
    make()
      .then((bytes) => drawCodes(makeFrames(bytes, transferId())))
      .then(
        (drawn) => {
          if (isLive()) {
            setCodes(drawn);
          }
        },
        (failure: unknown) => {
          if (isLive()) {
            setError(failure instanceof Error ? failure.message : String(failure));
          }
        },
      );
    return () => {
      run.live = false;
    };
  }, []);

  useEffect(() => {
    if (!codes || paused || codes.length < 2) {
      return;
    }
    const timer = setInterval(
      () => {
        setIndex((now) => (now + 1) % codes.length);
      },
      slow ? 500 : 200,
    );
    return () => {
      clearInterval(timer);
    };
  }, [codes, paused, slow]);

  if (error !== '') {
    return <p role="alert">{error}</p>;
  }
  const code = codes?.[index % codes.length];
  return (
    <div className="qr-box">
      {codes && code ? (
        <>
          <svg
            className="qr-code"
            viewBox={`-4 -4 ${String(code.size + 8)} ${String(code.size + 8)}`}
            role="img"
            aria-label={t.codeLabel(index + 1, codes.length)}
            shapeRendering="crispEdges"
          >
            <rect x={-4} y={-4} width={code.size + 8} height={code.size + 8} fill="#fff" />
            <path d={code.path} fill="#000" />
          </svg>
          <span className="mono-label" aria-live="off">
            {t.showing(index + 1, codes.length)}
          </span>
          <div className="row">
            {codes.length > 1 && (
              <button
                type="button"
                className="btn"
                aria-pressed={paused}
                onClick={() => {
                  setPaused((now) => !now);
                }}
              >
                {paused ? t.resume : t.pause}
              </button>
            )}
            <button type="button" className="btn ghost" onClick={onStop}>
              {t.stop}
            </button>
          </div>
        </>
      ) : (
        <p className="muted">{t.preparing}</p>
      )}
    </div>
  );
}

interface BarcodeDetectorLike {
  detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]>;
}

type Detect = (video: HTMLVideoElement) => Promise<string[]>;

async function makeDetector(canvas: HTMLCanvasElement): Promise<Detect> {
  const Native = (
    globalThis as { BarcodeDetector?: new (options: { formats: string[] }) => BarcodeDetectorLike }
  ).BarcodeDetector;
  if (Native) {
    try {
      const detector = new Native({ formats: ['qr_code'] });
      return async (video) => (await detector.detect(video)).map((code) => code.rawValue);
    } catch {
      // Fall through to the JavaScript reader.
    }
  }
  const { default: jsQR } = await import('jsqr');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  return (video) => {
    const scale = Math.min(1, 720 / Math.max(1, video.videoWidth));
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);
    if (!context || width === 0 || height === 0) {
      return Promise.resolve([]);
    }
    canvas.width = width;
    canvas.height = height;
    context.drawImage(video, 0, 0, width, height);
    const code = jsQR(context.getImageData(0, 0, width, height).data, width, height, {
      inversionAttempts: 'dontInvert',
    });
    return Promise.resolve(code ? [code.data] : []);
  };
}

/** Reads QR codes from the camera until every frame of a transfer is in. */
function Receiver({
  onBytes,
  onStop,
}: {
  onBytes: (bytes: Uint8Array) => void;
  onStop: () => void;
}): JSX.Element {
  const t = useReviewMessages().qr;
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Collected | null>(null);
  const [error, setError] = useState('');
  const deliver = useEffectEvent((bytes: Uint8Array) => {
    onBytes(bytes);
  });
  const fail = useEffectEvent((reason: 'noCamera' | 'cameraFailed') => {
    setError(t[reason]);
  });

  useEffect(() => {
    const run = { live: true, stream: null as MediaStream | null, timer: 0 };
    const isLive = (): boolean => run.live;
    const collector = new FrameCollector();
    const stop = (): void => {
      run.live = false;
      clearTimeout(run.timer);
      run.stream?.getTracks().forEach((track) => {
        track.stop();
      });
    };
    const start = async (): Promise<void> => {
      if (!('mediaDevices' in navigator)) {
        fail('noCamera');
        return;
      }
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
      } catch {
        if (isLive()) {
          fail('cameraFailed');
        }
        return;
      }
      run.stream = stream;
      const element = video.current;
      if (!isLive() || !element || !canvas.current) {
        stop();
        return;
      }
      element.srcObject = stream;
      await element.play().catch(() => undefined);
      const detect = await makeDetector(canvas.current);
      const tick = async (): Promise<void> => {
        if (!isLive()) {
          return;
        }
        try {
          for (const text of await detect(element)) {
            const result = collector.add(text);
            if (result.result === 'new') {
              setStatus(result);
            }
            const bytes = result.done ? collector.bytes() : null;
            if (bytes) {
              stop();
              deliver(bytes);
              return;
            }
          }
        } catch {
          // A frame that could not be read; try the next one.
        }
        run.timer = window.setTimeout(() => void tick(), 120);
      };
      void tick();
    };
    void start();
    return stop;
  }, []);

  return (
    <div className="qr-box">
      {error !== '' ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          <video ref={video} className="qr-video" muted playsInline aria-hidden="true" />
          <canvas ref={canvas} hidden />
          <p className="muted small">{t.scanning}</p>
          {status && status.total > 0 && (
            <div className="stack tight">
              <span role="status">
                {status.done ? t.complete : t.received(status.received, status.total)}
              </span>
              <span className="mono-label">{t.missing}</span>
              <ul className="qr-frames" aria-hidden="true">
                {Array.from({ length: status.total }, (_, i) => (
                  <li key={i} className={status.missing.includes(i + 1) ? '' : 'have'} />
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      <button type="button" className="btn ghost" onClick={onStop}>
        {t.stop}
      </button>
    </div>
  );
}

/** Backup by QR codes: show on one device, scan on the other. */
export function QrTransfer({
  makeBytes,
  onBytes,
}: {
  makeBytes: () => Promise<Uint8Array>;
  onBytes: (bytes: Uint8Array) => void;
}): JSX.Element {
  const t = useReviewMessages().qr;
  const [mode, setMode] = useState<'idle' | 'send' | 'receive'>('idle');
  return (
    <section className="stack" aria-labelledby="qr-title">
      <h2 className="section-title" id="qr-title">
        {t.title}
      </h2>
      <div className="panel stack">
        <p className="muted">{t.detail}</p>
        {mode === 'idle' && (
          <div className="option-pair">
            <div className="stack tight">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setMode('send');
                }}
              >
                {t.send}
              </button>
              <span className="muted small">{t.sendDetail}</span>
            </div>
            <div className="stack tight">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setMode('receive');
                }}
              >
                {t.receive}
              </button>
              <span className="muted small">{t.receiveDetail}</span>
            </div>
          </div>
        )}
        {mode === 'send' && (
          <Sender
            makeBytes={makeBytes}
            onStop={() => {
              setMode('idle');
            }}
          />
        )}
        {mode === 'receive' && (
          <Receiver
            onBytes={(bytes) => {
              setMode('idle');
              onBytes(bytes);
            }}
            onStop={() => {
              setMode('idle');
            }}
          />
        )}
      </div>
    </section>
  );
}
