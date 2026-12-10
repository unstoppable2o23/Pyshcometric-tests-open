import { dimension } from './shared';
import type { AssessmentDefinition } from './types';

const verbalAptitude = [
  { prompt: 'Choose the best completion: “Despite the delay, the event began because ___”.', options: ['the hall was empty', 'the organisers were prepared', 'it was raining', 'the guests were late'], correct: [1] },
  { prompt: 'What does “a provisional decision” mean?', options: ['A final decision', 'A temporary decision pending confirmation', 'A rejected decision', 'A secret decision'], correct: [1] },
  { prompt: 'Which word is closest in meaning to “diligent”?', options: ['Careless', 'Hardworking', 'Talkative', 'Hesitant'], correct: [1] },
  { prompt: 'Which sentence is clearest?', options: ['The report was written by the team and reviewed by the manager.', 'The report was wrote by the team and reviewed by manager.', 'The report written by team and manager reviewed.', 'The team reviewed the report was written by manager.'], correct: [0] },
  { prompt: '“The evidence is inconclusive” most nearly means:', options: ['It proves the claim', 'It does not settle the question', 'It is false', 'It is confidential'], correct: [1] },
];

const numericalAptitude = [
  { prompt: 'A salary rises from ₹30,000 to ₹34,500. What is the percentage increase?', options: ['10%', '15%', '20%', '25%'], correct: [1] },
  { prompt: 'If 5 machines produce 300 units in 6 hours, how many units will 8 machines produce in 3 hours at the same rate?', options: ['180', '240', '300', '320'], correct: [1] },
  { prompt: 'What is 3/5 of 250?', options: ['100', '125', '150', '175'], correct: [2] },
  { prompt: 'The ratio 3:4 is equivalent to:', options: ['6:10', '9:12', '12:20', '15:25'], correct: [1] },
  { prompt: 'A dataset has values 4, 6, 6, 8, 16. What is the median?', options: ['5', '6', '7', '8'], correct: [1] },
];

const logicalAptitude = [
  { prompt: 'Find the next term: 4, 9, 16, 25, ___', options: ['30', '32', '36', '49'], correct: [2] },
  { prompt: 'All engineers in the team can code. Riya is an engineer in the team. Therefore:', options: ['Riya can code', 'Riya cannot code', 'Only Riya can code', 'Nothing can be concluded'], correct: [0] },
  { prompt: 'Which is the odd one out?', options: ['Square', 'Triangle', 'Circle', 'Rectangle'], correct: [2] },
  { prompt: 'A is taller than B. C is shorter than B. Who is necessarily shortest?', options: ['A', 'B', 'C', 'Cannot be determined'], correct: [2] },
  { prompt: 'If today is Tuesday, what day will it be after 100 days?', options: ['Wednesday', 'Thursday', 'Friday', 'Saturday'], correct: [2] },
];

