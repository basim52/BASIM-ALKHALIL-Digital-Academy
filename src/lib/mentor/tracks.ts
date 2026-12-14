import { FOUNDATIONS_TRACK, type SaraTrack } from '../../data/saraTracks/foundations';
import { ADVANCED_TRACK } from '../../data/saraTracks/advanced';
import { CONVERSATION_TRACK } from '../../data/saraTracks/conversation';
import { READING_TRACK } from '../../data/saraTracks/reading';
import { WRITING_TRACK } from '../../data/saraTracks/writing';
import { NEW_SKILL_TRACKS } from '../saraSkills';
import { TUTOR_TRACKS } from '../../data/tutorTracks';

/**
 * Every teacher/section a mentor goal or homework task can come from (Sara's tracks + all specialty teachers).
 * Shared by the browser (homework builder) and scripts/build-mentor-answer-key.ts (the server's answer key),
 * so both always see the same lesson questions.
 */
export interface AnyTrack { id: string; titleAr: string; personaId: string; lessons: SaraTrack['lessons'] }
export const SARA_LIST: SaraTrack[] = [FOUNDATIONS_TRACK, ADVANCED_TRACK, CONVERSATION_TRACK, READING_TRACK, WRITING_TRACK, ...NEW_SKILL_TRACKS];
export const ALL_TRACKS: AnyTrack[] = [
  ...SARA_LIST.map(t => ({ id: t.id, titleAr: t.titleAr, personaId: 'sara', lessons: t.lessons })),
  ...TUTOR_TRACKS.map(t => ({ id: t.id, titleAr: t.titleAr, personaId: t.personaId, lessons: t.lessons })),
];
