// Renderiza o episódio em quadros JPEG (vários workers) e monta o MP4 com ffmpeg.
// uso: node tools/render.cjs [--fps 30] [--workers 3] [--from 0] [--to fim] [--scale 1] [--out out/ep01.mp4] [--audio out/trilha.wav]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawnSync } = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
(async () => {
  const root = path.resolve(__dirname, '..');
  const fps = +arg('fps', 30), workers = +arg('workers', 3), scale = +arg('scale', 1);
  const out = path.resolve(root, arg('out', 'out/ep01.mp4'));
  const audio = arg('audio', null);
  const tmp = path.resolve(arg('frames', path.join(require('os').tmpdir(), 'ilhado_frames')));
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const browser = await chromium.launch();
  const url = 'file://' + path.join(root, 'player.html') + '?render=1';
  const probe = await browser.newPage();
  await probe.goto(url); await probe.evaluate(() => window.ready);
  const dur = await probe.evaluate(() => window.EPISODE.duration);
  // exporta trilha (cues) e legendas
  fs.writeFileSync(path.join(root, 'out/cues.json'), JSON.stringify(await probe.evaluate(() => window.EPISODE.cues()), null, 1));
  fs.writeFileSync(path.join(root, 'out/ep01_legendas.srt'), await probe.evaluate(() => window.EPISODE.srt()));
  await probe.close();
  if (process.argv.includes('--only-cues')) { await browser.close(); console.log('cues.json e legendas exportados'); return; }
  const t0 = +arg('from', 0), t1 = +arg('to', dur);
  const n0 = Math.round(t0 * fps), n1 = Math.round(t1 * fps);
  const total = n1 - n0;
  console.log(`duração ${dur.toFixed(2)}s · quadros ${total} · workers ${workers}`);
  const start = Date.now(); let done = 0;
  await Promise.all([...Array(workers)].map(async (_, w) => {
    const page = await browser.newPage({ viewport: { width: Math.round(1080 * scale), height: Math.round(1920 * scale) }, deviceScaleFactor: 1 });
    page.on('pageerror', e => console.log('[erro]', e.message));
    await page.goto(url); await page.evaluate(() => window.ready);
    if (scale !== 1) await page.addStyleTag({ content: `#stage{width:${1080 * scale}px!important;height:${1920 * scale}px!important}` });
    for (let i = n0 + w; i < n1; i += workers) {
      await page.evaluate(t => window.renderFrame(t), i / fps);
      await page.screenshot({ path: path.join(tmp, `${String(i - n0).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 94 });
      done++;
      if (done % 300 === 0) console.log(`  ${done}/${total} (${((Date.now() - start) / 1000).toFixed(0)}s)`);
    }
    await page.close();
  }));
  await browser.close();
  console.log(`quadros prontos em ${((Date.now() - start) / 1000).toFixed(0)}s`);
  const args = ['-y', '-framerate', String(fps), '-i', path.join(tmp, '%05d.jpg')];
  if (audio) args.push('-ss', String(t0), '-t', String(t1 - t0), '-i', path.resolve(root, audio));
  args.push('-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', String(fps));
  if (audio) args.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
  args.push('-movflags', '+faststart', out);
  const r = spawnSync('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
  if (r.status !== 0) { console.log(r.stderr.toString().slice(-2000)); process.exit(1); }
  console.log('vídeo:', out, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');
})();
