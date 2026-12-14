#!/usr/bin/env python3
"""
Builds public/sara-videos/en-only/<clip>.mp4 — the 50 interactive-video clips with the burnt-in ARABIC voice muted.

Each clip's voices are exactly the recordings in public/sara-videos/lines/<clip>-<n>ar.mp3 and <clip>-<n>en.mp3
(they were cut from the clips). We locate every occurrence of every Arabic line inside the clip by normalised
cross-correlation (score >= 0.8), then silence just those windows (30 ms fades, +-50 ms padding) and re-encode only the
audio; the picture stream is copied untouched. The original clips (used by «مواقف بالفيديو») are not modified.
Mute windows sit inside the existing silent gaps, so src/data/saraClipSpeechGaps.ts stays valid.

Needs: ffmpeg, numpy.   Run: python3 scripts/build-sara-english-only-clips.py [--verify-only]
"""
import json, os, subprocess, sys
import numpy as np

R = 16000
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
BASE = os.path.join(ROOT, 'public/sara-videos')
OUT = os.path.join(BASE, 'en-only')
FADE = 0.03

def decode(path):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vn', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, dtype=np.float32)

def xcorr(clip, tpl):
    n, m = len(clip), len(tpl)
    L = 1 << int(np.ceil(np.log2(n + m)))
    c = np.fft.irfft(np.fft.rfft(clip, L) * np.conj(np.fft.rfft(tpl, L)), L)[:n - m + 1]
    cs = np.concatenate([[0], np.cumsum(clip.astype(np.float64) ** 2)])
    e = np.sqrt(np.maximum(cs[m:] - cs[:-m], 1e-9)[:n - m + 1]) * np.sqrt((tpl.astype(np.float64) ** 2).sum())
    return c / e

def occurrences(sid, clip):
    occ = {'ar': [], 'en': []}
    for f in sorted(os.listdir(BASE + '/lines')):
        if not f.startswith(sid + '-'):
            continue
        lang = f[:-4][-2:]
        tpl = decode(f'{BASE}/lines/{f}')
        x = xcorr(clip, tpl).copy()
        for _ in range(6):
            i = int(np.argmax(x))
            if x[i] < 0.8:
                break
            occ[lang].append((i / R, i / R + len(tpl) / R))
            x[max(0, i - R // 2):i + R // 2] = 0
    return occ

def main():
    verify_only = '--verify-only' in sys.argv
    os.makedirs(OUT, exist_ok=True)
    ids = sorted(f[:-4] for f in os.listdir(BASE) if f.endswith('.mp4'))
    bad = 0
    for sid in ids:
        src = f'{BASE}/{sid}.mp4'
        orig = decode(src)
        occ = occurrences(sid, orig)
        assert occ['ar'] and occ['en'], sid + ': expected both an Arabic and an English voice'
        if not verify_only:
            terms = ['(1-min(1,max(0,min((t-%.3f)/%s,(%.3f-t)/%s))))' % (a - 0.05, FADE, b + 0.05, FADE) for a, b in occ['ar']]
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-map', '0:v', '-map', '0:a', '-c:v', 'copy', '-af', "volume='%s':eval=frame" % '*'.join(terms),
                            '-c:a', 'aac', '-b:a', '96k', '-ar', '44100', '-ac', '1', '-movflags', '+faststart', f'{OUT}/{sid}.mp4'], check=True)
        new = decode(f'{OUT}/{sid}.mp4')
        rms = lambda a: float(np.sqrt((a ** 2).mean())) + 1e-9
        for a, b in occ['ar']:
            if rms(new[int(a * R):int(b * R)]) / rms(orig[int(a * R):int(b * R)]) > 0.02:
                bad += 1; print('Arabic NOT muted', sid, a, b)
        for a, b in occ['en']:
            if rms(new[int(a * R):int(b * R)]) / rms(orig[int(a * R):int(b * R)]) < 0.8:
                bad += 1; print('English damaged', sid, a, b)
        print(sid, 'muted', len(occ['ar']), 'Arabic voice windows; kept', len(occ['en']), 'English')
    print('problems:', bad)
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    main()
