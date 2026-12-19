/* ==========================================================================
   Nuestro pequeño universo · nucleo.js
   Utilidades compartidas: matemáticas, ruido, eventos y fragmentos GLSL comunes.
   Todos los módulos cuelgan de window.UNI (scripts clásicos: funciona con file://).
   ========================================================================== */
(function () {
  'use strict';
  const U = (window.UNI = {});

  /* ---------- Matemáticas ---------- */
  U.clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smooth = (e0, e1, x) => {
    const t = U.clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  U.suave = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  U.easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  /** Aproximación exponencial independiente de los FPS. */
  U.damp = (cur, goal, lambda, dt) => goal + (cur - goal) * Math.exp(-lambda * dt);
  /** Ventana suave: sube entre a y b, baja entre c y d. */
  U.ventana = (x, a, b, c, d) => U.smooth(a, b, x) * (1 - U.smooth(c, d, x));

  /** Generador pseudoaleatorio con semilla (mulberry32): el mundo siempre es el mismo. */
  U.rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* ---------- Ruido de Perlin 2D en CPU (para construir el terreno una sola vez) ---------- */
  U.crearRuido = (seed) => {
    const r = U.rng(seed);
    const perm = new Uint8Array(256);
    for (let i = 0; i < 256; i++) perm[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = perm[i]; perm[i] = perm[j]; perm[j] = t;
    }
    const p = new Uint8Array(512);
    for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
    const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const g = (h, x, y) => {
      switch (h & 7) {
        case 0: return x + y; case 1: return -x + y; case 2: return x - y; case 3: return -x - y;
        case 4: return x; case 5: return -x; case 6: return y; default: return -y;
      }
    };
    function ruido2(x, y) {
      let X = Math.floor(x), Y = Math.floor(y);
      x -= X; y -= Y; X &= 255; Y &= 255;
      const u = fade(x), v = fade(y);
      const aa = p[p[X] + Y], ab = p[p[X] + Y + 1], ba = p[p[X + 1] + Y], bb = p[p[X + 1] + Y + 1];
      return U.lerp(U.lerp(g(aa, x, y), g(ba, x - 1, y), u), U.lerp(g(ab, x, y - 1), g(bb, x - 1, y - 1), u), v);
    }
    function fbm2(x, y, oct) {
      let s = 0, a = 0.5, f = 1, n = 0;
      for (let i = 0; i < (oct || 4); i++) { s += a * ruido2(x * f, y * f); n += a; a *= 0.5; f *= 2.03; }
      return s / n;
    }
    function crestas(x, y, oct) {
      let s = 0, a = 0.5, f = 1, n = 0;
      for (let i = 0; i < (oct || 4); i++) { s += a * (1 - Math.abs(ruido2(x * f, y * f))); n += a; a *= 0.5; f *= 2.1; }
      return s / n;
    }
    return { ruido2, fbm2, crestas };
  };

  /* ---------- Eventos ---------- */
  const oyentes = {};
  U.on = (ev, fn) => { (oyentes[ev] = oyentes[ev] || []).push(fn); };
  U.emit = (ev, data) => { (oyentes[ev] || []).forEach((fn) => fn(data)); };

  /* ---------- Texturas procedurales ---------- */
  U.lienzo = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  };
  /** Textura radial suave (halos, humo, brillo de la mesa). */
  U.texturaRadial = (size, paradas) => {
    const c = U.lienzo(size, size);
    const x = c.getContext('2d');
    const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    paradas.forEach(([p, col]) => g.addColorStop(p, col));
    x.fillStyle = g;
    x.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  };

  /* ---------- GLSL compartido ---------- */
  U.GLSL = {};
  U.GLSL.ruido = `
    float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    float hash13(vec3 p3){ p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
    float vnoise(vec2 p){
      vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm2(vec2 p){
      float v = 0.0; float a = 0.5;
      for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
      return v;
    }
    float vnoise3(vec3 p){
      vec3 i = floor(p); vec3 f = fract(p); vec3 u = f * f * (3.0 - 2.0 * f);
      float a = hash13(i), b = hash13(i + vec3(1.0, 0.0, 0.0)), c = hash13(i + vec3(0.0, 1.0, 0.0)), d = hash13(i + vec3(1.0, 1.0, 0.0));
      float e = hash13(i + vec3(0.0, 0.0, 1.0)), f1 = hash13(i + vec3(1.0, 0.0, 1.0)), g = hash13(i + vec3(0.0, 1.0, 1.0)), h = hash13(i + vec3(1.0, 1.0, 1.0));
      return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, f1, u.x), mix(g, h, u.x), u.y), u.z);
    }
    float fbm3(vec3 p){
      float v = 0.0; float a = 0.5;
      for (int i = 0; i < 4; i++) { v += a * vnoise3(p); p = p * 2.07 + vec3(3.1, 1.7, 5.3); a *= 0.5; }
      return v;
    }
  `;
  /* Curva de tono: conserva la paleta (los colores son valores de pantalla) y solo
     comprime con suavidad las luces altas para que los brillos no se "quemen". */
  U.GLSL.tono = `
    uniform float uExpo;
    vec3 tono(vec3 c){
      c *= uExpo;
      vec3 k = vec3(0.8);
      vec3 sobre = max(c - k, 0.0);
      return min(c, k) + (1.0 - k) * (1.0 - exp(-sobre / (1.0 - k)));
    }
    float tramado(vec2 fc){ return (fract(sin(dot(fc, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }
  `;
  // Tramado (dithering) para evitar bandas en los degradados oscuros
  U.GLSL.tramado = `
    float tramado(vec2 fc){ return (fract(sin(dot(fc, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }
  `;
})();
