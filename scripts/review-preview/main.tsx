import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './preview.css';
import { MentorHome } from '../../src/components/mentor/MentorHome';
import { RepeatActivity } from '../../src/components/SaraVideoActivities';
import { SrsReviewSession } from '../../src/components/SaraSmartReviewModal';
import { SaraInteractiveVideoPlayer } from '../../src/components/SaraInteractiveVideoPlayer';
import { SaraTrackCertificateModal } from '../../src/components/SaraTrackCertificateModal';
import { SaraWeeklySummary } from '../../src/components/SaraWeeklySummary';
import { SARA_VIDEO_SCENES } from '../../src/data/saraVideoScenes';
import { lessonsOf } from '../../src/data/saraInteractiveVideos';
import { readInteractive } from '../../src/lib/saraInteractiveProgress';
import { parentGateWordsToNumber } from './solve';

(window as any).__solveGate = parentGateWordsToNumber;
const screen = new URLSearchParams(location.search).get('screen') || 'mentor';
const T = (ar: string, _en: string) => ar;
const readers = {
  loadChildProgress: async () => ({ report: null, passedByTrack: {}, rows: [], pool: [], weakLessonIds: [], weakTitles: [] }),
  loadSummary: async () => ({ stars: 4 }), loadGoals: async () => [], loadGoalHistory: async () => [], loadAlerts: async () => [],
  loadChatPage: async () => ({ items: [] }), saveGoals: async () => true,
} as any;

const Player: React.FC = () => {
  const list = lessonsOf('polite'); const [id, setId] = useState(list[0].id); const [st, setSt] = useState(readInteractive('kid'));
  const lesson = list.find(l => l.id === id)!;
  return <div className="h-full" dir="rtl"><SaraInteractiveVideoPlayer lesson={lesson} uid="kid" T={T} rtl state={st} onState={setSt} onBack={() => {}} onSelect={setId} /></div>;
};
const App: React.FC = () => {
  if (screen === 'mentor') return <MentorHome uid="kid" name="عبود" readers={readers} />;
  if (screen === 'repeat') return <div dir="rtl" className="p-3 max-w-[900px] mx-auto"><RepeatActivity scene={SARA_VIDEO_SCENES[0]} lang="en" T={T} onStars={() => {}} /></div>;
  if (screen === 'srs') return <div dir="rtl" className="p-3 max-w-[700px] mx-auto"><SrsReviewSession uid="kid" count={3} isRtl extraWords={[{ word: 'thank you', meaning: 'شكراً' }, { word: 'please', meaning: 'من فضلك' }]} /></div>;
  if (screen === 'player') return <Player />;
  if (screen === 'cert') return <SaraTrackCertificateModal isOpen onClose={() => {}} uid="kid" studentName="عبود" isRtl />;
  if (screen === 'weekly') return <div className="p-3 bg-slate-900 min-h-full"><SaraWeeklySummary uid="kid" studentName="عبود" isRtl /></div>;
  return <p>unknown screen</p>;
};
createRoot(document.getElementById('root')!).render(<App />);
