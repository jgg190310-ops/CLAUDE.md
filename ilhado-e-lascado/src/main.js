// Player (prévia no navegador) e ponte para o renderizador (Playwright).
(() => {
  const stage = document.getElementById('stage');
  const q = new URLSearchParams(location.search);
  const render = t => { stage.innerHTML = EP.frame(t); };
  window.renderFrame = render;
  window.EPISODE = { duration: EP.DUR, cues: () => EP.cues(), srt: () => EP.srt(), shots: EP.SHOTS.map(s => ({ id: s.id, start: s.start, dur: s.dur })) };
  const fontsReady = Promise.all([document.fonts.load('40px Anton'), document.fonts.load('40px Lilita')]).then(() => document.fonts.ready);
  window.ready = fontsReady.then(() => { render(+(q.get('t') || 0)); return true; });
  if (q.has('render')) return;

  // ---- prévia interativa
  document.body.classList.add('preview');
  const btn = document.getElementById('play'), scrub = document.getElementById('scrub'), time = document.getElementById('time'), audio = document.getElementById('audio');
  let t = +(q.get('t') || 0), playing = false, last = 0;
  const show = () => { render(t); scrub.value = Math.round(t / EP.DUR * 1000); time.textContent = `${t.toFixed(1)}s / ${EP.DUR.toFixed(1)}s`; };
  const loop = now => {
    if (!playing) return;
    t += (now - last) / 1000; last = now;
    if (t >= EP.DUR) { t = 0; audio.currentTime = 0; }
    show(); requestAnimationFrame(loop);
  };
  btn.onclick = () => {
    playing = !playing; btn.textContent = playing ? '❚❚ Pausa' : '▶︎ Play';
    if (playing) { last = performance.now(); audio.currentTime = t; audio.play().catch(() => {}); requestAnimationFrame(loop); } else audio.pause();
  };
  scrub.oninput = () => { t = scrub.value / 1000 * EP.DUR; audio.currentTime = t; show(); };
  document.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); btn.click(); } if (e.code === 'ArrowRight') { t = Math.min(EP.DUR, t + 1); show(); } if (e.code === 'ArrowLeft') { t = Math.max(0, t - 1); show(); } });
  fontsReady.then(show);
})();
