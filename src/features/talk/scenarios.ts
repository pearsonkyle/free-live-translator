import { scenarioSchema, type Scenario } from '../../content/talk';
import { learnTrack } from '../learn/useLearn';

const files = import.meta.glob<unknown>('../../../content/talk/*.json', {
  eager: true,
  import: 'default',
});

/** The Talk scenarios, bundled so they work offline from the first visit, in course order. */
export const SCENARIOS: readonly Scenario[] = Object.values(files)
  .map((file) => scenarioSchema.parse(file))
  .sort((a, b) => a.order - b.order);

export function findScenario(id: string): Scenario | null {
  return SCENARIOS.find((scenario) => scenario.id === id) ?? null;
}

/** Scenarios in the learner's track. */
export function scenariosFor(track: string): readonly Scenario[] {
  const which = learnTrack(track);
  return SCENARIOS.filter(
    (scenario) =>
      which === 'both' ||
      (which === 'cantonese' ? scenario.lang === 'zh-HK' : scenario.lang === 'zh-Hans'),
  );
}

/** The scenario after this one in the same language, or null at the end. */
export function nextScenario(id: string): Scenario | null {
  const index = SCENARIOS.findIndex((scenario) => scenario.id === id);
  const lang = SCENARIOS[index]?.lang;
  return SCENARIOS.slice(index + 1).find((scenario) => scenario.lang === lang) ?? null;
}

export const talkProgressId = (id: string): string => `talk:${id}`;
