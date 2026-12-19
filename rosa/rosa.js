/* ==========================================================================
   Rosa — adaptación a HTML5 Canvas 2D de Rosa.py (Pygame + NumPy).
   Motor generativo: mismas constantes, misma geometría paramétrica de pétalos,
   mismos tiempos, rampas de color, polvo luminoso, destellos y resplandor.
   El original (Rosa.py) se conserva intacto en la carpeta principal.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- Acceso: solo con la llave de ECLIPSE ---------- */
  const llave = window.EclipseSello && window.EclipseSello.currentKey();
  if (!llave) { location.replace('../index.html'); return; }
  window.EclipseSello.setFlag('finalUnlocked');

  /* ---------- Constantes de Rosa.py ---------- */
  const SPEED = 1.0;
  const GLOW = 1.0;
  const FINAL_MESSAGE = 'Gracias por acompañarme en este viaje de amor';

  const FONT_NAMES = '"DejaVu Sans Mono", Consolas, Menlo, "Courier New", monospace';
  const TEXT_FONT_NAMES = 'Georgia, Palatino, "Palatino Linotype", Garamond, "Times New Roman", "DejaVu Serif", serif';

  const WORDS = ['love', 'bloom()', 'import love', 'dream()', 'grow()',
                 'while True:', 'hope', 'life', 'beautiful', 'create()'];
  // "♥️" del original; con U+FE0E el corazón se dibuja como texto y toma el color de la rampa
  const SYMBOLS = ['*', '+', '.', '\u2665\uFE0E'];
  const STEM_SYMBOLS = ['|', '(', ')'];

  const COLOR_OUTER = [225, 25, 55];
  const COLOR_MIDDLE = [255, 60, 150];
  const COLOR_INNER = [255, 170, 205];
  const COLOR_CENTER = [255, 205, 100];
  const COLOR_GREEN = [30, 200, 120];
  const COLOR_SPARK = [255, 232, 240];
  const TEXT_COLOR = 'rgb(255,205,220)';

  const T_STEM = [0.8, 4.8];
  const T_LEAF = [3.5, 8.0];
  const T_SEPAL = [5.0, 7.0];
  const T_OUTER = [6.5, 11.0];
  const T_INNER = [9.5, 14.5];
  const T_CENTER = [13.0, 16.0];
  const OPEN_START = 16.5;
  const OPEN_DUR = 7.0;

  const VW = 1000, VH = 800;
  const HEAD_X = 500.0, HEAD_Y = 265.0;
  const UNIT = 175.0;
  const STEM_BASE_Y = 715.0;
  const STEM_BOW = 34.0;
  const STEM_SWAY = 5.0;
  const TILT_CLOSED = 0.45, TILT_OPEN = 0.85;

  const TOKENS = WORDS.concat(SYMBOLS, STEM_SYMBOLS);
  const PY_LEN = WORDS.map((w) => w.length).concat([1, 1, 1, 2], [1, 1, 1]); // len() en Python ("♥️" = 2)
  const WORD_IDS = WORDS.map((_, i) => i);
  const LONG_IDS = WORD_IDS.filter((i) => PY_LEN[i] > 8);
  const SHORT_IDS = WORD_IDS.filter((i) => PY_LEN[i] <= 8);
  const SYM_IDS = SYMBOLS.map((_, i) => WORDS.length + i);
  const STEM_IDS = STEM_SYMBOLS.map((_, i) => WORDS.length + SYMBOLS.length + i);
  const SINGLE = PY_LEN.map((l) => l === 1);
  const GROW_ID = TOKENS.indexOf('grow()');

  const SIZES = [8, 9, 10, 11, 13, 15, 17, 19];
  const NSZ = SIZES.length;
  const PALETTE_BASE = [COLOR_OUTER, COLOR_MIDDLE, COLOR_INNER, COLOR_CENTER, COLOR_GREEN];
  const NPAL = PALETTE_BASE.length;
  const PAL_OUTER = 0, PAL_MIDDLE = 1, PAL_INNER = 2, PAL_CENTER = 3, PAL_GREEN = 4;
  const NLV = 8;

  const LAYER_A0_CLOSED = [0.70, 0.60, 0.48, 0.36, 0.26, 1.75];
  const LAYER_A0_OPEN = [1.30, 1.05, 0.80, 0.55, 0.30, 2.45];
  const LAYER_CURL_CLOSED = [-1.30, -1.15, -0.95, -0.75, -0.55, -0.25];
  const LAYER_CURL_OPEN = [0.50, 0.40, 0.25, 0.10, 0.00, 0.45];
  const LAYER_LEN = [1.00, 0.86, 0.70, 0.54, 0.40, 0.46];
  const LAYER_W = [0.66, 0.54, 0.44, 0.35, 0.27, 0.13];
  const LAYER_R0 = [0.30, 0.24, 0.18, 0.13, 0.08, 0.16];
  const LAYER_R0_CLOSED = [0.20, 0.16, 0.12, 0.09, 0.06, 0.12];
  const LAYER_Z0 = [0.0, 0.0, 0.0, 0.0, 0.0, -0.08];
  const LAYER_DELAY = [0.0, 1.5, 3.0, 4.5, 6.0, 0.0];
  const LAYER_COUNT = [5, 5, 4, 4, 3, 5];
  const LAYER_PHASE = [0.0, 0.63, 0.30, 1.05, 0.50, 0.31];
  const LAYER_GRID = [[15, 10], [12, 9], [10, 8], [8, 7], [7, 5], [6, 4]];
  const LAYER_EDGE = [26, 24, 20, 16, 12, 8];
  const LAYER_PAL = [PAL_OUTER, PAL_MIDDLE, PAL_MIDDLE, PAL_INNER, PAL_INNER, PAL_GREEN];
  const TOTAL_OPEN = OPEN_DUR + Math.max.apply(null, LAYER_DELAY);
  const T_TEXT = OPEN_START + TOTAL_OPEN + 0.5;

  const LEAVES = [[0.20, -1, 0.95, 0.30], [0.30, +1, 0.95, 0.26],
                  [0.43, -1, 0.80, 0.40], [0.52, +1, 0.78, 0.36]];
  const LEAF_H = LEAVES.map((l) => l[0]);
  const LEAF_SIDE = LEAVES.map((l) => l[1]);
  const LEAF_LEN = LEAVES.map((l) => l[2]);
  const LEAF_LIFT = LEAVES.map((l) => l[3]);

  const STEM = 0, LEAF = 1, PETAL = 2, CENTER = 3;
  const GOLDEN = Math.PI * (3.0 - Math.sqrt(5.0));
  const DEG = 180 / Math.PI;
  const TAU = Math.PI * 2;

  /* ---------- Utilidades matemáticas (equivalentes a NumPy) ---------- */
  const clip = (x, a, b) => (x < a ? a : x > b ? b : x);
  function smoothstep(x) { x = clip(x, 0, 1); return x * x * (3 - 2 * x); }
  function smootherstep(x) { x = clip(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); }
  function widthProfile(u) {
    u = clip(u, 1e-4, 1.0);
    return 1.2 * Math.pow(Math.sin(Math.PI * u), 0.45) * (0.55 + 0.45 * u);
  }
  const pmod = (a, b) => ((a % b) + b) % b; // módulo de Python (siempre positivo)

  function makeRamp(base) {
    const ramp = [];
    for (let i = 0; i < NLV; i++) {
      const t = i / (NLV - 1);
      let col;
      if (t <= 0.72) {
        const k = 0.16 + 0.84 * (t / 0.72);
        col = base.map((ch) => Math.trunc(ch * k));
      } else {
        const m = (t - 0.72) / 0.28 * 0.75;
        col = base.map((ch, j) => Math.trunc(ch + (COLOR_SPARK[j] - ch) * m));
      }
      ramp.push(`rgb(${col[0]},${col[1]},${col[2]})`);
    }
    return ramp;
  }
  const RAMPS = PALETTE_BASE.map(makeRamp);

  /* ---------- Generador aleatorio (como random / numpy.random) ---------- */
  const rnd = Math.random;
  const choice = (arr) => arr[(rnd() * arr.length) | 0];
  const uniform = (a, b) => a + (b - a) * rnd();
  function normal(mu, sigma) {
    let u = 0, v = 0;
    while (u === 0) u = rnd();
    while (v === 0) v = rnd();
    return mu + sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  }

  /* ---------- Calidad según el dispositivo ---------- */
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory; // Safari (iPhone) no lo informa
  let tier = 'alta';
  // Móviles: gama media por defecto; baja solo si el dispositivo es claramente modesto.
  // Si aun así no alcanza, adaptQuality() reduce resolución y frecuencia del resplandor.
  if (coarse) tier = (cores <= 4 || (memory !== undefined && memory <= 3)) ? 'baja' : 'media';
  else if (cores < 4) tier = 'media';
  const DENSITY = { alta: 0.85, media: 0.72, baja: 0.6 }[tier];
  let renderScaleMax = { alta: 2, media: 2, baja: 1.5 }[tier];
  let glowEvery = tier === 'baja' ? 3 : 2;

  /* ---------- Lienzo y encuadre ---------- */
  const cv = document.getElementById('rosa');
  const ctx = cv.getContext('2d', { alpha: false });
  const replay = document.getElementById('repetir');

  let W = 0, H = 0, dpr = 1, R = 1, offX = 0, offY = 0;
  let viewW = VW, viewX0 = 0;
  let messageLines = [FINAL_MESSAGE];

  function layout() {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, renderScaleMax);
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    // En pantallas verticales se encuadra la zona central del lienzo virtual (la rosa ocupa x≈250–750)
    viewW = clip(VH * (W / H), 580, VW);
    viewX0 = (VW - viewW) / 2;
    const k = Math.min(W / viewW, H / VH);
    R = k * dpr;
    offX = (cv.width - viewW * R) / 2 - viewX0 * R;
    offY = (cv.height - VH * R) / 2;

    // Mensaje final: una línea si cabe; si no, dos líneas equilibradas
    ctx.font = `italic 27px ${TEXT_FONT_NAMES}`;
    if (ctx.measureText(FINAL_MESSAGE).width <= viewW - 50) {
      messageLines = [FINAL_MESSAGE];
    } else {
      const words = FINAL_MESSAGE.split(' ');
      let best = null;
      for (let i = 1; i < words.length; i++) {
        const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
        const w = Math.max(ctx.measureText(a).width, ctx.measureText(b).width);
        if (!best || w < best.w) best = { w, lines: [a, b] };
      }
      messageLines = best.lines;
    }
    resetGlyphs();
    setupGlow();
  }

  /* ---------- Caché de glifos en atlas (equivale a GlyphCache) ---------- */
  // Páginas pequeñas: cada glifo nuevo obliga al navegador a volver a subir su página a la GPU,
  // y subir 512×512 cuesta ~16 veces menos que 2048×2048 (en móviles era la causa de los tirones).
  // El tamaño crece solo si el glifo más ancho posible no cabe con holgura (pantallas muy grandes).
  // La memoria total se mantiene en el mismo tope de antes: 4 × 2048² píxeles.
  let ATLAS_SIZE = 512, MAX_ATLASES = 64;
  let atlases = [], shelfX = 0, shelfY = 0, shelfH = 0, glyphCache = new Map();

  function resetGlyphs() {
    const longest = Math.max(...TOKENS.map((t) => t.length));
    const widest = longest * 0.7 * SIZES[NSZ - 1] * R + 8;
    ATLAS_SIZE = widest * 3 <= 512 ? 512 : widest * 3 <= 1024 ? 1024 : 2048;
    MAX_ATLASES = 4 * (2048 / ATLAS_SIZE) ** 2;
    atlases = [];
    glyphCache = new Map();
    newAtlas();
  }
  function newAtlas() {
    const c = document.createElement('canvas');
    c.width = ATLAS_SIZE; c.height = ATLAS_SIZE;
    const x = c.getContext('2d');
    x.textAlign = 'left';
    x.textBaseline = 'middle';
    atlases.push({ canvas: c, ctx: x });
    shelfX = 0; shelfY = 0; shelfH = 0;
  }
  function makeGlyph(key, tok, sz, pal, lv) {
    const px = Math.max(4, SIZES[sz] * R);
    let a = atlases[atlases.length - 1];
    const x = a.ctx;
    x.font = `${px.toFixed(2)}px ${FONT_NAMES}`;
    const text = TOKENS[tok];
    const w = Math.ceil(x.measureText(text).width) + 4;
    const h = Math.ceil(px * 1.3) + 4;
    if (shelfX + w > ATLAS_SIZE) { shelfX = 0; shelfY += shelfH; shelfH = 0; }
    if (shelfY + h > ATLAS_SIZE) {
      if (atlases.length >= MAX_ATLASES) { resetGlyphs(); }
      else newAtlas();
      a = atlases[atlases.length - 1];
      a.ctx.font = `${px.toFixed(2)}px ${FONT_NAMES}`;
    }
    const gx = shelfX, gy = shelfY;
    a.ctx.fillStyle = RAMPS[pal][lv];
    a.ctx.fillText(text, gx + 2, gy + h / 2);
    shelfX += w;
    shelfH = Math.max(shelfH, h);
    const g = { c: a.canvas, x: gx, y: gy, w, h };
    glyphCache.set(key, g);
    return g;
  }

  /* ---------- Resplandor (apply_glow) ---------- */
  let glowSmall, glowTiny, glowOut, glowSteps = [], glowFrame = 0, glowReady = false;
  function mkCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  function setupGlow() {
    // Igual que el original: escala 1/5 y 1/16 del lienzo virtual
    const sw = cv.width / (5 * R), sh = cv.height / (5 * R);
    const tw = cv.width / (16 * R), th = cv.height / (16 * R);
    glowSmall = mkCanvas(sw, sh);
    glowTiny = mkCanvas(tw, th);
    glowOut = mkCanvas(sw, sh);
    glowSteps = [];
    let w = cv.width / 2, h = cv.height / 2;
    while (w > glowSmall.width * 1.6) { glowSteps.push(mkCanvas(w, h)); w /= 2; h /= 2; }
    glowReady = false;
  }
  function downscale(src, dst) {
    const x = dst.getContext('2d');
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    x.globalCompositeOperation = 'copy';
    x.globalAlpha = 1;
    x.drawImage(src, 0, 0, dst.width, dst.height);
  }
  function applyGlow(strength) {
    if (strength <= 0.02) return;
    if (!glowReady || glowFrame % glowEvery === 0) {
      let src = cv;
      for (const s of glowSteps) { downscale(src, s); src = s; }
      downscale(src, glowSmall);
      downscale(glowSmall, glowTiny);
      const o = glowOut.getContext('2d');
      o.imageSmoothingEnabled = true;
      o.globalCompositeOperation = 'copy';
      o.globalAlpha = Math.min(1, 0.40 * strength);
      o.drawImage(glowSmall, 0, 0);
      o.globalCompositeOperation = 'lighter';
      o.globalAlpha = Math.min(1, 0.60 * strength);
      o.drawImage(glowTiny, 0, 0, glowOut.width, glowOut.height);
      o.drawImage(glowTiny, 0, 0, glowOut.width, glowOut.height);
      glowReady = true;
    }
    glowFrame++;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(glowOut, 0, 0, cv.width, cv.height);
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ---------- Mundo (World.build) ---------- */
  let N = 0, nCenter = 0;
  let kind, grp, U, V, tok, size, pal, lvl0, t1, single;
  let glLayer, glPhi, glPh, glWo, coreGroup, nGroups;
  let iStem, iLeaf, iPetal, iCenter;
  let dur, appear, sx, sy, dAmp, dW1, dW2, dP1, dP2, swirl, twW, twPh, rotJit;
  let X, Y, Dp, Ang, Bump, PX, PY, DEP, LVL, order;
  let du = null, sparkles = [], sparkAcc = 0;
  const ND = 130;

  function build() {
    const sd = Math.sqrt(DENSITY);
    const rows = [];
    const push = (k, g, u, v, t, s, p, l, tt) => rows.push([k, g, u, v, t, s, p, l, tt]);

    const pickPetalToken = (s) => {
      const r = rnd();
      if (s >= 5 && r < 0.48) return choice(WORD_IDS);
      if (s >= 3 && r < 0.38) return choice(SHORT_IDS);
      if (s >= 2 && r < 0.20) return choice(SHORT_IDS);
      return choice(SYM_IDS.concat(SYM_IDS.slice(0, 3)));
    };
    const pickSmallToken = (s) => {
      const r = rnd();
      if (s >= 3 && r < 0.35 && SHORT_IDS.length) return choice(SHORT_IDS);
      return choice(SYM_IDS);
    };
    const pickStemToken = (s) => {
      const r = rnd();
      if (s >= 1 && r < 0.08) return GROW_ID;
      if (r < 0.62) return choice(STEM_IDS);
      return choice(SYM_IDS.slice(0, 3));
    };

    // Tallo
    const n = Math.max(40, Math.trunc(330 * DENSITY));
    for (let i = 0; i < n; i++) {
      const h = (i + rnd()) / n;
      const edge = rnd() < 0.45;
      const v = edge ? choice([-1, 1]) * uniform(0.85, 1.0) : uniform(-0.8, 0.8);
      const s = choice([0, 1, 1, 2]);
      const lv = (edge ? 4.2 : 2.6) + rnd() * 0.9 + 0.5 * h;
      const tt = T_STEM[0] + (T_STEM[1] - T_STEM[0]) * (0.92 * h + 0.08 * rnd());
      push(STEM, 0, h, v, pickStemToken(s), s, PAL_GREEN, lv, tt);
    }

    // Hojas
    for (let li = 0; li < LEAVES.length; li++) {
      const nu = Math.max(4, Math.trunc(11 * sd)), nv = Math.max(3, Math.trunc(7 * sd));
      const frac = li / LEAVES.length;
      const leafT1 = (u) => T_LEAF[0] + (T_LEAF[1] - T_LEAF[0]) * Math.min(1.0, 0.75 * frac + 0.13 * u + 0.12 * rnd());
      for (let iu = 0; iu < nu; iu++) {
        for (let iv = 0; iv < nv; iv++) {
          const u = 0.06 + 0.94 * ((iu + rnd()) / nu);
          const v = -0.88 + 1.76 * ((iv + rnd()) / nv);
          const s = choice([1, 2, 2, 3]);
          push(LEAF, li, u, v, pickSmallToken(s), s, PAL_GREEN, 2.0 + 1.6 * u + rnd() * 0.9, leafT1(u));
        }
      }
      const ne = Math.max(5, Math.trunc(12 * sd));
      for (const sgn of [-1, 1]) {
        for (let j = 0; j < ne; j++) {
          const u = 0.10 + 0.88 * ((j + rnd()) / ne);
          const s = choice([2, 2, 3]);
          push(LEAF, li, u, sgn * 0.98, pickSmallToken(s), s, PAL_GREEN, 4.2 + rnd() * 0.9, leafT1(u));
        }
      }
      const nvein = Math.max(5, Math.trunc(9 * sd));
      for (let j = 0; j < nvein; j++) {
        const u = 0.06 + 0.90 * ((j + rnd()) / nvein);
        const s = choice([1, 2]);
        push(LEAF, li, u, uniform(-0.06, 0.06), pickSmallToken(s), s, PAL_GREEN, 4.6 + rnd() * 0.7, leafT1(u));
      }
    }

    // Pétalos y sépalos
    const gl = { layer: [], phi: [], ph: [], wo: [] };
    const outerGroups = LAYER_COUNT[0] + LAYER_COUNT[1];
    const innerGroups = LAYER_COUNT[2] + LAYER_COUNT[3] + LAYER_COUNT[4];
    let outerRank = 0, innerRank = 0;
    const SIZE_OPTS = { 0: [3, 4, 4, 5, 5, 6], 1: [3, 4, 4, 5, 5], 2: [2, 3, 3, 4, 4], 3: [2, 2, 3, 3, 4], 4: [1, 2, 2, 3], 5: [2, 3, 3] };
    for (let k = 0; k < 6; k++) {
      const nPet = LAYER_COUNT[k];
      const gu = Math.max(3, Math.round(LAYER_GRID[k][0] * sd));
      const gv = Math.max(2, Math.round(LAYER_GRID[k][1] * sd));
      const ne = Math.max(3, Math.floor(Math.trunc(LAYER_EDGE[k] * sd) / 2));
      for (let i = 0; i < nPet; i++) {
        const g = gl.layer.length;
        gl.layer.push(k);
        gl.phi.push(LAYER_PHASE[k] + TAU * i / nPet + uniform(-0.12, 0.12));
        gl.ph.push(uniform(0, TAU));
        gl.wo.push(k * 0.28 + rnd() * 0.25);
        let rank;
        if (k <= 1) { rank = outerRank / outerGroups; outerRank++; }
        else if (k <= 4) { rank = innerRank / innerGroups; innerRank++; }
        else rank = i / nPet;

        const launch = (u, edge) => {
          let ws, we, f;
          if (k === 5) { [ws, we] = T_SEPAL; f = 0.7 * rank + 0.3 * rnd(); }
          else if (k <= 1) {
            [ws, we] = T_OUTER;
            f = edge ? 0.5 * rank + 0.12 * rnd() : 0.38 + 0.62 * (0.7 * rank + 0.3 * rnd());
          } else { [ws, we] = T_INNER; f = 0.75 * rank + 0.15 * u + 0.10 * rnd(); }
          return ws + (we - ws) * Math.min(f, 1.0);
        };
        const baseSize = (edge) => Math.min(choice(SIZE_OPTS[k]) + (edge ? 1 : 0), NSZ - 1);
        const palFor = () => ((k < 5 && rnd() < 0.10) ? PAL_INNER : LAYER_PAL[k]);

        for (let iu = 0; iu < gu; iu++) {
          for (let iv = 0; iv < gv; iv++) {
            const u = 0.06 + 0.94 * ((iu + rnd()) / gu);
            const v = -0.93 + 1.86 * ((iv + rnd()) / gv);
            let s = baseSize(false);
            const t = k < 5 ? pickPetalToken(s) : pickSmallToken(s);
            if (LONG_IDS.includes(t)) s = Math.min(s, 3);
            const lv = (0.8 + 3.4 * Math.pow(u, 1.3) + rnd() * 0.7) * (k >= 3 ? 0.85 : 1.0);
            push(PETAL, g, u, v, t, s, palFor(), lv, launch(u, false));
          }
        }
        for (const sgn of [-1, 1]) {
          for (let j = 0; j < ne; j++) {
            const u = 0.12 + 0.86 * ((j + rnd()) / ne);
            let s = baseSize(true);
            const t = k < 5 ? pickPetalToken(s) : pickSmallToken(s);
            if (LONG_IDS.includes(t)) s = Math.min(s, 3);
            const lv = 3.4 + 1.4 * u + rnd() * 0.6;
            push(PETAL, g, u, sgn * 0.99, t, s, palFor(), lv, launch(u, true));
          }
        }
      }
    }

    // Centro dorado
    nCenter = Math.max(30, Math.trunc(100 * DENSITY));
    for (let k = 0; k < nCenter; k++) {
      const s = choice([1, 2, 2, 3]);
      const r = rnd();
      const p = r < 0.70 ? PAL_CENTER : (r < 0.90 ? PAL_INNER : PAL_MIDDLE);
      const tt = T_CENTER[0] + (T_CENTER[1] - T_CENTER[0]) * (0.85 * k / nCenter + 0.15 * rnd());
      push(CENTER, 0, k, 0.0, pickSmallToken(s), s, p, 3.4 + rnd() * 1.6, tt);
    }

    N = rows.length;
    kind = new Int8Array(N); grp = new Int16Array(N); U = new Float32Array(N); V = new Float32Array(N);
    tok = new Int8Array(N); size = new Int8Array(N); pal = new Int8Array(N);
    lvl0 = new Float32Array(N); t1 = new Float32Array(N); single = new Uint8Array(N);
    rows.forEach((r, i) => {
      kind[i] = r[0]; grp[i] = r[1]; U[i] = r[2]; V[i] = r[3]; tok[i] = r[4];
      size[i] = r[5]; pal[i] = r[6]; lvl0[i] = r[7]; t1[i] = r[8]; single[i] = SINGLE[r[4]] ? 1 : 0;
    });

    nGroups = gl.layer.length;
    glLayer = Int8Array.from(gl.layer); glPhi = Float64Array.from(gl.phi);
    glPh = Float64Array.from(gl.ph); glWo = Float64Array.from(gl.wo);
    coreGroup = gl.layer.indexOf(4);

    const idx = (kk) => Int32Array.from(rows.map((r, i) => (r[0] === kk ? i : -1)).filter((i) => i >= 0));
    iStem = idx(STEM); iLeaf = idx(LEAF); iPetal = idx(PETAL); iCenter = idx(CENTER);

    const F = () => new Float32Array(N);
    dur = F(); appear = F(); sx = F(); sy = F(); dAmp = F(); dW1 = F(); dW2 = F(); dP1 = F(); dP2 = F();
    swirl = F(); twW = F(); twPh = F(); rotJit = F();
    // Las posiciones de espera se reparten por la zona visible (en vertical, el centro del lienzo)
    const x0 = viewX0 + 30, x1 = viewX0 + viewW - 30;
    for (let i = 0; i < N; i++) {
      dur[i] = uniform(1.5, 2.8);
      appear[i] = t1[i] - 1.1;
      if (rnd() < 0.07 && kind[i] !== STEM) appear[i] = Math.min(appear[i], uniform(0.2, 3.0));
      if (kind[i] === STEM) {
        sx[i] = HEAD_X + normal(0, 150 * viewW / VW);
        sy[i] = VH + uniform(10, 70);
        rotJit[i] = uniform(-6, 6);
      } else {
        sx[i] = uniform(x0, x1);
        sy[i] = uniform(30, VH - 30);
        rotJit[i] = uniform(-18, 18);
      }
      dAmp[i] = uniform(6, 26);
      dW1[i] = uniform(0.25, 0.9); dW2[i] = uniform(0.25, 0.9);
      dP1[i] = uniform(0, TAU); dP2[i] = uniform(0, TAU);
      swirl[i] = uniform(-0.35, 0.35);
      twW[i] = uniform(1.2, 3.5); twPh[i] = uniform(0, TAU);
    }
    X = F(); Y = F(); Dp = F(); Ang = F(); Bump = F(); PX = F(); PY = F(); DEP = F(); LVL = F();
    order = new Int32Array(N);
    for (let i = 0; i < N; i++) order[i] = i;

    // Polvo luminoso
    const colors = [COLOR_SPARK, COLOR_INNER, COLOR_CENTER, COLOR_MIDDLE];
    const probs = [0.35, 0.65, 0.85, 1.0];
    du = [];
    for (let i = 0; i < ND; i++) {
      const orbit = i >= ND / 2;
      const r = rnd();
      du.push({
        orbit,
        x: uniform(viewX0, viewX0 + viewW), y: uniform(0, VH),
        vy: uniform(5, 16), amp: uniform(8, 30), w: uniform(0.2, 0.7),
        ph: uniform(0, TAU), tw: uniform(0.8, 2.6), th: uniform(0, TAU),
        om: uniform(0.05, 0.16) * choice([-1, 1]), r: uniform(250, 390),
        rad: choice([1, 1, 1, 2, 2, 3]),
        appear: orbit ? uniform(8, 20) : uniform(0, 5),
        col: colors[probs.findIndex((p) => r < p)]
      });
    }
    sparkles = [];
    sparkAcc = 0;
  }

  /* ---------- World.compute ---------- */
  let stemX = 0, stemY = 0;
  function stemPoint(h, T, tau) {
    const topY = HEAD_Y + 0.12 * Math.cos(tau) * UNIT;
    stemY = STEM_BASE_Y + (topY - STEM_BASE_Y) * h;
    stemX = HEAD_X + STEM_BOW * Math.sin(Math.PI * h) + STEM_SWAY * h * h * Math.sin(0.7 * T + 1.2 * h);
  }

  let pX = 0, pY = 0, pD = 0;
  function petalEval(u, v, a0, c, L, Wd, r0, z0, phi, ok, ph, T, ov, ct, st, cx, cy) {
    if (Math.abs(c) < 1e-3) c = 1e-3;
    const a = a0 + c * u;
    const s = L / c * (Math.cos(a0) - Math.cos(a));
    let z = L / c * (Math.sin(a) - Math.sin(a0)) + z0;
    const w = Wd * widthProfile(u);
    const Rr = s + r0;
    const ang = phi + clip(v * w / Math.max(Rr, 0.14), -1.3, 1.3);
    z = z + 0.10 * ok * u * v * v + 0.03 * ov * u * u * Math.sin(4.0 * v + 6.0 * u - 1.7 * T + ph);
    const Xw = Rr * Math.cos(ang);
    const Yw = Rr * Math.sin(ang);
    pX = cx + Xw * UNIT;
    pY = cy - (z * ct - Yw * st) * UNIT;
    pD = Yw * ct + z * st;
  }

  const gA0 = new Float64Array(64), gC = new Float64Array(64), gL = new Float64Array(64);
  const gPhi = new Float64Array(64), gOk = new Float64Array(64), gR0 = new Float64Array(64);

  function compute(T) {
    const ov = smoothstep((T - OPEN_START) / TOTAL_OPEN);
    const bloom = smoothstep((T - OPEN_START - TOTAL_OPEN * 0.55) / (TOTAL_OPEN * 0.45 + 0.01));
    const tau = TILT_CLOSED + (TILT_OPEN - TILT_CLOSED) * ov;
    const ct = Math.cos(tau), st = Math.sin(tau);
    const cx = HEAD_X + STEM_SWAY * Math.sin(0.7 * T + 1.2), cy = HEAD_Y;
    Bump.fill(0);

    // Tallo
    const waveStem = pmod(T * 0.22, 1.5) - 0.25;
    for (let n = 0; n < iStem.length; n++) {
      const i = iStem[n], h = U[i];
      stemPoint(h, T, tau); const sxp = stemX, syp = stemY;
      stemPoint(clip(h - 0.01, 0, 1), T, tau); const x1 = stemX, y1 = stemY;
      stemPoint(clip(h + 0.01, 0, 1), T, tau); const x2 = stemX, y2 = stemY;
      X[i] = sxp + V[i] * (5.0 + (1 - h) * 3.5);
      Y[i] = syp;
      Dp[i] = -3.0;
      Ang[i] = Math.atan2(-(y2 - y1), x2 - x1) * DEG;
      const q = (h - waveStem) / 0.07;
      Bump[i] = 0.45 * Math.exp(-q * q) * ov;
    }

    // Hojas
    for (let n = 0; n < iLeaf.length; n++) {
      const i = iLeaf[n], lid = grp[i];
      const hb = LEAF_H[lid], side = LEAF_SIDE[lid], L = LEAF_LEN[lid];
      const lift = LEAF_LIFT[lid] + 0.05 * Math.sin(0.9 * T + hb * 7.0);
      stemPoint(hb, T, tau); const bx = stemX, by = stemY;
      const u = U[i], v = V[i], omu = 1.0 - u;
      let px = 2 * omu * u * (0.50 * L) + u * u * L;
      let py = 2 * omu * u * (0.34 * L) + u * u * (0.16 * L);
      let tx = 2 * omu * (0.50 * L) + 2 * u * (0.50 * L);
      const ty = 2 * omu * (0.34 * L) + 2 * u * (-0.18 * L);
      const nrm = Math.hypot(tx, ty);
      const wl = 0.20 * L * Math.sin(Math.PI * clip(u, 1e-4, 1.0) * 0.85) * 0.7;
      px = (px + (-ty / nrm) * v * wl) * side;
      py = py + (tx / nrm) * v * wl;
      tx = tx * side;
      const rot = side * lift, cr = Math.cos(rot), sr = Math.sin(rot);
      X[i] = bx + (px * cr - py * sr) * UNIT;
      Y[i] = by - (px * sr + py * cr) * UNIT;
      Dp[i] = -2.5;
      Ang[i] = Math.atan2(tx * sr + ty * cr, tx * cr - ty * sr) * DEG;
      const waveLeaf = pmod(T * 0.30 + hb * 0.5, 1.7) - 0.3;
      const q = (u - waveLeaf) / 0.12;
      Bump[i] = 0.6 * Math.exp(-q * q) * ov;
    }

    // Parámetros por grupo de pétalos
    const openL = LAYER_DELAY.map((d) => smoothstep((T - OPEN_START - d) / OPEN_DUR));
    for (let g = 0; g < nGroups; g++) {
      const k = glLayer[g], ok = openL[k];
      gOk[g] = ok;
      gA0[g] = LAYER_A0_CLOSED[k] * (1 - ok) + LAYER_A0_OPEN[k] * ok + 0.03 * ov * Math.sin(1.1 * T + glPh[g]);
      gC[g] = LAYER_CURL_CLOSED[k] * (1 - ok) + LAYER_CURL_OPEN[k] * ok;
      gL[g] = LAYER_LEN[k] * (1 + 0.05 * ok);
      gPhi[g] = glPhi[g] + 0.02 * ov * Math.sin(0.7 * T + 1.7 * glPh[g]);
      gR0[g] = LAYER_R0_CLOSED[k] * (1 - ok) + LAYER_R0[k] * ok;
    }

    // Pétalos
    const waveGate = smoothstep((T - OPEN_START - 2.0) / 4.0);
    for (let n = 0; n < iPetal.length; n++) {
      const i = iPetal[n], g = grp[i], k = glLayer[g];
      const u = U[i], v = V[i];
      const a0 = gA0[g], c = gC[g], Lp = gL[g], ok = gOk[g], ph = glPh[g], phi = gPhi[g];
      petalEval(u, v, a0, c, Lp, LAYER_W[k], gR0[g], LAYER_Z0[k], phi, ok, ph, T, ov, ct, st, cx, cy);
      const sx0 = pX, sy0 = pY, dep = pD;
      const duu = u > 0.95 ? -0.04 : 0.04;
      petalEval(u + duu, v, a0, c, Lp, LAYER_W[k], gR0[g], LAYER_Z0[k], phi, ok, ph, T, ov, ct, st, cx, cy);
      const sgn = Math.sign(duu);
      X[i] = sx0; Y[i] = sy0; Dp[i] = dep;
      Ang[i] = Math.atan2(-(pY - sy0) * sgn, (pX - sx0) * sgn) * DEG;
      const wp = pmod(T * 0.33 + glWo[g], 1.8) - 0.4;
      const q = (u - wp) / 0.10;
      Bump[i] = Math.exp(-q * q) * waveGate;
    }

    // Centro (espiral áurea)
    {
      const gi = coreGroup;
      const a0c = gA0[gi], Lc = gL[gi];
      let cc = gC[gi];
      if (!(Math.abs(cc) > 1e-3)) cc = 1e-3;
      const aTip = a0c + cc * 0.92;
      const s4 = Lc / cc * (Math.cos(a0c) - Math.cos(aTip));
      const z4 = Lc / cc * (Math.sin(aTip) - Math.sin(a0c));
      const rcen = 0.85 * (s4 + gR0[gi]) + 0.02;
      for (let n = 0; n < iCenter.length; n++) {
        const i = iCenter[n], kk = U[i];
        const rf = Math.sqrt((kk + 0.5) / nCenter);
        const r = rcen * rf;
        const zz = z4 + 0.05 * (1 - rf * rf);
        const th = kk * GOLDEN + 0.10 * T;
        const ax = cx + r * Math.cos(th) * UNIT;
        const ayw = r * Math.sin(th);
        const ay = cy - (zz * ct - ayw * st) * UNIT;
        const bxw = r * Math.cos(th + 0.15), byw = r * Math.sin(th + 0.15);
        const bx = cx + bxw * UNIT;
        const by = cy - (zz * ct - byw * st) * UNIT;
        X[i] = ax; Y[i] = ay; Dp[i] = ayw * ct + zz * st + 0.02;
        Ang[i] = Math.atan2(-(by - ay), bx - ax) * DEG;
      }
    }

    // Vuelo desde la nube de palabras hasta la flor, brillo y aparición
    const cfac = 0.25 + 0.75 * smoothstep((T - OPEN_START) / 6.0);
    const bloomTerm = 0.5 * bloom + 0.30 * bloom * Math.sin(0.9 * T);
    for (let i = 0; i < N; i++) {
      const since = T - t1[i];
      let se = 0;
      if (since >= dur[i]) {
        // Vuelo terminado (e = 1, sin(πe) = 0): la partícula está exactamente en la flor
        PX[i] = X[i]; PY[i] = Y[i]; DEP[i] = Dp[i];
      } else {
        const e = smootherstep(since / dur[i]);
        const waitX = sx[i] + dAmp[i] * Math.sin(dW1[i] * T + dP1[i]);
        const waitY = sy[i] + dAmp[i] * Math.cos(dW2[i] * T + dP2[i]);
        const chx = X[i] - waitX, chy = Y[i] - waitY;
        se = Math.sin(Math.PI * e);
        const sw = swirl[i] * se;
        PX[i] = waitX + chx * e - chy * sw;
        PY[i] = waitY + chy * e + chx * sw;
        DEP[i] = Dp[i] + 3.0 * se;
      }
      const fade = clip((T - appear[i]) / 0.9, 0.0, 1.0);
      let l = (lvl0[i] + 0.50 * Math.sin(twW[i] * T + twPh[i]) + bloomTerm + 1.8 * se + 2.4 * Bump[i]) * fade;
      if (kind[i] === CENTER) l *= cfac;
      LVL[i] = l;
    }
    return { ov, bloom };
  }

  /* ---------- Orden por profundidad (casi ordenado entre fotogramas) ---------- */
  function sortByDepth() {
    let moves = 0;
    for (let a = 1; a < N; a++) {
      const v = order[a], d = DEP[v];
      let b = a - 1;
      while (b >= 0 && DEP[order[b]] > d) { order[b + 1] = order[b]; b--; moves++; }
      order[b + 1] = v;
      if (moves > N * 24) {
        const arr = Array.from(order);
        arr.sort((p, q) => DEP[p] - DEP[q]);
        order.set(arr);
        return;
      }
    }
  }

  /* ---------- Dibujo ---------- */
  function drawDust(T, ov) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const d of du) {
      let x, y;
      if (d.orbit) {
        const th = d.th + d.om * T;
        x = HEAD_X + d.r * Math.cos(th);
        y = HEAD_Y + 40 + 0.75 * d.r * Math.sin(th) + 12 * Math.sin(0.8 * T + d.ph);
      } else {
        x = d.x + d.amp * Math.sin(d.w * T + d.ph);
        y = pmod(d.y - d.vy * T, VH);
      }
      const tw = 0.5 + 0.5 * Math.sin(d.tw * T + d.ph);
      const vis = clip((T - d.appear) / 2.0, 0, 1);
      let k = (0.20 + 0.60 * tw) * vis;
      k = d.orbit ? k * (0.4 + 0.6 * ov) : k * 0.8;
      const r = (d.col[0] * k) | 0, g = (d.col[1] * k) | 0, b = (d.col[2] * k) | 0;
      if (r + g + b > 25) {
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.arc(offX + Math.trunc(x) * R, offY + Math.trunc(y) * R, d.rad * R, 0, TAU);
        ctx.fill();
      }
    }
  }

  function drawGlyphs() {
    for (let n = 0; n < N; n++) {
      const i = order[n];
      const l = LVL[i];
      if (l < 0.9) continue;
      const lv = Math.trunc(clip(l, 0, NLV - 0.01));
      const t = tok[i], sz = size[i], p = pal[i];
      const key = ((t * NSZ + sz) * NPAL + p) * NLV + lv;
      let g = glyphCache.get(key);
      if (!g) {
        if (glyphBudget <= 0) continue;
        glyphBudget--;
        g = makeGlyph(key, t, sz, p, lv);
      }
      const dx = offX + Math.round(PX[i]) * R, dy = offY + Math.round(PY[i]) * R;
      if (single[i]) {
        ctx.setTransform(1, 0, 0, 1, dx, dy);
      } else {
        // pygame.transform.rotate: grados positivos = antihorario (en Canvas el signo se invierte)
        const a = (pmod(Ang[i] + rotJit[i] + 90.0, 180.0) - 90.0) / DEG;
        const c = Math.cos(a), s = Math.sin(a);
        ctx.setTransform(c, -s, s, c, dx, dy);
      }
      ctx.drawImage(g.c, g.x, g.y, g.w, g.h, -g.w / 2, -g.h / 2, g.w, g.h);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  let glyphBudget = 220;

  function updateSparkles(dt, ov) {
    if (dt > 0) {
      sparkAcc += dt * (0.8 + 6.0 * ov);
      while (sparkAcc >= 1.0) {
        sparkAcc -= 1.0;
        for (let k = 0; k < 6; k++) {
          const j = iPetal[(rnd() * iPetal.length) | 0];
          if (LVL[j] > 3.0) {
            sparkles.push([PX[j], PY[j], 0.0, uniform(0.7, 1.4), uniform(4, 9)]);
            break;
          }
        }
      }
      for (const s of sparkles) s[2] += dt;
      sparkles = sparkles.filter((s) => s[2] < s[3]);
    }
  }

  function drawSparkles() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineWidth = Math.max(1, R);
    ctx.lineCap = 'butt';
    for (const [x, y, age, life, sz] of sparkles) {
      const s = Math.sin(Math.PI * age / life);
      const r = (COLOR_SPARK[0] * s) | 0, g = (COLOR_SPARK[1] * s) | 0, b = (COLOR_SPARK[2] * s) | 0;
      const ln = sz * (0.35 + s) * R;
      const xi = offX + Math.trunc(x) * R, yi = offY + Math.trunc(y) * R;
      ctx.strokeStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.moveTo(xi - ln, yi); ctx.lineTo(xi + ln, yi);
      ctx.moveTo(xi, yi - ln); ctx.lineTo(xi, yi + ln);
      ctx.stroke();
      const d = ln * 0.55;
      ctx.strokeStyle = `rgb(${r >> 1},${g >> 1},${b >> 1})`;
      ctx.beginPath();
      ctx.moveTo(xi - d, yi - d); ctx.lineTo(xi + d, yi + d);
      ctx.moveTo(xi - d, yi + d); ctx.lineTo(xi + d, yi - d);
      ctx.stroke();
    }
  }

  function drawMessage(T) {
    const a = smoothstep((T - T_TEXT) / 3.0);
    if (a <= 0.003) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = a;
    ctx.fillStyle = TEXT_COLOR;
    ctx.font = `italic ${(27 * R).toFixed(2)}px ${TEXT_FONT_NAMES}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const cxm = offX + (VW / 2) * R;
    if (messageLines.length === 1) {
      ctx.fillText(messageLines[0], cxm, offY + 752 * R);
    } else {
      ctx.fillText(messageLines[0], cxm, offY + 736 * R);
      ctx.fillText(messageLines[1], cxm, offY + 768 * R);
    }
    ctx.globalAlpha = 1;
  }

  function render(T, dt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, cv.width, cv.height);

    const t0 = DEBUG ? performance.now() : 0;
    const { ov, bloom } = compute(T);
    if (DEBUG) perfCompute = perfCompute * 0.9 + (performance.now() - t0) * 0.1;
    drawDust(T, ov);
    sortByDepth();
    glyphBudget = 220;
    drawGlyphs();
    updateSparkles(dt, ov);
    drawSparkles();
    applyGlow(GLOW * (0.55 + 0.45 * ov) * (0.85 + 0.15 * bloom));
    drawMessage(T);
    if (DEBUG) {
      perfTotal = perfTotal * 0.9 + (performance.now() - t0) * 0.1;
      document.title = `T=${T.toFixed(2)} compute=${perfCompute.toFixed(2)}ms frame=${perfTotal.toFixed(2)}ms glyphs=${glyphCache.size}`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0f0';
      ctx.font = `${12 * dpr}px monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`T=${T.toFixed(2)} R=${R.toFixed(2)} dpr=${dpr} W=${W} N=${N} ${tier} glow/${glowEvery}`, 6, 6);
    }
  }
  const DEBUG = /[?&]debug=1/.test(location.search);
  let perfCompute = 0, perfTotal = 0;

  /* ---------- Bucle principal ---------- */
  const params = new URLSearchParams(location.search);
  let T = Math.max(0, parseFloat(params.get('t')) || 0); // ?t= solo para pruebas
  if (DEBUG && params.get('escala')) renderScaleMax = Math.max(1, +params.get('escala') || 1); // solo pruebas
  let paused = false, raf = 0, last = 0, lastDraw = 0;
  let perfAcc = 0, perfN = 0, perfSince = 0, slowWindows = 0, prevMadeGlyphs = false;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const rawDt = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    // Ahorro de batería: cuando la rosa ya está completa y el mensaje visible, 30 fps bastan
    if (T > T_TEXT + 8 && now - lastDraw < 31) return;
    const dt = Math.min(rawDt, 0.05);
    const realDt = lastDraw ? Math.min((now - lastDraw) / 1000, 0.05) : dt;
    lastDraw = now;
    const step = paused ? 0 : realDt * SPEED;
    T += step;
    render(T, step);
    adaptQuality(rawDt, now, glyphBudget < 220);
    if (!replayShown && T > T_TEXT + 6) { replayShown = true; replay.classList.add('ver'); }
  }

  // Si el dispositivo no alcanza ~45 fps, se reduce la resolución interna y la frecuencia del resplandor
  // Solo cuentan los cuadros que no crearon glifos nuevos: dibujar en el atlas obliga a volver
  // a subirlo a la GPU y esos cuadros son lentos en cualquier equipo (no indican falta de potencia).
  // Hacen falta dos mediciones lentas seguidas para bajar la calidad.
  function adaptQuality(rawDt, now, madeGlyphs) {
    if (T > T_TEXT + 8) return;
    if (!perfSince) perfSince = now;
    if (!madeGlyphs && !prevMadeGlyphs && rawDt <= 0.25) { perfAcc += rawDt; perfN++; }
    prevMadeGlyphs = madeGlyphs;
    if (now - perfSince < 2500) return;
    const enough = perfN >= 30;
    const avg = enough ? perfAcc / perfN : 0;
    perfAcc = 0; perfN = 0; perfSince = now;
    if (!enough) return;
    slowWindows = avg > 0.024 ? slowWindows + 1 : 0;
    if (slowWindows >= 2) {
      slowWindows = 0;
      const current = Math.min(window.devicePixelRatio || 1, renderScaleMax);
      if (glowEvery < 3) {
        glowEvery = 3; // primero lo barato: resplandor menos frecuente, sin rehacer el atlas
      } else if (current > 1.01) {
        renderScaleMax = Math.max(1, current - 0.5);
        layout();
        prevMadeGlyphs = true;
      }
    }
  }

  function start() {
    if (!raf) { last = 0; lastDraw = 0; raf = requestAnimationFrame(frame); }
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop(); else start();
  });

  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(layout, 120);
  });
  let resizeTimer = 0;

  let replayShown = false;
  function restart(rebuild) {
    if (rebuild) build();
    T = 0;
    sparkles = [];
    sparkAcc = 0;
    replayShown = false;
    replay.classList.remove('ver');
  }
  replay.addEventListener('click', () => restart(false));

  // Controles del original: ESPACIO reinicia, R regenera la rosa, P pausa
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); restart(false); }
    else if (e.key === 'r' || e.key === 'R') restart(true);
    else if (e.key === 'p' || e.key === 'P') paused = !paused;
  });

  layout();
  build();
  start();
  requestAnimationFrame(() => document.body.classList.add('lista'));
})();
