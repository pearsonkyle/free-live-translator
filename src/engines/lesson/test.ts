import type { Exercise, LevelTest, TestSection } from '../../content/course';
import { score as scoreOf, type Outcome } from './run';

/** Readiness tests: which items to ask, and the verdict. */

export interface SectionResult {
  id: TestSection;
  right: number;
  total: number;
}

export interface TestResult {
  score: number;
  passed: boolean;
  sections: SectionResult[];
}

/** The items to ask, in section order; the listening part needs a voice. */
export function testItems(
  test: LevelTest,
  canListen: boolean,
): { exercises: Exercise[]; sectionOf: TestSection[] } {
  const exercises: Exercise[] = [];
  const sectionOf: TestSection[] = [];
  for (const section of test.sections) {
    if (section.id === 'listening' && !canListen) {
      continue;
    }
    for (const item of section.items) {
      exercises.push(item);
      sectionOf.push(section.id);
    }
  }
  return { exercises, sectionOf };
}

/** Points per section and the verdict. A hint counts half, as in lessons. */
export function testResult(
  test: LevelTest,
  sectionOf: readonly TestSection[],
  first: readonly (Outcome | null)[],
): TestResult {
  const sections: SectionResult[] = [];
  for (const section of test.sections) {
    const outcomes = first.filter((_, i) => sectionOf[i] === section.id);
    if (outcomes.length > 0) {
      sections.push({
        id: section.id,
        right: outcomes.filter((outcome) => outcome === 'right').length,
        total: outcomes.length,
      });
    }
  }
  const score = scoreOf(first);
  return { score, passed: score >= Math.round(test.pass * 100), sections };
}
