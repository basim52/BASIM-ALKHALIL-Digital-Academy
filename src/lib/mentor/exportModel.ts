import {
  formatGoalCompletedDate, goalProgress, isGoalArchived,
  type GoalProgress, type WeeklyGoal,
} from './core';

export const EXPORT_WIDTH = 1080;
export const EXPORT_PIXEL_RATIO = 2;

export interface GoalHistory { weekId: string; goals: WeeklyGoal[] }
export interface MentorExportGoal {
  id: string;
  teacherAr: string;
  trackAr: string;
  done: number;
  target: number;
  completedAt?: number;
  weekId?: string;
}
export interface MentorExportPayload {
  childName: string;
  stars: number;
  weekId: string;
  strength: string;
  followUp: string;
  dinner: string;
  stuck: string | null;
  away: string | null;
  alerts: { excerpt: string; createdAt: number }[];
  active: MentorExportGoal[];
  archived: MentorExportGoal[];
}

const toGoal = (g: GoalProgress & { weekId?: string }): MentorExportGoal => ({
  id: g.id, teacherAr: g.teacherAr, trackAr: g.trackAr, done: g.done, target: g.target,
  ...(Number(g.completedAt) > 0 ? { completedAt: g.completedAt } : {}),
  ...(g.weekId ? { weekId: g.weekId } : {}),
});

/** Split current-week + history goals into the active list and the archive (newest first). */
export function collectGoalLists(goals: WeeklyGoal[], history: GoalHistory[], passedByTrack: Record<string, number>): { active: MentorExportGoal[]; archived: MentorExportGoal[] } {
  const gp = goalProgress(goals, passedByTrack);
  const active = gp.filter(g => !isGoalArchived(g)).map(toGoal);
  const archivedHere = gp.filter(g => isGoalArchived(g)).map(toGoal);
  const archivedPast = history.flatMap(h =>
    goalProgress(h.goals, passedByTrack)
      .filter(g => isGoalArchived(g) && !archivedHere.some(a => a.id === g.id))
      .map(g => toGoal({ ...g, weekId: h.weekId })),
  );
  const archived = [...archivedHere, ...archivedPast].sort((a, b) => (Number(b.completedAt) || 0) - (Number(a.completedAt) || 0));
  return { active, archived };
}

export const goalDateLabel = (g: MentorExportGoal) =>
  g.completedAt ? formatGoalCompletedDate(g.completedAt) : (g.weekId ? `أسبوع ${g.weekId}` : '');
