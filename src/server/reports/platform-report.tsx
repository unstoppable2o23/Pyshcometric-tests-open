/**
 * Generic PDF report for every assessment and every audience.
 *
 * The component is a pure function of the stored result payload, institutional
 * branding, and (for counsellor/integrated copies) the latest human-authored
 * notes and approval. It has no access to the database and no sample data path,
 * so a report can be re-rendered years later from the same stored scores.
 */
import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from '@react-pdf/renderer';
import type { DimensionScore } from '@/lib/domain/types';
import type {
  CounsellorApprovalView,
  CounsellorNotesView,
  PersonalityCode,
  PlatformNarrative,
  ProfileMatch,
  ReportBranding,
  ReportKind,
} from '@/lib/domain/platform';
import { registerReportFonts } from './fonts';

const FALLBACK = {
  navy: '#172554',
  teal: '#0F766E',
  ink: '#1E293B',
  muted: '#64748B',
  line: '#E2E8F0',
  soft: '#F8FAFC',
  lavender: '#F1EEFF',
  white: '#FFFFFF',
  amber: '#B45309',
  amberSoft: '#FEF3C7',
};

const MARGIN = 42;

export interface PlatformReportData {
  kind: ReportKind;
  studentName: string;
  grade: number | null;
  schoolName: string | null;
  assessmentTitle: string;
  assessmentShortTitle: string;
  assessmentVersion: number;
  reference: string;
  completedAt: Date;
  generatedAt: Date;
  answeredQuestions: number;
  totalQuestions: number;
  durationMinutes: number;
  dimensions: DimensionScore[];
  matches: ProfileMatch[];
  narrative: PlatformNarrative;
  personalityCode?: PersonalityCode;
  branding: ReportBranding;
  methodology: string;
  limitations: string;
  disclaimer: string;
  notes?: CounsellorNotesView | null;
  approval?: CounsellorApprovalView | null;
}

const AUDIENCE_LABEL: Record<ReportKind, string> = {
  student: 'Student Report',
  counsellor: 'Counsellor Report',
  parent: 'Parent Summary',
  integrated: 'Integrated Guidance Report',
};

const AUDIENCE_BLURB: Record<ReportKind, string> = {
  student:
    'A structured picture of how you answered, what stands out, and what to explore next. Read it as a starting point for a conversation.',
  counsellor:
    'A full score profile, match evidence and the human-authored observations and sign-off recorded for this attempt.',
  parent:
    'A plain-language summary of the assessment, the directions worth exploring, and how to support the next conversation at home.',
  integrated:
    'The student profile and the counsellor observations in one document, for a shared discussion and a recorded action plan.',
};

const KIND_LABEL: Record<string, string> = {
  aptitude: 'Reasoning / aptitude indicator',
  interest: 'Interest or preference',
};

