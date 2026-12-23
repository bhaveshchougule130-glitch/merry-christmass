/* Starts everything and keeps the tree and the code on one clock. */
(async function () {
  const $ = id => document.getElementById(id), scene = $('scene');
  const END = 18;                                   // the opening lasts 18 s, then the scene lives on
  try { await Promise.all([document.fonts.load('300 40px "JetBrains Mono"'), document.fonts.load('400 40px "JetBrains Mono"')]); } catch (e) { /* system font */ }

  let tree;
  try { tree = createTreeScene($('view'), scene); }
  catch (e) {
    console.error(e);
    $('message').textContent = 'This animation needs WebGL, which is turned off or unavailable in this browser.';
    $('message').hidden = false; return;
  }
  const panel = createCodePanel($('window'), $('lines'), $('status'), tree.born);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const view = { yaw: 0, tilt: 0 };
  let clock = calm ? END : 0, last = 0, held = false, quality = 1, push = 0, slow = 0;

  const resize = () => { tree.resize(quality); panel.resize(); };
  new ResizeObserver(resize).observe(document.body); resize();

  const draw = dt => { tree.render(clock, view); panel.update(clock, dt); };
  function frame(ms) {
    requestAnimationFrame(frame);
    if (held) return;
    const gap = last ? (ms - last) / 1000 : 0; last = ms;
    const dt = Math.min(gap, .12);                  // a hidden tab pauses instead of skipping ahead
    clock += dt * (calm && clock >= END ? .25 : 1);
    if (!grip) { view.yaw += push * dt; push *= Math.exp(-dt * 2.5); view.tilt *= Math.exp(-dt * .5); }
    // on weak graphics chips, trade resolution for smoothness
    if (gap < .5) slow += ((gap > 1 / 34 ? 1 : 0) - slow) * .03;
    if (slow > .7 && quality > .55 && clock > 1) { quality -= .15; slow = 0; resize(); }
    draw(dt);
  }

  // drag to look around; double-tap the tree, or press R, to watch it again
  let grip = null, tap = 0;
  const replay = () => { clock = 0; view.yaw = view.tilt = push = 0; };
  scene.addEventListener('pointerdown', e => { grip = { x: e.clientX, y: e.clientY, moved: 0, at: e.timeStamp }; push = 0; scene.setPointerCapture(e.pointerId); });
  scene.addEventListener('pointermove', e => {
    if (!grip) return;
    const dx = e.clientX - grip.x, dy = e.clientY - grip.y, dt = Math.max(1, e.timeStamp - grip.at) / 1000;
    view.yaw += dx * .006; view.tilt = Math.max(-2.2, Math.min(3, view.tilt + dy * .012));
    push = Math.max(-3, Math.min(3, dx * .006 / dt));
    grip = { x: e.clientX, y: e.clientY, moved: grip.moved + Math.abs(dx) + Math.abs(dy), at: e.timeStamp };
  });
  scene.addEventListener('pointerup', e => {
    if (grip && grip.moved < 8) { if (e.timeStamp - tap < 350) { replay(); tap = 0; } else tap = e.timeStamp; }
    grip = null;
  });
  scene.addEventListener('pointercancel', () => { grip = null; });
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) replay(); });

  window.christmasTree = { seek(t) { held = true; clock = t; panel.resize(); draw(1); }, play() { held = false; last = 0; }, replay };
  requestAnimationFrame(frame);
})();
