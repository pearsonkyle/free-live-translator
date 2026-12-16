import { prepareForTranslation } from '../../mt/normalize';
import { MAX_SOURCE_LENGTH, type MtRequest, type MtResponse } from '../../mt/types';
import type { ChineseTarget } from '../../mt/target';
import type { LanguageCode } from '../../asr/language';

type Request = Extract<MtRequest, { type: 'translate' }>;
type Turn = { id: number; text: string; lang: LanguageCode; target: ChineseTarget | null };
function request(turn: Turn): Request {
  const { id, text, target, lang } = turn;
  return target
    ? { type: 'translate', id, text, direction: 'en-zh', target }
    : { type: 'translate', id, text: prepareForTranslation(text, lang), direction: 'zh-en' };
}

type Job = {
  turn: Turn;
  draft: boolean;
  rest: string;
  result: string;
  ms: number;
  cancelled: boolean;
};

/** Stay below the worker's four-slot queue, even during long conversations. */
export class Turns {
  private finals: Turn[] = [];
  private draft: Turn | null = null;
  private jobs = new Map<number, Job>();
  private send: ((message: Request) => void) | null = null;
  private latest: number | null = null;
  ready(send: (message: Request) => void) {
    this.send = send;
    this.pump();
  }
  reset() {
    this.clear();
    this.send = null;
    this.jobs.clear();
  }
  clear() {
    this.finals = [];
    for (const job of this.jobs.values()) job.cancelled = true;
    this.update(null);
  }
  update(turn: Turn | null) {
    this.latest = turn?.id ?? null;
    this.draft = turn;
    this.pump();
  }
  add(turn: Turn) {
    this.finals.push(turn);
    this.pump();
  }
  private pump() {
    while (this.send && this.jobs.size < 3) {
      const final = this.finals.shift();
      if (!final && Array.from(this.jobs.values()).some((job) => job.draft)) return;
      const turn = final ?? this.draft;
      if (!turn) return;
      if (!final) this.draft = null;
      const job = { turn, draft: !final, rest: turn.text, result: '', ms: 0, cancelled: false };
      this.jobs.set(turn.id, job);
      this.next(job);
    }
  }
  private next(job: Job) {
    let end = MAX_SOURCE_LENGTH;
    if (job.rest.length > end) {
      const prefix = job.rest.slice(0, end);
      const split = Math.max(
        ...['。', '！', '？', '，', ' ', '.'].map((c) => prefix.lastIndexOf(c)),
      );
      if (split >= end / 2) end = split + 1;
      else if (/[\uD800-\uDBFF]/.test(prefix.slice(-1))) end--;
    }
    const text = job.rest.slice(0, end);
    job.rest = job.rest.slice(end);
    this.send?.(request({ ...job.turn, text }));
  }
  receive(message: MtResponse, show: (text: string) => void): MtResponse | null {
    if (!('id' in message)) return message;
    const job = this.jobs.get(message.id);
    if (!job) return null;
    const stale = job.cancelled || (job.draft && this.latest !== message.id);
    if (!stale && message.type === 'translation') {
      job.result += (job.result && !job.turn.target ? ' ' : '') + message.text;
      job.ms += message.ms;
      if (job.rest) {
        this.next(job);
        return null;
      }
      if (job.draft) show(job.result);
      message = { ...message, text: job.result, ms: job.ms };
    }
    this.jobs.delete(job.turn.id);
    this.pump();
    return stale || job.draft ? null : message;
  }
}
