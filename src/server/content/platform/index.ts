import { CAREERS } from './careers';
import { COMMERCE_ASSESSMENT } from './commerce';
import { ENGINEERING_ASSESSMENT } from './engineering';
import { HUMANITIES_ASSESSMENT } from './humanities';
import { IDEAL_CAREER_ASSESSMENT } from './ideal-career';
import { INTELLIGENCE_ASSESSMENT } from './intelligence';
import { LEARNING_ASSESSMENT } from './learning';
import { MULTI_DIMENSIONAL_ASSESSMENT } from './multi-dimensional';
import { PERSONALITY_ASSESSMENT } from './personality';
import { STREAM_ASSESSMENT } from './stream';
import { buildQuestionsForAssessment, totalQuestionCount } from './question-factory';
import type {
  AssessmentDefinition,
  CareerRecord,
  MatchProfileDefinition,
  SeedQuestion,
} from './types';

/**
 * The complete assessment catalogue.
 *
 * Counts are fixed by the specification and asserted below. Content is authored
 * and version-controlled; there is no runtime generation and no language model
 * anywhere in the pipeline.
 */
export const ASSESSMENTS: readonly AssessmentDefinition[] = [
  STREAM_ASSESSMENT,
  COMMERCE_ASSESSMENT,
  ENGINEERING_ASSESSMENT,
  MULTI_DIMENSIONAL_ASSESSMENT,
  LEARNING_ASSESSMENT,
  HUMANITIES_ASSESSMENT,
  INTELLIGENCE_ASSESSMENT,
  IDEAL_CAREER_ASSESSMENT,
  PERSONALITY_ASSESSMENT,
] as const;

export const EXPECTED_QUESTION_COUNTS: Readonly<Record<string, number>> = {
  'stream-selector': 135,
  'commerce-branch-selector': 70,
  'engineering-branch-selector': 70,
  'multi-dimensional-psychometric': 120,
  'learning-style': 70,
  'humanities-branch-selector': 70,
  'multiple-intelligence': 70,
  'ideal-career': 140,
  'personality-type': 64,
};

export const TOTAL_QUESTION_COUNT = 809;

export const ASSESSMENT_BY_SLUG: ReadonlyMap<string, AssessmentDefinition> = new Map(
  ASSESSMENTS.map((assessment) => [assessment.slug, assessment]),
);

export function getAssessment(slug: string): AssessmentDefinition | undefined {
  return ASSESSMENT_BY_SLUG.get(slug);
}

/** The full, deterministic question bank for one assessment. */
export function buildAssessmentQuestions(slug: string): SeedQuestion[] {
  const assessment = ASSESSMENT_BY_SLUG.get(slug);
  if (!assessment) throw new Error(`unknown assessment: ${slug}`);
  return buildQuestionsForAssessment(assessment.dimensions);
}

/* -------------------------------------------------------------------------- */
/* Ideal Career profiles                                                       */
/* -------------------------------------------------------------------------- */

const RIASEC_DIMENSION: Readonly<Record<string, string>> = {
  R: 'realistic',
  I: 'investigative',
  A: 'artistic',
  S: 'social',
  E: 'enterprising',
  C: 'conventional',
};

/**
 * Turns the occupation database into match profiles. The weights come from the
 * position of each letter in the Holland code: the first letter is the dominant
 * theme, the second a strong supporting theme, the third a secondary one.
 */
export function careerProfiles(careers: readonly CareerRecord[] = CAREERS): MatchProfileDefinition[] {
  return careers.map((career) => {
    const dimensionWeights: Record<string, number> = {};
    [...career.riasecCode].forEach((letter, index) => {
      const dimension = RIASEC_DIMENSION[letter];
      if (!dimension) return;
      const weight = index === 0 ? 1 : index === 1 ? 0.75 : 0.55;
      dimensionWeights[dimension] = Math.max(dimensionWeights[dimension] ?? 0, weight);
    });

    return {
      key: `career:${career.key}`,
      label: career.title,
      kind: 'career',
      summary: career.summary,
      dimensionWeights,
      subjects: career.courses,
      activities: career.skills.map((skill) => `Practise ${skill.toLowerCase()} in a small real task.`),
      pathways: career.pathways,
    };
  });
}

/**
 * Ideal Career carries 128 generated profiles rather than an empty array, so
 * every consumer sees the same catalogue and the seed has one source of truth.
 */
const CAREER_PROFILES = careerProfiles();

export const ASSESSMENTS_WITH_PROFILES: readonly AssessmentDefinition[] = ASSESSMENTS.map((assessment) =>
  assessment.slug === 'ideal-career'
    ? { ...assessment, profiles: CAREER_PROFILES }
    : assessment,
);

const PROFILES_BY_SLUG: ReadonlyMap<string, readonly MatchProfileDefinition[]> = new Map(
  ASSESSMENTS_WITH_PROFILES.map((assessment) => [assessment.slug, assessment.profiles]),
);

export function profilesFor(slug: string): readonly MatchProfileDefinition[] {
  return PROFILES_BY_SLUG.get(slug) ?? [];
}

