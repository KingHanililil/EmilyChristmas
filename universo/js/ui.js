/* ==========================================================================
   ui.js · Interfaz HTML: tarjetas de mensaje (textos 1–4), ajustes, mensajes
   descubiertos, pistas y botones discretos. Los textos vienen de mensajes.js.
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;
  const $ = (s) => document.querySelector(s);

  /** Divide un texto en párrafos (línea en blanco = párrafo nuevo). */
  function parrafos(texto) {
    return String(texto || '').replace(/\r\n/g, '\n').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  }
  /** Un texto vacío o marcado como pendiente nunca se sustituye por otro inventado. */
  function pendiente(texto) {
    const t = String(texto || '').trim();
    return !t || /^\[\[\s*PENDIENTE/i.test(t);
  }
  function texto(clave, numero) {
    const T = window.UNIVERSO_TEXTOS || {};
    return pendiente(T[clave]) ? null : T[clave];
  }

  function crear(C, acciones) {
    const fondoT = $('#tarjeta-fondo'), etiqueta = $('#tarjeta-etiqueta'), cuerpo = $('#tarjeta-cuerpo'), cerrarT = $('#tarjeta-cerrar');
    const fondoA = $('#ajustes-fondo'), fondoR = $('#recuerdos-fondo');
    const pistaEl = $('#pista');
    let alCerrar = null, focoPrevio = null, timerPista = 0;
    const abiertos = new Set();

    function abrir(fondo) {
      focoPrevio = document.activeElement;
      fondo.hidden = false;
      fondo.abiertoEn = performance.now();
      // solo se muestra si sigue abierto dos cuadros después (nunca queda una ventana visible "huérfana")
      requestAnimationFrame(() => requestAnimationFrame(() => { if (abiertos.has(fondo)) fondo.classList.add('ver'); }));
      abiertos.add(fondo);
      C.panelAbierto = true;
      if (window.MusicaPuente) window.MusicaPuente.control(false); // el control de música no tapa la ventana
    }
    /** En el celular, el mismo toque que abre una ventana genera después un "click" sobre el fondo: se ignora. */
    const clicFondo = (fondo, e) => e.target === fondo && performance.now() - (fondo.abiertoEn || 0) > 450;
    function cerrar(fondo) {
      if (!abiertos.has(fondo)) return;
      fondo.classList.remove('ver');
      abiertos.delete(fondo);
      setTimeout(() => { if (!fondo.classList.contains('ver')) fondo.hidden = true; }, 650);
      C.panelAbierto = abiertos.size > 0;
      if (!C.panelAbierto && window.MusicaPuente) window.MusicaPuente.control(true);
      if (focoPrevio && focoPrevio.focus) try { focoPrevio.focus({ preventScroll: true }); } catch (e) { /* nada */ }
    }

    /* ---------- Tarjeta de mensaje ---------- */
    function mostrarMensaje(op) {
      etiqueta.textContent = op.etiqueta || '';
      etiqueta.style.display = op.etiqueta ? '' : 'none';
      cuerpo.innerHTML = '';
      const t = op.texto;
      if (t === null || t === undefined) {
        const p = document.createElement('p');
        p.className = 'marcador';
        p.textContent = `[Texto pendiente: ${op.numero || ''} — edítalo en universo/js/mensajes.js]`;
        cuerpo.appendChild(p);
      } else {
        parrafos(t).forEach((par, i) => {
          const p = document.createElement('p');
          p.textContent = par;
          p.style.animationDelay = (C.reducido ? 0 : 0.25 + i * 0.5) + 's';
          cuerpo.appendChild(p);
        });
      }
      cerrarT.textContent = op.boton || 'Seguir explorando';
      alCerrar = op.alCerrar || null;
      const tarjeta = $('#tarjeta');
      tarjeta.scrollTop = 0;
      abrir(fondoT);
      setTimeout(() => { try { cerrarT.focus({ preventScroll: true }); } catch (e) { /* nada */ } }, 400);
    }
    function cerrarMensaje() {
      if (!abiertos.has(fondoT)) return;
      cerrar(fondoT);
      const f = alCerrar; alCerrar = null;
      if (f) f();
    }
    cerrarT.addEventListener('click', cerrarMensaje);
    fondoT.addEventListener('click', (e) => { if (clicFondo(fondoT, e)) cerrarMensaje(); });

    /* ---------- Ajustes ---------- */
    const opSonido = $('#op-sonido'), opMov = $('#op-movimiento');
    $('#btn-ajustes').addEventListener('click', () => { refrescarAjustes(); abrir(fondoA); setTimeout(() => $('#ajustes-cerrar').focus({ preventScroll: true }), 300); });
    $('#ajustes-cerrar').addEventListener('click', () => cerrar(fondoA));
    fondoA.addEventListener('click', (e) => { if (clicFondo(fondoA, e)) cerrar(fondoA); });
    opSonido.addEventListener('change', () => { acciones.sonido(); refrescarAjustes(); });
    opMov.addEventListener('change', () => acciones.movimiento(opMov.checked));
    document.querySelectorAll('#op-calidad button').forEach((b) => b.addEventListener('click', () => { acciones.calidad(b.dataset.calidad); refrescarAjustes(); }));
    $('#op-vista').addEventListener('click', () => { cerrar(fondoA); acciones.vista(); });
    $('#op-final').addEventListener('click', () => { cerrar(fondoA); setTimeout(acciones.final, 500); });
    const k = encodeURIComponent(window.__llaveUniverso || '');
    $('#ir-rosa').href = '../rosa/rosa.html#k=' + k;
    $('#ir-cerezo').href = '../primer_recompenza.html#k=' + k;

    function refrescarAjustes() {
      opSonido.checked = acciones.estadoSonido();
      opMov.checked = C.reducido;
      const cal = acciones.estadoCalidad();
      document.querySelectorAll('#op-calidad button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.calidad === cal)));
      $('#op-final').textContent = C.finalActivo ? 'El mensaje final ya está en el cielo' : 'Revelar el mensaje final';
      $('#op-final').disabled = !!C.finalActivo;
    }

    /* ---------- Sonido ---------- */
    const btnSonido = $('#btn-sonido');
    btnSonido.addEventListener('click', () => { acciones.sonido(); refrescarSonido(); });
    function refrescarSonido() {
      const on = acciones.estadoSonido();
      btnSonido.setAttribute('aria-pressed', String(on));
      btnSonido.setAttribute('aria-label', on ? 'Silenciar sonido' : 'Activar sonido');
    }

    /* ---------- Mensajes descubiertos ---------- */
    $('#btn-recuerdos').addEventListener('click', () => { pintarRecuerdos(); abrir(fondoR); setTimeout(() => $('#recuerdos-cerrar').focus({ preventScroll: true }), 300); });
    $('#recuerdos-cerrar').addEventListener('click', () => cerrar(fondoR));
    fondoR.addEventListener('click', (e) => { if (clicFondo(fondoR, e)) cerrar(fondoR); });
    function pintarRecuerdos() {
      const ul = $('#recuerdos-lista');
      ul.innerHTML = '';
      acciones.recuerdos().forEach((r) => {
        const li = document.createElement('li');
        if (r.bloqueado) {
          li.className = 'bloqueado';
          li.textContent = r.titulo;
        } else {
          const b = document.createElement('button');
          b.type = 'button';
          const s = document.createElement('small'); s.textContent = r.etiqueta;
          b.appendChild(s);
          b.appendChild(document.createTextNode(r.titulo));
          b.addEventListener('click', () => { cerrar(fondoR); setTimeout(r.abrir, 350); });
          li.appendChild(b);
        }
        ul.appendChild(li);
      });
    }
    function cuenta(n) { $('#cuenta').textContent = n + '/3'; }

    /* ---------- Pistas ---------- */
    function pista(msg, ms) {
      clearTimeout(timerPista);
      pistaEl.textContent = msg;
      pistaEl.classList.add('ver');
      timerPista = setTimeout(() => pistaEl.classList.remove('ver'), ms || 6000);
    }
    function ocultarPista() { clearTimeout(timerPista); pistaEl.classList.remove('ver'); }

    /* ---------- Visibilidad general ---------- */
    function mostrarUI(v) {
      $('#barra').classList.toggle('ui-oculta', !v);
    }
    function botonVista(v) { $('#btn-vista').classList.toggle('ui-oculta', !v); }
    $('#btn-vista').addEventListener('click', () => acciones.vista());

    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (abiertos.has(fondoT)) cerrarMensaje();
      else if (abiertos.has(fondoA)) cerrar(fondoA);
      else if (abiertos.has(fondoR)) cerrar(fondoR);
    });

    refrescarSonido();
    return {
      mostrarMensaje, cerrarMensaje, pista, ocultarPista, mostrarUI, botonVista, cuenta, refrescarSonido,
      hayDialogo: () => abiertos.size > 0, texto, parrafos, pendiente
    };
  }

  U.ui = { crear, parrafos, pendiente };
})();
