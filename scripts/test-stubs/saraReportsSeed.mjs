// Fake data for the «تقارير سارة» test + local preview (never touches Firebase).
const now = Date.now(), D = 864e5;
export const seed = () => ({
  'users/dad': { displayName: 'أبو عبود', role: 'parent', linkedStudentIds: ['k1', 'k2'] },
  'users/k1': { displayName: 'عبود', level: 'A1', saraTrackProgress: { foundations: 9, conversation_v2: 4 }, tutorTrackProgress: { 'tutor-lama': 13, 'tutor-noura': 5 },
    saraCalls: [{ at: now - D, seconds: 420, words: 55 }], saraExamPrep: { s1: { correct: 7, total: 10 } } },
  'users/k2': { displayName: 'محمد', level: 'A2', saraTrackProgress: { foundations: 4 }, tutorTrackProgress: { 'tutor-lama': 3 } },
  'users/k1/saraLevelTests/a1': { trackId: 'foundations', trackTitleAr: 'الأساسيات', levelId: 'all', levelTitleAr: 'الأساسيات', score: 82, correct: 9, total: 11, passed: true, wrongByLesson: {}, weakLessons: [], createdAtMs: now - 2 * D },
  'users/k1/saraBoardSessions/b1': { createdAt: now - D, checksCorrect: 4, checksTotal: 5, personaId: 'lama', topic: 'Colors' },
  'tutorMemory/k1': { wordsLearned: ['apple', 'red', 'cat', 'dog', 'blue'], frequentMistakes: ['I goed → I went'], lastSessionSummary: 'تدرب على الألوان' },
  'tutorMemory/k1/sessions/s1': { startedAt: new Date(now - D).toISOString(), endedAt: new Date(now - D + 9 * 60e3).toISOString(), summary: 'تدرب عبود على الألوان والأرقام', skill: 'vocabulary' },
  'tutorMemory/k1/sessions/s2': { startedAt: new Date(now - 3 * D).toISOString(), endedAt: new Date(now - 3 * D + 6 * 60e3).toISOString(), summary: 'محادثة عن المدرسة', skill: 'conversation' },
  'tutorMemory/k2': { wordsLearned: ['sun'] },
});
