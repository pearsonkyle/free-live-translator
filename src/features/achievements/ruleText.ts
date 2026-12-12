import type { AchievementRule } from '../../content/achievements';
import type { ProgressRow } from '../../data/db';
import { COURSE } from '../learn/courseData';
import { findScenario } from '../talk/scenarios';
import type { AchievementMessages } from './messages';

/** How to earn an achievement, in words. */
export function ruleText(rule: AchievementRule, t: AchievementMessages): string {
  switch (rule.kind) {
    case 'unit': {
      const unit = COURSE.units.find((candidate) => candidate.id === rule.unit);
      return t.rules.unit(unit ? `${unit.label} · ${unit.title}` : rule.unit);
    }
    case 'level': {
      const level = t.levels[rule.level] ?? rule.level;
      return rule.all ? t.rules.levelAll(level) : t.rules.levelAny(level);
    }
    case 'test': {
      const test = COURSE.tests.find((candidate) => candidate.id === rule.test);
      return t.rules.test(test?.title ?? rule.test);
    }
    case 'tones':
      return t.rules.tones(rule.count, Math.round(rule.share * 100));
    case 'writing':
      return t.rules.writing(rule.count, rule.score);
    case 'talk': {
      if (rule.scenario !== undefined) {
        const scenario = findScenario(rule.scenario);
        return t.rules.talkScenario(
          scenario ? `${scenario.title.zh} · ${scenario.title.en}` : rule.scenario,
        );
      }
      return t.rules.talkCount(rule.count ?? 1);
    }
    case 'reviews':
      return t.rules.reviews(rule.count);
    case 'words':
      return t.rules.words(rule.count);
    case 'chars':
      return t.rules.chars(rule.count);
    case 'days':
      return t.rules.days(rule.count);
  }
}

/** Where to go to earn one: the next lesson of a unit, a test, a practice page. */
export function ruleLink(rule: AchievementRule, progress: readonly ProgressRow[]): string {
  const done = new Set(progress.filter((row) => row.status === 'done').map((row) => row.id));
  switch (rule.kind) {
    case 'unit': {
      const unit = COURSE.units.find((candidate) => candidate.id === rule.unit);
      const lesson = unit?.lessons.find((candidate) => !done.has(`lesson:${candidate.id}`));
      return lesson ? `/learn/${lesson.id}` : '/learn';
    }
    case 'level':
    case 'words':
    case 'chars':
    case 'days':
      return '/learn';
    case 'test':
      return `/learn/test/${rule.test}`;
    case 'tones':
      return '/tones';
    case 'writing':
      return `/write/${encodeURIComponent('工')}`;
    case 'talk':
      return rule.scenario !== undefined ? `/talk/${rule.scenario}` : '/talk';
    case 'reviews':
      return '/review';
  }
}
