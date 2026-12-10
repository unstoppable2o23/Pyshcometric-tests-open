import type { DimensionKind, QuestionType } from '@/lib/domain/types';

export type SeedOption = {
  label: string;
  value?: number | null;
  isCorrect?: boolean;
};

export type SeedQuestion = {
  key: string;
  dimension: string;
  type: QuestionType;
  prompt: string;
  helpText: string | null;
  reverseScored: boolean;
  options: SeedOption[];
};

export type DimensionDefinition = {
  key: string;
  label: string;
  kind: DimensionKind;
  description: string;
  weight: number;
  /** Total items for this dimension, including any authored choice items. */
  count: number;
  /** Contexts used by the deterministic Likert item composer. */
  topics: string[];
  /** Authored objective items, placed before the Likert items. */
  choiceItems?: {
    prompt: string;
    options: string[];
    correct: number[];
  }[];
  /** A short, dimension-specific interpretation frame. */
  guidance: DimensionGuidance;
};

export type DimensionGuidance = {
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
};

export type MatchProfileDefinition = {
  key: string;
  label: string;
  kind: 'stream' | 'branch' | 'career';
  summary: string;
  dimensionWeights: Record<string, number>;
  subjects: string[];
  activities: string[];
  pathways: string[];
};

export type AssessmentDefinition = {
  slug: string;
  title: string;
  shortTitle: string;
  summary: string;
  category: string;
  gradeMin: number;
  gradeMax: number;
  durationSeconds: number;
  instructions: string;
  dimensions: DimensionDefinition[];
  profiles: MatchProfileDefinition[];
  /** Which dimension family drives the headline recommendation, when relevant. */
  recommendationLabel: string;
  reportSections: string[];
  methodology: string;
  limitations: string;
};

export type CareerRecord = {
  key: string;
  title: string;
  riasecCode: string;
  cluster: string;
  summary: string;
  courses: string[];
  skills: string[];
  pathways: string[];
  workEnvironment: string;
};
