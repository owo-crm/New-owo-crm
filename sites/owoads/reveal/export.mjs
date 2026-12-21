/*
 * Eksport animacji do MP4, klatka po klatce (deterministycznie, bez nagrywania ekranu).
 * Wymaga: Playwright (Chromium) i ffmpeg, serwer statyczny na sites/owoads.
 *   cd sites/owoads && python3 -m http.server 8794 &
 *   [CHROME_PATH=/ścieżka/do/chromium] node reveal/export.mjs [16x9|9x16] [fps=60] [slow=1] [out.mp4]
 * slow=2 daje zwolnione tempo (2x więcej klatek przy tym samym fps).
 */
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const aspect = process.argv[2] || '16x9';
const fps = +(process.argv[3] || 60);
const slow = +(process.argv[4] || 1);
const out = path.resolve(process.argv[5] || `owo-ads-reveal-${aspect}.mp4`);
const base = process.env.REVEAL_URL || 'http://localhost:8794/reveal/';
const [w, h] = aspect === '9x16' ? [1080, 1920] : [1920, 1080];

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reveal-'));
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(`${base}?clean&aspect=${aspect}`);
  await page.waitForFunction(() => window.reveal && document.fonts.ready);
  const dur = await page.evaluate(() => window.reveal.duration);
  const n = Math.ceil(dur / 1000 * fps * slow);
  for (let i = 0; i <= n; i++) {
    await page.evaluate(t => window.reveal.seek(t), i * 1000 / (fps * slow));
    await page.screenshot({ path: path.join(dir, `f-${String(i).padStart(5, '0')}.png`) });
  }
  await browser.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, 'f-%05d.png'),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', '-movflags', '+faststart', out], { stdio: 'inherit' });
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`${out}: ${n + 1} klatek, ${fps} fps`);
})();
