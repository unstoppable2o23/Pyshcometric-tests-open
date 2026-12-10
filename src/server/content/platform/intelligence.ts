import { dimension } from './shared';
import type { AssessmentDefinition } from './types';

export const INTELLIGENCE_ASSESSMENT: AssessmentDefinition = {
  slug: 'multiple-intelligence',
  title: 'Multiple Intelligence Assessment',
  shortTitle: 'Multiple Intelligence',
  summary:
    'Explores eight activity-based strength areas inspired by multiple-intelligence theory, with practical activities for development rather than IQ claims.',
  category: 'Strength Exploration',
  gradeMin: 8,
  gradeMax: 12,
  durationSeconds: 20 * 60,
  instructions:
    'Answer 70 statements on a five-point scale. This is an exploratory activity-preference profile. It does not measure IQ and does not provide a validated intelligence score.',
  dimensions: [
    dimension({ key: 'logical-mathematical', label: 'Logical-Mathematical', description: 'Preference for reasoning, numbers, patterns and systematic problem solving.', count: 9, topics: ['number puzzles', 'logical arguments', 'patterns', 'experiments', 'strategies', 'data', 'cause and effect', 'mathematical models', 'problem solving'], high: 'A high logical-mathematical score suggests that reasoning and structured problems are engaging.', low: 'A lower score suggests other kinds of activity are currently more motivating.' }),
    dimension({ key: 'linguistic', label: 'Linguistic', description: 'Preference for words, reading, writing, storytelling and explanation.', count: 9, topics: ['reading', 'writing stories', 'debate', 'word games', 'speeches', 'poetry', 'languages', 'explaining ideas', 'interviews'], high: 'A high linguistic score suggests strength and enjoyment in working with language.', low: 'A lower score suggests language-based activity is not a current preference.' }),
    dimension({ key: 'visual-spatial', label: 'Visual-Spatial', description: 'Preference for images, maps, design, visualisation and spatial arrangement.', count: 9, topics: ['drawing', 'maps', '3D models', 'photography', 'design', 'visual puzzles', 'diagrams', 'colour', 'spatial layouts'], high: 'A high visual-spatial score suggests that images and spatial relationships are natural tools.', low: 'A lower score suggests visual and spatial tasks are not a primary strength area at present.' }),
    dimension({ key: 'interpersonal', label: 'Interpersonal', description: 'Preference for understanding others, collaborating and leading groups.', count: 9, topics: ['helping friends', 'group leadership', 'conflict resolution', 'teamwork', 'listening', 'teaching others', 'community work', 'negotiation', 'social events'], high: 'A high interpersonal score suggests ease and enjoyment in working with people.', low: 'A lower score suggests people-intensive activity is not currently energising.' }),
    dimension({ key: 'intrapersonal', label: 'Intrapersonal', description: 'Preference for reflection, self-understanding and independent direction.', count: 8, topics: ['journaling', 'self-reflection', 'personal goals', 'quiet time', 'values', 'emotional awareness', 'independent work', 'self-assessment'], high: 'A high intrapersonal score suggests comfort with reflection and self-directed work.', low: 'A lower score suggests inward reflection is not a preferred mode at present.' }),
    dimension({ key: 'musical-rhythmic', label: 'Musical-Rhythmic', description: 'Preference for rhythm, sound, music and auditory patterns.', count: 9, topics: ['music', 'rhythm', 'singing', 'instruments', 'sound design', 'melody', 'listening', 'performance', 'audio patterns'], high: 'A high musical-rhythmic score suggests sensitivity and enjoyment in sound and rhythm.', low: 'A lower score suggests music and sound are not a primary current strength area.' }),
    dimension({ key: 'bodily-kinaesthetic', label: 'Bodily-Kinaesthetic', description: 'Preference for movement, touch, making and physical skill.', count: 9, topics: ['sports', 'dance', 'building', 'craft', 'hands-on experiments', 'movement', 'physical skill', 'making models', 'acting'], high: 'A high bodily-kinaesthetic score suggests learning and satisfaction through movement and making.', low: 'A lower score suggests physical activity is not a preferred route at present.' }),
    dimension({ key: 'naturalistic', label: 'Naturalistic', description: 'Preference for observing nature, classifying living things and environmental patterns.', count: 8, topics: ['plants and animals', 'weather', 'ecology', 'gardening', 'outdoor observation', 'classification', 'conservation', 'natural systems'], high: 'A high naturalistic score suggests curiosity about living things and outdoor systems.', low: 'A lower score suggests nature observation is not a current preference.' }),
  ],
  profiles: [],
  recommendationLabel: 'strength areas to explore',
  reportSections: ['summary', 'scores', 'strength-profile', 'interpretations', 'action-plan'],
  methodology:
    'Seventy statements are scored on a five-point scale, reverse items are flipped, and each of eight activity areas is normalised to 0–100 within the student’s own responses. The output is an exploratory profile, not an IQ or diagnostic score.',
  limitations:
    'Multiple-intelligence theory is a descriptive educational framework, not a validated intelligence quotient. Scores reflect activity preferences and should be used to widen exploration, never to label ability.',
};
