// Lightweight GPU WebGL shader overlay for cinematic combat effects.
// Renders radial shockwave displacement, chromatic aberration, directional heat/bloom glow,
// and dramatic contrast/vignette grading on a click-through canvas above the 2D VFX layer.
// Gracefully no-ops in non-browser environments, reduced-motion mode, or if WebGL is unavailable.

let glCanvas = null, gl = null, program = null, uLoc = null;
let raf = 0, last = 0, clock = 0, speed = 1, paused = false;
let vw = 0, vh = 0, dpr = 1;
let pulses = [];
let vignette = { strength: 0, start: 0, dur: 0, color: [0.08, 0.02, 0.03] };
let invertFlash = { start: 0, dur: 0, strength: 0, color: [0.98, 0.94, 0.88] };

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// Renders additive crimson/gold energy ripples, chromatic edge fringes, heat haze lines,
// vignette framing, and brief negative-space manga impact flashes.
const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uVigStrength;
uniform vec3 uVigColor;
uniform float uInvert;
uniform vec3 uInvertCol;
// Up to 4 simultaneous shockwave/slash distortion pulses:
// uPulsePos[i] = (nx, ny, ageNorm, intensity)
// uPulseMeta[i] = (radiusNorm, thickness, chroma, kind)  kind: 0=shock, 1=slashGlow, 2=cordBurst
// uPulseCol[i] = RGB primary wave/bloom color
uniform vec4 uPulsePos[4];
uniform vec4 uPulseMeta[4];
uniform vec3 uPulseCol[4];
uniform vec3 uPulseEdge[4];

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(1.0, uRes.y);
  vec3 col = vec3(0.0);
  float alpha = 0.0;

  // Cinematic crimson-ember vignette framing
  if (uVigStrength > 0.001) {
    vec2 dc = (uv - 0.5) * vec2(aspect * 0.85, 1.0);
    float d = length(dc);
    float v = smoothstep(0.26, 0.86, d) * uVigStrength;
    vec3 rimCol = mix(uVigColor, vec3(0.03, 0.0, 0.01), smoothstep(0.65, 1.05, d) * 0.55);
    col += rimCol * v * 1.15;
    alpha = max(alpha, v * 0.82);
  }

  // Manga impact flash (brief stark contrast burst)
  if (uInvert > 0.001) {
    float grain = hash(floor(uv * uRes * 0.35) + floor(uTime * 60.0));
    vec2 dc = uv - 0.5;
    float rays = abs(sin(atan(dc.y, dc.x) * 18.0 + uTime * 20.0));
    float mask = smoothstep(0.15, 0.9, rays) * uInvert;
    col += uInvertCol * (mask * 0.72 + grain * 0.14 * uInvert);
    alpha = max(alpha, mask * 0.62);
  }

  // Shockwave rings + chromatic fringe + hot crimson/amber bloom
  for (int i = 0; i < 4; i++) {
    vec4 p = uPulsePos[i];
    vec4 m = uPulseMeta[i];
    vec3 pc = uPulseCol[i];
    if (p.w <= 0.001) continue;

    float t = clamp(p.z, 0.0, 1.0);
    float fade = pow(1.0 - t, 1.45);
    vec2 d = (uv - p.xy) * vec2(aspect, 1.0);
    float dist = length(d);

    float rad = m.x * (0.16 + 0.84 * (1.0 - pow(1.0 - t, 2.8)));
    float thick = max(0.006, m.y * 0.56 * (1.1 - t * 0.45));
    float band = exp(-pow((dist - rad) / thick, 2.0));

    // Crisp chromatic edge separation along shockwave crest
    float bandR = exp(-pow((dist - (rad + m.z * 0.7)) / thick, 2.0));
    float bandG = exp(-pow((dist - rad) / (thick * 0.8), 2.0));
    float bandB = exp(-pow((dist - (rad - m.z * 0.7)) / thick, 2.0));
    vec3 waveCol = vec3(bandR * (0.3 + pc.r * 0.85), bandG * (0.14 + pc.g * 0.85) + band * 0.12, bandB * (0.12 + pc.b * 0.92));

    // Subtle localized center heat flash (fades fast so cel artwork stays clear)
    float core = exp(-dist * dist / max(0.0007, (m.x * 0.2) * (m.x * 0.2))) * (1.0 - smoothstep(0.0, 0.42, t));
    vec3 bloomCol = mix(pc, vec3(1.0, 0.92, 0.65), core);

    // Thin radial heat streaks for slashGlow / cordBurst
    float ang = atan(d.y, d.x);
    float streakFreq = m.w > 1.5 ? 16.0 : 10.0;
    float streak = m.w > 0.5 ? pow(abs(sin(ang * streakFreq + t * 9.0)), 6.0) * exp(-dist / max(0.05, m.x * 0.95)) * (1.0 - t * 0.9) : 0.0;

    if (uPulseEdge[i].x >= 0.0) {
      vec3 pe = uPulseEdge[i];
      float body = band * 0.85 + core * 0.6 + streak * 0.7;
      float rim = (bandR + bandB) * 0.5;
      float wgt = body + rim * 0.9;
      float a = clamp(wgt * p.w * fade, 0.0, 0.88);
      vec3 cc = (pc * body + pe * rim * 0.9) / max(0.001, wgt);
      col = mix(col, cc, a);
      alpha = max(alpha, a);
      continue;
    }
    vec3 contrib = (waveCol * 0.82 + bloomCol * core * 0.55 + mix(pc, vec3(1.0, 0.65, 0.3), 0.35) * streak * 0.65) * p.w * fade;
    col += contrib;
    alpha = max(alpha, clamp(length(contrib) * 0.62, 0.0, 0.56));
  }

  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
}
`;

function compile(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function ensureGL() {
  if (gl && glCanvas?.isConnected) return true;
  if (typeof document === 'undefined') return false;
  glCanvas = document.createElement('canvas');
  glCanvas.className = 'vfx-gl-canvas';
  glCanvas.setAttribute('aria-hidden', 'true');
  const ctx = glCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false })
    || glCanvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: false, antialias: false });
  if (!ctx || typeof ctx.createShader !== 'function') { glCanvas = null; return false; }
  gl = ctx;

  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) { destroyGL(); return false; }

  program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { destroyGL(); return false; }

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const posLoc = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  uLoc = {
    res: gl.getUniformLocation(program, 'uRes'),
    time: gl.getUniformLocation(program, 'uTime'),
    vigStrength: gl.getUniformLocation(program, 'uVigStrength'),
    vigColor: gl.getUniformLocation(program, 'uVigColor'),
    invert: gl.getUniformLocation(program, 'uInvert'),
    invertCol: gl.getUniformLocation(program, 'uInvertCol'),
    pulsePos: [0, 1, 2, 3].map(i => gl.getUniformLocation(program, `uPulsePos[${i}]`)),
    pulseMeta: [0, 1, 2, 3].map(i => gl.getUniformLocation(program, `uPulseMeta[${i}]`)),
    pulseCol: [0, 1, 2, 3].map(i => gl.getUniformLocation(program, `uPulseCol[${i}]`)),
    pulseEdge: [0, 1, 2, 3].map(i => gl.getUniformLocation(program, `uPulseEdge[${i}]`)),
  };

  document.body.append(glCanvas);
  sizeGL();
  return true;
}

function sizeGL() {
  if (!glCanvas || !gl) return;
  dpr = Math.min(1.5, window.devicePixelRatio || 1);
  vw = window.innerWidth;
  vh = window.innerHeight;
  glCanvas.width = Math.max(1, Math.round(vw * dpr));
  glCanvas.height = Math.max(1, Math.round(vh * dpr));
  glCanvas.style.width = vw + 'px';
  glCanvas.style.height = vh + 'px';
  gl.viewport(0, 0, glCanvas.width, glCanvas.height);
}
const onResize = () => { if (glCanvas) sizeGL(); };

function destroyGL() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  paused = false;
  if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
  if (glCanvas) glCanvas.remove();
  glCanvas = null; gl = null; program = null; uLoc = null;
}

function startLoop() {
  if (raf || paused) return;
  last = performance.now();
  if (typeof window !== 'undefined') window.addEventListener('resize', onResize, { passive: true });
  raf = requestAnimationFrame(tick);
}

function tick(now) {
  raf = 0;
  if (!gl || paused) return;
  const rawDt = Math.max(0, Math.min(50, now - last));
  last = now;
  clock += rawDt * speed;

  pulses = pulses.filter(p => clock < p.start + p.dur);
  const vigActive = vignette.dur > 0 && clock < vignette.start + vignette.dur;
  const invActive = invertFlash.dur > 0 && clock < invertFlash.start + invertFlash.dur;

  if (!pulses.length && !vigActive && !invActive) {
    destroyGL();
    return;
  }

  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);

  gl.uniform2f(uLoc.res, vw || 1, vh || 1);
  gl.uniform1f(uLoc.time, clock * 0.001);

  let vigVal = 0;
  if (vigActive) {
    const p = Math.max(0, (clock - vignette.start) / vignette.dur);
    vigVal = vignette.strength * Math.sin(Math.PI * Math.min(1, p));
  }
  gl.uniform1f(uLoc.vigStrength, vigVal);
  gl.uniform3f(uLoc.vigColor, vignette.color[0], vignette.color[1], vignette.color[2]);

  let invVal = 0;
  if (invActive) {
    const p = Math.max(0, (clock - invertFlash.start) / invertFlash.dur);
    invVal = invertFlash.strength * (1 - p);
  }
  gl.uniform1f(uLoc.invert, invVal);
  const ic = invertFlash.color ?? [0.98, 0.94, 0.88];
  gl.uniform3f(uLoc.invertCol, ic[0], ic[1], ic[2]);

  for (let i = 0; i < 4; i++) {
    const item = pulses[i];
    if (!item || clock < item.start) {
      gl.uniform4f(uLoc.pulsePos[i], 0, 0, 0, 0);
      gl.uniform4f(uLoc.pulseMeta[i], 0.1, 0.02, 0.005, 0);
      gl.uniform3f(uLoc.pulseCol[i], 0.95, 0.22, 0.18);
      gl.uniform3f(uLoc.pulseEdge[i], -1, 0, 0);
      continue;
    }
    const age = (clock - item.start) / item.dur;
    const nx = vw ? item.x / vw : 0.5;
    const ny = vh ? 1 - item.y / vh : 0.5;
    const c = item.color ?? [0.95, 0.22, 0.18];
    gl.uniform4f(uLoc.pulsePos[i], nx, ny, age, item.intensity);
    gl.uniform4f(uLoc.pulseMeta[i], item.radius, item.thickness, item.chroma, item.kind);
    gl.uniform3f(uLoc.pulseCol[i], c[0], c[1], c[2]);
    const edge = item.edge;
    gl.uniform3f(uLoc.pulseEdge[i], edge ? edge[0] : -1, edge ? edge[1] : 0, edge ? edge[2] : 0);
  }

  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  raf = requestAnimationFrame(tick);
}

export function glPulse(x, y, {
  dur = 420,
  delay = 0,
  radius = 0.26,
  thickness = 0.032,
  chroma = 0.016,
  intensity = 1.0,
  kind = 0,
  color = [0.95, 0.22, 0.18],
  edge = null,
} = {}) {
  if (reduced() || !ensureGL()) return false;
  if (pulses.length >= 4) pulses.shift();
  pulses.push({ x, y, start: clock + delay, dur, radius, thickness, chroma, intensity, kind, color, edge });
  startLoop();
  return true;
}

export function glVignette({ dur = 700, delay = 0, strength = 0.72, color = [0.06, 0.01, 0.02] } = {}) {
  if (reduced() || !ensureGL()) return false;
  vignette = { start: clock + delay, dur, strength, color };
  startLoop();
  return true;
}

export function glImpactFlash({ dur = 110, delay = 0, strength = 0.9, color = [0.98, 0.94, 0.88] } = {}) {
  if (reduced() || !ensureGL()) return false;
  invertFlash = { start: clock + delay, dur, strength, color };
  startLoop();
  return true;
}

export function glSetPlayback({ speed: nextSpeed, paused: nextPaused } = {}) {
  if (Number.isFinite(nextSpeed)) speed = Math.max(0.1, Math.min(3, nextSpeed));
  if (typeof nextPaused === 'boolean' && nextPaused !== paused) {
    paused = nextPaused;
    if (paused && raf) { cancelAnimationFrame(raf); raf = 0; }
    else if (!paused && gl && (pulses.length || vignette.dur > 0 || invertFlash.dur > 0)) startLoop();
  }
}

export function glCancel() {
  pulses = [];
  vignette = { strength: 0, start: 0, dur: 0, color: [0.08, 0.02, 0.03] };
  invertFlash = { start: 0, dur: 0, strength: 0, color: [0.98, 0.94, 0.88] };
  destroyGL();
}

export function glIsActive() {
  return Boolean(glCanvas?.isConnected && (pulses.length || vignette.dur > 0 || invertFlash.dur > 0));
}
