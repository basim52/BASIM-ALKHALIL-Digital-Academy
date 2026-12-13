/**
 * Sara milestones + weekly numbers from local data only (video stars, shadowing, smart review, daily plan)
 * plus the real per-skill track progress (computeSaraSkills). Read-only: nothing here writes progress or XP.
 */
import { SARA_VIDEO_SCENES } from '../data/saraVideoScenes';
import { masteryStars, readStars } from './saraVideoPractice';
import { readShadow } from './saraShadowing';
import { deckStats, readDeck, type SrsStats } from './saraSpacedRepetition';
import { liveStreak, readDailyPlan, weekDoneDays } from './saraDailyPlan';
import type { SaraSkill } from './saraSkills';

export interface SaraLocalStats {
  videosTotal: number; watched: number; mastered: number; quizRight: number; repeatAvg: number; repeatCount: number; roleAvg: number; roleCount: number;
  shadowScenes: number; shadowAvg: number; shadowGood: number;
  srs: SrsStats; streak: number; bestStreak: number; weekDays: number;
}
export const collectSaraLocalStats = (uid?: string | null, now = Date.now()): SaraLocalStats => {
  const st = readStars(uid); const rows = SARA_VIDEO_SCENES.map(s => st[s.id]).filter(Boolean);
  const rep = rows.filter(r => (r!.repeat || 0) > 0); const role = rows.filter(r => (r!.role || 0) > 0);
  const sh = Object.values(readShadow(uid)); const dp = readDailyPlan(uid);
  return {
    videosTotal: SARA_VIDEO_SCENES.length,
    watched: SARA_VIDEO_SCENES.filter(s => st[s.id]?.watched).length,
    mastered: SARA_VIDEO_SCENES.filter(s => masteryStars(st[s.id]) === 3).length,
    quizRight: rows.filter(r => r!.quiz).length,
    repeatAvg: rep.length ? rep.reduce((a, r) => a + (r!.repeat || 0), 0) / rep.length : 0, repeatCount: rep.length,
    roleAvg: role.length ? role.reduce((a, r) => a + (r!.role || 0), 0) / role.length : 0, roleCount: role.length,
    shadowScenes: sh.length, shadowAvg: sh.length ? sh.reduce((a, b) => a + b.best, 0) / sh.length : 0, shadowGood: sh.filter(x => x.best >= 2).length,
    srs: deckStats(readDeck(uid), now), streak: liveStreak(dp, now), bestStreak: dp.streak.best, weekDays: weekDoneDays(dp, now),
  };
};

export interface SaraMilestone { id: string; icon: string; titleAr: string; titleEn: string; current: number; target: number; unlocked: boolean }
export const saraMilestones = (s: SaraLocalStats, skills: SaraSkill[] = []): SaraMilestone[] => {
  const m = (id: string, icon: string, titleAr: string, titleEn: string, current: number, target: number): SaraMilestone => ({ id, icon, titleAr, titleEn, current: Math.min(current, target), target, unlocked: target > 0 && current >= target });
  const list = [
    m('videos-50', '🎬', 'إتمام 50 موقف فيديو 3D', 'Completed all 50 3D video situations', s.watched, s.videosTotal),
    m('videos-mastered', '⭐', 'إتقان 50 موقف بثلاث نجوم', 'Mastered all 50 video situations (3 stars)', s.mastered, s.videosTotal),
    m('shadow-25', '🎙️', 'بطل تقليد المشاهد بالصوت (25 مشهد)', 'Voice shadowing champion (25 scenes)', s.shadowGood, 25),
    m('words-25', '🧠', 'إتقان 25 كلمة بالمراجعة الذكية', 'Mastered 25 words with smart review', s.srs.mastered, 25),
    m('streak-7', '🔥', 'سلسلة 7 أيام متتالية مع خطة اليوم', '7-day daily plan streak', s.bestStreak, 7),
  ];
  for (const k of skills) if (k.total > 0) list.push(m('track-' + k.id, '🏅', 'إتمام مسار ' + k.labelAr, 'Completed the ' + k.labelEn + ' track', k.passed, k.total));
  return list;
};

export type AreaId = 'pronunciation' | 'listening' | 'vocabulary' | 'conversation';
export interface AreaScore { id: AreaId; labelAr: string; labelEn: string; score: number | null; tipAr: string; tipEn: string }
/** 0–100 per area from whatever real signals exist (null = no data yet). */
export const areaScores = (s: SaraLocalStats, skills: SaraSkill[] = []): AreaScore[] => {
  const pct = (id: SaraSkill['id']) => { const k = skills.find(x => x.id === id); return k && k.passed > 0 ? k.pct : null; };
  const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x !== null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
  const convPct = avg([pct('conversation'), pct('reading')]);
  return [
    { id: 'pronunciation', labelAr: 'النطق 🗣️', labelEn: 'Pronunciation 🗣️', score: avg([s.shadowScenes ? (s.shadowAvg / 3) * 100 : null, s.repeatCount ? (s.repeatAvg / 3) * 100 : null, pct('pronunciation')]), tipAr: 'قلّد مشهداً واحداً يومياً بصوتك داخل مواقف الفيديو.', tipEn: 'Shadow one video scene aloud every day.' },
    { id: 'listening', labelAr: 'الاستماع 🎧', labelEn: 'Listening 🎧', score: avg([s.watched ? (s.quizRight / s.watched) * 100 : null, pct('listening')]), tipAr: 'شاهد الموقف ثم جرّب سؤال «وش تقول هنا؟».', tipEn: 'Watch a scene, then try “What would you say?”.' },
    { id: 'vocabulary', labelAr: 'المفردات 🔤', labelEn: 'Vocabulary 🔤', score: avg([s.srs.total ? (s.srs.mastered / s.srs.total) * 100 + (s.srs.learning / s.srs.total) * 40 : null, pct('vocabulary')]), tipAr: 'خلّص بطاقات المراجعة الذكية المستحقة كل يوم.', tipEn: 'Clear the due smart-review cards every day.' },
    { id: 'conversation', labelAr: 'المحادثة والقراءة 💬', labelEn: 'Conversation & reading 💬', score: avg([s.roleCount ? (s.roleAvg / 3) * 100 : null, convPct]), tipAr: 'جرّب «دوري أنا» في الحوارات أو اتصل بسارة 5 دقائق.', tipEn: 'Try “My turn” in dialogues or call Sara for 5 minutes.' },
  ].map(a => ({ ...a, score: a.score === null ? null : Math.max(0, Math.min(100, Math.round(a.score))) })) as AreaScore[];
};
