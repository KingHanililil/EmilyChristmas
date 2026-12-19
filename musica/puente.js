/* ==========================================================================
   musica/puente.js · Enlace entre cada página y el reproductor persistente.

   El reproductor vive en index.html (la «envoltura»), que carga las páginas
   dentro de un marco. Como las páginas solo cambian dentro del marco, el
   audio nunca se corta al navegar.

   · Si la página se abre sola (fuera de la envoltura), se vuelve a abrir
     dentro de ella conservando su dirección completa (#k=..., ?debug=...).
   · Anuncia al reproductor qué música corresponde a esta página:
       data-musica="general"   (por omisión) lista general
       data-musica="exclusiva" canción exclusiva de la tercera recompensa
       data-precarga="exclusiva" prepara en segundo plano la canción exclusiva
   · Avisa de cada toque (sirve para habilitar el audio en el celular).
   Se comunica con postMessage, que también funciona abriendo los archivos
   directamente desde la carpeta (file://).
   ========================================================================== */
(function () {
  'use strict';
  var script = document.currentScript;
  var modo = (script && script.getAttribute('data-musica')) || 'general';
  var precarga = script && script.getAttribute('data-precarga');
  var raiz = script ? script.src.replace(/musica\/puente\.js(?:[?#].*)?$/, '') : '';

  // Abierta fuera de la envoltura: se envuelve (una sola vez, sin bucles)
  if (window.top === window) {
    if (raiz && location.href.indexOf(raiz) === 0 && !/[?&]sinmusica=1/.test(location.search)) {
      location.replace(raiz + 'index.html#ir=' + encodeURIComponent(location.href.slice(raiz.length)));
    }
    window.MusicaPuente = { control: function () {} };
    return;
  }

  function enviar(m) {
    m.musica = 1;
    try { window.parent.postMessage(m, '*'); } catch (e) { /* sin reproductor */ }
  }

  function anunciar() {
    // La página del universo solo pide su canción si su puerta de acceso la dejó pasar
    if (modo === 'exclusiva' && !window.__llaveUniverso) return;
    enviar({ tipo: 'pagina', modo: modo, precarga: precarga || '', titulo: document.title,
      ruta: raiz && location.href.indexOf(raiz) === 0 ? location.href.slice(raiz.length) : '' });
  }
  anunciar();
  // Al volver con «atrás» desde la caché del navegador, la página no se recarga: se anuncia de nuevo
  window.addEventListener('pageshow', function (e) { if (e.persisted) anunciar(); });
  document.addEventListener('DOMContentLoaded', function () { enviar({ tipo: 'titulo', titulo: document.title }); });

  // En pantallas táctiles el navegador habilita el audio al SOLTAR el dedo (pointerup/touchend),
  // no al tocar: se avisa en ambos momentos.
  var gesto = function () { enviar({ tipo: 'gesto' }); };
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, gesto, { capture: true, passive: true });
  });

  window.MusicaPuente = {
    /** Oculta el control de música mientras la página muestra una ventana propia. */
    control: function (visible) { enviar({ tipo: 'control', visible: !!visible }); }
  };
})();
