import React, { useMemo, useState } from 'react';
import { useLandscapeSplit } from '../lib/useLandscapeSplit';
import { saraStopNarrator } from './SaraTrackPlayer';
import { ROLEPLAYS } from '../data/majlis/roleplays';
import { STORIES } from '../data/majlis/stories';
import { PRON_ITEMS } from '../data/majlis/pronunciation';
import { MISSIONS, missionForDate, weekKey } from '../data/majlis/missions';
import { dayNumber, dueCards, readDeck, readLang, readLevel, readMissions, readNotebook, readReviewStats, readStories, saveLang, saveLevel, storyOfDay, type LevelPick } from '../lib/majlis';
import { LevelChips, LangChips, MajlisLangProvider, useT } from './majlis/ui';
import { RolePlays } from './majlis/RolePlays';
import { Stories } from './majlis/Stories';
import { Review } from './majlis/Review';
import { Pronounce } from './majlis/Pronounce';
import { Notebook } from './majlis/Notebook';
import { Mission } from './majlis/Mission';

/**
 * 🏡 مجلس سارة — Sara's own school for real-life English: role-plays, a daily story, smart review, a pronunciation
 * challenge, a word notebook and a weekly mission. Arabic UI, English content, three levels (A1 / A2 / B1 + «الجميع»).
 * Local-only (localStorage `saraMajlis_v1:*`): no Firestore, no XP, no lesson progress, no certificates; Sara's call is untouched.
 */
export type MajlisSection = 'home' | 'roleplay' | 'story' | 'review' | 'pron' | 'notebook' | 'mission';
export const MAJLIS_NAME = { ar: 'مجلس سارة', en: "Sara's Majlis" };

