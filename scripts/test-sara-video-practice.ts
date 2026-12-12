import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeArabic, normalizeEnglish, scoreSpeech, scoreBest, shuffleWords, isOrderCorrect, pickChoices, masteryStars, readStars, saveSceneStars, starsKey, wordKey, fnv1a, displayWords, lineAudioUrl, wordAudioUrl } from '../src/lib/saraVideoPractice';
import { SARA_VIDEO_SCENES } from '../src/data/saraVideoScenes';
import { AR_WORD_MEANING, EN_WORD_MEANING } from '../src/data/saraVideoWords';

test('Arabic normalisation: diacritics, hamza, taa marbuta, alif maqsura, punctuation', () => {
  assert.equal(normalizeArabic('اغسلي يديكِ!'), 'اغسلي يديك');
  assert.equal(normalizeArabic('أعطيني الكأس، من فضلك'), 'اعطيني الكاس من فضلك');
  assert.equal(normalizeArabic('تصبحين على خير'), 'تصبحين علي خير');
  assert.equal(normalizeArabic('حزينةٌ جداً.'), 'حزينه جدا');
  assert.equal(normalizeArabic('إنها هديةٌ؟'), normalizeArabic('انها هديه'));
  assert.equal(normalizeArabic('بعد ٥ دقائق'), 'بعد خمس دقايق');
});

test('English normalisation: case, contractions, punctuation, synonyms', () => {
  assert.equal(normalizeEnglish("Don't be afraid, I'm with you."), 'do not be afraid i am with you');
  assert.equal(normalizeEnglish('Thank you, Mum!'), 'thank you mom');
  assert.equal(normalizeEnglish('It’s OK'), 'it is okay');
  assert.equal(normalizeEnglish('in 5 minutes'), 'in five minutes');
});

test('speech scoring gives 3 stars for an exact or near-exact answer', () => {
  assert.equal(scoreSpeech('انتظريني!', 'انتظريني', 'ar').stars, 3);
  assert.equal(scoreSpeech('أعطيني الكأس، من فضلك', 'اعطيني الكاس من فضلك', 'ar').stars, 3);
  assert.equal(scoreSpeech("Don't be afraid, sweetheart. I'm always with you.", 'do not be afraid sweetheart I am always with you', 'en').stars, 3);
  assert.equal(scoreSpeech('Give me the cup, please.', 'give me the cop please', 'en').stars, 2); // short words must match exactly: 4/5 words → 2 stars
  assert.equal(scoreSpeech('Fasten your seatbelt before we go.', 'fasten your seatbelts before we go', 'en').stars, 3); // one slip in a long word is forgiven
});

test('speech scoring degrades gently and reports missing words', () => {
  const s = scoreSpeech('Let\'s tidy up the room before we play.', 'tidy the room', 'en');
  assert.ok(s.stars >= 1 && s.stars <= 2, `stars ${s.stars}`);
  assert.ok(s.missing.includes('before'));
  assert.equal(scoreSpeech('Wash your hands.', 'banana', 'en').stars, 0);
  assert.equal(scoreSpeech('Wash your hands.', '', 'en').stars, 0);
  const order = scoreSpeech('اجلسي معي', 'معي اجلسي', 'ar');
  assert.ok(order.stars < 3, 'word order matters');
});

test('scoreBest picks the best recogniser alternative', () => {
  assert.equal(scoreBest('Come here!', ['calm here', 'come here'], 'en').stars, 3);
  assert.equal(scoreBest('Come here!', [], 'en').stars, 0);
});

test('shuffleWords: same multiset, never the original order, deterministic with a seeded rng', () => {
  const words = ['May', 'I', 'come', 'in?'];
  for (let seed = 0; seed < 50; seed++) {
    let x = seed + 1; const rng = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
    const t = shuffleWords(words, rng);
    assert.deepEqual(t.map(w => w.text).sort(), words.slice().sort());
    assert.notDeepEqual(t.map(w => w.text), words);
  }
  assert.deepEqual(shuffleWords(['انتظريني!'], () => 0).map(t => t.text), ['انتظريني!']);
  const ok = words.map((text, id) => ({ id, text }));
  assert.ok(isOrderCorrect(ok, words));
  assert.ok(!isOrderCorrect([ok[1], ok[0], ok[2], ok[3]], words));
});

test('pickChoices: 3 distinct choices including the correct one', () => {
  const text = (s: typeof SARA_VIDEO_SCENES[number]) => s.lines[0].ar;
  for (const sc of SARA_VIDEO_SCENES) {
    const c = pickChoices(sc, SARA_VIDEO_SCENES, text);
    assert.equal(c.length, 3); assert.ok(c.includes(sc)); assert.equal(new Set(c.map(text)).size, 3);
  }
});

test('stars: mastery rule and per-user storage that merges best results', () => {
  const mem = new Map<string, string>(); const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); } };
  assert.equal(masteryStars(undefined), 0);
  saveSceneStars('u1', '01-wait', { watched: true }, store);
  saveSceneStars('u1', '01-wait', { repeat: 3 }, store);
  saveSceneStars('u1', '01-wait', { repeat: 1, quiz: true }, store);
  const r = readStars('u1', store)['01-wait'];
  assert.deepEqual(r, { watched: true, quiz: true, repeat: 3 });
  assert.equal(masteryStars(r), 3);
  assert.deepEqual(readStars('u2', store), {}, 'another user sees nothing');
  assert.ok(mem.has(starsKey('u1')) && starsKey('u1').startsWith('saraVideoStars:v1:'));
  assert.equal(masteryStars({ watched: true, role: 1 }), 1);
});

test('every caption word has a meaning and the word-audio hash is stable', () => {
  for (const s of SARA_VIDEO_SCENES) for (const l of s.lines) {
    for (const w of displayWords(l.ar)) assert.ok(AR_WORD_MEANING[wordKey(w, 'ar')], `ar ${w}`);
    for (const w of displayWords(l.en)) assert.ok(EN_WORD_MEANING[wordKey(w, 'en')], `en ${w}`);
  }
  assert.equal(fnv1a('في'), '1fe9b4f2');
});

test('every scene ships its video, poster, line audio and word audio', () => {
  const pub = (u: string) => join(process.cwd(), 'public', u.replace(/^\//, ''));
  for (const sc of SARA_VIDEO_SCENES) {
    assert.ok(existsSync(pub(`/sara-videos/${sc.id}.mp4`)), `${sc.id}.mp4`);
    assert.ok(existsSync(pub(`/sara-videos/${sc.id}.jpg`)), `${sc.id}.jpg`);
    sc.lines.forEach((l, n) => {
      for (const lang of ['ar', 'en'] as const) {
        assert.ok(existsSync(pub(lineAudioUrl(sc.id, n, lang))), `line ${sc.id} ${n}${lang}`);
        for (const w of displayWords(l[lang])) assert.ok(existsSync(pub(wordAudioUrl(w, lang))), `word ${lang} ${w}`);
      }
    });
  }
});
