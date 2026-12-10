import type { DimensionGuidance } from './types';

type GuidanceInput = {
  label: string;
  description: string;
  high: string;
  low: string;
  academic: string;
  career: string;
  strengths?: string[];
  development?: string[];
  activities?: string[];
  questions?: string[];
  indicators?: string[];
};

/**
 * Builds one complete dimension interpretation record from authored sentences.
 * The moderate, borderline and inconclusive bands are deliberately cautious:
 * they describe mixed or incomplete evidence instead of inventing a trait.
 */
export function makeGuidance(input: GuidanceInput): DimensionGuidance {
  const label = input.label.toLowerCase();

  return {
    measures: input.description,
    high: input.high,
    moderate: `Your answers on ${label} were mixed rather than strongly one way. That usually means the interest or preference depends on the setting, the teacher, the task or the people involved. Treat this as an area to explore through experience rather than as a settled conclusion.`,
    low: input.low,
    behaviouralIndicators:
      input.indicators ??
      [
        `Chooses tasks that use ${label} when given a free choice`,
        `Talks about ${label} with more or less energy than peers`,
        `Sustains attention on ${label} tasks for different lengths of time`,
        `Responds differently when ${label} is assessed rather than explored`,
      ],
    strengths:
      input.strengths ??
      [
        `A clearer point of view about ${label} than many students`,
        `Useful evidence for discussing subject and career choices`,
        `A starting point for deliberate practice`,
      ],
    developmentAreas:
      input.development ??
      [
        `Test the current preference in a real setting before treating it as fixed`,
        `Build one practical skill connected with ${label}`,
        `Notice which conditions raise or lower engagement`,
      ],
    academicImplications: input.academic,
    careerImplications: input.career,
    activities:
      input.activities ??
      [
        `Spend two focused hours on a ${label} activity and note what held your attention`,
        `Interview someone who uses ${label} in their work`,
        `Try a short beginner course or project connected with ${label}`,
      ],
    discussionQuestions:
      input.questions ??
      [
        `When have you enjoyed ${label} most, and what was different about that occasion?`,
        `Is this interest something you choose, or something others expect from you?`,
        `What would you need to try before you could say this is or is not for you?`,
      ],
  };
}
