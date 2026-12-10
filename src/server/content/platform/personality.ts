import { dimension } from './shared';
import type { AssessmentDefinition } from './types';

/**
 * A 64-item, MBTI-inspired preference questionnaire.
 *
 * This is deliberately not presented as the official MBTI instrument. Each of
 * the four dimensions is scored independently and normalised within the
 * student's own paper, so a low score describes the opposite preference rather
 * than a deficit. No type is forced when a dimension sits near the midpoint;
 * the report calls that dimension "unclear" instead of inventing a letter.
 */
export const PERSONALITY_ASSESSMENT: AssessmentDefinition = {
  slug: 'personality-type',
  title: 'Personality Type Explorer',
  shortTitle: 'Personality Type',
  summary:
    'Explores four everyday preference dimensions — where energy comes from, how information is taken in, how decisions are made and how work is organised — and describes a tentative four-letter preference code.',
  category: 'Personality Exploration',
  gradeMin: 8,
  gradeMax: 12,
  durationSeconds: 20 * 60,
  instructions:
    'Answer 64 statements on a five-point scale. There are no right or wrong answers and no better or worse preferences. The result is exploratory: it is inspired by the MBTI framework but is not the official MBTI instrument and does not assign a fixed type.',
  dimensions: [
    dimension({
      key: 'extraversion',
      label: 'Extraversion Preference',
      description:
        'Preference for external stimulation, interaction and thinking out loud. A low score describes an introversion preference, not shyness or a weakness.',
      count: 16,
      topics: [
        'talking through ideas with a group',
        'meeting new classmates',
        'speaking in a full classroom',
        'team activities and group work',
        'starting conversations with strangers',
        'busy social events',
        'working in a lively room',
        'presenting to an audience',
        'joining a new club alone',
        'thinking out loud before deciding',
        'collaborating on a shared task',
        'spending a break with many people',
        'networking with visitors',
        'leading a group discussion',
        'answering quickly in class',
        'being around constant activity',
      ],
      high: 'A high score indicates an extraversion preference: energy and clarity often come from interaction, activity and thinking aloud.',
      low: 'A low score indicates an introversion preference: energy is often restored by quieter reflection, smaller groups and thinking before speaking. This is a preference, not a lack of confidence.',
      academic:
        'Group discussion, oral assessment and collaborative projects may feel energising or draining depending on this preference. Neither route is academically superior; the useful move is to build a study routine that protects the conditions you actually need.',
      career:
        'Look at how much of a role involves live interaction, presentations and open-plan teamwork. A role can be excellent and still be a poor fit for your preferred level of stimulation.',
      strengths: [
        'Awareness of the social conditions in which you do your best work',
        'A basis for choosing study groups and work environments deliberately',
        'Language for explaining your needs without framing them as a flaw',
      ],
      development: [
        'Practise the opposite mode in small, low-stakes situations',
        'Notice which parts of a busy day leave you energised and which drain you',
        'Ask for preparation time before an oral task rather than avoiding it',
      ],
      activities: [
        'Alternate one group study session with one solo session and compare the output',
        'Present a two-minute idea to a small group and note what felt difficult',
        'Keep a one-week note of when your energy was highest',
      ],
      questions: [
        'After a busy day with people, do you feel energised or depleted?',
        'Do you prefer to think before speaking, or speak to find out what you think?',
        'Which school tasks let you work in your preferred social setting?',
      ],
      indicators: [
        'Chooses group or solo work when the choice is free',
        'Speaks early or late in a discussion',
        'Recovers energy through people or through quiet',
        'Prepares before oral participation or improvises',
      ],
    }),
    dimension({
      key: 'sensing',
      label: 'Sensing Preference',
      description:
        'Preference for concrete information, detail, examples and proven methods. A low score describes an intuition preference for patterns, possibilities and the big picture.',
      count: 16,
      topics: [
        'step-by-step instructions',
        'concrete examples before theory',
        'accurate details and facts',
        'proven methods that already work',
        'hands-on demonstrations',
        'clear routines and checklists',
        'careful observation',
        'practical evidence',
        'specific dates and figures',
        'following a model answer',
        'real case studies',
        'noticing small inconsistencies',
        'building from known facts',
        'repeatable procedures',
        'close reading of a text',
        'testing an idea in practice',
      ],
      high: 'A high score indicates a sensing preference: comfort with concrete detail, practical evidence and clear sequences.',
      low: 'A low score indicates an intuition preference: attraction to patterns, possibilities, connections and the big picture. Detail can still be learned; it is simply not the first entry point.',
      academic:
        'Sensing preferences often suit structured syllabi and accuracy-heavy subjects; intuition preferences often suit open-ended analysis and theory. Most subjects need both, so the useful skill is deliberately switching modes.',
      career:
        'Consider whether a role rewards precision and established procedure or imagination and ambiguity. Both are valuable, and most real jobs blend them.',
      strengths: [
        'Attention to evidence and practical constraints',
        'A realistic sense of what can be implemented',
        'Reliable execution of a defined process',
      ],
      development: [
        'Use a checklist for detail-heavy work instead of relying on memory',
        'Deliberately look for the pattern behind a set of examples',
        'Explain the big picture of a topic in three sentences before revising details',
      ],
      activities: [
        'Summarise one chapter as five facts and one underlying idea',
        'Build something from instructions, then modify one step and observe the effect',
        'Compare a model answer with your own and list the missing details',
      ],
      questions: [
        'Do you trust a clear example more than an abstract explanation?',
        'When reading, do you notice specific facts or the overall argument first?',
        'Which subjects reward precision, and which reward imagination?',
      ],
      indicators: [
        'Asks for an example when given a theory',
        'Notices factual errors quickly',
        'Prefers a worked method to an open brief',
        'Connects ideas across topics without being prompted',
      ],
    }),
    dimension({
      key: 'thinking',
      label: 'Thinking Preference',
      description:
        'Preference for logic, objective criteria and consistent standards in decisions. A low score describes a feeling preference for values, impact on people and harmony.',
      count: 16,
      topics: [
        'logical arguments',
        'objective criteria for a decision',
        'fair and consistent rules',
        'technical analysis',
        'debating an idea on its merits',
        'cause and effect',
        'critical feedback',
        'separating fact from opinion',
        'cost and benefit comparisons',
        'finding the flaw in an argument',
        'consistent grading standards',
        'evidence over personal loyalty',
        'structured problem solving',
        'principled disagreement',
        'measuring outcomes',
        'deciding with a clear rationale',
      ],
      high: 'A high score indicates a thinking preference: decisions are often made through analysis, consistency and objective criteria.',
      low: 'A low score indicates a feeling preference: decisions often weigh values, relationships and the impact on people. This is a different basis for judgement, not a weaker one.',
      academic:
        'Thinking preferences often show up in argument-led subjects and technical analysis; feeling preferences often show up in interpretation, ethics and collaborative work. Exams usually reward both clear logic and awareness of context.',
      career:
        'Look at whether a role asks you to optimise for consistency and evidence or for people and values. The strongest professionals can do both, but the day-to-day emphasis differs.',
      strengths: [
        'Willingness to examine an argument rather than accept it',
        'Consistency under pressure',
        'Ability to give and receive direct feedback',
      ],
      development: [
        'Ask who is affected before finalising a decision',
        'Practise stating the strongest version of an opposing view',
        'Separate the person from the position in a disagreement',
      ],
      activities: [
        'Take two sides of a school debate and argue each in writing',
        'Review a decision you made and list the criteria you actually used',
        'Give a classmate feedback that is specific and kind',
      ],
      questions: [
        'When a friend is upset, do you first offer solutions or listen?',
        'Do you find it easy to disagree with someone you like?',
        'Which matters more in a group decision: consistency or harmony?',
      ],
      indicators: [
        'Leads with analysis or with the human impact',
        'Changes a view when evidence changes',
        'Notices inconsistency in an argument',
        'Protects relationships during disagreement',
      ],
    }),
    dimension({
      key: 'judging',
      label: 'Judging Preference',
      description:
        'Preference for planning, structure, deadlines and closure. A low score describes a perceiving preference for flexibility, adaptation and keeping options open.',
      count: 16,
      topics: [
        'a clear plan before starting',
        'deadlines set well in advance',
        'organised schedules',
        'finishing one task before the next',
        'checklists and to-do lists',
        'structured project timelines',
        'a tidy workspace',
        'deciding early',
        'predictable routines',
        'planning a trip in detail',
        'meeting a deadline without rushing',
        'breaking a project into stages',
        'closed decisions',
        'a fixed revision timetable',
        'order and predictability',
        'preparing ahead of time',
      ],
      high: 'A high score indicates a judging preference: plans, structure, closure and timely completion are comfortable and motivating.',
      low: 'A low score indicates a perceiving preference: flexibility, spontaneity, adaptation and keeping options open are comfortable. This is not disorganisation; it is a different relationship with structure.',
      academic:
        'Judging preferences often make long projects easier to finish on time; perceiving preferences often make last-minute adaptation and exploration easier. The risk for one is rigidity and for the other is unfinished work — both are manageable with a chosen system.',
      career:
        'Consider how much autonomy, structure and deadline pressure a role contains. A highly fluid role can be exciting or exhausting depending on this preference.',
      strengths: [
        'Ability to commit and finish',
        'A realistic sense of time and sequence',
        'Comfort with planning under uncertainty',
      ],
      development: [
        'Build in one deliberate buffer for an unexpected change',
        'Try a short project without a detailed plan and review the result',
        'Keep a simple weekly review rather than relying on memory',
      ],
      activities: [
        'Plan a two-week revision schedule and mark how closely you follow it',
        'Take one task and deliberately leave the method open until you begin',
        'Review a finished project and identify where planning helped or hurt',
      ],
      questions: [
        'Does an open-ended deadline feel liberating or stressful?',
        'Do you prefer to decide early or keep options open?',
        'What happens to your work when the plan changes suddenly?',
      ],
      indicators: [
        'Starts early or close to the deadline',
        'Keeps a visible plan or works from memory',
        'Finds closure satisfying or restrictive',
        'Adapts easily or prefers the original plan',
      ],
    }),
  ],
  profiles: [],
  recommendationLabel: 'study and work preferences to consider',
  reportSections: ['summary', 'preference-profile', 'type-code', 'interpretations', 'action-plan'],
  methodology:
    'Each of 64 statements is scored on a five-point scale, reverse items are flipped, and each of the four dimensions is normalised to 0–100 within the student’s own responses. A tentative letter code is shown only when a dimension is clearly separated from the midpoint; otherwise it is reported as unclear. No population norms or percentiles are used.',
  limitations:
    'This questionnaire is MBTI-inspired but is not the official MBTI instrument, is not licensed by the Myers & Briggs Foundation, and has not been validated against a norm group. Preference labels are descriptive aids, not diagnoses, abilities or fixed predictions. Treat the result as a hypothesis to discuss.',
};
