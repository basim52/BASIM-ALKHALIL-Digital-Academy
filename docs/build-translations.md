# Build-time English translations (Gemini credit)

The English files are committed to the repo:

- `public/i18n/en.json`: site-wide EN mode (loaded at runtime by `src/lib/domTranslate.ts`)
- `public/lesson-en/all.json`: English lesson explanations (loaded at runtime by `src/lib/explainLang.ts`)

`npm run build` runs `scripts/pretranslate-lessons.ts` and `scripts/pretranslate-ui.ts`.
**They call Gemini only when `PRETRANSLATE=1` is set**, for preview and production builds alike.
Without it they exit 0 and leave the committed files untouched, so builds cost nothing.
The old `PRETRANSLATE_ON_PREVIEW` flag no longer turns translation on; `PRETRANSLATE=1` replaces it.

## Refreshing the translations once (after adding new Arabic text)

Option A, on Vercel, for a single build:
1. Project Settings → Environment Variables → add `PRETRANSLATE` = `1` (Production).
2. Redeploy once (Deployments → ⋯ → Redeploy, without build cache).
3. **Remove `PRETRANSLATE`** right after, so later builds don't pay again.
4. Download the refreshed files from the live site (`/i18n/en.json`, `/lesson-en/all.json`) and commit them,
   otherwise the next build (which skips translation) goes back to the committed versions.

Option B, locally:
```bash
PRETRANSLATE=1 GEMINI_API_KEY=... npx tsx scripts/pretranslate-lessons.ts
PRETRANSLATE=1 GEMINI_API_KEY=... npx tsx scripts/pretranslate-ui.ts
git add public/i18n/en.json public/lesson-en/all.json && git commit
```

Note: at runtime, a lesson missing from `public/lesson-en/all.json` falls back to `POST /api/lesson/english`,
which calls Gemini (signed-in users only, cached in Firestore). Keeping the committed file complete avoids that.