export const IDEAL_CAREER_ASSESSMENT: AssessmentDefinition = {
  slug: 'ideal-career',
  title: 'Ideal Career Assessment',
  shortTitle: 'Ideal Career',
  summary:
    'Uses six RIASEC-style interest dimensions, aptitude indicators and work values to suggest ten careers, with matching explanations and academic pathways from a 100+ occupation database.',
  category: 'Career Guidance',
  gradeMin: 9,
  gradeMax: 12,
  durationSeconds: 45 * 60,
  instructions:
    'This assessment has 140 questions and a 45-minute limit. Some items have a best answer; most ask about interests and work preferences on a five-point scale. The careers listed are possibilities to research, not predictions or guarantees.',
  dimensions: [
    dimension({ key: 'realistic', label: 'Realistic', description: 'Preference for practical, hands-on and physical activity.', count: 15, topics: ['building and repairing', 'tools and machines', 'outdoor work', 'physical activity', 'practical projects', 'technical equipment', 'working with materials', 'field work'], high: 'A high realistic score suggests a preference for practical, tangible work.', low: 'A low realistic score suggests hands-on physical work is not a preferred mode.' }),
    dimension({ key: 'investigative', label: 'Investigative', description: 'Preference for analysis, research and understanding complex problems.', count: 15, topics: ['research', 'scientific questions', 'data analysis', 'experiments', 'complex problems', 'theory', 'evidence', 'investigation'], high: 'A high investigative score suggests satisfaction from understanding and solving difficult problems.', low: 'A low investigative score suggests analysis and research are not a preferred focus.' }),
    dimension({ key: 'artistic', label: 'Artistic', description: 'Preference for creative expression, originality and aesthetic work.', count: 15, topics: ['design', 'writing', 'music', 'film', 'visual art', 'performance', 'original projects', 'creative expression'], high: 'A high artistic score suggests that originality and expression are important work values.', low: 'A low artistic score suggests creative production is not a central preference.' }),
    dimension({ key: 'social', label: 'Social', description: 'Preference for helping, teaching, caring and working with people.', count: 15, topics: ['teaching', 'counselling', 'community service', 'care work', 'listening', 'health support', 'social impact', 'team development'], high: 'A high social score suggests that working directly with people is meaningful.', low: 'A low social score suggests direct care and teaching are not a preferred focus.' }),
    dimension({ key: 'enterprising', label: 'Enterprising', description: 'Preference for leading, persuading, selling and building ventures.', count: 15, topics: ['leadership', 'negotiation', 'sales', 'new ventures', 'public speaking', 'competition', 'persuasion', 'business growth'], high: 'A high enterprising score suggests energy for influence, leadership and commercial risk.', low: 'A low enterprising score suggests leadership and persuasion are not a central preference.' }),
    dimension({ key: 'conventional', label: 'Conventional', description: 'Preference for order, rules, accuracy and structured procedures.', count: 15, topics: ['organised records', 'clear rules', 'schedules', 'accuracy', 'procedures', 'data entry', 'financial records', 'structured work'], high: 'A high conventional score suggests comfort with structure, accuracy and defined procedures.', low: 'A low conventional score suggests highly procedural work may feel restrictive.' }),
    dimension({
      key: 'aptitude-verbal', label: 'Verbal Aptitude Indicator', description: 'A short reasoning indicator based on language and comprehension items.', kind: 'aptitude', count: 5, topics: ['verbal reasoning'], high: 'A strong verbal indicator suggests accuracy with written reasoning items.', low: 'A weaker verbal indicator may reflect speed or item difficulty; it is not an IQ score.', choiceItems: verbalAptitude,
    }),
    dimension({
      key: 'aptitude-numerical', label: 'Numerical Aptitude Indicator', description: 'A short reasoning indicator based on quantitative items.', kind: 'aptitude', count: 5, topics: ['numerical reasoning'], high: 'A strong numerical indicator suggests accuracy with quantitative reasoning items.', low: 'A weaker numerical indicator may reflect speed or a specific gap, not a fixed limit.', choiceItems: numericalAptitude,
    }),
    dimension({
      key: 'aptitude-logical', label: 'Logical Aptitude Indicator', description: 'A short reasoning indicator based on patterns and inference.', kind: 'aptitude', count: 5, topics: ['logical reasoning'], high: 'A strong logical indicator suggests comfort with inference and patterns.', low: 'A weaker logical indicator may reflect unfamiliar formats rather than ability.', choiceItems: logicalAptitude,
    }),
    dimension({ key: 'leadership', label: 'Leadership Motivation', description: 'Interest in taking responsibility for groups and decisions.', count: 5, topics: ['leading a team', 'taking responsibility', 'coordinating people', 'making decisions', 'representing a group'], high: 'A high leadership motivation suggests willingness to take responsibility for group outcomes.', low: 'A lower score suggests leadership is not a current source of motivation.' }),
    dimension({ key: 'creativity', label: 'Creativity Value', description: 'Importance placed on originality and creative problem solving at work.', count: 5, topics: ['new ideas', 'creative solutions', 'original work', 'experimentation', 'innovation'], high: 'A high creativity value suggests originality matters in the kind of work chosen.', low: 'A lower score suggests originality is not a central work value.' }),
    dimension({ key: 'independence', label: 'Independence', description: 'Preference for autonomy and self-directed work.', count: 5, topics: ['working independently', 'making own decisions', 'flexible work', 'autonomy', 'self-direction'], high: 'A high independence score suggests a preference for autonomy.', low: 'A lower score suggests structured guidance and collaboration may be preferred.' }),
    dimension({ key: 'social-contribution', label: 'Social Contribution', description: 'Importance placed on helping society through work.', count: 5, topics: ['helping society', 'community impact', 'public service', 'social justice', 'improving lives'], high: 'A high social-contribution value suggests work should feel socially useful.', low: 'A lower score suggests social impact is not the main criterion for work.' }),
    dimension({ key: 'financial-priority', label: 'Financial Priority', description: 'Importance placed on income, security and financial reward.', count: 5, topics: ['high income', 'financial security', 'wealth creation', 'rewards', 'financial independence'], high: 'A high financial priority suggests income and security matter strongly in career choice.', low: 'A lower score suggests other rewards may matter more than income.' }),
    dimension({ key: 'work-life', label: 'Work-Life Balance', description: 'Importance placed on predictable hours, health and personal time.', count: 5, topics: ['predictable hours', 'personal time', 'health', 'family time', 'sustainable workload'], high: 'A high work-life value suggests sustainable hours and personal time matter strongly.', low: 'A lower score suggests flexibility about workload and schedule.' }),
    dimension({ key: 'motivation', label: 'Intrinsic Motivation', description: 'Preference for work that is interesting and meaningful in itself.', count: 5, topics: ['interesting work', 'learning continuously', 'meaningful tasks', 'mastery', 'enjoying the work'], high: 'A high intrinsic motivation score suggests interest and learning are central rewards.', low: 'A lower score suggests external rewards and conditions may matter more.' }),
  ],
  profiles: [],
  recommendationLabel: 'careers to research',
  reportSections: ['summary', 'riasec', 'career-matches', 'aptitude', 'values', 'interpretations', 'action-plan'],
  methodology:
    'RIASEC-style interest dimensions are scored and normalised; the three strongest form a descriptive Holland code. Career matching is a rule-based weighted comparison against the structured occupation database. Aptitude items are scored as correct/incorrect and are reported separately from interests. Work values are not merged into the career match.',
  limitations:
    'This is not a validated or licensed RIASEC inventory. The career list is a research starter. It does not predict earnings, admission or success, and it should be considered with academic performance, opportunity and human counselling.',
};
