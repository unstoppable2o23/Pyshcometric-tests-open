import { dimension } from './shared';
import type { AssessmentDefinition } from './types';

export const LEARNING_ASSESSMENT: AssessmentDefinition = {
  slug: 'learning-style',
  title: 'Learning Style Assessment',
  shortTitle: 'Learning Style',
  summary:
    'Explores how a student currently prefers to take in and practise information, without permanently labelling them with one learning style.',
  category: 'Learning Guidance',
  gradeMin: 8,
  gradeMax: 12,
  durationSeconds: 20 * 60,
  instructions:
    'Answer 70 statements on a five-point scale. People use several learning modes, and preferences change with the subject and task. Do not treat the result as a fixed label.',
  dimensions: [
    dimension({ key: 'visual', label: 'Visual Preference', description: 'Preference for diagrams, demonstrations, colour, maps and visual organisation.', count: 10, topics: ['diagrams', 'mind maps', 'video demonstrations', 'colour-coded notes', 'charts and graphs', 'visual examples', 'sketches', 'infographics', 'timelines', 'visual summaries'], high: 'A high visual preference suggests that diagrams and demonstrations currently help information stick.', low: 'A lower visual preference suggests other modes may be more useful at present.' }),
    dimension({ key: 'auditory', label: 'Auditory Preference', description: 'Preference for listening, discussion, explanation and spoken rehearsal.', count: 10, topics: ['explanations', 'podcasts', 'group discussion', 'reading aloud', 'verbal instructions', 'debate', 'music', 'oral revision', 'lectures', 'spoken feedback'], high: 'A high auditory preference suggests that hearing and discussing ideas supports learning.', low: 'A lower auditory preference suggests listening alone may not be the most efficient route.' }),
    dimension({ key: 'read-write', label: 'Reading and Writing Preference', description: 'Preference for text, note-making, summaries and written explanation.', count: 10, topics: ['textbooks', 'note making', 'written summaries', 'essay planning', 'reading articles', 'definitions', 'written instructions', 'journals', 'annotations', 'rewriting notes'], high: 'A high reading-and-writing preference suggests that text and note-making are effective tools.', low: 'A lower preference suggests text-heavy study may need to be paired with another mode.' }),
    dimension({ key: 'kinesthetic', label: 'Hands-On Preference', description: 'Preference for doing, building, experimenting and learning through movement.', count: 10, topics: ['building models', 'laboratory work', 'role play', 'field visits', 'hands-on practice', 'movement', 'making things', 'experiments', 'sports', 'practical demonstrations'], high: 'A high hands-on preference suggests that active practice and physical examples help learning.', low: 'A lower hands-on preference suggests learning can happen without a physical activity.' }),
    dimension({ key: 'individual', label: 'Individual Learning Preference', description: 'Preference for studying alone, at one’s own pace and with independent control.', count: 10, topics: ['quiet study', 'self-paced learning', 'independent projects', 'personal revision', 'solo problem solving', 'own notes', 'reflection', 'independent reading', 'self-assessment', 'working without interruption'], high: 'A high individual preference suggests that quiet, self-directed study is productive.', low: 'A lower individual preference suggests learning with others may be more energising.' }),
    dimension({ key: 'collaborative', label: 'Collaborative Learning Preference', description: 'Preference for discussing, explaining and working through problems with others.', count: 10, topics: ['study groups', 'peer teaching', 'group projects', 'team problem solving', 'class discussion', 'shared notes', 'peer feedback', 'debate', 'collaborative revision', 'learning partners'], high: 'A high collaborative preference suggests that explanation and discussion with peers help.', low: 'A lower collaborative preference suggests group work may need clearer individual roles.' }),
    dimension({ key: 'experiential', label: 'Experiential Learning Preference', description: 'Preference for learning through real tasks, projects, internships and reflection on experience.', count: 10, topics: ['real projects', 'internships', 'fieldwork', 'service learning', 'simulations', 'trial and error', 'case studies', 'community activities', 'work shadowing', 'reflecting on experience'], high: 'A high experiential preference suggests that learning through real tasks is especially motivating.', low: 'A lower experiential preference suggests structured instruction may be a better starting point.' }),
  ],
  profiles: [],
  recommendationLabel: 'study strategies to try',
  reportSections: ['summary', 'scores', 'strategy-profile', 'interpretations', 'action-plan'],
  methodology:
    'Each of 70 items is scored on a five-point scale, reverse items are flipped, and each preference is normalised to 0–100 within the student’s own responses. The profile describes current study preferences, not a fixed learning style.',
  limitations:
    'Learning-style labels are widely used but weakly supported as fixed categories. This report deliberately avoids labelling the student and recommends matching strategies to the task and subject.',
};