const styles = StyleSheet.create({
  page: {
    padding: MARGIN,
    fontSize: 9.5,
    color: FALLBACK.ink,
    lineHeight: 1.45,
    fontFamily: 'Helvetica',
  },
  h1: { fontSize: 22, marginBottom: 5 },
  h2: { fontSize: 13, marginBottom: 7 },
  h3: { fontSize: 10, marginBottom: 3 },
  body: { marginBottom: 7 },
  small: { fontSize: 8, color: FALLBACK.muted, lineHeight: 1.35 },
  tiny: { fontSize: 7, color: FALLBACK.muted, lineHeight: 1.3 },
  coverBand: { height: 9, marginHorizontal: -MARGIN, marginTop: -MARGIN },
  coverBody: { marginTop: 30 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 16 },
  metaCell: { width: '50%', paddingRight: 12, marginBottom: 11 },
  metaLabel: { fontSize: 7, color: FALLBACK.muted, textTransform: 'uppercase', marginBottom: 2 },
  metaValue: { fontSize: 10, color: FALLBACK.ink },
  card: {
    borderWidth: 1,
    borderColor: FALLBACK.line,
    borderRadius: 4,
    padding: 10,
    marginBottom: 9,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  scoreRow: { marginBottom: 7 },
  scoreTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
  track: { height: 5, backgroundColor: '#E2E8F0', borderRadius: 3 },
  fill: { height: 5, borderRadius: 3 },
  bullet: { flexDirection: 'row', marginBottom: 4 },
  bulletMark: { width: 12 },
  bulletText: { flex: 1 },
  callout: {
    borderLeftWidth: 3,
    padding: 9,
    marginVertical: 8,
    borderRadius: 3,
  },
  twoCol: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },
  footer: {
    position: 'absolute',
    bottom: 22,
    left: MARGIN,
    right: MARGIN,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7,
    color: FALLBACK.muted,
    borderTopWidth: 1,
    borderTopColor: FALLBACK.line,
    paddingTop: 4,
  },
  signature: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: FALLBACK.muted,
    width: 210,
    paddingTop: 4,
  },
  noteBox: {
    borderWidth: 1,
    borderColor: FALLBACK.line,
    borderRadius: 3,
    padding: 8,
    marginBottom: 7,
    minHeight: 38,
  },
});

