/* GLSL for the particle tree. All motion happens on the GPU: every particle
   knows its resting place, its pivot and the second it is born (from Python). */
window.TREE_SHADERS = {
  particleVertex: /* glsl */`
    attribute vec3 pivot, tint;
    attribute float born, glyph, kind, size, seed;
    uniform float uTime, uSpin, uFocal, uLit, uMaxPoint;
    varying vec3 vTint;
    varying float vGlyph, vGlow, vSolid;

    mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
    float ease(float u) { return 1. - pow(1. - u, 3.); }
    float spring(float u) { float v = u - 1.; return 1. + 2.7 * v * v * v + 1.7 * v * v; }
    bool is(float k) { return abs(kind - k) < .5; }

    void main() {
      float age = uTime - born;
      float s1 = fract(seed * .618), s2 = fract(seed * .377 + .2), s3 = fract(seed * .211 + .5);
      vec3 p = position, c = tint;
      float scale = 1., glow = .16, show = step(0., age);

      if (is(0.)) {                                   // snow and drifting words
        show = 1.;
        p.y = mod(p.y + 1.8 - uTime * (.10 + .22 * s1), 9.8) - 1.8;
        p.x += sin(uTime * (.25 + .4 * s2) + seed) * .22 + uTime * (s3 - .5) * .10;
        p.x = mod(p.x + 10., 20.) - 10.;
        p.z += cos(uTime * .3 + seed) * .2;
        float edge = smoothstep(-1.8, -1., p.y) * (1. - smoothstep(7., 8., p.y));
        float blink = .55 + .45 * sin(uTime * (.8 + 2.2 * s2) + seed * 1.7);
        if (glyph > 47.5) blink = pow(blink, 3.) * 1.5;
        c *= edge * mix(.2, 1., s1 * s1) * (.45 + .55 * blink) * smoothstep(-7., 3., p.z + 1.);
        if (glyph > 46.5) c = vec3(dot(c, vec3(.4))) * 1.6;      // dots and sparkles are white
        scale = glyph > 46.5 ? .36 + .3 * s3 : .7 + .4 * s3; glow = .15;
      } else if (is(1.)) {                            // star
        float u = clamp(age / .55, 0., 1.);
        p = pivot + (p - pivot) * spring(u);
        p.xz = turn(.75 * sin(uSpin) - uSpin) * p.xz; // never shows its thin edge
        c *= .74 + .30 * sin(uTime * (2. + 4. * s1) + seed);
        glow = .22;
      } else if (is(2.)) {                            // words bursting off the star
        float u = clamp(age / 1.5, 0., 1.);
        p = pivot + (p - pivot) * (.35 + 1.25 * ease(u));
        c *= (1. - smoothstep(.45, 1., u)) * smoothstep(0., .08, u) * (.4 + .6 * s1);
        glow = .3;
      } else if (is(3.)) {                            // needles swirl in and settle
        float u = clamp(age / (.45 + .35 * s1), 0., 1.), k = 1. - ease(u);
        p.xz = turn(-k * (1. + s2)) * p.xz * (1. + .32 * k);
        p.y += k * (.32 * s3 - .30);
        p += .012 * vec3(sin(uTime * 1.3 + seed), sin(uTime * 1.7 + seed * 2.), cos(uTime * 1.1 + seed));
        c = mix(c, vec3(1., .82, .3), .35 * k);
        c *= .92 + .16 * sin(uTime * 1.6 * (.5 + s1) + seed);
        c *= 1. + .22 * uLit;
        glow = .08 + .2 * k;
      } else if (is(4.)) {                            // gold words riding the growing edge
        float life = 1.05 + .5 * s1, u = clamp(age / life, 0., 1.);
        p.xz = turn(-(u - .4) * 1.5) * p.xz * (1.12 + .22 * s2 - .15 * u);
        p.y += .10 * (s3 - .5) - .22 * u;
        c *= smoothstep(0., .15, u) * (1. - smoothstep(.55, 1., u)) * step(u, .999);
        glow = .3;
      } else if (is(5.)) {                            // snowy ground
        float u = clamp(age / .7, 0., 1.);
        p.y -= .25 * (1. - ease(u));
        c *= u * mix(.5, 1.1, uLit) * (.85 + .25 * sin(uTime * (1. + 2. * s1) + seed));
        glow = .12;
      } else if (is(6.)) {                            // presents pop in with a flash
        float u = clamp(age / .5, 0., 1.);
        p = pivot + (p - pivot) * mix(.25, 1., spring(u));
        scale = mix(.4, 1., u);
        c = mix(c, vec3(1., .97, .9), .75 * pow(1. - u, 1.5));
        glow = .10 + .4 * (1. - u);
      } else if (is(7.)) {                            // garlands
        float u = clamp(age / .28, 0., 1.);
        scale = mix(1.4, 1., u);
        c = mix(vec3(1., .95, .75), c, .45 + .55 * u);
        c *= .9 + .25 * pow(.5 + .5 * sin(uTime * 2.2 - born * 9.), 4.);
        glow = .15 + .15 * (1. - u);
      } else if (is(8.)) {                            // baubles
        float u = clamp(age / .45, 0., 1.);
        p = pivot + (p - pivot) * spring(u);
        glow = .22;
      } else {                                        // fairy lights and glowing words
        float u = clamp(age / .4, 0., 1.);
        float tw = pow(.5 + .5 * sin(uTime * (1.1 + 2. * s1) + seed * 2.3), 2.);
        c *= u * (glyph < 47.5 ? .35 + 1.0 * smoothstep(.1, .5, tw) : .35 + .7 * tw);
        scale = .9 + .3 * tw * step(47.5, glyph); glow = .4;
      }

      p.xz = is(0.) ? p.xz : turn(uSpin) * p.xz;
      // the far side of the tree sits in shadow
      if (kind > 2.5 && !is(5.) && !is(6.)) c *= mix(.26, 1.0, smoothstep(-1.3, 1.1, p.z));

      vec4 mv = modelViewMatrix * vec4(p, 1.);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = min(size * scale * uFocal / -mv.z, uMaxPoint);
      if (show < .5 || max(c.r, max(c.g, c.b)) < .025) gl_Position = vec4(2., 2., 2., 1.);
      vTint = c; vGlyph = glyph; vGlow = glow; vSolid = is(6.) ? .30 : 0.;   // presents get a dark backing
    }`,

  particleFragment: /* glsl */`
    uniform sampler2D uAtlas;
    varying vec3 vTint;
    varying float vGlyph, vGlow, vSolid;
    void main() {
      vec2 cell = vec2(mod(vGlyph, 8.), floor(vGlyph / 8. + .01));
      float a = texture2D(uAtlas, (cell + gl_PointCoord) / 8.).a;
      if (a < .22 && vSolid < .1) discard;
      gl_FragColor = vec4(vTint * max(vSolid, min(1., a * 1.25)), vGlow);   // alpha carries the glow amount
    }`,

  quadVertex: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,

  brightFragment: /* glsl */`
    uniform sampler2D uMap; uniform vec2 uStep; varying vec2 vUv;
    void main() {
      vec3 sum = vec3(0.);
      for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) {
        vec4 t = texture2D(uMap, vUv + (vec2(x, y) - 1.5) * uStep);
        sum += t.rgb * t.a;
      }
      gl_FragColor = vec4(sum / 16., 1.);
    }`,

  blurFragment: /* glsl */`
    uniform sampler2D uMap; uniform vec2 uStep; varying vec2 vUv;
    void main() {
      vec3 sum = texture2D(uMap, vUv).rgb * .1964;
      sum += (texture2D(uMap, vUv + uStep * 1.411).rgb + texture2D(uMap, vUv - uStep * 1.411).rgb) * .2969;
      sum += (texture2D(uMap, vUv + uStep * 3.294).rgb + texture2D(uMap, vUv - uStep * 3.294).rgb) * .0945;
      sum += (texture2D(uMap, vUv + uStep * 5.176).rgb + texture2D(uMap, vUv - uStep * 5.176).rgb) * .0104;
      gl_FragColor = vec4(sum, 1.);
    }`,

  finalFragment: /* glsl */`
    uniform sampler2D uMap, uNear, uFar;
    uniform vec2 uStar, uSize;       // css pixels
    uniform float uUnit, uStarGlow, uFlash, uTime;
    varying vec2 vUv;
    float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = texture2D(uMap, vUv).rgb;
      c += texture2D(uNear, vUv).rgb * 1.2 + texture2D(uFar, vUv).rgb * 1.7;
      vec2 d = (vUv * uSize - uStar) / uUnit;
      float r = length(d), breathe = .88 + .12 * sin(uTime * 2.3);
      vec3 warm = vec3(1., .80, .38);
      c += warm * uStarGlow * breathe * (.13 * exp(-r * r * 3.) * .8 + .02 * exp(-r * 1.8));
      float rays = exp(-abs(d.y) * 34.) * exp(-abs(d.x) * 2.6) + exp(-abs(d.x) * 34.) * exp(-abs(d.y) * 3.6);
      c += vec3(1., .95, .82) * uFlash * (rays * .75 + .55 * exp(-r * r * 9.));
      c += (noise(gl_FragCoord.xy) - .5) / 255.;       // hides banding in the dark glows
      gl_FragColor = vec4(c, 1.);
    }`,

  textVertex: /* glsl */`
    attribute vec3 grain;            // random numbers
    uniform float uSweep, uTime, uPoint;
    varying float vFade;
    void main() {
      float at = position.x + .5;    // 0 left edge, 1 right edge
      float u = clamp((uSweep * 1.75 - at) / .75, 0., 1.), k = pow(1. - u, 2.);
      vec3 p = position;
      p.x += k * (.10 + .22 * grain.x);
      p.y += k * (grain.y - .5) * .9 + k * .10 * sin(grain.z * 40. + uTime * 3.);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      gl_PointSize = uPoint * (.7 + grain.z * .7);
      vFade = smoothstep(.02, .45, u) * (1. - smoothstep(.86, 1., u)) * (.4 + .6 * grain.x);
    }`,
  textFragment: /* glsl */`
    varying float vFade;
    void main() {
      float d = length(gl_PointCoord - .5);
      gl_FragColor = vec4(vec3(1., .93, .74) * vFade * smoothstep(.5, .15, d), 1.);
    }`,
  titleVertex: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  titleFragment: /* glsl */`
    uniform sampler2D uMap; uniform float uSweep, uTime; varying vec2 vUv;
    void main() {
      vec4 t = texture2D(uMap, vUv);
      float u = clamp((uSweep * 1.75 - vUv.x) / .75, 0., 1.);
      float shimmer = 1. + .35 * exp(-pow((fract(uTime * .11) * 1.8 - .4 - vUv.x) * 9., 2.));
      gl_FragColor = vec4(t.rgb * smoothstep(.72, 1., u) * shimmer, 1.);
    }`
};
