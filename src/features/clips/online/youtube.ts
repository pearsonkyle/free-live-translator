import type { MediaLike } from '../media/elementPlayer';
import { YOUTUBE_EMBED_ORIGIN } from './videoLink';

/**
 * Controls an embedded YouTube player through the messages its embed page
 * understands (the protocol of YouTube's IFrame API), so no script from
 * YouTube runs on this page. The player reports its time a few times a
 * second; in between, the time is worked out from the clock.
 */

export interface MessageTarget {
  postMessage: (message: string, targetOrigin: string) => void;
}

/** YouTube's player states. */
const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;

export class YouTubeControl implements MediaLike {
  private time = 0;
  private reportedAt = 0;
  private state = -1;
  private rate = 1;
  private heard = false;

  constructor(
    private readonly target: () => MessageTarget | null,
    private readonly now: () => number = () => performance.now(),
  ) {}

  /** True once the player has answered. */
  get connected(): boolean {
    return this.heard;
  }

  /** Asks the player to report its state; repeated until it answers. */
  listen(): void {
    this.send({ event: 'listening', id: 1, channel: 'widget' });
  }

  /**
   * A message from the embedded player. Returns true when it was one: from
   * the player's own origin, in its format.
   */
  receive(origin: string, data: unknown): boolean {
    if (origin !== YOUTUBE_EMBED_ORIGIN || typeof data !== 'string') {
      return false;
    }
    let message: unknown;
    try {
      message = JSON.parse(data);
    } catch {
      return false;
    }
    if (typeof message !== 'object' || message === null) {
      return false;
    }
    const { event, info } = message as { event?: unknown; info?: unknown };
    if (event === 'onReady') {
      this.heard = true;
      return true;
    }
    if ((event === 'infoDelivery' || event === 'initialDelivery') && typeof info === 'object') {
      this.heard = true;
      const details = (info ?? {}) as Record<string, unknown>;
      if (typeof details['currentTime'] === 'number' && Number.isFinite(details['currentTime'])) {
        this.time = details['currentTime'];
        this.reportedAt = this.now();
      }
      if (typeof details['playerState'] === 'number') {
        this.state = details['playerState'];
      }
      if (typeof details['playbackRate'] === 'number' && details['playbackRate'] > 0) {
        this.rate = details['playbackRate'];
      }
      return true;
    }
    return event === 'onStateChange' || event === 'onPlaybackRateChange';
  }

  get currentTime(): number {
    if (this.state !== PLAYING) {
      return this.time;
    }
    return this.time + ((this.now() - this.reportedAt) / 1000) * this.rate;
  }

  set currentTime(seconds: number) {
    this.command('seekTo', [seconds, true]);
    this.time = seconds;
    this.reportedAt = this.now();
  }

  get playbackRate(): number {
    return this.rate;
  }

  set playbackRate(rate: number) {
    this.command('setPlaybackRate', [rate]);
    this.rate = rate;
  }

  get ended(): boolean {
    return this.state === ENDED;
  }

  play(): void {
    this.time = this.currentTime;
    this.reportedAt = this.now();
    this.state = PLAYING;
    this.command('playVideo', []);
  }

  pause(): void {
    this.time = this.currentTime;
    this.reportedAt = this.now();
    this.state = PAUSED;
    this.command('pauseVideo', []);
  }

  private command(func: string, args: unknown[]): void {
    this.send({ event: 'command', func, args, id: 1, channel: 'widget' });
  }

  private send(message: object): void {
    this.target()?.postMessage(JSON.stringify(message), YOUTUBE_EMBED_ORIGIN);
  }
}
