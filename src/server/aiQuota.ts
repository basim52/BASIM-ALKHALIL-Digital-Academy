import crypto from "node:crypto";

/**
 * 🛡️ Gemini credit protection: daily per-user / per-IP caps on every route that calls Gemini.
 * Serverless-safe: the source of truth is a Firestore counter doc per (Riyadh day, key); an in-memory
 * counter per instance is used as a fast "already over" short-circuit and as the fallback when Firestore
 * is unavailable. Abboud (and anyone in UNLIMITED_UIDS / UNLIMITED_EMAILS) is exempt from every cap.
 */
export type AiBucket = "ai" | "tts";

export interface QuotaConfig {
  userDaily: Record<AiBucket, number>;
  ipDaily: number;
  anonIpDaily: number;
  unlimitedUids: Set<string>;
  unlimitedEmails: Set<string>;
  abboudAutoExempt: boolean;
}

const num = (v: unknown, d: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : d; };
const list = (v: unknown) => new Set(String(v || "").split(/[\s,;]+/).map(s => s.trim()).filter(Boolean));

export function loadQuotaConfig(env: Record<string, string | undefined> = process.env): QuotaConfig {
  return {
    userDaily: { ai: num(env.AI_DAILY_USER_LIMIT, 300), tts: num(env.TTS_DAILY_USER_LIMIT, 300) },
    ipDaily: num(env.AI_DAILY_IP_LIMIT, 1500),
    anonIpDaily: num(env.ANON_TTS_DAILY_IP_LIMIT, 200),
    unlimitedUids: list(env.UNLIMITED_UIDS),
    unlimitedEmails: new Set([...list(env.UNLIMITED_EMAILS)].map(e => e.toLowerCase())),
    abboudAutoExempt: String(env.ABBOUD_AUTO_EXEMPT ?? "1") !== "0",
  };
}

/** Calendar day in Riyadh (UTC+3, no DST). */
export const riyadhDay = (now = Date.now()) => new Date(now + 3 * 3600 * 1000).toISOString().slice(0, 10);

/** POST routes under /api/* that never call Gemini (no daily counting). Everything else under POST /api/* counts. */
const NON_AI_POST = [
  /^\/api\/vouchers\//, /^\/api\/parent-link\//, /^\/api\/placement\/save$/, /^\/api\/sara-tutor\/save-placement$/,
  /^\/api\/abboud\/ice-servers$/, /^\/api\/mentor\/(seen|mood|homework\/issue|homework\/submit)$/,
  /^\/api\/videos\/(upload|check|delete|stream|download)(\/|$)/, /^\/api\/(ping|health)$/,
];

/** Which daily bucket a request draws from, or null when it does not call Gemini. */
export function classifyAiRequest(method: string, path: string, body?: any): AiBucket | null {
  const m = method.toUpperCase();
  if (m === "GET") return path === "/api/tts/lesson" ? "tts" : null;
  if (m !== "POST" || !path.startsWith("/api/")) return null;
  if (NON_AI_POST.some(r => r.test(path))) return null;
  if (path === "/api/sara/call-turn" && body?.warm) return null; // warm-up ping: no Gemini call
  if (path === "/api/tts") return "tts";
  return "ai";
}

export const ipOf = (req: { headers: Record<string, any>; socket?: { remoteAddress?: string } }) =>
  String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim();

const hashKey = (s: string) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 24);

export interface QuotaResult { ok: boolean; used: number; limit: number }

export function createDailyQuota(opts: { db: () => any | null; now?: () => number; log?: (m: string) => void }) {
  const now = opts.now || Date.now;
  const mem = new Map<string, number>();
  let memDay = "";
  const memBump = (id: string) => { const n = (mem.get(id) || 0) + 1; mem.set(id, n); return n; };

  /** Consume one unit of key's daily allowance. Denied requests do not consume. */
  async function consume(key: string, limit: number): Promise<QuotaResult> {
    const day = riyadhDay(now());
    if (day !== memDay) { mem.clear(); memDay = day; }
    const id = day + "_" + hashKey(key);
    const seen = mem.get(id) || 0;
    if (seen >= limit) return { ok: false, used: seen, limit };
    const db = opts.db();
    if (db) {
      try {
        const ref = db.collection("aiDailyUsage").doc(id);
        const r = await db.runTransaction(async (tx: any) => {
          const snap = await tx.get(ref);
          const count = Number(snap.exists ? snap.data()?.count || 0 : 0);
          if (count >= limit) return { allowed: false, count };
          tx.set(ref, { day, kind: key.split(":")[0], count: count + 1, updatedAt: new Date(now()) }, { merge: true });
          return { allowed: true, count: count + 1 };
        });
        // The local counter is only ever a lower bound of the global one.
        mem.set(id, Math.max(seen + (r.allowed ? 1 : 0), r.count));
        return { ok: r.allowed, used: r.count, limit };
      } catch (e: any) {
        opts.log?.("[quota] firestore unavailable, using in-memory counter: " + String(e?.message || e).slice(0, 120));
      }
    }
    const n = memBump(id);
    return { ok: n <= limit, used: n, limit };
  }

  return { consume, _mem: mem };
}

export const DAILY_LIMIT_MESSAGE_AR = "وصلت للحد اليومي لاستخدام الذكاء الاصطناعي في الأكاديمية 🌙 يتجدّد الحد بكرة إن شاء الله. تقدر تكمل الدروس والتمارين العادية.";
export const DAILY_LIMIT_MESSAGE_EN = "You've reached today's AI usage limit. It resets tomorrow; regular lessons and exercises still work.";
