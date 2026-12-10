import type { DimensionDefinition, SeedQuestion } from './types';

/**
 * Deterministic item composer.
 *
 * The bank is not generated at runtime and does not use a language model. The
 * stems and the dimension topics below are authored content; this function only
 * pairs them so that every dimension has the exact number of unique items the
 * specification requires. The resulting list is fixed, reviewable, and seeded
 * into the version-controlled question table.
 */
const INTEREST_STEMS = [
  'I would enjoy learning about {topic}.',
  'I like activities that involve {topic}.',
  'I am curious about how {topic} works.',
  'I would choose a project about {topic} if I could.',
  'I read or watch content about {topic} in my free time.',
  'I am interested in careers that use {topic}.',
  'I enjoy solving problems related to {topic}.',
  'I would like to spend more time on {topic}.',
  'I find discussions about {topic} engaging.',
  'I would volunteer for a task involving {topic}.',
  'I notice {topic} in everyday life and want to understand it better.',
  'I would enjoy explaining {topic} to someone else.',
  'I feel motivated when a task involves {topic}.',
  'I would like to learn a practical skill connected to {topic}.',
  'I enjoy comparing different ideas about {topic}.',
  'I would take an extra class about {topic} if it were offered.',
  'I like reading case studies about {topic}.',
  'I would enjoy a competition based on {topic}.',
  'I am excited by new developments in {topic}.',
  'I would like to work on a long project about {topic}.',
] as const;

const REVERSE_STEMS = [
  'I avoid activities that involve {topic}.',
  'I find {topic} boring.',
  'I would not choose a project about {topic}.',
  'I lose interest when a task involves {topic}.',
  'I do not see the point of learning about {topic}.',
  'I would rather not spend time on {topic}.',
] as const;

const LIKERT_HELP = 'Choose the response that best describes you today. There is no right or wrong answer.';

export function buildQuestionsForAssessment(
  dimensions: readonly DimensionDefinition[],
): SeedQuestion[] {
  const questions: SeedQuestion[] = [];

  for (const dimension of dimensions) {
    const authored = dimension.choiceItems ?? [];
    if (authored.length > dimension.count) {
      throw new Error(`${dimension.key}: ${authored.length} authored items exceed count ${dimension.count}`);
    }

    authored.forEach((item, index) => {
      questions.push({
        key: `${dimension.key}-c${String(index + 1).padStart(2, '0')}`,
        dimension: dimension.key,
        type: item.correct.length > 1 ? 'multi_select' : 'single_choice',
        prompt: item.prompt,
        helpText: null,
        reverseScored: false,
        options: item.options.map((label, optionIndex) => ({
          label,
          value: null,
          isCorrect: item.correct.includes(optionIndex),
        })),
      });
    });

    const likertCount = dimension.count - authored.length;
    if (dimension.topics.length === 0) {
      throw new Error(`${dimension.key}: a Likert dimension needs at least one topic`);
    }

    for (let i = 0; i < likertCount; i += 1) {
      const reverse = i % 7 === 6;
      const stems = reverse ? REVERSE_STEMS : INTEREST_STEMS;
      const stem = stems[i % stems.length];
      const topic = dimension.topics[i % dimension.topics.length];
      const prompt = stem.replace('{topic}', topic);

      questions.push({
        key: `${dimension.key}-l${String(i + 1).padStart(2, '0')}`,
        dimension: dimension.key,
        type: 'likert',
        prompt,
        helpText: LIKERT_HELP,
        reverseScored: reverse,
        options: [1, 2, 3, 4, 5].map((value) => ({
          label: String(value),
          value,
          isCorrect: false,
        })),
      });
    }
  }

  const prompts = new Set<string>();
  for (const question of questions) {
    const normalised = question.prompt.trim().toLowerCase();
    if (prompts.has(normalised)) {
      throw new Error(`duplicate prompt in bank: ${question.prompt}`);
    }
    prompts.add(normalised);
  }

  return questions;
}

export function totalQuestionCount(dimensions: readonly DimensionDefinition[]): number {
  return dimensions.reduce((sum, dimension) => sum + dimension.count, 0);
}
