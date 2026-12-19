/* ==========================================================================
   rendimiento.js · Perfiles de calidad (alto / medio / bajo), detección automática
   y vigilancia de FPS. Ningún perfil quita elementos narrativos: solo cambian
   resolución, densidades y efectos costosos.
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  const PERFILES = {
    alto: {
      nombre: 'alto', prMovil: 1.75, prPC: 2, msaa: 4, sombras: 1024, bloom: 2,
      nieve: 1500, estrellas: 2200, estrellasExt: 2600, arboles: 74, auroras: 3,
      cromatica: 1, humo: 30, bokeh: 34, chispas: 900, detalle: 1
    },
    medio: {
      nombre: 'medio', prMovil: 1.5, prPC: 1.5, msaa: 4, sombras: 512, bloom: 1,
      nieve: 950, estrellas: 1500, estrellasExt: 1700, arboles: 60, auroras: 3,
      cromatica: 0, humo: 24, bokeh: 24, chispas: 700, detalle: 0.8
    },
    bajo: {
      nombre: 'bajo', prMovil: 1.15, prPC: 1, msaa: 0, sombras: 0, bloom: 0,
      nieve: 520, estrellas: 900, estrellasExt: 950, arboles: 46, auroras: 2,
      cromatica: 0, humo: 18, bokeh: 14, chispas: 500, detalle: 0.6
    }
  };
  // Máximos con los que se construyen los búferes: cambiar de perfil no reconstruye nada.
  const MAX = { nieve: 1500, estrellas: 2200, estrellasExt: 2600, arboles: 74, humo: 30, bokeh: 34, chispas: 900 };

  const movil = (window.matchMedia && matchMedia('(pointer: coarse)').matches) ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  function gpuNombre(renderer) {
    try {
      const gl = renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    } catch (e) { return ''; }
  }

  /** Estimación razonable a partir del dispositivo; después se vigila con FPS reales. */
  function detectar(renderer) {
    const gpu = gpuNombre(renderer);
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory;
    if (!renderer.capabilities.isWebGL2) return 'bajo';
    if (/SwiftShader|llvmpipe|Software|Basic Render/i.test(gpu)) return 'bajo';
    if (!movil) return 'alto';
    if ((mem !== undefined && mem <= 3) || cores <= 4) return 'bajo';
    if (/Apple/i.test(gpu) || /iPhone|iPad/i.test(navigator.userAgent)) return 'medio';
    if (/Adreno \(TM\) [3-5]\d\d|Mali-[T4]|Mali-G(31|51|52|57|68|71|72)\b|PowerVR/i.test(gpu)) return 'bajo';
    return 'medio';
  }

  function prDe(perfil) {
    const dpr = window.devicePixelRatio || 1;
    return Math.min(dpr, movil ? perfil.prMovil : perfil.prPC);
  }

  /* ---------- Vigilancia de FPS: prudente, nunca agresiva ---------- */
  const vig = { acc: 0, n: 0, desde: 0, lentas: 0, bajadas: 0, pausaHasta: 0 };

  function reiniciarVigilancia(ahora, pausa) {
    vig.acc = 0; vig.n = 0; vig.desde = ahora; vig.lentas = 0;
    vig.pausaHasta = ahora + (pausa || 3000);
  }

  /**
   * Devuelve true si conviene bajar un perfil: dos ventanas seguidas de 4 s por debajo
   * de ~32 FPS, como máximo dos bajadas en toda la visita y nunca durante el desenlace.
   */
  function muestrear(dtReal, ahora, permitido) {
    if (!permitido || ahora < vig.pausaHasta || dtReal > 0.25) { if (ahora < vig.pausaHasta) vig.desde = ahora; return false; }
    vig.acc += dtReal; vig.n++;
    if (ahora - vig.desde < 4000) return false;
    const media = vig.acc / Math.max(1, vig.n);
    vig.acc = 0; vig.n = 0; vig.desde = ahora;
    vig.lentas = media > 0.031 ? vig.lentas + 1 : 0;
    if (vig.lentas >= 2 && vig.bajadas < 2) {
      vig.lentas = 0; vig.bajadas++;
      return true;
    }
    return false;
  }

  U.rendimiento = { PERFILES, MAX, movil, detectar, prDe, gpuNombre, muestrear, reiniciarVigilancia };
})();
