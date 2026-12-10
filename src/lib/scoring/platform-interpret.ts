/**
 * Rule-based interpretation for every assessment.
 *
 * This module is deliberately deterministic: it takes the scores, the authored
 * profile metadata and the authored dimension guidance, and assembles sentences.
 * It never invents a number, never compares the student with a population, and
 * never writes a clinical claim. The same input always produces the same output,
 * which is what makes historical reports reproducible.
 */
import type { DimensionScore } from '../domain/types';
import type {
  ActionPlanBlock,
  NarrativeRecommendation,
  PersonalityCode,
  PlatformNarrative,
  ProfileMatch,
} from '../domain/platform';

export interface DimensionGuidanceView {
  measures: string;
  high: string;
  moderate: string;
  low: string;
  behaviouralIndicators: string[];
  strengths: string[];
  developmentAreas: string[];
  academicImplications: string;
  careerImplications: string;
  activities: string[];
  discussionQuestions: string[];
}

export interface PlatformInterpretationInput {
  assessmentTitle: string;
  assessmentShortTitle: string;
  category: string;
  recommendationLabel: string;
  studentDisplayName: string;
  grade: number | null;
  answeredQuestions: number;
  totalQuestions: number;
  completedInSeconds: number;
  dimensions: DimensionScore[];
  matches: ProfileMatch[];
  guidance: Record<string, DimensionGuidanceView>;
  personalityCode?: PersonalityCode;
  limitations: string;
}

const pct = (value: number): string => `${Math.round(value)}%`;
const minutes = (seconds: number): string => `${Math.max(1, Math.round(seconds / 60))} minutes`;

function bandForScore(score: number): 'high' | 'moderate' | 'low' {
  if (score >= 67) return 'high';
  if (score >= 40) return 'moderate';
  return 'low';
}

function topDimensions(dimensions: DimensionScore[], count: number): DimensionScore[] {
  return [...dimensions].sort((a, b) => b.normalizedScore - a.normalizedScore).slice(0, count);
}

function bottomDimensions(dimensions: DimensionScore[], count: number): DimensionScore[] {
  return [...dimensions].sort((a, b) => a.normalizedScore - b.normalizedScore).slice(0, count);
}

/**
 * Composes the narrative from authored fragments. There is no randomness, no
 * model call and no external service in this path.
 */