/* -------------------------------------------------------------------------- */
/* Personality type code                                                       */
/* -------------------------------------------------------------------------- */

const TYPE_LETTERS: Readonly<Record<string, { high: string; low: string; highLabel: string; lowLabel: string }>> = {
  extraversion: { high: 'E', low: 'I', highLabel: 'Extraversion', lowLabel: 'Introversion' },
  sensing: { high: 'S', low: 'N', highLabel: 'Sensing', lowLabel: 'Intuition' },
  thinking: { high: 'T', low: 'F', highLabel: 'Thinking', lowLabel: 'Feeling' },
  judging: { high: 'J', low: 'P', highLabel: 'Judging', lowLabel: 'Perceiving' },
};

export interface PersonalityCode {
  /** Four characters; "X" marks a dimension too close to the midpoint. */
  code: string;
  clarity: 'clear' | 'mixed';
  letters: {
    key: string;
    letter: string;
    preference: string;
    score: number | null;
    clear: boolean;
    opposite: string;
  }[];
}

/**
 * Derives a tentative code without forcing a letter when the score is close to
 * the midpoint. A student with all mid-range answers should see "XXXX" and a
 * plain explanation, not a confident-sounding type.
 */
export function derivePersonalityCode(
  dimensions: readonly { key: string; normalizedScore: number }[],
  highThreshold = 58,
  lowThreshold = 42,
): PersonalityCode {
  const byKey = new Map(dimensions.map((dimension) => [dimension.key, dimension.normalizedScore]));

  const letters = Object.entries(TYPE_LETTERS).map(([key, mapping]) => {
    const score = byKey.get(key) ?? null;
    if (score === null) {
      return { key, letter: 'X', preference: 'Unclear', score, clear: false, opposite: 'Unclear' };
    }
    if (score >= highThreshold) {
      return { key, letter: mapping.high, preference: mapping.highLabel, score, clear: true, opposite: mapping.lowLabel };
    }
    if (score <= lowThreshold) {
      return { key, letter: mapping.low, preference: mapping.lowLabel, score, clear: true, opposite: mapping.highLabel };
    }
    return { key, letter: 'X', preference: 'Unclear', score, clear: false, opposite: 'Unclear' };
  });

  return {
    code: letters.map((entry) => entry.letter).join(''),
    clarity: letters.every((entry) => entry.clear) ? 'clear' : 'mixed',
    letters,
  };
}

/* -------------------------------------------------------------------------- */
/* Integrity checks                                                            */
/* -------------------------------------------------------------------------- */

export function assertAssessmentCatalogue(): void {
  if (ASSESSMENTS.length !== 9) {
    throw new Error(`expected 9 assessments, found ${ASSESSMENTS.length}`);
  }

  const slugs = new Set<string>();
  const allProfileKeys = new Set<string>();
  let total = 0;

  for (const assessment of ASSESSMENTS_WITH_PROFILES) {
    if (slugs.has(assessment.slug)) throw new Error(`duplicate assessment slug: ${assessment.slug}`);
    slugs.add(assessment.slug);

    const expected = EXPECTED_QUESTION_COUNTS[assessment.slug];
    if (expected === undefined) throw new Error(`assessment ${assessment.slug} has no expected count`);
    const actual = totalQuestionCount(assessment.dimensions);
    if (actual !== expected) {
      throw new Error(`${assessment.slug}: expected ${expected} questions, composed ${actual}`);
    }
    total += actual;

    const dimensionKeys = new Set<string>();
    for (const dimension of assessment.dimensions) {
      if (dimensionKeys.has(dimension.key)) {
        throw new Error(`${assessment.slug}: duplicate dimension key ${dimension.key}`);
      }
      dimensionKeys.add(dimension.key);
      if (dimension.count <= 0) throw new Error(`${assessment.slug}/${dimension.key}: count must be positive`);
    }

    for (const profile of assessment.profiles) {
      if (allProfileKeys.has(profile.key)) throw new Error(`duplicate profile key: ${profile.key}`);
      allProfileKeys.add(profile.key);

      const positive = Object.entries(profile.dimensionWeights).filter(([, weight]) => weight > 0);
      if (positive.length === 0) throw new Error(`${assessment.slug}/${profile.key}: no positive weights`);
      for (const [key] of positive) {
        if (!dimensionKeys.has(key)) {
          throw new Error(`${assessment.slug}/${profile.key}: unknown dimension "${key}"`);
        }
      }
    }

    // Building the bank also enforces duplicate-prompt and authored-item checks.
    const questions = buildQuestionsForAssessment(assessment.dimensions);
    if (questions.length !== expected) {
      throw new Error(`${assessment.slug}: bank returned ${questions.length} items, expected ${expected}`);
    }
  }

  if (total !== TOTAL_QUESTION_COUNT) {
    throw new Error(`expected ${TOTAL_QUESTION_COUNT} total questions, composed ${total}`);
  }
}

export { CAREERS };
export type { AssessmentDefinition, CareerRecord, MatchProfileDefinition, SeedQuestion };
