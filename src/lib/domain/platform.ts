/**
 * Platform-wide result and report vocabulary.
 *
 * Kept free of server-only imports so both Server and Client Components can use
 * the same shapes. Nothing here contains answer keys or tenancy identifiers.
 */

export const PROFILE_KINDS = ['stream', 'branch', 'career'] as const;
export type ProfileKind = (typeof PROFILE_KINDS)[number];

export const REPORT_KINDS = ['student', 'counsellor', 'parent', 'integrated'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export interface ProfileMatch {
  key: string;
  label: string;
  kind: ProfileKind;
  /** 0–100 weighted fit against this student's own dimension scores. */
  fitScore: number;
  /** Presentation band only, never a validated cut-score. */
  band: 1 | 2 | 3;
  summary: string;
  subjects: string[];
  activities: string[];
  pathways: string[];
  contributingDimensions: string[];
  contributingDimensionKeys: string[];
}

export interface NarrativeRecommendation {
  title: string;
  detail: string;
  dimensionKey?: string;
}

export interface ActionPlanBlock {
  window: string;
  items: string[];
}

export interface PlatformNarrative {
  summary: string[];
  interpretation: string[];
  recommendations: NarrativeRecommendation[];
  actionPlan: ActionPlanBlock[];
  discussionQuestions: string[];
  strongestDimensions: {
    key: string;
    label: string;
    normalizedScore: number;
    rank: number;
  }[];
  developmentDimensions: {
    key: string;
    label: string;
    normalizedScore: number;
    rank: number;
  }[];
}

export interface PersonalityLetter {
  key: string;
  letter: string;
  preference: string;
  score: number | null;
  clear: boolean;
  opposite: string;
}

export interface PersonalityCode {
  code: string;
  clarity: 'clear' | 'mixed';
  letters: PersonalityLetter[];
}

export interface ReportBranding {
  institutionName: string;
  address: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  primaryColor: string;
  accentColor: string;
  logoDataUrl: string | null;
  reportCoverTitle: string | null;
  footerText: string | null;
  confidentialityText: string | null;
  counsellorDesignation: string | null;
  authorisedSignatory: string | null;
  signatureDataUrl: string | null;
  templateVersion: number;
}

export interface CounsellorNotesView {
  id: string;
  counsellorId: string;
  counsellorName: string;
  version: number;
  initialObservations: string;
  studentDiscussion: string;
  parentFeedback: string;
  academicBackground: string;
  additionalStrengths: string;
  explorationAreas: string;
  recommendations: string;
  followUpPlan: string;
  conclusion: string;
  updatedAt: string;
}

export interface CounsellorApprovalView {
  id: string;
  counsellorId: string;
  counsellorName: string;
  notesVersion: number;
  status: 'draft' | 'approved' | 'withdrawn';
  designation: string | null;
  approvedAt: string | null;
  signatureText: string | null;
}

export interface ReportMeta {
  id: string;
  kind: ReportKind;
  reference: string;
  status: 'pending' | 'generating' | 'ready' | 'failed';
  generatedAt: string | null;
  error: string | null;
  byteSize: number | null;
}