export function buildPlatformInterpretation(input: PlatformInterpretationInput): PlatformNarrative {
  const {
    assessmentTitle,
    assessmentShortTitle,
    recommendationLabel,
    dimensions,
    matches,
    guidance,
    personalityCode,
  } = input;

  const ranked = [...dimensions].sort((a, b) => b.normalizedScore - a.normalizedScore);
  const strongest = ranked.slice(0, 3);
  const development = bottomDimensions(dimensions, 2);
  const coverage = input.totalQuestions === 0 ? 0 : input.answeredQuestions / input.totalQuestions;

  const summary: string[] = [];
  const interpretation: string[] = [];

  summary.push(
    `${input.studentDisplayName} answered ${input.answeredQuestions} of ${input.totalQuestions} questions in about ${minutes(
      input.completedInSeconds,
    )}. The ${assessmentTitle} report below is generated from those answers only. Unanswered questions count as zero credit, so the coverage figure is part of the result rather than a hidden caveat.`,
  );

  if (strongest.length >= 2) {
    summary.push(
      `The clearest signals in this paper are ${strongest
        .slice(0, 3)
        .map((dimension) => `${dimension.label} (${pct(dimension.normalizedScore)})`)
        .join(', ')}. The report treats these as relative strengths within ${input.studentDisplayName}'s own profile, not as scores against other students.`,
    );
  }

  if (matches.length > 0) {
    const leading = matches[0];
    summary.push(
      `The strongest ${recommendationLabel.replace(/^careers to research$/, 'career suggestions')} are ${matches
        .slice(0, 3)
        .map((match) => match.label)
        .join(', ')}. ${leading.label} leads this list with a fit indicator of ${pct(
        leading.fitScore,
      )}, which is a weighted comparison of the student's own dimension scores.`,
    );
  }

  /* ---------------- interpretation ---------------- */

  interpretation.push(
    `Coverage and timing: ${input.answeredQuestions} of ${input.totalQuestions} items answered (${pct(
      coverage * 100,
    )}) in about ${minutes(input.completedInSeconds)}. A low score on any one dimension can reflect limited coverage as well as a genuine preference, so read the item counts beside every bar.`,
  );

  if (strongest.length >= 3) {
    interpretation.push(
      `Three dimensions stand out: ${strongest
        .map((dimension) => `${dimension.label} (${pct(dimension.normalizedScore)})`)
        .join(', ')}. These are the parts of the profile most worth testing in a real task, because they are where this student's answers were most consistent.`,
    );
  }

  for (const dimension of strongest.slice(0, 3)) {
    const frame = guidance[dimension.key];
    if (!frame) continue;
    const band = bandForScore(dimension.normalizedScore);
    const sentence = band === 'high' ? frame.high : band === 'moderate' ? frame.moderate : frame.low;
    interpretation.push(`${dimension.label} — ${sentence}`);
    if (band === 'high') interpretation.push(frame.academicImplications);
  }

  const weakest = development[0];
  if (weakest) {
    const frame = guidance[weakest.key];
    interpretation.push(
      `The lowest score in this profile is ${weakest.label} (${pct(weakest.normalizedScore)}). ${
        frame ? frame.low : 'This is a current response pattern, not a fixed limit, and it is worth testing through experience.'
      }`,
    );
  }

  if (matches.length > 0) {
    const leading = matches[0];
    const runnerUp = matches[1];
    interpretation.push(
      `Comparing the profile with the ${matches.length} available ${recommendationLabel}: ${leading.label} is the closest fit at ${pct(
        leading.fitScore,
      )}${runnerUp ? `, followed by ${runnerUp.label} at ${pct(runnerUp.fitScore)}` : ''}. ${
        leading.summary
      } These are possibilities to research, not predictions, and the ranking is against this student's own paper rather than against other students.`,
    );

    if (leading.contributingDimensionKeys.length > 0) {
      const driver = leading.contributingDimensionKeys[0];
      const frame = guidance[driver];
      if (frame) {
        interpretation.push(
          `The main reason ${leading.label} rises to the top is its link with ${dimensions.find((d) => d.key === driver)?.label ?? driver}. ${frame.careerImplications}`,
        );
      }
    }
  }

  if (personalityCode) {
    const described = personalityCode.letters
      .map((letter) =>
        letter.clear
          ? `${letter.preference} (${letter.letter}, ${pct(letter.score ?? 0)})`
          : `unclear on ${letter.key} (${letter.score === null ? 'no score' : pct(letter.score)})`,
      )
      .join('; ');
    interpretation.push(
      `Preference code: ${personalityCode.code}. ${described}. A letter is shown only when the score is clearly on one side of the midpoint. The code is a shorthand for a conversation, not a diagnosis or a fixed type.`,
    );
    interpretation.push(
      'Preferences describe the conditions in which this student currently works most comfortably. They do not measure ability, intelligence, maturity or suitability, and they can change with experience.',
    );
  }

  interpretation.push(
    `What this report cannot do: it uses no population norm group, no percentile and no clinical cut-off. A score here is not evidence that this student is ahead of or behind anyone else, and it must not be used on its own to decide admission, eligibility, a scholarship or a subject restriction. ${input.limitations}`,
  );

  /* ---------------- recommendations ---------------- */

  const recommendations: NarrativeRecommendation[] = [];

  for (const match of matches.slice(0, 3)) {
    recommendations.push({
      title: `Explore ${match.label}`,
      dimensionKey: match.contributingDimensionKeys[0],
      detail: `${match.label} is a ${pct(match.fitScore)} fit with the current profile. ${
        match.summary
      } Subjects or courses connected with it: ${match.subjects.slice(0, 4).join(', ') || 'see the detailed report'}. A low-cost first step: ${
        match.activities[0] ?? 'talk to one person doing this work and ask what the day actually looks like.'
      }`,
    });
  }

  for (const dimension of strongest.slice(0, 2)) {
    const frame = guidance[dimension.key];
    if (!frame) continue;
    recommendations.push({
      title: `Build on ${dimension.label}`,
      dimensionKey: dimension.key,
      detail: `This is one of the strongest dimensions at ${pct(dimension.normalizedScore)}. ${
        frame.high
      } A practical next step: ${frame.activities[0] ?? 'apply it to one real task and review what happened.'}`,
    });
  }

  for (const dimension of development) {
    const frame = guidance[dimension.key];
    recommendations.push({
      title: `Give ${dimension.label} deliberate practice`,
      dimensionKey: dimension.key,
      detail: `This dimension is currently the lowest at ${pct(dimension.normalizedScore)} (${
        dimension.itemsAnswered
      } of ${dimension.itemsTotal} items answered). ${
        frame ? frame.measures : ''
      } Try this: ${frame?.activities[1] ?? 'choose one small, repeatable exercise and do it twice a week for a month.'}`,
    });
  }

  /* ---------------- action plan ---------------- */

  const actionPlan: ActionPlanBlock[] = [];

  actionPlan.push({
    window: 'This week',
    items: [
      strongest[0]
        ? `Spend two focused hours on ${strongest[0].label.toLowerCase()} outside class and write three lines on what held your attention.`
        : 'Choose one activity from this report and try it once this week.',
      matches[0]
        ? `Read one honest description of what a person in ${matches[0].label} does all day, not just the course name.`
        : 'Read one honest description of a field you have not considered.',
      'Note one result in this report that surprised you and one that did not. Bring both to a conversation.',
    ],
  });

  actionPlan.push({
    window: 'Next 30 days',
    items: [
      matches[0]?.activities[0]
        ? matches[0].activities[0]
        : 'Complete one small project connected with a direction that interests you.',
      development[0]
        ? `Practise ${development[0].label.toLowerCase()} twice a week for four weeks. Keep the task small enough to finish.`
        : 'Build one skill that appears repeatedly in this report.',
      'Talk to one person who studies or works in a field from the top three. Ask what they found hardest, not what they found best.',
    ],
  });

  actionPlan.push({
    window: 'Before choosing a subject or course',
    items: [
      'Re-take this assessment after about six months and compare the two reports. Change over time is more informative than one sitting.',
      'Check the actual subject, board and admission requirements. Those constrain the decision more than a fit indicator does.',
      'Discuss this report with a parent, teacher or counsellor. The conversation matters more than the document.',
    ],
  });

  /* ---------------- discussion questions ---------------- */

  const discussionQuestions: string[] = [];

  for (const dimension of strongest.slice(0, 2)) {
    const frame = guidance[dimension.key];
    if (frame?.discussionQuestions[0]) discussionQuestions.push(frame.discussionQuestions[0]);
  }
  if (weakest && guidance[weakest.key]?.discussionQuestions[0]) {
    discussionQuestions.push(guidance[weakest.key].discussionQuestions[0]);
  }
  discussionQuestions.push(
    `Which part of this ${assessmentShortTitle} report felt most accurate, and which part felt wrong? The disagreement is usually the useful part.`,
    'Is there an expectation from family, friends or school that is shaping these answers?',
    'What would you need to try before you could say a direction is or is not for you?',
  );

  return {
    summary,
    interpretation,
    recommendations,
    actionPlan,
    discussionQuestions: [...new Set(discussionQuestions)].slice(0, 8),
    strongestDimensions: strongest.map((dimension) => ({
      key: dimension.key,
      label: dimension.label,
      normalizedScore: dimension.normalizedScore,
      rank: dimension.rank,
    })),
    developmentDimensions: development.map((dimension) => ({
      key: dimension.key,
      label: dimension.label,
      normalizedScore: dimension.normalizedScore,
      rank: dimension.rank,
    })),
  };
}

