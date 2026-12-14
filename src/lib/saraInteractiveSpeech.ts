/**
 * ✨ «الفيديو التفاعلي» — Sara's spoken voice, ENGLISH ONLY.
 * The owner's rule: everything Sara says aloud in the interactive videos is English (the clip's English line,
 * the correct sentence, scene lines). Arabic is on-screen text only (captions, meanings, instructions, tips).
 * Every voice request goes through speakEnglishText(), which refuses any text containing Arabic letters and
 * always uses the English clip audio / an en-US device voice, so no Arabic voice can leak in through TTS.
 * One voice at a time: every new request first stops the previous one (stopSpeech).
 */
import { lessonScene, type InteractiveLesson } from '../data/saraInteractiveVideos';
import { lineAudioUrl } from './saraVideoPractice';
import { playClip, stopActivityAudio } from '../components/SaraVideoActivities';

/** Any Arabic-script letter (Arabic, Supplement, Extended-A, presentation forms). */
export const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
export const hasArabic = (s: string) => ARABIC_RE.test(s);

let speakToken = 0;
/** Stop Sara's voice (line audio + device voice) and invalidate any pending «finished» callbacks. */
export const stopSpeech = () => { speakToken++; stopActivityAudio(); };

let enVoice: SpeechSynthesisVoice | null | undefined;
const pickVoice = (): SpeechSynthesisVoice | null => {
  if (enVoice !== undefined) return enVoice;
  try {
    const vs = window.speechSynthesis?.getVoices?.() || [];
    if (!vs.length) return null; // voices load async; try again next time
    enVoice = vs.find(v => /^en[-_]US/i.test(v.lang) && /female|samantha|google us english|aria|jenny/i.test(v.name)) || vs.find(v => /^en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
  } catch { enVoice = null; }
  return enVoice;
};

const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z']+/g, ' ').trim();
const capMs = (text: string) => 2500 + text.length * 110;

/** Pronounce an English sentence: the clip's own English line audio when it is a scene line, else one steady en-US device voice.
 *  Resolves when it finishes (or is stopped / times out — some Android engines never fire onend). Arabic text is never spoken. */
export const sayEnglish = (lesson: InteractiveLesson, text: string): Promise<void> => {
  stopSpeech(); const token = speakToken;
  if (!text || hasArabic(text)) return Promise.resolve();
  const scene = lessonScene(lesson);
  const idx = scene ? scene.lines.findIndex(l => norm(l.en) === norm(text)) : -1;
  return new Promise<void>(resolve => {
    let done = false; const finish = () => { if (!done) { done = true; resolve(); } };
    const cap = window.setTimeout(finish, capMs(text));
    const end = () => { window.clearTimeout(cap); finish(); };
    if (scene && idx >= 0) { void playClip(lineAudioUrl(scene.id, idx, 'en'), text, 'en').then(end); return; }
    try {
      if (token !== speakToken) { end(); return; }
      const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.9; const v = pickVoice(); if (v) u.voice = v;
      u.onend = end; u.onerror = end; window.speechSynthesis.speak(u);
    } catch { end(); }
  });
};

/** Play one recorded scene line — always the ENGLISH recording (there is deliberately no language argument). */
export const sayLine = (sceneId: string, idx: number, text: string): Promise<void> => {
  stopSpeech();
  if (!text || hasArabic(text)) return Promise.resolve();
  return Promise.race([playClip(lineAudioUrl(sceneId, idx, 'en'), text, 'en'), new Promise<void>(r => window.setTimeout(r, capMs(text)))]);
};
