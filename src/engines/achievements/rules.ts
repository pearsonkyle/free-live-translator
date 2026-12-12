import type { Achievement, AchievementRule } from '../../content/achievements';
import type { ProgressRow } from '../../data/db';

/**
 * Which achievements the learner has earned. Worked out from stored
 * progress every time, never stored itself, so they come back with a
 * backup and agree on every device after a transfer.
 */

export interface RewardUnit {
  id: string;
  level: string;
  lessons: readonly string[];
}

export interface RewardInput {
  progress: readonly ProgressRow[];
  units: readonly RewardUnit[];
  /** Readiness test id → pass mark, 0–100. */
  testPass: Readonly<Record<string, number>>;
  /** Tone syllables as [said, heard], oldest first. */
  tonePairs: readonly (readonly [number, number])[];
  reviews: number;
  /** Words known (in review and remembered), across both languages. */
  wordsKnown: number;
  /** Different characters in those words. */
  charsKnown: number;
  /** Days with any study, in a row or not. */
  studyDays: number;
}

export interface RuleProgress {
  met: boolean;
  /** How far along, for counting rules: "12 of 20". */
  done: number;
  total: number;
}

const doneIds = (input: RewardInput): Set<string> =>
  new Set(input.progress.filter((row) => row.status === 'done').map((row) => row.id));

function unitDone(unit: RewardUnit, done: ReadonlySet<string>): boolean {
  return unit.lessons.every((lesson) => done.has(`lesson:${lesson}`));
}

const counted = (done: number, total: number): RuleProgress => ({
  met: done >= total,
  done: Math.min(done, total),
  total,
});

export function ruleProgress(rule: AchievementRule, input: RewardInput): RuleProgress {
  const done = doneIds(input);
  switch (rule.kind) {
    case 'unit': {
      const unit = input.units.find((candidate) => candidate.id === rule.unit);
      if (!unit) {
        return { met: false, done: 0, total: 1 };
      }
      const finished = unit.lessons.filter((lesson) => done.has(`lesson:${lesson}`)).length;
      return counted(finished, unit.lessons.length);
    }
    case 'level': {
      const units = input.units.filter((unit) => unit.level === rule.level);
      const finished = units.filter((unit) => unitDone(unit, done)).length;
      return counted(finished, rule.all ? Math.max(1, units.length) : 1);
    }
    case 'test': {
      const row = input.progress.find((candidate) => candidate.id === `test:${rule.test}`);
      const mark = input.testPass[rule.test] ?? 100;
      return counted((row?.best ?? 0) >= mark ? 1 : 0, 1);
    }
    case 'tones': {
      const latest = input.tonePairs.slice(-rule.count);
      const right = latest.filter(([said, heard]) => said === heard).length;
      const enough = latest.length >= rule.count && right >= Math.ceil(rule.share * rule.count);
      return { met: enough, done: Math.min(latest.length, rule.count), total: rule.count };
    }
    case 'writing': {
      const good = input.progress.filter(
        (row) => row.id.startsWith('write:') && (row.best ?? 0) >= rule.score,
      ).length;
      return counted(good, rule.count);
    }
    case 'talk': {
      if (rule.scenario !== undefined) {
        return counted(done.has(`talk:${rule.scenario}`) ? 1 : 0, 1);
      }
      const talks = [...done].filter((id) => id.startsWith('talk:')).length;
      return counted(talks, rule.count ?? 1);
    }
    case 'reviews':
      return counted(input.reviews, rule.count);
    case 'words':
      return counted(input.wordsKnown, rule.count);
    case 'chars':
      return counted(input.charsKnown, rule.count);
    case 'days':
      return counted(input.studyDays, rule.count);
  }
}

/** The ids of every achievement earned. */
export function earnedIds(
  achievements: readonly Achievement[],
  input: RewardInput,
): ReadonlySet<string> {
  return new Set(
    achievements
      .filter((achievement) => ruleProgress(achievement.rule, input).met)
      .map((achievement) => achievement.id),
  );
}
