/**
 * روزلينا's lessons ship with hand-written English (ROSELINA_ENGLISH), so the EN-only switch never waits on a translation.
 * Merges them into public/lesson-en/all.json with the same signature the build/pretranslate step checks.
 * Run: npx tsx scripts/build-roselina-english.ts
 */
import fs from "node:fs";
import path from "node:path";
import { ROSELINA_ENGLISH, ROSELINA_LESSONS } from "../src/data/tutorTracks/roselina";
import { lessonTextsForEnglish, lessonSig } from "../src/lib/lessonEnglishKeys";

const OUT = path.resolve("public/lesson-en/all.json");
const out: Record<string, { sig: string; texts: string[] }> = JSON.parse(fs.readFileSync(OUT, "utf8"));
let n = 0;
for (const l of ROSELINA_LESSONS) {
  const ar = lessonTextsForEnglish(l as never);
  const en = ROSELINA_ENGLISH[l.id];
  if (!en || en.length !== ar.length) throw new Error(`${l.id}: English texts ${en?.length} vs ${ar.length}`);
  if (en.some(t => /[\u0600-\u06FF]/.test(t))) throw new Error(`${l.id}: Arabic left in English text`);
  out[l.id] = { sig: lessonSig(ar), texts: en }; n++;
}
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(`[roselina-english] wrote ${n} lessons to ${OUT}`);
