/* ==========================================================================
   continuar.js · Enlace discreto de la rosa a «Nuestro pequeño universo».
   No modifica la animación de la rosa: solo observa cuándo aparece el botón
   «ver de nuevo» (#repetir.ver), señal de que la rosa y su mensaje ya
   terminaron, y entonces muestra un segundo botón para continuar.
   ========================================================================== */
(function () {
  'use strict';
  var sello = window.EclipseSello;
  var llave = sello && sello.currentKey();
  var repetir = document.getElementById('repetir');
  if (!llave || !repetir) return;

  var RUTA_UNIVERSO = '../universo/universo.html';

  var estilo = document.createElement('style');
  estilo.textContent =
    // esquina superior izquierda, en espejo de «ver de nuevo»: nunca tapa la rosa ni su mensaje
    '#continuar-universo{position:fixed;left:max(14px,env(safe-area-inset-left));top:max(14px,env(safe-area-inset-top));z-index:2;' +
    'min-height:44px;padding:10px 18px;border-radius:999px;' +
    'border:1px solid rgba(255,214,160,.34);background:rgba(0,0,0,.4);color:rgba(255,222,184,.9);' +
    "font:italic 16px/1 Georgia,'Times New Roman',serif;letter-spacing:.05em;cursor:pointer;" +
    'opacity:0;visibility:hidden;transition:opacity 2s ease,visibility 0s linear 2s;touch-action:manipulation}' +
    '#continuar-universo.ver{opacity:.82;visibility:visible;transition:opacity 2s ease 1.2s,visibility 0s}' +
    '#continuar-universo:hover,#continuar-universo:focus-visible{opacity:1}' +
    '#continuar-velo{position:fixed;inset:0;z-index:5;background:#000;opacity:0;pointer-events:none;transition:opacity 1.3s ease}' +
    '#continuar-velo.cerrado{opacity:1;pointer-events:auto}';
  document.head.appendChild(estilo);

  var boton = document.createElement('button');
  boton.id = 'continuar-universo';
  boton.type = 'button';
  boton.textContent = 'continuar \u2726';
  boton.setAttribute('aria-label', 'Continuar a nuestro pequeño universo');
  document.body.appendChild(boton);

  var velo = document.createElement('div');
  velo.id = 'continuar-velo';
  document.body.appendChild(velo);

  function sincronizar() { boton.classList.toggle('ver', repetir.classList.contains('ver')); }
  new MutationObserver(sincronizar).observe(repetir, { attributes: true, attributeFilter: ['class'] });
  sincronizar();

  var yendo = false;
  boton.addEventListener('click', function () {
    if (yendo || !boton.classList.contains('ver')) return;
    yendo = true;
    sello.setFlag('universoUnlocked');
    velo.classList.add('cerrado');
    setTimeout(function () { location.href = RUTA_UNIVERSO + '#k=' + llave + '&desde=rosa'; }, 1350);
  });
  // Al volver con «atrás» desde el universo, la página puede salir de la caché: reabre el velo.
  window.addEventListener('pageshow', function () { yendo = false; velo.classList.remove('cerrado'); });
})();
