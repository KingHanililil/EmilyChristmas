/* ==========================================================================
   main.js · Arranque, orquestación de módulos y bucle principal.
   Se inicializa una sola vez (un renderer, una escena, un bucle).
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;
  const params = new URLSearchParams(location.search);
  const DEBUG = params.get('debug') === '1';
  const aviso = document.getElementById('aviso');
  const velo = document.getElementById('velo');

  function avisar(msg) { aviso.textContent = msg; aviso.hidden = false; velo.classList.add('abierto'); }

  if (!window.__llaveUniverso) return;              // la puerta ya redirigió
  if (!window.THREE || !U || !U.escena) {
    avisar('Este pequeño universo necesita conexión a internet la primera vez que se abre. Comprueba la conexión y vuelve a cargar la página.');
    return;
  }
  if (window.__universoIniciado) return;            // nunca dos instancias
  window.__universoIniciado = true;

  /* ---------- Ajustes guardados ---------- */
  const CLAVE_AJ = 'universo.ajustes.v1';
  let aj = {};
  try { aj = JSON.parse(localStorage.getItem(CLAVE_AJ)) || {}; } catch (e) { aj = {}; }
  const guardarAj = () => { try { localStorage.setItem(CLAVE_AJ, JSON.stringify(aj)); } catch (e) { /* sin persistencia */ } };
  const prefiereReducido = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const forzada = ['alto', 'medio', 'bajo'].indexOf(params.get('calidad')) >= 0 ? params.get('calidad') : (aj.calidad && aj.calidad !== 'auto' ? aj.calidad : null);
  let calidadAuto = !forzada;

  /* ---------- Construcción ---------- */
  let C;
  try {
    C = U.escena.crear(document.getElementById('lienzo'), forzada);
  } catch (e) {
    avisar('Este dispositivo no pudo iniciar los gráficos 3D (WebGL). Prueba con otro navegador o activa la aceleración por hardware.');
    return;
  }
  C.reducido = aj.reducido !== undefined ? !!aj.reducido : prefiereReducido;
  document.body.classList.toggle('reducido', C.reducido);
  try { window.EclipseSello.setFlag('universoVisto'); } catch (e) { /* sin guardado */ }

  const globo = U.globo.crear(C);
  const particulas = U.particulas.crear(C);
  const paisaje = U.paisaje.crear(C);
  const bosque = U.bosque.crear(C);
  bosque.mallas.forEach((m) => C.ocluyentes.push(m));
  const casa = U.casa.crear(C);
  const cielo = U.cielo.crear(C);
  const aurora = U.aurora.crear(C);
  const constelaciones = U.constelaciones.crear(C, particulas.chispas);
  const camara = U.camara.crear(C);
  camara.st.focoC = -1;
  const interacciones = U.interacciones.crear(C, { camara, constelaciones, particulas });
  // Sonidos de interacción activos por defecto (solo quedan apagados si se silenciaron con el botón)
  const audio = U.audio.crear({ activo: aj.sonido !== false });
  (function despertarSonido() {
    // en el celular el navegador habilita el audio al soltar el dedo: se intenta en cada momento del gesto
    const eventos = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
    const intentar = () => { if (audio.despertar()) eventos.forEach((ev) => removeEventListener(ev, intentar, true)); };
    eventos.forEach((ev) => addEventListener(ev, intentar, true));
  })();

  const sesion = () => U.constelaciones.leerSesion();
  const marcarSesion = (obj) => U.constelaciones.guardarSesion(Object.assign(sesion(), obj));
  const NOMBRES = window.UNIVERSO_NOMBRES || [];
  const ORDINAL = ['Primera constelación', 'Segunda constelación', 'Tercera constelación'];
  const CLAVES = ['constelacion1', 'constelacion2', 'constelacion3'];

  const ui = U.ui.crear(C, {
    sonido() { audio.alternar(); aj.sonido = audio.activo; guardarAj(); ui.refrescarSonido(); },
    estadoSonido: () => audio.activo,
    movimiento(v) {
      C.reducido = v; aj.reducido = v; guardarAj();
      document.body.classList.toggle('reducido', v);
      U.emit('movimiento', v);
    },
    calidad(n) {
      if (n === 'auto') { calidadAuto = true; aj.calidad = 'auto'; aplicarCalidad(U.rendimiento.detectar(C.renderer)); }
      else { calidadAuto = false; aj.calidad = n; aplicarCalidad(n); }
      guardarAj();
    },
    estadoCalidad: () => (calidadAuto ? 'auto' : C.perfilNombre),
    vista: () => vistaInicial(),
    final: () => { if (!fin.activo) fin.iniciar(); },
    recuerdos() {
      const lista = [];
      lista.push({ etiqueta: 'Al entrar', titulo: 'Nuestro pequeño universo', abrir: () => mensajeIntro(false) });
      for (let k = 0; k < 3; k++) {
        const c = constelaciones.orden[k];
        if (c === undefined) lista.push({ bloqueado: true, titulo: `${ORDINAL[k]} · aún por descubrir` });
        else lista.push({ etiqueta: ORDINAL[k], titulo: NOMBRES[c] || ORDINAL[k], abrir: () => mensajeConstelacion(c, false) });
      }
      if (sesion().finalVisto) lista.push({ etiqueta: 'El final', titulo: 'Lo que escribió el universo', abrir: () => fin.revelarInmediato() });
      return lista;
    }
  });
  const fin = U.final.crear(C, { camara, cielo, particulas, constelaciones, audio, ui, interacciones });

  function aplicarCalidad(n) {
    if (n === C.perfilNombre) return;
    C.aplicarPerfil(n);
    U.rendimiento.reiniciarVigilancia(performance.now(), 4000);
  }

  /* ---------- Mensajes ---------- */
  function mensajeIntro(primeraVez) {
    ui.mostrarMensaje({
      etiqueta: 'Nuestro pequeño universo', texto: ui.texto('introduccion'), numero: 'TEXTO 1',
      boton: primeraVez ? 'Explorar' : 'Seguir explorando',
      alCerrar() {
        if (!primeraVez) return;
        marcarSesion({ introVisto: true });
        ui.mostrarUI(true);
        setTimeout(() => ui.pista(U.rendimiento.movil
          ? 'Desliza para girar la esfera · pellizca para acercarte · toca las estrellas que laten'
          : 'Arrastra para girar la esfera · usa la rueda para acercarte · toca las estrellas que laten', 8000), 700);
      }
    });
  }
  function mensajeConstelacion(c, alCompletar) {
    const k = constelaciones.indiceMensaje(c);
    ui.mostrarMensaje({
      etiqueta: `${ORDINAL[k] || ''}${NOMBRES[c] ? ' · ' + NOMBRES[c] : ''}`,
      texto: ui.texto(CLAVES[k]), numero: 'TEXTO ' + (k + 2),
      alCerrar() {
        if (camara.st.vista === 'constelacion') salirFoco();
        if (alCompletar && constelaciones.completas() === 3) { C.tresListas = C.tiempo; }
      }
    });
  }

  /* ---------- Reacciones ---------- */
  function enfocarConstelacion(c) {
    const d = constelaciones.datos[c];
    const centro = constelaciones.centroMundo(c, new THREE.Vector3());
    camara.enfocar(centro, d.radio * 1.15, { vista: 'constelacion', fraccion: 0.36 });
    camara.st.focoC = c;
    ui.botonVista(true);
    if (!C.pistaFocoDada) { C.pistaFocoDada = true; ui.pista('Toca cada estrella para unirlas', 4500); }
  }
  function salirFoco() { camara.general(); camara.st.focoC = -1; }
  function vistaInicial() { interacciones.volverAlFrente(); camara.restablecer(); camara.st.focoC = -1; }

  U.on('enfocar-constelacion', enfocarConstelacion);
  U.on('salir-foco', salirFoco);
  U.on('restablecer', vistaInicial);
  U.on('estrella', ({ c, i }) => {
    const d = constelaciones.datos[c];
    if (d.completa) { mensajeConstelacion(c, false); return; }
    const r = constelaciones.encender(c, i);
    if (!r) return;
    C.ultimoProgreso = C.tiempo;
    audio.estrella();
    if (r === 'completa') {
      ui.cuenta(constelaciones.completas());
      audio.constelacion();
      const centro = constelaciones.centroMundo(c, new THREE.Vector3());
      camara.enfocar(centro, d.radio, { vista: 'constelacion', fraccion: 0.3, bajarMira: d.radio * 1.25, lambda: C.reducido ? 4 : 1.1 });
      camara.st.focoC = c;
      setTimeout(() => mensajeConstelacion(c, true), C.reducido ? 600 : 1900);
    }
  });
  U.on('casa', () => {
    audio.casa();
    camara.enfocar(casa.centro(), 0.15, { vista: 'casa', fraccion: 0.3, alzar: 0.25 });
    camara.st.focoC = -1;
    ui.botonVista(true);
    const t0 = C.tiempo;
    setTimeout(() => { if (camara.st.vista === 'casa' && C.ultimaInteraccion <= t0 + 0.1) camara.general(); }, 8000);
  });
  U.on('campana', () => audio.campana());
  U.on('farol', (pos) => {
    audio.campana();
    particulas.chispas.emitir(C.mundo.worldToLocal(pos.clone()), 18, { vel: 0.03, vy: 0.06, vida: 2.2, tam: 0.006, color: [1, 0.82, 0.55], grav: 0.01, arrastre: 0.8 });
  });
  U.on('muneco', (pos) => {
    audio.nieve();
    particulas.chispas.emitir(C.mundo.worldToLocal(pos.clone()), 26, { vel: 0.12, vida: 1.2, tam: 0.006, color: [0.92, 0.96, 1], grav: -0.12 });
  });

  // Estrella escondida en la montaña (secreto)
  const est = paisaje.estrella;
  const proxy = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial());
  proxy.visible = false;
  proxy.position.copy(est.malla.position);
  C.mundo.add(proxy);
  let secreto = { t: -9, visto: false };
  C.tocables.push({
    tipo: 'secreto', mallas: [proxy],
    accion() {
      secreto.t = C.tiempo;
      audio.secreto();
      particulas.chispas.emitir(est.malla.position, 40, { vel: 0.09, vida: 1.8, tam: 0.007, color: [1, 0.86, 0.5], grav: -0.02 });
      if (!secreto.visto) { secreto.visto = true; ui.pista('Encontraste una estrella escondida en la montaña ✦', 4500); }
    }
  });

  U.on('toque-suelo', ({ punto, objeto }) => {
    const local = C.mundo.worldToLocal(punto.clone());
    if (objeto === paisaje.lago) {
      const l = paisaje.lago.worldToLocal(punto.clone());
      paisaje.lago.material.uniforms.uOnda.value.set(l.x, l.y, 0, C.tiempo);
      audio.destello();
      particulas.chispas.emitir(local, 10, { vel: 0.04, vy: 0.03, vida: 1.2, tam: 0.005, color: [0.75, 0.92, 1] });
      return;
    }
    if (objeto.isInstancedMesh) {
      audio.nieve();
      particulas.chispas.emitir(local.add(new THREE.Vector3(0, 0.03, 0)), 22, { vel: 0.08, vida: 1.3, tam: 0.006, color: [0.92, 0.96, 1], grav: -0.14 });
      return;
    }
    audio.nieve();
    particulas.chispas.emitir(local, 12, { vel: 0.07, vy: 0.05, vida: 1.0, tam: 0.005, color: [0.92, 0.96, 1], grav: -0.15 });
  });
  U.on('toque-vacio', () => { /* el cristal: solo las chispas del dedo */ });

  /* ---------- Pérdida de contexto ---------- */
  U.on('contexto', (ok) => {
    if (!ok) { aviso.textContent = 'Recuperando el universo…'; aviso.classList.add('flotante'); aviso.hidden = false; }
    else { aviso.hidden = true; aviso.classList.remove('flotante'); ultimo = 0; }
  });

  /* ---------- Estado inicial ---------- */
  ui.cuenta(constelaciones.completas());
  C.ultimoProgreso = 0;
  if (constelaciones.completas() === 3) C.tresListas = 0;
  const pruebaFinal = DEBUG && params.get('final') === '1';
  setTimeout(() => {
    velo.classList.add('abierto');
  }, 120);
  setTimeout(() => {
    if (pruebaFinal) { ui.mostrarUI(true); fin.iniciar(); return; }
    if (!sesion().introVisto && params.get('sinintro') !== '1') mensajeIntro(true);
    else { ui.mostrarUI(true); if (constelaciones.completas() < 3) ui.pista('Toca las estrellas que laten para unir sus constelaciones', 6000); }
  }, C.reducido ? 1200 : 4200);

  /* ---------- Bucle ---------- */
  let raf = 0, ultimo = 0, yawPrev = 0, cuadros = 0, acumDbg = 0, nDbg = 0;
  const vLuna = new THREE.Vector3(), vLago = new THREE.Vector3();
  function cuadro(ahora) {
    raf = requestAnimationFrame(cuadro);
    if (C.perdido) return;
    const bruto = ultimo ? (ahora - ultimo) / 1000 : 1 / 60;
    ultimo = ahora;
    const dt = Math.min(bruto, 0.05);
    C.tiempo += dt;
    const t = C.tiempo;
    C.u.time.value = t;

    interacciones.actualizar(dt, t);
    fin.actualizar(dt);
    camara.actualizar(dt);
    C.mundo.updateMatrixWorld();

    C.u.expo.value = U.damp(C.u.expo.value, C.amb.expo, 3, dt);
    C.u.aurora.value = U.damp(C.u.aurora.value, C.amb.aurora, 2, dt);
    C.u.oro.value = U.damp(C.u.oro.value, C.amb.oro, 2, dt);
    C.u.estrellas.value = U.damp(C.u.estrellas.value, C.amb.estrellas, 2, dt);

    cielo.actualizar(dt, t, !fin.activo);
    aurora.actualizar(dt, t);
    casa.actualizar(dt, t);
    constelaciones.actualizar(dt);
    particulas.actualizar(dt, t);
    audio.actualizar(dt);

    // Estrella escondida: brillo suave y giro al ser descubierta
    const ts = t - secreto.t;
    est.malla.rotation.y = ts < 2 ? U.easeInOut(ts / 2) * Math.PI * 2 : 0;
    est.halo.material.opacity = 0.35 + 0.15 * Math.sin(t * 1.3) + (ts < 3 ? (1 - ts / 3) * 0.6 : 0) + C.u.oro.value * 0.3;

    // Niebla relativa a la cámara: profundidad atmosférica dentro de la esfera
    const dist = C.camera.position.length();
    C.escenaRT.fog.near = Math.max(0.5, dist - 0.3);
    C.escenaRT.fog.far = dist + 2.4;

    // Lago: dirección real hacia la luna y "arriba" del mundo en coordenadas globales
    const lu = paisaje.lago.material.uniforms;
    cielo.luna.luna.getWorldPosition(vLuna);
    paisaje.lago.getWorldPosition(vLago);
    lu.uLuna.value.copy(vLuna).sub(vLago).normalize();
    lu.uArriba.value.set(0, 1, 0);

    // Sombras: solo se recalculan si el mundo giró (ahorro de batería)
    if (C.renderer.shadowMap.enabled) {
      const yaw = C.mundo.rotation.y;
      if (Math.abs(yaw - yawPrev) > 0.004 || cuadros % 30 === 0) { C.renderer.shadowMap.needsUpdate = true; yawPrev = yaw; }
    }

    // Pistas suaves si pasa tiempo sin avanzar
    if (!fin.activo && !C.panelAbierto && sesion().introVisto && constelaciones.completas() < 3) {
      const quieto = t - Math.max(C.ultimoProgreso || 0, C.ultimaInteraccion || 0);
      if (quieto > 26 && t - (C.ultimaPista || -99) > 30) {
        C.ultimaPista = t;
        if (constelaciones.pista() && !C.pistaTexto) { C.pistaTexto = true; ui.pista('Algunas estrellas laten distinto: tócalas para unirlas', 6000); }
      }
    }
    // Condiciones del desenlace: tres constelaciones, sin ventanas abiertas y tiempo para explorar
    if (!fin.activo && C.tresListas !== undefined && !C.panelAbierto && constelaciones.completas() === 3) {
      const quieto = t - (C.ultimaInteraccion || 0);
      const desde = t - C.tresListas;
      if (!fin.estado.guia && quieto > 5 && desde > 6) fin.mostrarGuia();
      if (fin.estado.guia && t - fin.estado.guiaDesde > 25 && quieto > 22) fin.iniciar();
    }

    ui.botonVista(!fin.activo && !C.panelAbierto && camara.alterada() && camara.st.vista !== 'entrada');

    C.render();
    cuadros++;

    // Vigilancia de rendimiento (solo en modo automático, nunca durante el desenlace)
    if (U.rendimiento.muestrear(bruto, ahora, calidadAuto && !fin.activo && cuadros > 90)) {
      const siguiente = C.perfilNombre === 'alto' ? 'medio' : 'bajo';
      if (siguiente !== C.perfilNombre) aplicarCalidad(siguiente);
    }
    if (DEBUG) {
      acumDbg += bruto; nDbg++;
      if (nDbg >= 30) {
        const info = C.renderer.info;
        document.title = `fps=${(nDbg / acumDbg).toFixed(1)} perfil=${C.perfilNombre} pr=${C.pr.toFixed(2)} draw=${info.render.calls} tri=${info.render.triangles} geo=${info.memory.geometries} tex=${info.memory.textures} chispas=${particulas.chispas.activas()} t=${t.toFixed(1)}`;
        acumDbg = 0; nDbg = 0;
      }
    }
  }

  function iniciarBucle() { if (!raf) { ultimo = 0; raf = requestAnimationFrame(cuadro); } }
  function detenerBucle() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { detenerBucle(); audio.pausa(true); }
    else { audio.pausa(false); iniciarBucle(); }
  });
  window.addEventListener('pageshow', () => iniciarBucle());

  let timerTam = 0;
  const alCambiarTam = () => { clearTimeout(timerTam); timerTam = setTimeout(() => { C.tam(); U.rendimiento.reiniciarVigilancia(performance.now(), 2500); }, 120); };
  window.addEventListener('resize', alCambiarTam);
  window.addEventListener('orientationchange', alCambiarTam);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', alCambiarTam);

  C.tam();
  U.rendimiento.reiniciarVigilancia(performance.now(), 5000);
  iniciarBucle();

  /* ---------- Ganchos de prueba (solo con ?debug=1 o ?prueba=1) ---------- */
  if (DEBUG || params.get('prueba') === '1') {
    window.__universo = {
      C, camara, interacciones, constelaciones, fin, ui, particulas, audio, paisaje, casa,
      estrellasPantalla() {
        return constelaciones.estrellas().map((e) => {
          const p = constelaciones.posMundo(e.c, e.i, new THREE.Vector3());
          const s = interacciones.aPantalla(p, new THREE.Vector3());
          return { c: e.c, i: e.i, x: s.x, y: s.y, z: s.z, enc: constelaciones.datos[e.c].enc[e.i] };
        });
      },
      perderContexto() {
        const ext = C.renderer.getContext().getExtension('WEBGL_lose_context');
        if (!ext) return false;
        ext.loseContext();
        setTimeout(() => ext.restoreContext(), 1500);
        return true;
      }
    };
  }
})();
