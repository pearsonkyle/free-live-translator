export interface QueueEvents {
  onResult: (id: number, text: string, ms: number) => void;
  /** The item was dropped unprocessed because newer ones arrived. */
  onSkipped: (id: number) => void;
  onError: (id: number, message: string) => void;
}

export interface QueueOptions {
  /** How many items may wait behind the one being translated. */
  maxPending?: number;
  now?: () => number;
}

const DEFAULT_MAX_PENDING = 4;

/**
 * Translates utterances one at a time, in order. If speech outpaces the
 * translator, the oldest waiting items are skipped so the screen never falls
 * far behind what is being said (PLAN.md section 5, "cancel-stale rule").
 */
export class TranslationQueue {
  private readonly pending: { id: number; text: string }[] = [];
  private readonly maxPending: number;
  private readonly now: () => number;
  private busy = false;

  constructor(
    private readonly translate: (text: string, id: number) => Promise<string>,
    private readonly events: QueueEvents,
    options: QueueOptions = {},
  ) {
    this.maxPending = options.maxPending ?? DEFAULT_MAX_PENDING;
    if (!Number.isInteger(this.maxPending) || this.maxPending < 1) {
      throw new Error(`Invalid maxPending: ${String(options.maxPending)}`);
    }
    this.now = options.now ?? (() => performance.now());
  }

  enqueue(id: number, text: string): void {
    this.pending.push({ id, text });
    while (this.pending.length > this.maxPending) {
      const stale = this.pending.shift();
      if (stale) {
        this.events.onSkipped(stale.id);
      }
    }
    void this.run();
  }

  private async run(): Promise<void> {
    if (this.busy) {
      return;
    }
    this.busy = true;
    try {
      for (let item = this.pending.shift(); item; item = this.pending.shift()) {
        const t0 = this.now();
        try {
          const text = await this.translate(item.text, item.id);
          this.events.onResult(item.id, text, this.now() - t0);
        } catch (error) {
          this.events.onError(item.id, error instanceof Error ? error.message : String(error));
        }
      }
    } finally {
      this.busy = false;
    }
  }
}
