import type { DimensionKind } from '@/lib/domain/types';
import { makeGuidance } from './guidance';
import type { DimensionDefinition } from './types';

type DimensionInput = {
  key: string;
  label: string;
  description: string;
  count: number;
  topics: string[];
  kind?: DimensionKind;
  high?: string;
  low?: string;
  academic?: string;
  career?: string;
  strengths?: string[];
  development?: string[];
  activities?: string[];
  questions?: string[];
  indicators?: string[];
  choiceItems?: DimensionDefinition['choiceItems'];
};

export function dimension(input: DimensionInput): DimensionDefinition {
  const high =
    input.high ??
    `A high score suggests that ${input.label.toLowerCase()} is a strong and consistent part of how you describe yourself. This is worth testing in a real task, not only in conversation.`;
  const low =
    input.low ??
    `A low score suggests that ${input.label.toLowerCase()} is not currently a strong preference. That can reflect limited exposure, a different way of learning, or a genuine lack of interest; the cause is worth exploring.`;

  return {
    key: input.key,
    label: input.label,
    kind: input.kind ?? 'interest',
    description: input.description,
    weight: 1,
    count: input.count,
    topics: input.topics,
    choiceItems: input.choiceItems,
    guidance: makeGuidance({
      label: input.label,
      description: input.description,
      high,
      low,
      academic:
        input.academic ??
        `Use the score as a prompt to compare subjects that draw on ${input.label.toLowerCase()} with subjects that do not. The result is not a subject restriction.`,
      career:
        input.career ??
        `Careers that use ${input.label.toLowerCase()} are worth exploring, alongside at least one contrasting option so the decision is compared rather than assumed.`,
      strengths: input.strengths,
      development: input.development,
      activities: input.activities,
      questions: input.questions,
      indicators: input.indicators,
    }),
  };
}
