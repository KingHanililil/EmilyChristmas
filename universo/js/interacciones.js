/* ==========================================================================
   interacciones.js · Gestos (Pointer Events) y selección precisa.

   - Arrastrar: gira el mundo (horizontal) y cambia la altura de la cámara (vertical),
     con inercia suave y límites. Un toque nunca gira: hace falta moverse > umbral.
   - Pellizcar / rueda: acercar y alejar con límites.
   - Tocar: (1) se corrige la refracción del cristal con la misma fórmula del shader,
     (2) se buscan estrellas interactivas por distancia en pantalla (radio táctil
     mayor en pantallas táctiles), descartando las tapadas por montañas, árboles o
     la casa mediante raycasting, (3) si no hay estrella, raycasting contra los
     objetos tocables.
   - Al mover el dedo aparecen pequeñas chispas sobre el cristal.
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  function crear(C, deps) {
    const { camara, constelaciones, particulas } = deps;
    const canvas = C.renderer.domElement;
    const cam = C.camera;
    const st = { yaw: 0, yawVel: 0, amb: 0, ambPeso: 0, punteros: new Map(), arrastrando: false, pinza: null, ultimoMov: 0, ultimaChispa: 0 };
    C.ultimaInteraccion = 0;
    const ray = new THREE.Raycaster();
    const v2 = new THREE.Vector2(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), esfera = new THREE.Sphere(new THREE.Vector3(), 1);
    const prioridad = [];

    function radioCss() { return C.u.radioGlobo.value / C.pr; }

    /* ---------- Corrección de refracción (idéntica a globo.js) ---------- */
    function corregir(x, y) {
      v2.set((x / C.ancho) * 2 - 1, -(y / C.alto) * 2 + 1);
      ray.setFromCamera(v2, cam);
      const P = ray.ray.intersectSphere(esfera, v3);
      if (!P || P.y < U.globo.BASE_Y) return { x, y, dentro: !!P };
      const N = v4.copy(P).normalize().transformDirection(cam.matrixWorldInverse);
      const Pv = P.clone().applyMatrix4(cam.matrixWorldInverse);
      const V = Pv.multiplyScalar(-1).normalize();
      const g = 1 - U.clamp(N.dot(V), 0, 1);
      const k = U.globo.REFRACCION * radioCss() * g * g;
      return { x: x - N.x * k, y: y + N.y * k, dentro: true };
    }

    function aPantalla(p, out) {
      out.copy(p).project(cam);
      return { x: (out.x * 0.5 + 0.5) * C.ancho, y: (-out.y * 0.5 + 0.5) * C.alto, z: out.z };
    }

    function tapada(pMundo) {
      const dist = cam.position.distanceTo(pMundo);
      ray.set(cam.position, v4.copy(pMundo).sub(cam.position).normalize());
      ray.far = dist - 0.01;
      const hits = ray.intersectObjects(C.ocluyentes, false);
      ray.far = Infinity;
      return hits.length > 0;
    }

    /* ---------- Selección ---------- */
    function buscarEstrella(x, y, tactil) {
      const umbral = tactil ? 34 : 22;
      const lista = constelaciones.estrellas();
      let mejor = null, md = Infinity;
      const pm = new THREE.Vector3();
      lista.forEach((e) => {
        constelaciones.posMundo(e.c, e.i, pm);
        const s = aPantalla(pm, v3);
        if (s.z > 1) return;
        const d = Math.hypot(s.x - x, s.y - y);
        if (d < md) { md = d; mejor = { e, d, s, pm: pm.clone() }; }
      });
      if (!mejor || mejor.d > umbral) return null;
      if (tapada(mejor.pm)) return null;
      return mejor;
    }

    function espaciadoPantalla(c) {
      const d = constelaciones.datos[c];
      const pts = d.pos.map((p, i) => { const pm = constelaciones.posMundo(c, i, new THREE.Vector3()); return aPantalla(pm, v3); });
      let min = Infinity;
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) min = Math.min(min, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
      return min;
    }

    function regionConstelacion(x, y) {
      let res = null;
      constelaciones.datos.forEach((d) => {
        if (d.completa) return;
        const c = aPantalla(constelaciones.centroMundo(d.c, new THREE.Vector3()), v3);
        const borde = constelaciones.posMundo(d.c, 0, new THREE.Vector3());
        const b = aPantalla(borde, v4);
        const rad = Math.max(30, Math.hypot(b.x - c.x, b.y - c.y) * 1.35);
        if (c.z < 1 && Math.hypot(c.x - x, c.y - y) < rad) res = d;
      });
      return res;
    }

    function tocarObjeto(x, y) {
      v2.set((x / C.ancho) * 2 - 1, -(y / C.alto) * 2 + 1);
      ray.setFromCamera(v2, cam);
      const objs = [];
      C.tocables.forEach((t) => t.mallas.forEach((m) => { m.userData.tocable = t; objs.push(m); }));
      const hits = ray.intersectObjects(objs.concat(C.ocluyentes, C.extraTocables || []), false);
      if (!hits.length) return null;
      return hits[0];
    }

    function tocar(x, y, tactil) {
      C.ultimaInteraccion = C.tiempo;
      for (const fn of prioridad) if (fn(x, y, tactil)) return;
      if (C.bloqueado) return;
      const p = corregir(x, y);
      const est = buscarEstrella(p.x, p.y, tactil);
      if (est) {
        const d = constelaciones.datos[est.e.c];
        const enfocada = camara.st.vista === 'constelacion' && camara.st.focoC === d.c;
        if (!d.completa && !enfocada && tactil && espaciadoPantalla(d.c) < 32) {
          U.emit('enfocar-constelacion', d.c);
          return;
        }
        U.emit('estrella', { c: est.e.c, i: est.e.i });
        return;
      }
      const reg = regionConstelacion(p.x, p.y);
      const enfocadaReg = reg && camara.st.vista === 'constelacion' && camara.st.focoC === reg.c;
      if (reg && !enfocadaReg) { U.emit('enfocar-constelacion', reg.c); return; }
      const hit = tocarObjeto(p.x, p.y);
      if (hit) {
        const t = hit.object.userData.tocable;
        if (t && C.tocables.indexOf(t) >= 0) { t.accion(hit.point, hit.object); return; }
        U.emit('toque-suelo', { punto: hit.point, objeto: hit.object });
        return;
      }
      if (p.dentro) U.emit('toque-vacio', { x: p.x, y: p.y });
    }

    /* ---------- Gestos ---------- */
    function posEvento(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
      const p = posEvento(e);
      st.punteros.set(e.pointerId, { x: p.x, y: p.y, x0: p.x, y0: p.y, t0: performance.now(), tipo: e.pointerType, lx: p.x, ly: p.y, lt: performance.now() });
      C.ultimaInteraccion = C.tiempo;
      if (st.punteros.size === 2) {
        const [a, b] = [...st.punteros.values()];
        st.pinza = Math.hypot(a.x - b.x, a.y - b.y);
        st.arrastrando = true; // un pellizco nunca es un toque
      }
      st.yawVel = 0;
    });

    canvas.addEventListener('pointermove', (e) => {
      const p = posEvento(e);
      const pt = st.punteros.get(e.pointerId);
      if (!pt) { cursor(p.x, p.y); return; }
      const dx = p.x - pt.x, dy = p.y - pt.y;
      pt.x = p.x; pt.y = p.y;
      C.ultimaInteraccion = C.tiempo;
      if (st.punteros.size === 2 && st.pinza) {
        const [a, b] = [...st.punteros.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > 0 && !C.bloqueado) camara.zoomar(st.pinza / d);
        st.pinza = d;
        return;
      }
      const umbral = pt.tipo === 'mouse' ? 4 : 9;
      if (!st.arrastrando && Math.hypot(p.x - pt.x0, p.y - pt.y0) > umbral) {
        st.arrastrando = true;
        if (!C.bloqueado && camara.st.vista !== 'general' && camara.st.vista !== 'entrada') U.emit('salir-foco');
      }
      if (st.arrastrando && !C.bloqueado) {
        const R = Math.max(80, radioCss());
        const dYaw = (dx / R) * 1.05;
        st.yaw += dYaw;
        camara.rotarElevacion((dy / R) * 0.55);
        const ahora = performance.now();
        const dtm = Math.max(1, ahora - pt.lt) / 1000;
        st.yawVel = U.lerp(st.yawVel, dYaw / dtm, 0.35);
        pt.lt = ahora;
        particulas.agitar(dYaw * 6);
      }
      // chispas que siguen al dedo sobre el cristal
      const ahora = performance.now();
      if (ahora - st.ultimaChispa > 45 && !C.reducido) {
        st.ultimaChispa = ahora;
        v2.set((p.x / C.ancho) * 2 - 1, -(p.y / C.alto) * 2 + 1);
        ray.setFromCamera(v2, cam);
        const P = ray.ray.intersectSphere(esfera, v3);
        if (P && P.y > U.globo.BASE_Y) {
          const local = C.mundo.worldToLocal(P.clone().multiplyScalar(0.965));
          particulas.chispas.emitir(local, 2, { vel: 0.03, vida: 0.9, tam: 0.005, color: [0.75, 0.88, 1.0], grav: -0.02 });
        }
      }
    });

    function soltar(e, cancelado) {
      const pt = st.punteros.get(e.pointerId);
      st.punteros.delete(e.pointerId);
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* ya liberado */ }
      if (st.punteros.size < 2) st.pinza = null;
      if (!pt) return;
      const dur = performance.now() - pt.t0;
      const movido = Math.hypot(pt.x - pt.x0, pt.y - pt.y0);
      const fueToque = !cancelado && !st.arrastrando && dur < 650 && movido < (pt.tipo === 'mouse' ? 5 : 12);
      if (st.punteros.size === 0) {
        if (fueToque) tocar(pt.x0, pt.y0, pt.tipo !== 'mouse');
        st.arrastrando = false;
        if (performance.now() - pt.lt > 90) st.yawVel = 0; // soltó quieto: sin inercia
      }
    }
    canvas.addEventListener('pointerup', (e) => soltar(e, false));
    canvas.addEventListener('pointercancel', (e) => soltar(e, true));
    canvas.addEventListener('lostpointercapture', (e) => { if (st.punteros.has(e.pointerId)) soltar(e, true); });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (C.bloqueado) return;
      C.ultimaInteraccion = C.tiempo;
      camara.zoomar(Math.exp(e.deltaY * 0.0012));
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      if (C.bloqueado || e.target.closest && e.target.closest('input, textarea, [role="dialog"]')) return;
      const k = e.key;
      if (k === 'ArrowLeft') st.yawVel -= 1.2;
      else if (k === 'ArrowRight') st.yawVel += 1.2;
      else if (k === 'ArrowUp') camara.rotarElevacion(0.06);
      else if (k === 'ArrowDown') camara.rotarElevacion(-0.06);
      else if (k === '+' || k === '=') camara.zoomar(0.92);
      else if (k === '-' || k === '_') camara.zoomar(1.08);
      else if (k === '0' || k === 'Home') U.emit('restablecer');
      else return;
      C.ultimaInteraccion = C.tiempo;
    });

    /* Cursor en computadora: mano sobre lo que responde al toque */
    let ultimoCursor = 0;
    function cursor(x, y) {
      const ahora = performance.now();
      if (ahora - ultimoCursor < 110 || C.bloqueado) return;
      ultimoCursor = ahora;
      const p = corregir(x, y);
      let mano = !!buscarEstrella(p.x, p.y, false);
      if (!mano) {
        const hit = tocarObjeto(p.x, p.y);
        mano = !!(hit && hit.object.userData.tocable && C.tocables.indexOf(hit.object.userData.tocable) >= 0);
      }
      if (!mano && C.cursorExtra) mano = C.cursorExtra(x, y);
      canvas.style.cursor = mano ? 'pointer' : 'grab';
    }

    function actualizar(dt, t) {
      if (!st.punteros.size) {
        st.yaw += st.yawVel * dt;
        st.yawVel *= Math.exp(-2.6 * dt);
        if (Math.abs(st.yawVel) > 0.01) particulas.agitar(st.yawVel * dt * 3);
      }
      // giro ambiental muy lento cuando nadie toca la esfera
      const quieto = C.tiempo - C.ultimaInteraccion > 14 && camara.st.vista === 'general' && !C.reducido && !C.bloqueado;
      st.ambPeso = U.damp(st.ambPeso, quieto ? 1 : 0, 0.35, dt);
      st.amb = Math.sin(t * (Math.PI * 2 / 56)) * 0.16 * st.ambPeso;
      C.mundo.rotation.y = st.yaw + st.amb;
    }

    function volverAlFrente() {
      // vuelve a la orientación inicial por el camino más corto
      const dos = Math.PI * 2;
      st.yaw = ((st.yaw % dos) + dos) % dos;
      if (st.yaw > Math.PI) st.yaw -= dos;
      st.yawVel = 0;
      st.volviendo = true;
    }
    function actualizarRegreso(dt) {
      if (!st.volviendo) return;
      st.yaw = U.damp(st.yaw, 0, 2.2, dt);
      if (Math.abs(st.yaw) < 0.002) { st.yaw = 0; st.volviendo = false; }
    }

    return {
      st, actualizar: (dt, t) => { actualizarRegreso(dt); actualizar(dt, t); },
      volverAlFrente, corregir, aPantalla, alTocar: (fn) => prioridad.push(fn), tocar
    };
  }

  U.interacciones = { crear };
})();
