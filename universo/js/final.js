/* ==========================================================================
   final.js · La estrella fugaz final y la revelación del mensaje.

   Línea de tiempo (segundos desde el inicio), todo sincronizado a un solo reloj:
    0–3   el ambiente se oscurece un poco, la nieve queda suspendida, la cámara
          baja despacio y mira al cielo de la esfera.
    1–6   la aurora gana luz, las estrellas brillan y empiezan a conectarse.
   2.5–6  la estrella fugaz dorada atraviesa el paisaje y se detiene en lo alto.
    4–9   ventanas, farol, lago y luz ambiental se tiñen de dorado; las
          constelaciones completadas se vuelven a iluminar una tras otra.
   6–8.5  la estrella libera partículas que se dispersan por todo el mundo.
  8.5–11  las partículas se reúnen en el punto del mensaje; la cámara vuelve
          a la vista general.
   11+    las partículas viajan hasta la forma exacta de cada letra y el texto
          aparece línea a línea. Después permanece: no hay reinicio automático.
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  const PUNTO_MENSAJE = new THREE.Vector3(0, 0.5, -0.06);
  const GUIA = new THREE.Vector3(0.02, 0.86, -0.2);

  function crear(C, d) {
    const { camara, cielo, particulas, constelaciones, audio, ui, interacciones } = d;
    const st = { activo: false, t: 0, guia: false, guiaDesde: 0, lineas: [], revelado: false, oculto: false, emitido: [false, false, false], reunido: false, textoIniciado: false, relumbres: [false, false, false] };

    /* ---------- Estrella guía (llamada al desenlace) ---------- */
    const texGuia = U.texturaRadial(128, [[0, 'rgba(255,246,220,1)'], [0.12, 'rgba(255,226,160,0.85)'], [0.35, 'rgba(245,200,120,0.25)'], [1, 'rgba(245,190,110,0)']]);
    const guia = new THREE.Sprite(new THREE.SpriteMaterial({ map: texGuia, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
    guia.position.copy(GUIA);
    guia.scale.set(0.1, 0.1, 1);
    guia.visible = false;
    C.mundo.add(guia);

    // Cabeza luminosa de la estrella fugaz final (luego queda como estrella nueva)
    const cabeza = new THREE.Sprite(new THREE.SpriteMaterial({ map: texGuia, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
    cabeza.visible = false;
    C.mundo.add(cabeza);
    const fugaz = cielo.crearFugaz(C, 0xf5d58a, 0.014);
    C.mundo.add(fugaz);
    const S = new THREE.Vector3(-0.72, 0.56, -0.3), K = new THREE.Vector3(-0.08, 0.12, 0.5);
    const bez = (f, out) => {
      const a = (1 - f) * (1 - f), b = 2 * (1 - f) * f, c = f * f;
      return out.set(S.x * a + K.x * b + PUNTO_MENSAJE.x * c, S.y * a + K.y * b + PUNTO_MENSAJE.y * c, S.z * a + K.z * b + PUNTO_MENSAJE.z * c);
    };

    function pantallaDe(local) {
      const w = local.clone().applyMatrix4(C.mundo.matrixWorld).project(C.camera);
      return { x: (w.x * 0.5 + 0.5) * C.ancho, y: (-w.y * 0.5 + 0.5) * C.alto, z: w.z };
    }

    function mostrarGuia() {
      if (st.guia || st.activo) return;
      st.guia = true; st.guiaDesde = C.tiempo;
      guia.visible = true;
      ui.pista('Una estrella dorada acaba de aparecer en lo alto del cielo…', 8000);
    }

    interacciones.alTocar((x, y) => {
      if (!st.guia || st.activo) return false;
      const s = pantallaDe(GUIA), p = interacciones.corregir(x, y); // la guía se ve a través del vidrio
      if (s.z < 1 && Math.hypot(s.x - p.x, s.y - p.y) < 46) { iniciar(); return true; }
      return false;
    });
    C.cursorExtra = (x, y) => {
      if (!st.guia || st.activo) return false;
      const s = pantallaDe(GUIA), p = interacciones.corregir(x, y);
      return s.z < 1 && Math.hypot(s.x - p.x, s.y - p.y) < 46;
    };

    /* ---------- Inicio ---------- */
    function iniciar() {
      if (st.activo) return;
      st.activo = true; st.t = 0;
      C.finalActivo = true;
      C.bloqueado = true;
      ui.ocultarPista();
      ui.mostrarUI(false);
      ui.botonVista(false);
      interacciones.volverAlFrente();
      camara.cielo();
      prepararTexto();
      audio.fugazFinal && setTimeout(() => audio.fugazFinal(), 2300);
      setTimeout(() => audio.acordeFinal(), 5500);
      const s = U.constelaciones.leerSesion();
      s.finalVisto = true;
      U.constelaciones.guardarSesion(s);
      U.emit('final-iniciado');
    }

    /* ---------- Texto final: maquetado propio (mismo tipo de letra que el lienzo) ---------- */
    const contenedor = document.getElementById('final');
    const scroll = document.getElementById('final-scroll');
    const cajaTexto = document.getElementById('final-texto');
    const capa = document.getElementById('capa-final');
    const ctx2 = capa.getContext('2d');
    let tamLetra = 21, fuente = '';

    function medirFuente() {
      const w = Math.min(window.innerWidth - 44, 660);
      tamLetra = U.clamp(Math.round(Math.min(window.innerWidth / 18.5, 25)), 17, 25);
      fuente = `500 ${tamLetra}px "Cormorant Garamond", Georgia, serif`;
      return w;
    }

    function maquetar() {
      const ancho = medirFuente();
      cajaTexto.style.setProperty('--tam-final', tamLetra + 'px');
      const c = U.lienzo(8, 8).getContext('2d');
      c.font = fuente;
      cajaTexto.innerHTML = '';
      st.lineas = [];
      const T = window.UNIVERSO_TEXTOS || {};
      const pend = U.ui.pendiente(T.final);
      const pars = pend ? ['[Texto pendiente: TEXTO 5 — edítalo en universo/js/mensajes.js]'] : U.ui.parrafos(T.final);
      pars.forEach((par, pi) => {
        const div = document.createElement('div');
        div.className = 'parrafo' + (pi === pars.length - 1 && pars.length > 1 ? ' ultimo' : '');
        const palabras = par.split(/\s+/);
        let linea = '';
        const lineas = [];
        palabras.forEach((p) => {
          const prueba = linea ? linea + ' ' + p : p;
          if (c.measureText(prueba).width > ancho * 0.97 && linea) { lineas.push(linea); linea = p; } else linea = prueba;
        });
        if (linea) lineas.push(linea);
        lineas.forEach((l) => {
          const span = document.createElement('span');
          span.className = 'linea';
          span.textContent = l;
          div.appendChild(span);
          st.lineas.push({ el: span, texto: l, ancho: c.measureText(l).width, objetivos: null, parrafo: pi, inicio: 0, viva: false });
        });
        cajaTexto.appendChild(div);
      });
    }

    /** Puntos de la forma real de las letras (muestreados del propio texto). */
    function objetivos(linea) {
      const h = Math.ceil(tamLetra * 1.5), w = Math.ceil(linea.ancho) + 4;
      const cv = U.lienzo(w, h);
      const c = cv.getContext('2d');
      c.font = fuente; c.textBaseline = 'middle'; c.fillStyle = '#fff';
      c.fillText(linea.texto, 2, h / 2);
      const datos = c.getImageData(0, 0, w, h).data;
      const pts = [];
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (datos[(y * w + x) * 4 + 3] > 150) pts.push([x - 2, y - h / 2]);
      for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = pts[i]; pts[i] = pts[j]; pts[j] = t; }
      return pts.slice(0, Math.min(pts.length, C.perfil.nombre === 'bajo' ? 45 : 80));
    }

    let preparado = null;
    function prepararTexto() {
      const listo = () => { maquetar(); };
      const f = document.fonts && document.fonts.load ? document.fonts.load(`500 ${tamLetra}px "Cormorant Garamond"`) : Promise.resolve();
      preparado = Promise.race([f, new Promise((r) => setTimeout(r, 1800))]).then(listo, listo);
    }

    /* ---------- Capa 2D de partículas que escriben ---------- */
    const MAXP = 1400;
    const P = Array.from({ length: MAXP }, () => ({ on: false }));
    let prCapa = 1;
    const punto = (() => {
      const c = U.lienzo(32, 32);
      const x = c.getContext('2d');
      const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(0.25, 'rgba(255,226,160,0.75)'); g.addColorStop(1, 'rgba(245,200,120,0)');
      x.fillStyle = g; x.fillRect(0, 0, 32, 32);
      return c;
    })();
    function tamCapa() {
      prCapa = Math.min(window.devicePixelRatio || 1, 2);
      capa.width = Math.round(window.innerWidth * prCapa);
      capa.height = Math.round(window.innerHeight * prCapa);
    }
    tamCapa();
    U.on('tam', () => { tamCapa(); if (st.revelado || st.textoIniciado) relayout(); });

    function relayout() {
      // al girar el teléfono se vuelve a maquetar conservando las líneas ya visibles
      const vivas = st.lineas.filter((l) => l.viva).length;
      maquetar();
      st.lineas.forEach((l, i) => { if (i < vivas || st.revelado) { l.viva = true; l.el.classList.add('viva'); } });
    }

    function lanzarLinea(li, origen) {
      const l = st.lineas[li];
      l.objetivos = objetivos(l);
      l.objetivos.forEach((o, k) => {
        const p = P.find((q) => !q.on);
        if (!p) return;
        p.on = true; p.li = li; p.ox = o[0]; p.oy = o[1];
        p.sx = origen.x + (Math.random() - 0.5) * 30; p.sy = origen.y + (Math.random() - 0.5) * 30;
        p.cx = (p.sx + origen.x) / 2 + (Math.random() - 0.5) * 260; p.cy = Math.min(p.sy, origen.y) - 40 - Math.random() * 160;
        p.t0 = st.t + Math.random() * 0.35; p.dur = 1.05 + Math.random() * 0.6;
        p.tam = 2.2 + Math.random() * 2.6;
      });
    }

    function dibujarCapa(dt) {
      ctx2.setTransform(1, 0, 0, 1, 0, 0);
      ctx2.clearRect(0, 0, capa.width, capa.height);
      ctx2.globalCompositeOperation = 'lighter';
      const rects = new Map();
      let vivas = 0;
      for (let i = 0; i < MAXP; i++) {
        const p = P[i];
        if (!p.on) continue;
        vivas++;
        const f = (st.t - p.t0) / p.dur;
        if (f < 0) continue;
        let r = rects.get(p.li);
        if (!r) { const l = st.lineas[p.li]; const b = l.el.getBoundingClientRect(); r = { x: b.left + (b.width - l.ancho) / 2, y: b.top + b.height / 2 }; rects.set(p.li, r); }
        const tx = r.x + p.ox, ty = r.y + p.oy;
        let x, y, a;
        if (f < 1) {
          const e = U.easeInOut(f);
          const u = 1 - e;
          x = u * u * p.sx + 2 * u * e * p.cx + e * e * tx;
          y = u * u * p.sy + 2 * u * e * p.cy + e * e * ty;
          a = Math.min(1, f * 4) * 0.9;
        } else {
          x = tx; y = ty;
          a = Math.max(0, 1 - (f - 1) * 1.6) * 0.95;
          if (a <= 0) { p.on = false; continue; }
        }
        const s = p.tam * prCapa * (f < 1 ? 1 : 1 + (f - 1) * 0.6);
        ctx2.globalAlpha = a;
        ctx2.drawImage(punto, x * prCapa - s * 2, y * prCapa - s * 2, s * 4, s * 4);
      }
      ctx2.globalAlpha = 1;
      return vivas;
    }

    function revelarInmediato() {
      // volver a leer el mensaje sin repetir la secuencia
      const mostrar = () => {
        if (!st.lineas.length) maquetar();
        st.lineas.forEach((l) => { l.viva = true; l.el.classList.add('viva'); });
        contenedor.classList.add('ver', 'leible');
        contenedor.classList.remove('oculto');
        contenedor.setAttribute('aria-hidden', 'false');
        st.revelado = true; st.oculto = false;
        mostrarControles();
      };
      if (!st.lineas.length) { prepararTexto(); preparado.then(mostrar); } else mostrar();
    }

    const btnContemplar = document.getElementById('btn-contemplar');
    function mostrarControles() {
      btnContemplar.classList.remove('ui-oculta');
      btnContemplar.textContent = st.oculto ? 'ver mensaje' : 'ocultar mensaje';
    }
    btnContemplar.addEventListener('click', () => {
      st.oculto = !st.oculto;
      contenedor.classList.toggle('oculto', st.oculto);
      C.bloqueado = !st.oculto;
      ui.mostrarUI(st.oculto);
      if (st.oculto) ui.pista('El mensaje sigue aquí. Puedes volver a verlo cuando quieras.', 4500);
      mostrarControles();
    });

    /* ---------- Bucle ---------- */
    const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();
    function actualizar(dt) {
      // estrella guía: aparece con suavidad y late despacio
      if (st.guia && !st.activo) {
        const a = U.smooth(0, 2.5, C.tiempo - st.guiaDesde);
        guia.material.opacity = a;
        const lat = 1 + 0.18 * Math.sin(C.tiempo * 1.6);
        guia.scale.set(0.09 * lat, 0.09 * lat, 1);
      }
      if (!st.activo) return;
      const t = (st.t += dt);
      const red = C.reducido;

      // Ambiente sincronizado
      C.amb.oscuro = U.smooth(0, 3, t) * (1 - U.smooth(10, 16, t) * 0.6);
      C.amb.expo = 1 - 0.16 * U.smooth(0, 3, t) + 0.14 * U.smooth(8.5, 14, t);
      C.amb.nieve = t < 14 ? U.lerp(1, 0.04, U.smooth(0, 3, t)) : U.lerp(0.04, 0.45, U.smooth(14, 22, t));
      C.amb.aurora = 1 + 1.1 * U.smooth(1, 6, t) - 0.35 * U.smooth(16, 24, t);
      C.amb.estrellas = 1 + 0.7 * U.smooth(1, 5, t) - 0.25 * U.smooth(16, 24, t);
      C.amb.red = U.clamp((t - 2) * 0.9, 0, 5);
      C.amb.ventanas = 1 + 1.2 * U.smooth(4, 7, t) - 0.4 * U.smooth(18, 26, t);
      C.amb.linterna = 1 + 0.8 * U.smooth(4, 7, t);
      C.amb.oro = U.smooth(4, 9, t) * (1 - 0.35 * U.smooth(18, 28, t));
      guia.material.opacity = Math.max(0, guia.material.opacity - dt);

      // Las constelaciones completadas vuelven a encenderse, una tras otra
      [4.5, 5.2, 5.9].forEach((tt, i) => {
        if (!st.relumbres[i] && t > tt) {
          st.relumbres[i] = true;
          if (constelaciones.datos[i].completa) constelaciones.relumbrar(i);
        }
      });

      // Estrella fugaz dorada
      const fu = fugaz.material.uniforms;
      if (t > 2.5 && t < 8) {
        fugaz.visible = true;
        const f = U.clamp((t - 2.5) / 3.5, 0, 1);
        const cab = 1 - Math.pow(1 - f, 2.2);
        const cola = U.clamp(cab - 0.3 * (1 - U.smooth(0.7, 1, f)), 0, 1);
        bez(cab, fu.uCabeza.value); bez(cola, fu.uCola.value); bez((cab + cola) / 2, fu.uMedio.value);
        fu.uAlfa.value = U.smooth(2.5, 2.8, t) * (1 - U.smooth(6.0, 7.5, t)) * 1.2;
        cabeza.visible = true;
        cabeza.position.copy(fu.uCabeza.value);
      } else {
        fugaz.visible = false;
      }
      if (t > 2.5) {
        const pulso = 1 + 0.25 * Math.sin(t * 3.2) * U.smooth(6, 7, t) + U.ventana(t, 10.4, 11, 11.2, 12.5) * 1.6;
        const tamC = (0.07 + 0.06 * U.smooth(5, 6.5, t)) * pulso * (1 - 0.45 * U.smooth(13, 18, t));
        cabeza.scale.set(tamC, tamC, 1);
        cabeza.material.opacity = U.smooth(2.5, 2.9, t);
      }

      // Partículas: liberación, dispersión y reunión
      [6.0, 6.8, 7.6].forEach((tt, i) => {
        if (!st.emitido[i] && t > tt) {
          st.emitido[i] = true;
          const n = red ? 40 : Math.round(150 * (C.perfil.chispas / 900) + 40);
          particulas.chispas.emitir(PUNTO_MENSAJE, n, { vel: 0.42, vida: 9, tam: 0.009, color: [1, 0.86, 0.58], modo: 3, arrastre: 0.9, grav: 0.0, disp: 0.02 });
        }
      });
      if (!st.reunido && t > 8.6) { st.reunido = true; particulas.chispas.reunir(PUNTO_MENSAJE, 0.05); }
      if (t > 9.5 && camara.st.vista === 'cielo') camara.general(red ? 3 : 0.7);
      if (t > 11.3 && st.reunido && !st.apagado) { st.apagado = true; particulas.chispas.apagarFinal(); }

      // Revelación del texto
      if (t > 11 && !st.textoIniciado && preparado) {
        st.textoIniciado = true;
        preparado.then(() => {
          contenedor.classList.add('ver');
          contenedor.setAttribute('aria-hidden', 'false');
          let tt = st.t + 0.3, prevPar = 0;
          st.lineas.forEach((l) => {
            if (l.parrafo !== prevPar) { tt += 0.55; prevPar = l.parrafo; }
            l.inicio = tt;
            tt += red ? 0.25 : 0.42;
          });
          st.finTexto = tt + 1.8;
        });
      }
      if (st.textoIniciado && st.lineas.length && st.finTexto) {
        const origen = pantallaDe(PUNTO_MENSAJE);
        st.lineas.forEach((l, i) => {
          if (!l.lanzada && t >= l.inicio) {
            l.lanzada = true;
            // mantener visible la línea que se está escribiendo
            const r = l.el.getBoundingClientRect();
            if (r.bottom > window.innerHeight - 90) scroll.scrollTo({ top: scroll.scrollTop + r.bottom - window.innerHeight * 0.62, behavior: red ? 'auto' : 'smooth' });
            if (!red) lanzarLinea(i, origen);
            if (i % 4 === 0) audio.destello();
          }
          if (!l.viva && t >= l.inicio + (red ? 0.1 : 1.15)) { l.viva = true; l.el.classList.add('viva'); }
        });
        if (!st.revelado && t > st.finTexto) {
          st.revelado = true;
          contenedor.classList.add('leible');
          mostrarControles();
          C.amb.nieve = 0.45;
        }
      }
      if (!red && (st.textoIniciado || P.some((p) => p.on))) dibujarCapa(dt);
    }

    return { iniciar, mostrarGuia, actualizar, revelarInmediato, estado: st, posGuia: () => pantallaDe(GUIA), get activo() { return st.activo; } };
  }

  U.final = { crear, PUNTO_MENSAJE };
})();
