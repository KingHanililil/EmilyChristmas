/* ==========================================================================
   audio.js · Ambiente sonoro original generado con Web Audio API (sin archivos).
   Activo por defecto: empieza a sonar con el primer toque dentro del universo
   (los navegadores no permiten sonido antes de un gesto). Se puede silenciar con
   el botón de sonido. Volumen bajo, nada repetitivo ni invasivo.
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
  const nota = (base, paso) => base * Math.pow(2, paso / 12);

  function crear(opciones) {
    let ctx = null, maestro = null, reverb = null, seco = null, vientoGain = null, filtroViento = null;
    let activo = !!(opciones && opciones.activo); // estado deseado; el sonido real empieza con el primer gesto
    let proximaCampana = 0, cuentaEstrella = 0;

    function impulso(seg, caida) {
      const n = Math.floor(ctx.sampleRate * seg);
      const b = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, caida);
      }
      return b;
    }

    function iniciar() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      maestro = ctx.createGain(); maestro.gain.value = 0;
      maestro.connect(ctx.destination);
      seco = ctx.createGain(); seco.gain.value = 0.8; seco.connect(maestro);
      reverb = ctx.createConvolver(); reverb.buffer = impulso(3.2, 2.6);
      const rg = ctx.createGain(); rg.gain.value = 0.55;
      reverb.connect(rg); rg.connect(maestro);

      // Viento: ruido rosado filtrado con un filtro que se desplaza lentamente
      const n = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11;
      }
      const fuente = ctx.createBufferSource(); fuente.buffer = buf; fuente.loop = true;
      filtroViento = ctx.createBiquadFilter(); filtroViento.type = 'bandpass'; filtroViento.frequency.value = 520; filtroViento.Q.value = 0.7;
      vientoGain = ctx.createGain(); vientoGain.gain.value = 0.05;
      fuente.connect(filtroViento); filtroViento.connect(vientoGain); vientoGain.connect(seco);
      fuente.start();
      return true;
    }

    function campana(f, vol, cuando, pan) {
      if (!ctx) return;
      const t = ctx.currentTime + (cuando || 0);
      const salida = ctx.createGain(); salida.gain.value = 1;
      let destino = salida;
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan || 0; salida.connect(p); p.connect(seco); p.connect(reverb); }
      else { salida.connect(seco); salida.connect(reverb); }
      [[1, 1], [2.76, 0.42], [5.4, 0.18], [8.93, 0.07]].forEach(([r, a]) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * r;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol * a, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6 / Math.sqrt(r));
        o.connect(g); g.connect(destino);
        o.start(t); o.stop(t + 3);
      });
    }

    function tonoSuave(f, vol, cuando, dur) {
      if (!ctx) return;
      const t = ctx.currentTime + (cuando || 0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 2));
      g.connect(seco); g.connect(reverb);
      [0, 4, -4].forEach((det, i) => {
        const o = ctx.createOscillator(); o.type = i ? 'sine' : 'triangle';
        o.frequency.value = f; o.detune.value = det;
        const og = ctx.createGain(); og.gain.value = i ? 0.35 : 0.5;
        o.connect(og); og.connect(g);
        o.start(t); o.stop(t + (dur || 2) + 0.1);
      });
    }

    function ruidoCorto(fc, vol, dur) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const n = Math.floor(ctx.sampleRate * dur);
      const b = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = ctx.createBufferSource(); s.buffer = b;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = fc;
      const g = ctx.createGain(); g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(seco);
      s.start(t);
    }

    const api = {
      get activo() { return activo; },
      alternar() {
        if (!ctx && !iniciar()) return false;
        activo = !activo;
        if (ctx.state === 'suspended') ctx.resume();
        const t = ctx.currentTime;
        maestro.gain.cancelScheduledValues(t);
        maestro.gain.setValueAtTime(maestro.gain.value, t);
        maestro.gain.linearRampToValueAtTime(activo ? 0.55 : 0, t + (activo ? 1.5 : 0.4));
        if (activo) proximaCampana = 4;
        return activo;
      },
      /** Llamado en cada gesto hasta que el audio queda en marcha. Devuelve true cuando ya no hace falta. */
      despertar() {
        if (!activo) return false;
        const nuevo = !ctx;
        if (nuevo && !iniciar()) return true;
        if (ctx.state === 'suspended') ctx.resume();
        if (nuevo) {
          const t = ctx.currentTime;
          maestro.gain.setValueAtTime(0, t);
          maestro.gain.linearRampToValueAtTime(0.55, t + 1.5);
          proximaCampana = 4;
        }
        return ctx.state === 'running';
      },
      pausa(p) {
        if (!ctx) return;
        if (p) ctx.suspend(); else if (activo) ctx.resume();
      },
      actualizar(dt) {
        if (!ctx || !activo) return;
        const t = ctx.currentTime;
        // viento: deriva aleatoria lenta de volumen y timbre
        if (Math.random() < dt * 0.4) {
          filtroViento.frequency.setTargetAtTime(380 + Math.random() * 520, t, 2.5);
          vientoGain.gain.setTargetAtTime(0.03 + Math.random() * 0.05, t, 3);
        }
        proximaCampana -= dt;
        if (proximaCampana <= 0) {
          proximaCampana = 12 + Math.random() * 18;
          const base = 1046.5;
          campana(nota(base, PENTA[Math.floor(Math.random() * 6)]), 0.022, 0, Math.random() * 1.2 - 0.6);
          if (Math.random() < 0.4) campana(nota(base, PENTA[Math.floor(Math.random() * 6) + 2]), 0.014, 0.35, Math.random() * 1.2 - 0.6);
        }
      },
      estrella() { tonoSuave(nota(523.25, PENTA[cuentaEstrella++ % PENTA.length]), 0.06, 0, 2.2); },
      constelacion() {
        [0, 4, 7, 12, 16].forEach((s, i) => tonoSuave(nota(392, s), 0.045, i * 0.14, 3.2));
        [24, 28, 31].forEach((s, i) => campana(nota(392, s), 0.02, 0.7 + i * 0.12, (i - 1) * 0.5));
      },
      nieve() { ruidoCorto(900 + Math.random() * 500, 0.09, 0.16); },
      campana() { campana(1318.5, 0.07, 0, 0.3); campana(1975.5, 0.03, 0.05, 0.3); },
      casa() { campana(659.25, 0.035, 0, -0.2); campana(987.77, 0.025, 0.18, 0.2); },
      secreto() { [0, 4, 7, 11].forEach((s, i) => campana(nota(1046.5, s), 0.025, i * 0.09, (i - 1.5) * 0.4)); },
      fugazFinal() {
        if (!ctx) return;
        const t = ctx.currentTime;
        const n = ctx.sampleRate * 3;
        const b = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1);
        const s = ctx.createBufferSource(); s.buffer = b;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.5;
        f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3200, t + 2.6);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 1.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
        s.connect(f); f.connect(g); g.connect(seco); g.connect(reverb);
        s.start(t); s.stop(t + 3.1);
      },
      acordeFinal() {
        if (!ctx) return;
        const t = ctx.currentTime;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 4); g.gain.setTargetAtTime(0.022, t + 9, 6);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2600, t + 7);
        f.connect(g); g.connect(seco); g.connect(reverb);
        [0, 7, 12, 16, 19, 26].forEach((s) => {
          const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = nota(196, s);
          o.detune.value = (Math.random() - 0.5) * 8;
          const og = ctx.createGain(); og.gain.value = 0.18;
          o.connect(og); og.connect(f); o.start(t);
        });
      },
      destello() { campana(nota(1567.98, PENTA[Math.floor(Math.random() * 5)]), 0.012, 0, Math.random() - 0.5); }
    };
    return api;
  }

  U.audio = { crear };
})();
