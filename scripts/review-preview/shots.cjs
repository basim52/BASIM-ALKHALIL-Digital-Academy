
const { chromium } = require('/node_modules/playwright-core');
const OUT = '/workspace/academy-review-fixes-shots';
const VPS = [[1280, 650], [1024, 600], [768, 1024], [390, 844]];
const BASE = 'http://127.0.0.1:4188/';
const report = [];
const stubSR = () => {
  class FakeSR { constructor() { this.lang = 'en-US'; } start() { window.__srStarts = (window.__srStarts || 0) + 1; setTimeout(() => { this.onresult && this.onresult({ results: [[{ transcript: 'hello' }]] }); this.onend && this.onend(); }, 300); } stop() {} abort() {} }
  window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
};
async function vis(page, sels) {
  const out = {};
  for (const s of sels) { const el = page.locator(s).first(); if (!(await el.count())) { out[s] = 'missing'; continue; }
    const b = await el.boundingBox(); const vp = page.viewportSize();
    out[s] = b && b.y >= -1 && b.x >= -1 && b.y + b.height <= vp.height + 1 && b.x + b.width <= vp.width + 1 ? 'visible' : 'OFFSCREEN ' + JSON.stringify(b); }
  return out;
}
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  for (const [w, h] of VPS) {
    const tag = w + 'x' + h;
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(stubSR);
    const page = await ctx.newPage(); const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => errors.push('pageerror ' + String(e).slice(0, 200)));
    await page.route('**/api/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"sessionId":"x"}' }));
    page.on('response', rs => { if (rs.status() >= 400) errors.push('HTTP ' + rs.status() + ' ' + rs.url()); });
    const shot = async (name) => { await page.waitForTimeout(500); await page.screenshot({ path: OUT + '/' + name + '-' + tag + '.png' }); };
    const go = async (screen) => { await page.goto(BASE + '?screen=' + screen, { waitUntil: 'load' }).catch(() => {}); await page.waitForTimeout(2500); };
    const r = { vp: tag };
    await page.addInitScript(() => { try { sessionStorage.getItem('x'); } catch {} });
    await go('mentor'); await page.evaluate(() => localStorage.removeItem('lina_mic_consent'));
    await page.locator('[data-testid="mentor-mic"]').scrollIntoViewIfNeeded(); await page.click('[data-testid="mentor-mic"]');
    await page.locator('[data-testid="mentor-mic-consent"]').scrollIntoViewIfNeeded();
    r.mentorConsent = await vis(page, ['[data-testid="mentor-mic-consent"]', '[data-testid="mentor-ai-disclosure"]', 'text=أوافق (ولي الأمر)']);
    r.mentorDisclosure = await page.locator('[data-testid="mentor-ai-disclosure"]').innerText();
    await shot('01-mentor-consent-gemini-disclosure');
    await page.click('text=أوافق (ولي الأمر)');
    r.mentorGate = await vis(page, ['[data-testid="parent-gate-prompt"]', '[data-testid="parent-gate-input"]', '[data-testid="parent-gate-confirm"]']);
    r.mentorGatePrompt = await page.locator('[data-testid="parent-gate-prompt"]').innerText();
    await shot('02-mentor-parent-gate');
    await go('repeat'); await page.evaluate(() => localStorage.removeItem('lina_mic_consent'));
    const mic = page.locator('[data-testid="sv-mic"]').first(); await mic.scrollIntoViewIfNeeded(); await mic.click();
    await page.waitForTimeout(500);
    r.saraGate = await vis(page, ['[data-testid="mic-consent-gate"]', '[data-testid="mic-consent-agree"]', '[data-testid="mic-consent-cancel"]']);
    r.micStartedBeforeConsent = await page.evaluate(() => window.__srStarts || 0);
    await shot('03-sara-activity-consent');
    await page.click('[data-testid="mic-consent-agree"]');
    const prompt = await page.locator('[data-testid="parent-gate-prompt"]').innerText();
    r.saraGateInputs = await vis(page, ['[data-testid="parent-gate-input"]', '[data-testid="parent-gate-confirm"]']);
    await shot('04-sara-parent-gate-words');
    await page.fill('[data-testid="parent-gate-input"]', '1'); await page.click('[data-testid="parent-gate-confirm"]');
    r.wrongAnswerKeepsGate = (await page.locator('[data-testid="mic-consent-gate"]').count()) === 1;
    const prompt2 = await page.locator('[data-testid="parent-gate-prompt"]').innerText();
    const words = prompt2.split('«')[1].split('»')[0];
    const n = await page.evaluate(w => window.__solveGate(w), words);
    await page.fill('[data-testid="parent-gate-input"]', String(n)); await page.click('[data-testid="parent-gate-confirm"]');
    await page.waitForTimeout(1500);
    r.saraAfterConsent = { gateGone: !(await page.locator('[data-testid="mic-consent-gate"]').count()), consentKey: await page.evaluate(() => localStorage.getItem('lina_mic_consent')), micStartsAfter: await page.evaluate(() => window.__srStarts || 0), withdraw: await page.locator('[data-testid="mic-consent-withdraw"]').count() };
    await shot('05-sara-activity-after-consent');
    await go('srs'); await page.evaluate(() => localStorage.removeItem('lina_mic_consent'));
    const sm = page.locator('[data-testid="srs-mic"]').first();
    if (await sm.count()) { await sm.scrollIntoViewIfNeeded(); await sm.click(); await page.waitForTimeout(400); r.srsGate = await vis(page, ['[data-testid="mic-consent-gate"]', '[data-testid="mic-consent-agree"]']); r.srsMicStarts = await page.evaluate(() => window.__srStarts || 0); await shot('06-smart-review-consent'); await page.click('[data-testid="mic-consent-cancel"]'); }
    else { r.srsGate = 'no srs-mic'; await shot('06-smart-review'); }
    await go('player');
    const tl = page.locator('[data-testid="siv-timeline"]'); await tl.focus();
    const g = async () => tl.getAttribute('aria-valuenow');
    const before = await g(); await page.keyboard.press('End'); await page.waitForTimeout(250); const e = await g(); await page.keyboard.press('Home'); await page.waitForTimeout(250); const hm = await g(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250); const ar = await g();
    r.player = { tabIndex: await tl.getAttribute('tabindex'), before, End: e, Home: hm, ArrowRight: ar, valuetext: await tl.getAttribute('aria-valuetext'), controls: await vis(page, ['[data-testid="siv-timeline"]', '[data-testid="siv-toggle"]', '[data-testid="siv-back"]']) };
    await shot('07-video-player-timeline-keyboard');
    await go('cert'); await page.fill('[data-testid="cert-name"]', 'Abood Basim');
    r.cert = { dir: await page.getAttribute('[data-testid="cert-name"]', 'dir'), visible: await vis(page, ['[data-testid="cert-name"]', '[data-testid="cert-download"]']) };
    await shot('08-certificate-name-dir-auto');
    await go('weekly'); r.weekly = { source: await page.locator('[data-testid="weekly-source"]').innerText().catch(() => 'missing'), btn: await vis(page, ['[data-testid="weekly-open-certs"]']) };
    await shot('09-weekly-summary-source');
    r.consoleErrors = errors; report.push(r); await ctx.close();
  }
  await browser.close();
  require('fs').writeFileSync(OUT + '/report.json', JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report.map(r => ({ vp: r.vp, errors: r.consoleErrors.length })), null, 0));
})().catch(e => { console.error('FAIL', e); process.exit(1); });