function pct(value: number): string {
  return `${Math.round(value)}%`;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function brandColors(branding: ReportBranding) {
  return {
    primary: branding.primaryColor || FALLBACK.navy,
    accent: branding.accentColor || FALLBACK.teal,
  };
}

function Footer({ branding, kind }: { branding: ReportBranding; kind: ReportKind }) {
  return (
    <View style={styles.footer} fixed>
      <Text>
        {branding.institutionName} · {AUDIENCE_LABEL[kind]} · Confidential
      </Text>
      <Text
        render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
      />
    </View>
  );
}

function SectionTitle({
  children,
  color,
}: {
  children: string;
  color: string;
}) {
  return (
    <Text style={[styles.h2, { color }]} minPresenceAhead={26}>
      {children}
    </Text>
  );
}

function Bullets({ items, color }: { items: string[]; color: string }) {
  return (
    <View>
      {items.map((item, index) => (
        <View key={`${index}-${item}`} style={styles.bullet} wrap={false}>
          <Text style={[styles.bulletMark, { color }]}>•</Text>
          <Text style={styles.bulletText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

function ScoreBars({
  dimensions,
  accent,
  primary,
}: {
  dimensions: DimensionScore[];
  accent: string;
  primary: string;
}) {
  return (
    <View>
      {dimensions.map((dimension) => (
        <View key={dimension.key} style={styles.scoreRow} wrap={false}>
          <View style={styles.scoreTop}>
            <Text>
              {dimension.label}
              <Text style={styles.tiny}> · {KIND_LABEL[dimension.kind] ?? dimension.kind}</Text>
            </Text>
            <Text>
              {Math.round(dimension.normalizedScore)}/100
              <Text style={styles.tiny}>
                {' '}· {dimension.itemsAnswered}/{dimension.itemsTotal} answered
              </Text>
            </Text>
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.max(1, Math.min(100, dimension.normalizedScore))}%`,
                  backgroundColor: dimension.kind === 'aptitude' ? primary : accent,
                },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

function MatchCard({
  match,
  rank,
  accent,
}: {
  match: ProfileMatch;
  rank: number;
  accent: string;
}) {
  return (
    <View style={styles.card} wrap={false}>
      <View style={styles.cardTop}>
        <Text style={styles.h3}>
          {rank}. {match.label}
        </Text>
        <Text style={{ color: accent }}>{pct(match.fitScore)} fit</Text>
      </View>
      <Text style={[styles.small, { marginBottom: 4 }]}>{match.summary}</Text>
      {match.subjects.length > 0 ? (
        <Text style={styles.small}>
          <Text style={{ color: accent }}>Pathways: </Text>
          {match.subjects.slice(0, 6).join(', ')}
        </Text>
      ) : null}
      {match.activities[0] ? (
        <Text style={[styles.small, { marginTop: 3 }]}>
          <Text style={{ color: accent }}>Try: </Text>
          {match.activities[0]}
        </Text>
      ) : null}
      {match.contributingDimensions.length > 0 ? (
        <Text style={[styles.tiny, { marginTop: 4 }]}>
          Driven by {match.contributingDimensions.slice(0, 3).join(' · ')}
        </Text>
      ) : null}
    </View>
  );
}

function Observation({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <View style={styles.noteBox} wrap={false}>
      <Text style={[styles.tiny, { color: accent, textTransform: 'uppercase', marginBottom: 2 }]}>
        {label}
      </Text>
      <Text style={styles.small}>{value.trim() || 'Not recorded for this attempt.'}</Text>
    </View>
  );
}

export function PlatformReport({ data }: { data: PlatformReportData }) {
  registerReportFonts();
  const colors = brandColors(data.branding);
  const logo =
    data.branding.logoDataUrl && data.branding.logoDataUrl.startsWith('data:image')
      ? data.branding.logoDataUrl
      : null;
  const signature =
    data.branding.signatureDataUrl && data.branding.signatureDataUrl.startsWith('data:image')
      ? data.branding.signatureDataUrl
      : null;

  const topMatches = data.matches.slice(0, data.kind === 'parent' ? 3 : 10);
  const isParent = data.kind === 'parent';
  const isCounsellor = data.kind === 'counsellor' || data.kind === 'integrated';

  return (
    <Document
      title={`${data.assessmentTitle} · ${AUDIENCE_LABEL[data.kind]} · ${data.studentName}`}
      author={data.branding.institutionName}
      subject={`${data.assessmentTitle} — ${AUDIENCE_LABEL[data.kind]}`}
      creator="Psychometric Guidance Platform"
      producer="Psychometric Guidance Platform"
    >
      {/* ---------------------------------------------------------------- */}
      {/* Cover                                                            */}
      {/* ---------------------------------------------------------------- */}
      <Page size="A4" style={styles.page}>
        <View style={[styles.coverBand, { backgroundColor: colors.primary }]} />
        <View style={styles.coverBody}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.tiny, { textTransform: 'uppercase', letterSpacing: 1, color: colors.accent }]}>
                {data.branding.institutionName}
              </Text>
              <Text style={[styles.h1, { color: colors.primary, marginTop: 8 }]}>
                {data.branding.reportCoverTitle ?? data.assessmentTitle}
              </Text>
              <Text style={[styles.body, { fontSize: 12, color: colors.accent }]}>
                {AUDIENCE_LABEL[data.kind]}
              </Text>
            </View>
            {logo ? <Image src={logo} style={{ width: 62, height: 62, objectFit: 'contain' }} /> : null}
          </View>

          <Text style={[styles.body, { marginTop: 10, color: FALLBACK.muted, maxWidth: 420 }]}>
            {AUDIENCE_BLURB[data.kind]}
          </Text>

          <View style={[styles.callout, { backgroundColor: FALLBACK.lavender, borderLeftColor: colors.accent }]}>
            <Text style={{ fontSize: 11, marginBottom: 2 }}>{data.studentName}</Text>
            <Text style={styles.small}>
              {data.grade ? `Grade ${data.grade}` : 'Grade not recorded'} · {data.assessmentTitle} · Version{' '}
              {data.assessmentVersion}
            </Text>
          </View>

          <View style={styles.metaGrid}>
            {[
              ['Reference', data.reference],
              ['Assessment', data.assessmentTitle],
              ['Completed', formatDate(data.completedAt)],
              ['Generated', formatDate(data.generatedAt)],
              ['Coverage', `${data.answeredQuestions} of ${data.totalQuestions} items`],
              ['Time taken', `${data.durationMinutes} minutes`],
            ].map(([label, value]) => (
              <View key={label} style={styles.metaCell}>
                <Text style={styles.metaLabel}>{label}</Text>
                <Text style={styles.metaValue}>{value}</Text>
              </View>
            ))}
          </View>

          <View style={[styles.callout, { backgroundColor: FALLBACK.amberSoft, borderLeftColor: FALLBACK.amber, marginTop: 18 }]}>
            <Text style={[styles.small, { color: FALLBACK.amber }]}>
              {data.branding.confidentialityText ??
                'Confidential. Intended for the student, their guardians and the school counselling team.'}
            </Text>
          </View>

          <Text style={[styles.tiny, { marginTop: 22 }]}>
            {data.branding.footerText ?? data.branding.institutionName}
            {data.branding.address ? ` · ${data.branding.address}` : ''}
          </Text>
          {data.branding.contactEmail || data.branding.contactPhone ? (
            <Text style={styles.tiny}>
              {[data.branding.contactEmail, data.branding.contactPhone, data.branding.website]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          ) : null}
        </View>
        <Footer branding={data.branding} kind={data.kind} />
      </Page>

      {/* ---------------------------------------------------------------- */}
      {/* Overview                                                         */}
      {/* ---------------------------------------------------------------- */}
      <Page size="A4" style={styles.page}>
        <SectionTitle color={colors.primary}>Overview</SectionTitle>
        {data.narrative.summary.map((paragraph, index) => (
          <Text key={index} style={styles.body}>
            {paragraph}
          </Text>
        ))}

        {data.personalityCode ? (
          <View style={[styles.callout, { backgroundColor: FALLBACK.lavender, borderLeftColor: colors.accent }]}>
            <Text style={[styles.h3, { color: colors.primary }]}>
              Tentative preference code: {data.personalityCode.code}
            </Text>
            <Text style={styles.small}>
              {data.personalityCode.letters
                .map((letter) =>
                  letter.clear
                    ? `${letter.preference} (${letter.letter})`
                    : `unclear on ${letter.key}`,
                )
                .join(' · ')}
            </Text>
            <Text style={[styles.tiny, { marginTop: 3 }]}>
              Exploratory and MBTI-inspired only. This is not the official MBTI instrument and does not assign a
              fixed type.
            </Text>
          </View>
        ) : null}

        <SectionTitle color={colors.primary}>
          {isParent ? 'Directions worth exploring' : 'Strongest directions'}
        </SectionTitle>
        {topMatches.map((match, index) => (
          <MatchCard key={match.key} match={match} rank={index + 1} accent={colors.accent} />
        ))}

        <SectionTitle color={colors.primary}>What stands out in the profile</SectionTitle>
        <Bullets
          items={data.narrative.strongestDimensions.map(
            (dimension) => `${dimension.label}: ${Math.round(dimension.normalizedScore)}/100 (rank ${dimension.rank})`,
          )}
          color={colors.accent}
        />
        <Footer branding={data.branding} kind={data.kind} />
      </Page>

      {/* ---------------------------------------------------------------- */}
      {/* Scores (not in the parent summary)                               */}
      {/* ---------------------------------------------------------------- */}
      {!isParent ? (
        <Page size="A4" style={styles.page}>
          <SectionTitle color={colors.primary}>Complete score profile</SectionTitle>
          <Text style={[styles.body, styles.small]}>
            Every dimension is normalised to 0–100 against this student&rsquo;s own item pool. There are no
            population norms or percentiles behind these numbers. A blank item earns zero credit rather than
            being dropped, so the answered count is part of the interpretation.
          </Text>
          <ScoreBars dimensions={data.dimensions} accent={colors.accent} primary={colors.primary} />

          <SectionTitle color={colors.primary}>Development areas</SectionTitle>
          {data.narrative.developmentDimensions.map((dimension) => (
            <Text key={dimension.key} style={styles.body}>
              {dimension.label} — {Math.round(dimension.normalizedScore)}/100. This is the lowest part of the
              current profile, not a fixed limit. {data.narrative.interpretation.find((paragraph) =>
                paragraph.startsWith(`${dimension.label} —`),
              ) ?? ''}
            </Text>
          ))}
          <Footer branding={data.branding} kind={data.kind} />
        </Page>
      ) : null}

      {/* ---------------------------------------------------------------- */}
      {/* Interpretation                                                   */}
      {/* ---------------------------------------------------------------- */}
      <Page size="A4" style={styles.page}>
        <SectionTitle color={colors.primary}>What the result means</SectionTitle>
        {data.narrative.interpretation.map((paragraph, index) => (
          <Text key={index} style={styles.body}>
            {paragraph}
          </Text>
        ))}

        <SectionTitle color={colors.primary}>How this was calculated</SectionTitle>
        <Text style={styles.body}>{data.methodology}</Text>

        <View style={[styles.callout, { backgroundColor: FALLBACK.amberSoft, borderLeftColor: FALLBACK.amber }]}>
          <Text style={[styles.small, { color: FALLBACK.amber }]}>{data.limitations}</Text>
        </View>
        <Footer branding={data.branding} kind={data.kind} />
      </Page>

      {/* ---------------------------------------------------------------- */}
      {/* Recommendations and action plan                                  */}
      {/* ---------------------------------------------------------------- */}
      <Page size="A4" style={styles.page}>
        <SectionTitle color={colors.primary}>
          {isParent ? 'How to support the next step' : 'Recommendations'}
        </SectionTitle>
        {data.narrative.recommendations.map((recommendation, index) => (
          <View key={`${index}-${recommendation.title}`} style={styles.card} wrap={false}>
            <Text style={[styles.h3, { color: colors.accent }]}>{recommendation.title}</Text>
            <Text style={styles.small}>{recommendation.detail}</Text>
          </View>
        ))}

        <SectionTitle color={colors.primary}>Action plan</SectionTitle>
        {data.narrative.actionPlan.map((block) => (
          <View key={block.window} style={{ marginBottom: 8 }} wrap={false}>
            <Text style={[styles.h3, { color: colors.primary }]}>{block.window}</Text>
            <Bullets items={block.items} color={colors.accent} />
          </View>
        ))}

        <SectionTitle color={colors.primary}>Questions to discuss</SectionTitle>
        <Bullets items={data.narrative.discussionQuestions} color={colors.accent} />
        <Footer branding={data.branding} kind={data.kind} />
      </Page>

      {/* ---------------------------------------------------------------- */}
      {/* Counsellor observations and sign-off                             */}
      {/* ---------------------------------------------------------------- */}
      {isCounsellor ? (
        <Page size="A4" style={styles.page}>
          <SectionTitle color={colors.primary}>Counsellor observations</SectionTitle>
          <Text style={[styles.small, { marginBottom: 8 }]}>
            These notes are written by the counsellor. They are not generated by the scoring engine, and they
            are versioned so an earlier report can be reproduced exactly.
          </Text>

          {data.notes ? (
            <>
              <Text style={[styles.tiny, { marginBottom: 6 }]}>
                Notes version {data.notes.version} · last updated {formatDate(new Date(data.notes.updatedAt))} ·{' '}
                {data.notes.counsellorName}
              </Text>
              <View style={styles.twoCol}>
                <View style={styles.col}>
                  <Observation label="Initial observations" value={data.notes.initialObservations} accent={colors.accent} />
                  <Observation label="Student discussion" value={data.notes.studentDiscussion} accent={colors.accent} />
                  <Observation label="Academic background" value={data.notes.academicBackground} accent={colors.accent} />
                  <Observation label="Additional strengths" value={data.notes.additionalStrengths} accent={colors.accent} />
                </View>
                <View style={styles.col}>
                  <Observation label="Exploration areas" value={data.notes.explorationAreas} accent={colors.accent} />
                  <Observation label="Recommendations" value={data.notes.recommendations} accent={colors.accent} />
                  <Observation label="Follow-up plan" value={data.notes.followUpPlan} accent={colors.accent} />
                  <Observation label="Parent feedback" value={data.notes.parentFeedback} accent={colors.accent} />
                </View>
              </View>
              <View style={[styles.callout, { backgroundColor: FALLBACK.lavender, borderLeftColor: colors.accent }]}>
                <Text style={[styles.h3, { color: colors.primary }]}>Conclusion</Text>
                <Text style={styles.small}>{data.notes.conclusion || 'No conclusion recorded yet.'}</Text>
              </View>
            </>
          ) : (
            <View style={[styles.callout, { backgroundColor: FALLBACK.soft, borderLeftColor: FALLBACK.muted }]}>
              <Text style={styles.body}>No counsellor observations have been recorded for this attempt.</Text>
              <Text style={styles.small}>
                This copy is intentionally blank. The counsellor should add observations in the dashboard and
                regenerate the report before it is shared.
              </Text>
            </View>
          )}

          <SectionTitle color={colors.primary}>Approval and sign-off</SectionTitle>
          {data.approval && data.approval.status === 'approved' ? (
            <View>
              <Text style={styles.body}>
                Approved by {data.approval.counsellorName}
                {data.approval.designation ? `, ${data.approval.designation}` : ''}
                {data.approval.approvedAt ? ` on ${formatDate(new Date(data.approval.approvedAt))}` : ''}.
              </Text>
              <Text style={styles.small}>
                Notes version {data.approval.notesVersion}. Signature: {data.approval.signatureText ?? 'recorded electronically'}.
              </Text>
              {signature ? <Image src={signature} style={{ width: 130, height: 40, objectFit: 'contain', marginTop: 8 }} /> : null}
              <View style={styles.signature}>
                <Text style={styles.small}>{data.approval.counsellorName}</Text>
                <Text style={styles.tiny}>{data.approval.designation ?? data.branding.counsellorDesignation ?? 'Counsellor'}</Text>
              </View>
            </View>
          ) : (
            <View style={[styles.callout, { backgroundColor: FALLBACK.amberSoft, borderLeftColor: FALLBACK.amber }]}>
              <Text style={styles.small}>
                Not yet approved. This counsellor report is a working document and must be reviewed and signed
                off in the dashboard before it is treated as final.
              </Text>
            </View>
          )}
          <Footer branding={data.branding} kind={data.kind} />
        </Page>
      ) : null}

      {/* ---------------------------------------------------------------- */}
      {/* Disclaimer                                                       */}
      {/* ---------------------------------------------------------------- */}
      <Page size="A4" style={styles.page}>
        <SectionTitle color={colors.primary}>Before acting on this report</SectionTitle>
        <Text style={styles.body}>{data.disclaimer}</Text>
        <Text style={[styles.body, { marginTop: 8 }]}>{data.limitations}</Text>
        <View style={[styles.callout, { backgroundColor: FALLBACK.soft, borderLeftColor: colors.accent }]}>
          <Text style={styles.small}>
            If anything in this report worries you, speak to the school counsellor or a qualified professional.
            This document is educational guidance, not a clinical record.
          </Text>
        </View>
        <View style={{ marginTop: 18 }}>
          <Text style={styles.small}>
            Report reference: {data.reference} · Template version {data.branding.templateVersion} · Generated{' '}
            {formatDate(data.generatedAt)}
          </Text>
          <Text style={[styles.tiny, { marginTop: 4 }]}>
            This file is reproducible from the stored assessment version, scoring rule, responses and notes.
          </Text>
        </View>
        <Footer branding={data.branding} kind={data.kind} />
      </Page>
    </Document>
  );
}

export { AUDIENCE_LABEL, AUDIENCE_BLURB };
