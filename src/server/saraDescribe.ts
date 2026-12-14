/**
 * «صِف الصورة» — POST /api/sara/describe-picture (pure handler, tested by scripts/test-sara-reading-expression.ts).
 * Sign-in, the per-user rate limit and the daily AI cap (AI_DAILY_USER_LIMIT) come from the global POST /api/*
 * middleware in routes.ts (classifyAiRequest counts this path in the "ai" bucket). This handler re-checks the
 * signed-in uid, validates the input BEFORE any AI call (so bad input costs nothing) and keeps the prompt short.
 */
import type { Request, Response } from 'express';
import { pictureById } from '../data/saraReadingExpression.js';

export const DESCRIBE_MIN_CHARS = 8;
export const DESCRIBE_MAX_CHARS = 400;
export const DESCRIBE_MAX_RAW = 2000;

export interface DescribeReply { better: string; newWord: string; newWordAr: string; noteAr: string; noteEn: string }

export type DescribeInput = { ok: true; text: string; pictureId: string; sceneEn: string } | { ok: false; status: number; error: string };

const ARABIC = /[\u0600-\u06FF]/g;
/** Validate and clean the request body (no AI call happens for rejected input). */
export const parseDescribeInput = (body: any): DescribeInput => {
  const pic = pictureById(String(body?.pictureId || ''));
  if (!pic) return { ok: false, status: 400, error: 'BAD_PICTURE' };
  const raw = String(body?.text ?? '');
  if (raw.length > DESCRIBE_MAX_RAW) return { ok: false, status: 413, error: 'TOO_LONG' };
  const text = raw.replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (text.length > DESCRIBE_MAX_CHARS) return { ok: false, status: 413, error: 'TOO_LONG' };
  if (text.length < DESCRIBE_MIN_CHARS || text.split(' ').length < 2) return { ok: false, status: 400, error: 'TOO_SHORT' };
  const latin = (text.match(/[A-Za-z]/g) || []).length; const arabic = (text.match(ARABIC) || []).length;
  if (latin < 6 || arabic > latin) return { ok: false, status: 400, error: 'NOT_ENGLISH' };
  return { ok: true, text, pictureId: pic.id, sceneEn: pic.sceneEn };
};

/** Short prompt (cost): the scene comes from our own data; the child's text is quoted and length-capped. */
export const buildDescribePrompt = (sceneEn: string, text: string) => 'You are Sara, a warm English teacher for an Arabic-speaking child (age 7-12).\n' +
  'Picture: ' + sceneEn + '\nThe child described it: """' + text + '"""\n' +
  'Return JSON: better = the child\'s description rewritten as 2-3 correct, natural, simple English sentences that keep the child\'s ideas (fix grammar and spelling; add one detail from the picture if very short); ' +
  'newWord = ONE useful English word or short phrase from the picture that the child did not use; newWordAr = its Arabic meaning (1-3 words); ' +
  'noteAr = one short encouraging Arabic sentence (max 14 words) naming one thing to improve; noteEn = the same note in simple English. ' +
  'If the text is not about the picture, gently use better to model a description. No emojis, Western digits.';

/** Plain JSON-schema object (values match @google/genai Type). */
export const DESCRIBE_SCHEMA = {
  type: 'OBJECT',
  properties: { better: { type: 'STRING' }, newWord: { type: 'STRING' }, newWordAr: { type: 'STRING' }, noteAr: { type: 'STRING' }, noteEn: { type: 'STRING' } },
  required: ['better', 'newWord', 'newWordAr', 'noteAr', 'noteEn'],
};
export const DESCRIBE_GEN_CONFIG = { responseMimeType: 'application/json', maxOutputTokens: 600, temperature: 0.4, thinkingConfig: { thinkingLevel: 'low' as any } };

const clip = (v: unknown, n: number) => String(v ?? '').replace(/[*_#`]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
/** Shape-check the model's JSON; null when unusable. Arabic is stripped from the English fields (they may be spoken). */
export const cleanDescribeReply = (j: any): DescribeReply | null => {
  if (!j || typeof j !== 'object') return null;
  const better = clip(j.better, 400).replace(ARABIC, '').trim();
  const newWord = clip(j.newWord, 40).replace(ARABIC, '').trim();
  if (better.length < 4 || !/[A-Za-z]/.test(better)) return null;
  return { better, newWord, newWordAr: clip(j.newWordAr, 60), noteAr: clip(j.noteAr, 160), noteEn: clip(j.noteEn, 200).replace(ARABIC, '').trim() };
};

/** generate(prompt) returns the model's parsed JSON (throws on failure). */
export function describePictureHandler(generate: (prompt: string) => Promise<any>, log: (m: string) => void = () => {}) {
  return async (req: Request, res: Response) => {
    const uid = String((req as any).authUid || '');
    if (!uid) return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Sign in required' });
    const input = parseDescribeInput(req.body);
    if (!input.ok) { const bad = input as Extract<DescribeInput, { ok: false }>; return res.status(bad.status).json({ error: bad.error }); }
    try {
      const reply = cleanDescribeReply(await generate(buildDescribePrompt(input.sceneEn, input.text)));
      if (!reply) return res.status(503).json({ error: 'AI_FAILED' });
      res.setHeader('Cache-Control', 'no-store');
      return res.json(reply);
    } catch (e: any) {
      const msg = String(e?.message || e);
      log('[describe-picture] ' + msg.slice(0, 160));
      return res.status(503).json({ error: msg === 'AI_NOT_CONFIGURED' ? 'AI_NOT_CONFIGURED' : 'AI_FAILED' });
    }
  };
}
