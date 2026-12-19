/* ==========================================================================
   musica/reproductor.js · Reproductor único y persistente.

   Vive en index.html y nunca se recarga mientras se navega: las páginas del
   proyecto cambian dentro de un marco (#marco). Así la canción sigue sonando
   sin reiniciarse, sin silencios y sin duplicarse.

   Dos elementos de audio, nunca sonando a la vez:
     · general   → lista en orden, repetida sin fin.
     · exclusiva → «Eres Tú», solo en la tercera recompensa, en bucle.
   Mientras suena la exclusiva, la general queda en pausa con su posición, y
   al salir de la recompensa continúa exactamente donde estaba.
   ========================================================================== */
(function () {
  'use strict';
  if (window.top !== window) return; // nunca dentro de un marco (evita envolturas anidadas)

  var ARBOL = '185132_arbolnavidadlovemain/arbol-navidad-love-main/index.html';
  var LISTA = window.MUSICA_LISTA || { general: [], exclusiva: null };
  var GENERAL = (LISTA.general || []).filter(function (p) { return p && p.archivo; });
  var EXCLUSIVA = LISTA.exclusiva && LISTA.exclusiva.archivo ? LISTA.exclusiva : null;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------------- Marco con las páginas ---------------- */
  function rutaInicial() {
    var h = location.hash;
    var m = /^#ir=(.+)$/.exec(h);
    if (m) {
      var r = '';
      try { r = decodeURIComponent(m[1]); } catch (e) { r = ''; }
      // solo rutas internas del proyecto
      if (r && !/^[a-z][a-z0-9+.-]*:/i.test(r) && r.charAt(0) !== '/' && r.indexOf('..') !== 0 && r.indexOf('\\') < 0) return r;
    }
    return ARBOL + (m ? '' : h);
  }
  var marco = document.createElement('iframe');
  marco.id = 'marco';
  marco.title = 'Experiencia';
  marco.setAttribute('allow', 'autoplay; fullscreen; screen-wake-lock');
  marco.setAttribute('allowfullscreen', '');
  marco.src = rutaInicial();
  $('escena').appendChild(marco);
  // la dirección de la envoltura acompaña a la página actual (recargar vuelve al mismo sitio)
  function recordarRuta(ruta) {
    if (!ruta) return;
    try { history.replaceState(null, '', '#ir=' + encodeURIComponent(ruta)); } catch (e) { /* sin historial */ }
  }

  /* ---------------- Preferencias ---------------- */
  var CLAVE_PREF = 'musica.preferencias.v1', CLAVE_POS = 'musica.posicion.v1';
  function leer(almacen, clave) { try { return JSON.parse(almacen.getItem(clave)) || {}; } catch (e) { return {}; } }
  function escribir(almacen, clave, v) { try { almacen.setItem(clave, JSON.stringify(v)); } catch (e) { /* sin guardado */ } }
  var pref = leer(localStorage, CLAVE_PREF);
  var volumen = typeof pref.volumen === 'number' ? Math.min(1, Math.max(0, pref.volumen)) : (LISTA.volumenInicial || 0.7);
  var silencio = !!pref.silencio;
  var sesion = leer(sessionStorage, CLAVE_POS);
  var pausaUsuario = !!sesion.pausa;   // solo dura la sesión: al volver otro día la música vuelve a sonar

  /* ---------------- Audio ---------------- */
  var ag = $('audio-general'), ax = $('audio-exclusiva');
  var modo = 'general';
  var indice = 0, fuentes = [], fuenteN = 0, erroresSeguidos = 0, sinMusica = false;
  var fuentesX = [], fuenteXN = 0, exclusivaFallo = false;
  var necesitaGesto = false, tiempoPendiente = 0;

  function puede(el, tipo) { try { return !!el.canPlayType(tipo); } catch (e) { return false; } }
  var EXT = { flac: 'audio/flac', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', opus: 'audio/ogg; codecs="opus"', wav: 'audio/wav' };
  /** Fuentes posibles para una pista: el original si el navegador lo admite y copias ligeras opcionales. */
  function candidatos(pista) {
    var ext = (pista.archivo.split('.').pop() || '').toLowerCase();
    var base = pista.archivo.slice(0, -(ext.length + 1));
    var lista = [];
    var original = 'musica/' + encodeURIComponent(pista.archivo);
    if (!EXT[ext] || puede(ag, EXT[ext])) lista.push(original);
    ['m4a', 'mp3'].forEach(function (e) {
      if (e !== ext && puede(ag, EXT[e])) lista.push('musica/compatibles/' + encodeURIComponent(base + '.' + e));
    });
    if (lista.indexOf(original) < 0) lista.push(original); // último intento con el original
    return lista;
  }

  function aplicarVolumen() {
    [ag, ax].forEach(function (el) { el.volume = volumen; el.muted = silencio; });
  }
  aplicarVolumen();

  function cargarGeneral(i, tiempo) {
    if (!GENERAL.length) { sinMusica = true; pintar(); return; }
    indice = ((i % GENERAL.length) + GENERAL.length) % GENERAL.length;
    fuentes = candidatos(GENERAL[indice]);
    fuenteN = 0;
    tiempoPendiente = tiempo || 0;
    ag.src = fuentes[0];
    ag.load();
    pintar();
    metadatos();
  }
  ag.addEventListener('loadedmetadata', function () {
    if (tiempoPendiente > 0 && tiempoPendiente < (ag.duration || Infinity) - 1) {
      try { ag.currentTime = tiempoPendiente; } catch (e) { /* sin salto */ }
    }
    tiempoPendiente = 0;
  });
  ag.addEventListener('ended', function () { siguiente(true); });
  ag.addEventListener('playing', function () { erroresSeguidos = 0; necesitaGesto = false; pintar(); });
  ag.addEventListener('pause', pintar);
  ag.addEventListener('error', function () {
    if (!ag.getAttribute('src')) return;
    if (fuenteN + 1 < fuentes.length) {          // probar la siguiente fuente de la misma pista
      fuenteN++; ag.src = fuentes[fuenteN]; ag.load();
      if (modo === 'general') reproducir();
      return;
    }
    erroresSeguidos++;
    if (erroresSeguidos >= GENERAL.length) { sinMusica = true; pintar(); return; } // ninguna se puede leer: silencio, sin bloquear
    setTimeout(function () { siguiente(true); }, 250);
  });

  function siguiente(auto) {
    cargarGeneral(indice + 1, 0);
    if (modo === 'general' && (auto || !pausaUsuario)) reproducir();
  }
  function anterior() {
    // como en cualquier reproductor: si ya avanzó, vuelve al inicio de la canción
    if (ag.currentTime > 4) { try { ag.currentTime = 0; } catch (e) { /* nada */ } return; }
    cargarGeneral(indice - 1, 0);
    if (modo === 'general' && !pausaUsuario) reproducir();
  }

  /* ---- exclusiva ---- */
  ax.loop = true;
  function prepararExclusiva() {
    if (!EXCLUSIVA || ax.getAttribute('src')) return;
    fuentesX = candidatos(EXCLUSIVA); fuenteXN = 0;
    ax.preload = 'auto';
    ax.src = fuentesX[0];
    ax.load();
  }
  ax.addEventListener('ended', function () { // respaldo del bucle
    if (modo !== 'exclusiva') return;
    try { ax.currentTime = 0; } catch (e) { /* nada */ }
    reproducir();
  });
  ax.addEventListener('playing', function () { necesitaGesto = false; pintar(); });
  ax.addEventListener('pause', pintar);
  ax.addEventListener('error', function () {
    if (!ax.getAttribute('src')) return;
    if (fuenteXN + 1 < fuentesX.length) { fuenteXN++; ax.src = fuentesX[fuenteXN]; ax.load(); if (modo === 'exclusiva') reproducir(); return; }
    exclusivaFallo = true; pintar(); // nunca se sustituye por una canción general
  });

  function activo() { return modo === 'exclusiva' ? ax : ag; }
  function inactivo() { return modo === 'exclusiva' ? ag : ax; }

  /** Reproduce solo el elemento del modo actual; el otro siempre queda en pausa. */
  function reproducir() {
    var el = activo();
    if (!inactivo().paused) inactivo().pause();
    if (pausaUsuario || sinMusica || (modo === 'exclusiva' && exclusivaFallo)) { pintar(); return; }
    if (!el.getAttribute('src')) return;
    var p;
    try { p = el.play(); } catch (e) { p = null; }
    if (p && p.catch) {
      p.catch(function (err) {
        if (err && err.name === 'NotAllowedError') { necesitaGesto = true; pintar(); }
      });
    }
  }

  function entrarExclusiva() {
    if (!EXCLUSIVA) return;
    if (modo === 'exclusiva') { if (ax.paused) reproducir(); return; }
    modo = 'exclusiva';
    ag.pause();                       // corte inmediato, sin fundido; conserva su posición
    prepararExclusiva();
    try { ax.currentTime = 0; } catch (e) { /* aún sin datos: ya empieza en 0 */ }
    reproducir();
    pintar(); metadatos();
  }
  function salirExclusiva() {
    if (modo !== 'exclusiva') return;
    modo = 'general';
    ax.pause();                       // la exclusiva nunca sigue sonando fuera de su página
    try { ax.currentTime = 0; } catch (e) { /* nada */ }
    reproducir();                     // la general sigue donde estaba
    pintar(); metadatos();
  }

  /** iPhone: un elemento solo puede sonar después si se activó dentro de un toque. */
  var desbloqueados = false;
  function desbloquearDentroDelToque() {
    if (desbloqueados) return;
    desbloqueados = true;
    var otro = inactivo();
    if (otro === ax) prepararExclusiva();
    if (!otro.getAttribute('src')) return;
    otro.muted = true;
    var p; try { p = otro.play(); } catch (e) { p = null; }
    var fin = function () { if (otro !== activo()) otro.pause(); otro.muted = silencio; };
    if (p && p.then) p.then(fin, fin); else fin();
  }

  /* ---------------- Mensajes de las páginas ---------------- */
  window.addEventListener('message', function (e) {
    if (e.source !== marco.contentWindow) return;
    var m = e.data;
    if (!m || m.musica !== 1) return;
    if (m.tipo === 'pagina') {
      if (m.titulo) document.title = m.titulo;
      recordarRuta(m.ruta);
      if (m.precarga === 'exclusiva') prepararExclusiva();
      if (m.modo === 'exclusiva') entrarExclusiva(); else salirExclusiva();
      mostrarControl(true);
    } else if (m.tipo === 'titulo') {
      if (m.titulo) document.title = m.titulo;
    } else if (m.tipo === 'gesto') {
      cerrarPanel();
      // Chrome/Android: el toque dentro de la página también habilita el audio de la envoltura
      if ((necesitaGesto || activo().paused) && !pausaUsuario) reproducir();
    } else if (m.tipo === 'control') {
      mostrarControl(m.visible);
    }
  });

  /* ---------------- Control visual ---------------- */
  var ui = $('musica'), btn = $('m-boton'), panel = $('m-panel');
  var bPlay = $('m-play'), bAnt = $('m-anterior'), bSig = $('m-siguiente'), bMute = $('m-silencio'), rVol = $('m-volumen');
  var tTitulo = $('m-titulo'), tArtista = $('m-artista'), tEtiqueta = $('m-etiqueta'), invitacion = $('m-invitacion');
  var timerPanel = 0;

  // iPhone ignora el volumen por código (solo los botones del teléfono): se oculta el deslizador
  var volumenEditable = (function () { var a = document.createElement('audio'); try { a.volume = 0.5; } catch (e) { return false; } return Math.abs(a.volume - 0.5) < 0.01; })();
  if (!volumenEditable) $('m-fila-volumen').classList.add('solo-silencio');

  function pistaActual() { return modo === 'exclusiva' ? EXCLUSIVA : GENERAL[indice]; }
  function suena() { return !activo().paused; }
  function pintar() {
    var p = pistaActual();
    tTitulo.textContent = p ? p.titulo : '—';
    tArtista.textContent = p ? p.artista : '';
    var fallo = sinMusica || (modo === 'exclusiva' && exclusivaFallo);
    tEtiqueta.textContent = fallo ? 'Música no disponible' : (modo === 'exclusiva' ? 'Canción de esta recompensa' : 'Sonando ahora');
    var s = suena();
    ui.classList.toggle('sonando', s);
    ui.classList.toggle('exclusiva', modo === 'exclusiva');
    ui.classList.toggle('pide-toque', necesitaGesto && !pausaUsuario && !s);
    bPlay.setAttribute('aria-label', s ? 'Pausar' : 'Reproducir');
    bPlay.classList.toggle('pausar', s);
    var bloquear = modo === 'exclusiva' || GENERAL.length < 2;
    [bAnt, bSig].forEach(function (b) { b.disabled = bloquear; b.title = modo === 'exclusiva' ? 'En esta recompensa suena su propia canción' : ''; });
    bMute.setAttribute('aria-pressed', String(silencio));
    bMute.classList.toggle('silenciado', silencio || volumen === 0);
    rVol.value = Math.round(volumen * 100);
    btn.setAttribute('aria-label', 'Música: ' + (p ? p.titulo + ' — ' + p.artista : 'sin canción') + (s ? ' (sonando)' : ' (en pausa)'));
  }

  function abrirPanel() { panel.hidden = false; requestAnimationFrame(function () { ui.classList.add('abierto'); }); btn.setAttribute('aria-expanded', 'true'); vigilarPanel(); }
  function cerrarPanel() {
    if (panel.hidden) return;
    ui.classList.remove('abierto'); btn.setAttribute('aria-expanded', 'false');
    clearTimeout(timerPanel);
    setTimeout(function () { if (!ui.classList.contains('abierto')) panel.hidden = true; }, 260);
  }
  function vigilarPanel() { clearTimeout(timerPanel); timerPanel = setTimeout(cerrarPanel, 9000); }
  function mostrarControl(v) { ui.classList.toggle('oculto', !v); if (!v) cerrarPanel(); }

  btn.addEventListener('click', function () {
    invitacion.classList.remove('ver');
    // Si la música espera un toque, el primer toque en el botón la inicia directamente
    if (necesitaGesto && !pausaUsuario) { reproducir(); desbloquearDentroDelToque(); return; }
    desbloquearDentroDelToque();
    if (panel.hidden) abrirPanel(); else cerrarPanel();
  });
  bPlay.addEventListener('click', function () {
    vigilarPanel();
    if (suena()) { pausaUsuario = true; activo().pause(); }
    else { pausaUsuario = false; necesitaGesto = false; reproducir(); desbloquearDentroDelToque(); }
    guardarPosicion(); pintar();
  });
  bSig.addEventListener('click', function () { vigilarPanel(); if (modo !== 'general') return; pausaUsuario = false; siguiente(false); });
  bAnt.addEventListener('click', function () { vigilarPanel(); if (modo !== 'general') return; pausaUsuario = false; anterior(); });
  bMute.addEventListener('click', function () {
    vigilarPanel();
    silencio = !silencio;
    if (!silencio && volumen === 0) volumen = 0.5;
    aplicarVolumen(); guardarPref(); pintar();
  });
  rVol.addEventListener('input', function () {
    vigilarPanel();
    volumen = Math.min(1, Math.max(0, rVol.value / 100));
    silencio = volumen === 0 ? silencio : false;
    aplicarVolumen(); guardarPref(); pintar();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrarPanel(); });

  function guardarPref() { escribir(localStorage, CLAVE_PREF, { volumen: volumen, silencio: silencio }); }
  function guardarPosicion() {
    escribir(sessionStorage, CLAVE_POS, { indice: indice, tiempo: ag.currentTime || 0, pausa: pausaUsuario });
  }
  setInterval(guardarPosicion, 2000);
  window.addEventListener('pagehide', guardarPosicion);

  /* Al volver de una suspensión o interrupción del sistema (llamada, otra app con audio),
     se reanuda el mismo elemento donde estaba; nunca se crea otro ni se reinicia. */
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible' || pausaUsuario) return;
    setTimeout(function () { if (!suena()) reproducir(); }, 300);
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted && !pausaUsuario && !suena()) reproducir(); });

  /* ---------------- Controles del sistema (pantalla bloqueada) ---------------- */
  function metadatos() {
    if (!('mediaSession' in navigator)) return;
    var p = pistaActual();
    try {
      if (p && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: p.titulo, artist: p.artista });
      var ms = navigator.mediaSession;
      ms.setActionHandler('play', function () { pausaUsuario = false; reproducir(); });
      ms.setActionHandler('pause', function () { pausaUsuario = true; activo().pause(); pintar(); });
      ms.setActionHandler('nexttrack', modo === 'general' ? function () { pausaUsuario = false; siguiente(false); } : null);
      ms.setActionHandler('previoustrack', modo === 'general' ? function () { pausaUsuario = false; anterior(); } : null);
    } catch (e) { /* navegador sin soporte completo */ }
  }

  /* ---------------- Inicio ---------------- */
  // Dentro de la misma pestaña, recargar continúa la canción donde iba
  cargarGeneral(typeof sesion.indice === 'number' ? sesion.indice : 0, sesion.tiempo || 0);
  pintar();
  // Intenta sonar de inmediato; si el navegador exige un toque, lo pide con discreción
  setTimeout(function () {
    if (modo === 'general') reproducir();
    setTimeout(function () {
      if (necesitaGesto && !pausaUsuario && !suena()) { invitacion.classList.add('ver'); setTimeout(function () { invitacion.classList.remove('ver'); }, 9000); }
    }, 1200);
  }, 60);

  // Pruebas automáticas (sin efecto para el usuario)
  window.__musica = {
    estado: function () {
      return { modo: modo, indice: indice, pista: (pistaActual() || {}).titulo, general: { src: decodeURIComponent(ag.currentSrc || ''), t: ag.currentTime, pausado: ag.paused },
        exclusiva: { src: decodeURIComponent(ax.currentSrc || ''), t: ax.currentTime, pausado: ax.paused }, necesitaGesto: necesitaGesto, pausaUsuario: pausaUsuario, sinMusica: sinMusica };
    },
    saltarAlFinal: function (s) { var el = activo(); try { el.currentTime = Math.max(0, (el.duration || 0) - (s || 2)); } catch (e) { /* nada */ } return el.duration; }
  };
})();