/* -------------------------------------------------------------------------- */
/* Profile matching                                                            */
/* -------------------------------------------------------------------------- */

export interface ProfileDefinitionView {
  key: string;
  label: string;
  kind: 'stream' | 'branch' | 'career';
  summary: string;
  dimensionWeights: Record<string, number>;
  subjects: string[];
  activities: string[];
  pathways: string[];
}

export function matchProfileDefinitions(
  profiles: readonly ProfileDefinitionView[],
  dimensionScores: readonly DimensionScore[],
  band: (score: number) => 1 | 2 | 3,
): ProfileMatch[] {
  const scores = new Map(dimensionScores.map((dimension) => [dimension.key, dimension.normalizedScore]));
  const labels = new Map(dimensionScores.map((dimension) => [dimension.key, dimension.label]));

  const matches = profiles.map((profile) => {
    const weighted = Object.entries(profile.dimensionWeights).filter(([, weight]) => weight > 0);
    const weightTotal = weighted.reduce((sum, [, weight]) => sum + weight, 0);

    const fitScore =
      weightTotal === 0
        ? 0
        : Math.round(
            (weighted.reduce((sum, [key, weight]) => sum + (scores.get(key) ?? 0) * weight, 0) / weightTotal) *
              100,
          ) / 100;

    const contributing = [...weighted]
      .map(([key, weight]) => ({
        key,
        weight,
        score: scores.get(key) ?? 0,
        contribution: (scores.get(key) ?? 0) * weight,
      }))
      .sort((a, b) => b.contribution - a.contribution)
      .slice(0, 4);

    return {
      key: profile.key,
      label: profile.label,
      kind: profile.kind,
      fitScore,
      band: band(fitScore),
      summary: profile.summary,
      subjects: [...profile.subjects],
      activities: [...profile.activities],
      pathways: [...profile.pathways],
      contributingDimensions: contributing.map(
        (entry) => `${labels.get(entry.key) ?? entry.key} (${Math.round(entry.score)}/100, weight ${entry.weight})`,
      ),
      contributingDimensionKeys: contributing.map((entry) => entry.key),
    } satisfies ProfileMatch;
  });

  return matches.sort((a, b) => b.fitScore - a.fitScore || a.label.localeCompare(b.label));
}
