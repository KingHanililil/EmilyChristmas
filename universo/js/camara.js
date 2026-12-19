/* ==========================================================================
   camara.js · Dirección de cámara.
   Planos: entrada (acercamiento lento), vista general (encuadre que se adapta a
   la pantalla), foco en constelación, foco en la casa y plano del cielo para el
   desenlace. Todo se interpola con amortiguación exponencial (sin saltos) y la
   cámara nunca entra en el cristal.
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  const DIST_MIN = 1.34;          // la cámara nunca se acerca más al centro (el cristal tiene radio 1)
  const MIRA_GENERAL = new THREE.Vector3(0, -0.19, 0);

  function crear(C) {
    const cam = C.camera;
    const st = {
      pos: new THREE.Vector3(), mira: MIRA_GENERAL.clone(),
      metaPos: new THREE.Vector3(), metaMira: MIRA_GENERAL.clone(),
      lambda: 2, vista: 'entrada', zoom: 1, elev: 0.1, elevVel: 0, distGeneral: 6
    };
    const tmp = new THREE.Vector3(), dir = new THREE.Vector3();

    function tanV() { return Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2); }

    function distanciaGeneral() {
      const asp = cam.aspect;
      const hAlto = 1.42, hAncho = 1.14;
      return Math.max(hAlto / tanV(), hAncho / (tanV() * asp)) * 1.04;
    }

    function posGeneral(out) {
      st.distGeneral = distanciaGeneral();
      const d = st.distGeneral * st.zoom;
      out.set(0, Math.sin(st.elev) * d, Math.cos(st.elev) * d).add(MIRA_GENERAL);
      return asegurarFuera(out, MIRA_GENERAL);
    }

    function asegurarFuera(p, mira) {
      if (p.length() < DIST_MIN) {
        dir.copy(p).sub(mira).normalize();
        // empuja a lo largo de la línea de visión hasta salir de la zona prohibida
        for (let k = 0; k < 40 && p.length() < DIST_MIN; k++) p.addScaledVector(dir, 0.03);
      }
      return p;
    }

    function general(lambda) {
      st.vista = 'general';
      st.lambda = lambda || (C.reducido ? 4 : 1.6);
    }

    /** Acerca la cámara a un punto con un radio de interés (constelación, casa...). */
    function enfocar(centro, radio, opciones) {
      opciones = opciones || {};
      st.vista = opciones.vista || 'foco';
      st.lambda = opciones.lambda || (C.reducido ? 4 : 1.35);
      const asp = Math.min(cam.aspect, 1);
      const fr = opciones.fraccion || 0.34;
      const d = radio / (fr * tanV() * asp);
      posGeneral(tmp);
      dir.copy(tmp).sub(centro).normalize();
      if (opciones.alzar) dir.y += opciones.alzar;
      dir.normalize();
      st.metaMira.copy(centro);
      st.metaPos.copy(centro).addScaledVector(dir, d);
      asegurarFuera(st.metaPos, centro);
      // desplazar la mirada hacia abajo deja el objeto en la mitad superior (p. ej. sobre un mensaje)
      if (opciones.bajarMira) { st.metaMira.y -= opciones.bajarMira; st.metaPos.y -= opciones.bajarMira; }
    }

    /** Plano del desenlace: más bajo, mirando hacia el cielo de la esfera. */
    function cielo() {
      st.vista = 'cielo';
      st.lambda = C.reducido ? 3 : 0.55;
      const d = distanciaGeneral();
      st.metaMira.set(0, 0.36, -0.25);
      st.metaPos.set(0, -0.08, d * 0.74);
      asegurarFuera(st.metaPos, st.metaMira);
    }

    function entrada() {
      st.vista = 'entrada';
      posGeneral(st.pos);
      st.pos.multiplyScalar(1.75).add(tmp.set(0, 0.9, 0));
      st.mira.copy(MIRA_GENERAL).add(tmp.set(0, 0.25, 0));
      st.lambda = C.reducido ? 3 : 0.62;
    }

    function rotarElevacion(dy) {
      st.elev = U.clamp(st.elev + dy, -0.04, 0.62);
    }
    function zoomar(factor) {
      st.zoom = U.clamp(st.zoom * factor, 0.58, 1.14);
      if (st.vista !== 'general' && st.vista !== 'entrada' && st.vista !== 'cielo' && st.vista !== 'final') general();
    }
    function restablecer() {
      st.zoom = 1; st.elev = 0.1; general();
    }

    function actualizar(dt) {
      if (st.vista === 'general' || st.vista === 'entrada') {
        posGeneral(st.metaPos);
        st.metaMira.copy(MIRA_GENERAL);
        if (st.vista === 'entrada' && st.pos.distanceTo(st.metaPos) < 0.05) general();
      }
      const k = 1 - Math.exp(-st.lambda * dt);
      st.pos.lerp(st.metaPos, k);
      st.mira.lerp(st.metaMira, k);
      asegurarFuera(st.pos, st.mira);
      cam.position.copy(st.pos);
      cam.lookAt(st.mira);
    }

    function alterada() {
      return st.vista !== 'general' || Math.abs(st.zoom - 1) > 0.03 || Math.abs(st.elev - 0.1) > 0.03;
    }

    entrada();
    posGeneral(st.metaPos);
    cam.position.copy(st.pos);
    cam.lookAt(st.mira);

    return { st, general, enfocar, cielo, entrada, rotarElevacion, zoomar, restablecer, actualizar, alterada, posGeneral, distanciaGeneral };
  }

  U.camara = { crear, DIST_MIN };
})();
