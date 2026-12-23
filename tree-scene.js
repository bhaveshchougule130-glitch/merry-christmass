/* Builds the 3D scene from the particles that python/christmas_tree.py made. */
window.createTreeScene = function (canvas, holder) {
  const data = window.TREE_DATA, GLSL = window.TREE_SHADERS;
  const { camera: SHOT, greeting: TEXT } = data.settings;
  const FONT = '"JetBrains Mono", Menlo, Consolas, monospace';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // colours are already screen values
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);

  /* ---- particles --------------------------------------------------- */
  const bytes = Uint8Array.from(atob(data.particles), ch => ch.charCodeAt(0));
  const raw = new DataView(bytes.buffer), n = data.count;
  const pos = new Float32Array(n * 3), pivot = new Float32Array(n * 3), tint = new Float32Array(n * 3);
  const born = new Float32Array(n), glyph = new Float32Array(n), kind = new Float32Array(n);
  const size = new Float32Array(n), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * data.stride;
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = raw.getInt16(o + k * 2, true) / 3000;
      pivot[i * 3 + k] = raw.getInt16(o + 6 + k * 2, true) / 3000;
      tint[i * 3 + k] = bytes[o + 14 + k] / 255;
    }
    born[i] = raw.getUint16(o + 12, true) / 3000;
    glyph[i] = bytes[o + 17]; kind[i] = bytes[o + 18];
    size[i] = bytes[o + 19] / 250; seed[i] = bytes[o + 20];
  }
  const geometry = new THREE.BufferGeometry();
  const attr = (name, array, width) => geometry.setAttribute(name, new THREE.BufferAttribute(array, width));
  attr('position', pos, 3); attr('pivot', pivot, 3); attr('tint', tint, 3);
  attr('born', born, 1); attr('glyph', glyph, 1); attr('kind', kind, 1); attr('size', size, 1); attr('seed', seed, 1);

  const uniforms = {
    uTime: { value: 0 }, uSpin: { value: 0 }, uFocal: { value: 1 }, uLit: { value: 0 },
    uMaxPoint: { value: renderer.getContext().getParameter(renderer.getContext().ALIASED_POINT_SIZE_RANGE)[1] },
    uAtlas: { value: glyphAtlas() }
  };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader: GLSL.particleVertex, fragmentShader: GLSL.particleFragment, blending: THREE.NoBlending
  }));
  points.frustumCulled = false;
  const world = new THREE.Scene(); world.add(points);
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 60);

  function glyphAtlas() {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const g = c.getContext('2d'), cell = 128;
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const at = i => [(i % 8 + .5) * cell, (Math.floor(i / 8) + .5) * cell];
    g.font = `bold 132px ${FONT}`;
    [...data.chars].forEach((ch, i) => { const [x, y] = at(i); g.save(); g.beginPath(); g.rect(x - 62, y - 62, 124, 124); g.clip(); g.fillText(ch, x, y - 4); g.restore(); });
    g.font = `bold 41px ${FONT}`;
    data.words.forEach((w, i) => { const [x, y] = at(40 + i); g.fillText(w, x, y); });
    let [x, y] = at(47); g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill();
    [x, y] = at(48); g.beginPath();
    for (let k = 0; k < 8; k++) { const r = k % 2 ? 7 : 40, a = k * Math.PI / 4; g.lineTo(x + r * Math.sin(a), y - r * Math.cos(a)); }
    g.fill(); g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c);
    t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
    return t;
  }

  /* ---- bloom and final image ---------------------------------------- */
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const quadScene = new THREE.Scene(); quadScene.add(quad);
  const pass = (fragmentShader, u) => new THREE.ShaderMaterial({ vertexShader: GLSL.quadVertex, fragmentShader, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const target = depthBuffer => new THREE.WebGLRenderTarget(4, 4, { depthBuffer, type: depthBuffer ? THREE.UnsignedByteType : THREE.HalfFloatType });
  const main = target(true), nearA = target(false), nearB = target(false), farA = target(false), farB = target(false);
  const bright = pass(GLSL.brightFragment, { uMap: { value: null }, uStep: { value: new THREE.Vector2() } });
  const blur = pass(GLSL.blurFragment, { uMap: { value: null }, uStep: { value: new THREE.Vector2() } });
  const final = pass(GLSL.finalFragment, {
    uMap: { value: main.texture }, uNear: { value: nearA.texture }, uFar: { value: farA.texture },
    uStar: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2(1, 1) }, uUnit: { value: 1 },
    uStarGlow: { value: 0 }, uFlash: { value: 0 }, uTime: uniforms.uTime
  });
  function draw(material, to) { quad.material = material; renderer.setRenderTarget(to); renderer.render(quadScene, flat); }
  function soften(a, b, spread) {
    blur.uniforms.uMap.value = a.texture; blur.uniforms.uStep.value.set(spread / a.width, 0); draw(blur, b);
    blur.uniforms.uMap.value = b.texture; blur.uniforms.uStep.value.set(0, spread / a.height); draw(blur, a);
  }

  /* ---- greeting ------------------------------------------------------ */
  const page = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1), titleScene = new THREE.Scene(), title = new THREE.Group();
  const sweep = { value: 0 }, dot = { value: 2 }, TW = 1600, TH = 400;
  {
    const c = document.createElement('canvas'); c.width = TW; c.height = TH;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, TW, TH); g.textAlign = 'center'; g.textBaseline = 'middle';
    const spaced = (text, y, pitch) => [...text].forEach((ch, i) => g.fillText(ch, TW / 2 + (i - (text.length - 1) / 2) * pitch, y));
    const words = TEXT.text.replace(' ', '  ');
    g.font = `300 106px ${FONT}`; g.fillStyle = `rgb(${TEXT.color})`; g.shadowColor = 'rgba(255,170,40,.45)'; g.shadowBlur = 20;
    spaced(words, 100, 94);
    g.shadowBlur = 0; g.fillStyle = '#f3dc8e'; spaced(words, 100, 94);
    const line = g.createLinearGradient(40, 0, TW - 40, 0);
    [[0, '#000'], [.25, '#7a5c1e'], [.5, '#ffe7a8'], [.75, '#7a5c1e'], [1, '#000']].forEach(s => line.addColorStop(...s));
    g.fillStyle = line; g.fillRect(40, 209, TW - 80, 4);
    g.fillStyle = '#fff6da'; g.shadowColor = '#ffcf6a'; g.shadowBlur = 24; g.beginPath();
    for (let k = 0; k < 8; k++) { const r = k % 2 ? 6 : 28, a = k * Math.PI / 4; g.lineTo(TW / 2 + r * Math.sin(a), 211 - r * Math.cos(a)); }
    g.fill(); g.shadowBlur = 0;
    g.font = `300 50px ${FONT}`; g.fillStyle = '#7f93c4'; spaced(TEXT.note, 312, 42);

    const px = g.getImageData(0, 0, TW, TH).data, spots = [], grain = [];
    for (let y = 2; y < TH; y += 5) for (let x = 2; x < TW; x += 5) {
      const i = (y * TW + x) * 4;
      if (px[i] + px[i + 1] > 230) { spots.push(x / TW - .5, .5 - y / TH, 0); grain.push(Math.random(), Math.random(), Math.random()); }
    }
    const dust = new THREE.BufferGeometry();
    dust.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    dust.setAttribute('grain', new THREE.Float32BufferAttribute(grain, 3));
    const glow = { blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false };
    const texture = new THREE.CanvasTexture(c); texture.anisotropy = 4;
    title.add(
      new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ ...glow, uniforms: { uMap: { value: texture }, uSweep: sweep, uTime: uniforms.uTime }, vertexShader: GLSL.titleVertex, fragmentShader: GLSL.titleFragment })),
      new THREE.Points(dust, new THREE.ShaderMaterial({ ...glow, uniforms: { uSweep: sweep, uTime: uniforms.uTime, uPoint: dot }, vertexShader: GLSL.textVertex, fragmentShader: GLSL.textFragment })));
    title.children.forEach(o => { o.frustumCulled = false; });
    titleScene.add(title);
  }

  /* ---- sizing: 1 world unit = `unit` css pixels at the tree ------------ */
  const VIEW = 8.0;                         // world units from top to bottom
  let W = 1, H = 1, unit = 1, ratio = 1;
  function resize(quality) {
    W = Math.max(1, holder.clientWidth); H = Math.max(1, holder.clientHeight);
    ratio = Math.min(window.devicePixelRatio || 1, 2) * quality;
    if (W * H * ratio * ratio > 4.2e6) ratio = Math.sqrt(4.2e6 / (W * H));
    unit = Math.min(H / VIEW, W / 6.1);
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false);
    const w = Math.round(W * ratio), h = Math.round(H * ratio);
    main.setSize(w, h);
    [nearA, nearB].forEach(t => t.setSize(Math.ceil(w / 4), Math.ceil(h / 4)));
    [farA, farB].forEach(t => t.setSize(Math.ceil(w / 12), Math.ceil(h / 12)));
    camera.aspect = W / H;
    camera.fov = 2 * Math.atan(H / unit / 2 / SHOT.distance[0]) * 180 / Math.PI;
    camera.updateProjectionMatrix();
    uniforms.uFocal.value = h / 2 / Math.tan(camera.fov * Math.PI / 360);
    final.uniforms.uSize.value.set(W, H);
    page.left = -W / 2; page.right = W / 2; page.top = H / 2; page.bottom = -H / 2; page.updateProjectionMatrix();
    const end = unit * SHOT.distance[0] / SHOT.distance[1];
    const wide = Math.min(W * .94, Math.max(end * 4.65, Math.min(300, W * .9)));
    title.scale.set(wide, wide * TH / TW, 1);
    title.position.y = -Math.min(end * 3.86, H / 2 - wide * TH / TW * .47);
    dot.value = Math.max(1.3, wide / 330) * ratio;
  }

  /* ---- one frame ------------------------------------------------------- */
  const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const mix = (a, b, k) => a + (b - a) * k, starAt = new THREE.Vector3();
  function spinAt(t) {                       // integral of a rate that ramps up from zero
    const ramp = SHOT.spin_full - SHOT.spin_from, u = Math.max(0, t - SHOT.spin_from);
    return SHOT.spin_rate * (u < ramp ? u * u / ramp / 2 : u - ramp / 2);
  }
  function render(t, view) {
    uniforms.uTime.value = t;
    uniforms.uSpin.value = spinAt(t) + view.yaw;
    uniforms.uLit.value = .45 * smooth(7, 8.6, t) + .55 * smooth(10.5, 12.8, t);
    const pull = smooth(SHOT.pull[0], SHOT.pull[1], t);
    const look = mix(SHOT.look_at[0], SHOT.look_at[1], pull), far = mix(SHOT.distance[0], SHOT.distance[1], pull);
    camera.position.set(Math.sin(t * .21) * .10, SHOT.height + view.tilt + Math.sin(t * .17) * .05, far);
    camera.lookAt(0, look, 0); camera.updateMatrixWorld();

    renderer.setRenderTarget(main); renderer.clear(); renderer.render(world, camera);
    bright.uniforms.uMap.value = main.texture; bright.uniforms.uStep.value.set(1 / main.width, 1 / main.height);
    draw(bright, nearA); soften(nearA, nearB, 1);
    bright.uniforms.uMap.value = nearA.texture; bright.uniforms.uStep.value.set(.75 / nearA.width, .75 / nearA.height);
    draw(bright, farA); soften(farA, farB, 1); soften(farA, farB, 2);

    starAt.set(0, 5.60, 0).project(camera);
    const f = final.uniforms, since = t - SHOT.star_flash;
    f.uStar.value.set((starAt.x + 1) / 2 * W, (starAt.y + 1) / 2 * H);
    f.uUnit.value = unit * SHOT.distance[0] / far;
    f.uStarGlow.value = smooth(.1, .7, t);
    f.uFlash.value = (since < 0 ? smooth(-.35, 0, since) : Math.exp(-since * 2.6)) + .5 * Math.exp(-Math.pow((t - .3) * 5, 2));
    draw(final, null);

    sweep.value = Math.min(1, Math.max(0, (t - TEXT.sweep[0]) / (TEXT.sweep[1] - TEXT.sweep[0])));
    if (sweep.value > 0) renderer.render(titleScene, page);
  }
  return { render, resize, born };
};