const SaraMajlisInner: React.FC<{ initial?: MajlisSection }> = ({ initial = 'home' }) => {
  const tr = useT(); const split = useLandscapeSplit();
  const [section, setSection] = useState<MajlisSection>(initial);
  const [level, setLevelState] = useState<LevelPick>(readLevel);
  const setLevel = (l: LevelPick) => { setLevelState(l); saveLevel(l); };
  const home = () => { saraStopNarrator(); setSection('home'); };
  // re-read local stats whenever we come back home
  const stats = useMemo(() => {
    const deck = readDeck(); const st = readReviewStats(); const stories = readStories(); const notes = readNotebook(); const ms = readMissions();
    const todayStory = storyOfDay(STORIES, readLevel());
    return { due: dueCards(deck).length, streak: st.streak, stories: Object.keys(stories).length, notes: notes.length, missionDone: !!ms[weekKey(new Date())], storyToday: stories[todayStory.id]?.day === dayNumber() };
  }, [section, level]); // eslint-disable-line react-hooks/exhaustive-deps

  if (section === 'roleplay') return <RolePlays level={level} setLevel={setLevel} onBack={home} />;
  if (section === 'story') return <Stories level={level} setLevel={setLevel} onBack={home} />;
  if (section === 'review') return <Review level={level} onBack={home} />;
  if (section === 'pron') return <Pronounce level={level} setLevel={setLevel} onBack={home} />;
  if (section === 'notebook') return <Notebook level={level} onBack={home} />;
  if (section === 'mission') return <Mission level={level} setLevel={setLevel} onBack={home} />;

  const today = storyOfDay(STORIES, level);
  const mission = missionForDate(new Date());
  const cards: { id: MajlisSection; emoji: string; ar: string; en: string; subAr: string; subEn: string; badge?: string; tone: string }[] = [
    { id: 'roleplay', emoji: '🎭', ar: 'مواقف من الحياة', en: 'Real-life role-plays', subAr: 'مطعم، مطار، سوق، دكتور… سارة تلعب الدور', subEn: 'Restaurant, airport, market, doctor… Sara plays the part', badge: `${ROLEPLAYS.length}`, tone: 'from-rose-50 to-white border-rose-200' },
    { id: 'story', emoji: '📖', ar: 'قصة سارة اليومية', en: 'Sara’s daily story', subAr: `اليوم: ${today.titleAr}`, subEn: `Today: ${today.titleEn}`, badge: `${STORIES.length}`, tone: 'from-amber-50 to-white border-amber-200' },
    { id: 'review', emoji: '🧠', ar: 'مراجعة ذكية', en: 'Smart review', subAr: '٥ دقايق يوميًا على أغلاطك', subEn: '5 minutes a day on your mistakes', badge: stats.due ? `${stats.due}` : undefined, tone: 'from-sky-50 to-white border-sky-200' },
    { id: 'pron', emoji: '🎤', ar: 'تحدي النطق', en: 'Pronunciation challenge', subAr: 'قل الجملة وخذ نجوم، والغلط يتلوّن', subEn: 'Say it, earn stars, see wrong words', badge: `${PRON_ITEMS.length}`, tone: 'from-violet-50 to-white border-violet-200' },
    { id: 'notebook', emoji: '📒', ar: 'دفتر كلماتي', en: 'My word notebook', subAr: 'كلماتك بالصور والأمثلة وبطاقات', subEn: 'Your words with pictures, examples, flashcards', badge: stats.notes ? `${stats.notes}` : undefined, tone: 'from-emerald-50 to-white border-emerald-200' },
    { id: 'mission', emoji: '🗓️', ar: 'مهمة الأسبوع', en: 'Weekly mission', subAr: `${mission.emoji} ${mission.titleAr}${stats.missionDone ? ' ✓' : ''}`, subEn: `${mission.emoji} ${mission.titleEn}${stats.missionDone ? ' ✓' : ''}`, tone: 'from-orange-50 to-white border-orange-200' },
  ];
  const hero = (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-3xl border border-[#C49E3A]/70 shadow-lg bg-[#001a38]">
        <img src="/majlis/banner.webp" alt="" width={1024} height={576} decoding="async" className={`w-full object-cover ${split ? 'h-[clamp(120px,calc(100dvh-470px),230px)]' : 'h-[150px] sm:h-[210px]'}`} style={{ objectPosition: '70% 30%' }} />
        <div className="absolute inset-0 bg-gradient-to-l from-transparent via-transparent to-[#001a38]/90" />
        <div className="absolute inset-y-0 left-0 w-[58%] flex flex-col justify-center gap-1 p-3 sm:p-4">
          <p className="text-[22px] sm:text-[28px] font-black text-[#E8C766] leading-tight drop-shadow" data-testid="majlis-title">🏡 {tr(MAJLIS_NAME.ar, MAJLIS_NAME.en)}</p>
          <p className="text-[12px] sm:text-[14px] font-bold text-white/90 drop-shadow">{tr('إنجليزي الحياة اليومية مع سارة', 'Everyday-life English with Sara')}</p>
        </div>
      </div>
      <div className="flex flex-col gap-1.5"><p className="text-[12px] font-black text-slate-600">{tr('مستواك', 'Your level')}</p><LevelChips value={level} onChange={setLevel} /></div>
      <LangChips />
    </div>
  );
  const info = (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2" data-testid="majlis-stats">
        <div className="rounded-2xl bg-white border border-slate-200 p-2 text-center"><p className="text-[18px] font-black text-[#BE185D]">{stats.due}</p><p className="text-[10.5px] font-bold text-slate-500">{tr('للمراجعة', 'to review')}</p></div>
        <div className="rounded-2xl bg-white border border-slate-200 p-2 text-center"><p className="text-[18px] font-black text-amber-600">🔥 {stats.streak}</p><p className="text-[10.5px] font-bold text-slate-500">{tr('أيام متتالية', 'day streak')}</p></div>
        <div className="rounded-2xl bg-white border border-slate-200 p-2 text-center"><p className="text-[18px] font-black text-[#002147]">{stats.stories}/{STORIES.length}</p><p className="text-[10.5px] font-bold text-slate-500">{tr('قصص قريتها', 'stories read')}</p></div>
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 p-3 flex flex-col gap-1.5" data-testid="majlis-today">
        <p className="text-[13px] font-black text-[#002147]">☀️ {tr('خطة اليوم (١٠ دقايق)', 'Today’s plan (10 minutes)')}</p>
        {[
          { id: 'review' as const, done: stats.due === 0, ar: stats.due ? `راجع ${stats.due} بطاقة من أغلاطك` : 'مراجعة اليوم: ما عندك أغلاط مستحقة', en: stats.due ? `Review ${stats.due} mistake cards` : 'Review: nothing due today' },
          { id: 'story' as const, done: stats.storyToday, ar: `اقرأ قصة اليوم: ${today.titleAr}`, en: `Read today’s story: ${today.titleEn}` },
          { id: 'mission' as const, done: stats.missionDone, ar: `مهمة الأسبوع: ${mission.titleAr}`, en: `Weekly mission: ${mission.titleEn}` },
        ].map(t => <button key={t.id} type="button" onClick={() => setSection(t.id)} className="flex items-center gap-2 text-start text-[12.5px] font-bold text-slate-700 hover:text-[#002147]"><span className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center text-[11px] ${t.done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'}`}>{t.done ? '✓' : ''}</span>{tr(t.ar, t.en)}</button>)}
      </div>
    </div>
  );
  const grid = (
    <div className={`grid gap-2.5 ${split ? 'grid-cols-2 h-full auto-rows-fr' : 'grid-cols-2 sm:grid-cols-3'}`} data-testid="majlis-features">
      {cards.map(c => (
        <button key={c.id} type="button" onClick={() => setSection(c.id)} data-testid={`majlis-open-${c.id}`}
          className={`relative text-start rounded-2xl border bg-gradient-to-br ${c.tone} p-3 shadow-sm hover:shadow-md active:scale-[0.98] transition flex flex-col gap-1 min-h-[112px] ${split ? 'justify-center' : ''}`}>
          {c.badge && <span className="absolute top-2 end-2 rounded-full bg-[#002147] text-[#E8C766] text-[10px] font-black px-2 py-0.5">{c.badge}</span>}
          <span className={`${split ? 'text-[40px]' : 'text-[32px]'} leading-none`}>{c.emoji}</span>
          <span className="text-[14.5px] font-black text-[#002147] leading-tight">{tr(c.ar, c.en)}</span>
          <span className="text-[11px] font-bold text-slate-500 leading-snug line-clamp-2">{tr(c.subAr, c.subEn)}</span>
        </button>
      ))}
    </div>
  );
  return (
    <div className="flex-1 min-h-0 flex flex-col" data-testid="majlis-home">
      {split
        ? <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-3 p-3"><div className="min-h-0 overflow-y-auto flex flex-col gap-3">{hero}{info}</div><div className="min-h-0 overflow-y-auto">{grid}</div></div>
        : <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3">{hero}{grid}{info}<p className="text-center text-[10.5px] font-bold text-slate-400 pb-2">{tr(`${ROLEPLAYS.length} موقف · ${STORIES.length} قصة · ${PRON_ITEMS.length} جملة نطق · ${MISSIONS.length} مهمة`, `${ROLEPLAYS.length} role-plays · ${STORIES.length} stories · ${PRON_ITEMS.length} sentences · ${MISSIONS.length} missions`)}</p></div>}
    </div>
  );
};
export const SaraMajlis: React.FC<{ initial?: MajlisSection }> = (props) => (
  <MajlisLangProvider value={readLang()} onChange={saveLang}><SaraMajlisInner {...props} /></MajlisLangProvider>
);
export default SaraMajlis;
