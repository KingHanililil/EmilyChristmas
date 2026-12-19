/* ==========================================================================
   particulas.js
   - Nieve interior: posiciones calculadas en la GPU a partir del tiempo (cero
     trabajo de CPU por copo). Al girar la esfera la nieve forma un remolino,
     como al agitar una bola de nieve real; en el desenlace queda suspendida.
   - Copos desenfocados por delante del cristal (profundidad de campo).
   - Chispas: grupo de partículas reutilizable (sin crear objetos en el bucle)
     para destellos, explosiones suaves y el desenlace.
   - Material de lucecitas navideñas con parpadeo lento.
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  function materialLuces(C, tam) {
    return new THREE.ShaderMaterial({
      uniforms: { uTime: C.u.time, uEscala: C.u.escala, uTam: { value: tam }, uExtra: { value: 0 } },
      vertexShader: `
        uniform float uTime; uniform float uEscala; uniform float uTam;
        attribute float aFase; attribute vec3 color; varying vec3 vC; varying float vB;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          vB = 0.62 + 0.38 * sin(uTime * 0.9 + aFase);
          vC = color;
          gl_PointSize = max(1.5, uTam * uEscala / -mv.z);
        }`,
      fragmentShader: `
        varying vec3 vC; varying float vB;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = exp(-d * d * 9.0) + exp(-d * 3.0) * 0.35;
          gl_FragColor = vec4(vC * a * vB * 1.2, 1.0);
        }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false
    });
  }

  /* ---------- Nieve interior ---------- */
  function crearNieve(C) {
    const N = U.rendimiento.MAX.nieve;
    const rnd = U.rng(55);
    const sem = new Float32Array(N * 4), vel = new Float32Array(N), fase = new Float32Array(N);
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.9;
      const grande = rnd() < 0.12;
      sem[i * 4] = Math.cos(a) * r;
      sem[i * 4 + 1] = Math.sin(a) * r;
      sem[i * 4 + 2] = rnd();
      sem[i * 4 + 3] = grande ? 0.009 + rnd() * 0.006 : 0.0035 + rnd() * 0.004;
      vel[i] = (grande ? 0.05 : 0.035) + rnd() * 0.03;
      fase[i] = rnd() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSem', new THREE.BufferAttribute(sem, 4));
    g.setAttribute('aVel', new THREE.BufferAttribute(vel, 1));
    g.setAttribute('aFase', new THREE.BufferAttribute(fase, 1));
    const u = { uT: { value: 0 }, uRemolino: { value: 0 }, uAlza: { value: 0 }, uEscala: C.u.escala, uViento: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: `
        uniform float uT; uniform float uRemolino; uniform float uAlza; uniform float uEscala; uniform float uViento;
        attribute vec4 aSem; attribute float aVel; attribute float aFase;
        varying float vA;
        void main(){
          float alto = 1.32;
          float y = 0.92 - mod(aSem.z * alto + uT * aVel, alto);
          vec3 p = vec3(aSem.x, y, aSem.y);
          p.x += sin(uT * 0.7 + aFase) * 0.022 + uViento * (y + 0.4) * 0.03;
          p.z += cos(uT * 0.53 + aFase * 1.3) * 0.02;
          float r = length(p.xz);
          float ang = uRemolino * (0.55 + 0.45 * fract(aFase)) * (1.25 - r);
          float c = cos(ang), s = sin(ang);
          p.xz = mat2(c, -s, s, c) * p.xz;
          p.y += uAlza * (0.35 + 0.65 * fract(aFase * 3.17)) * (1.0 - smoothstep(0.3, 0.9, p.y));
          float L = length(p);
          if (L > 0.93) p *= 0.93 / L;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.0, aSem.w * uEscala / -mv.z);
          vA = smoothstep(0.92, 0.75, y) * smoothstep(-0.42, -0.3, y) * (0.55 + 0.45 * fract(aFase * 7.3));
        }`,
      fragmentShader: `
        varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = smoothstep(1.0, 0.15, d) * vA;
          gl_FragColor = vec4(0.95, 0.97, 1.0, a * 0.85);
        }`,
      transparent: true, depthWrite: false, fog: false
    });
    const p = new THREE.Points(g, mat);
    p.frustumCulled = false;
    p.renderOrder = 5;
    const rango = () => g.setDrawRange(0, C.perfil.nieve);
    rango(); U.on('perfil', rango);
    return { puntos: p, u };
  }

  /* ---------- Copos desenfocados por delante del cristal ---------- */
  function crearBokeh(C) {
    const N = U.rendimiento.MAX.bokeh;
    const rnd = U.rng(66);
    const sem = new Float32Array(N * 4), pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      sem[i * 4] = (rnd() * 2 - 1) * 1.7;
      sem[i * 4 + 1] = rnd();
      sem[i * 4 + 2] = 1.2 + rnd() * 1.3;
      sem[i * 4 + 3] = rnd() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSem', new THREE.BufferAttribute(sem, 4));
    const u = { uT: { value: 0 }, uEscala: C.u.escala };
    const mat = new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: `
        uniform float uT; uniform float uEscala; attribute vec4 aSem; varying float vA;
        void main(){
          float y = 1.6 - mod(aSem.y * 3.2 + uT * (0.03 + fract(aSem.w) * 0.03), 3.2);
          vec3 p = vec3(aSem.x + sin(uT * 0.3 + aSem.w) * 0.08, y, aSem.z);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(90.0, (0.035 + fract(aSem.w * 3.1) * 0.03) * uEscala / max(0.3, -mv.z));
          vA = smoothstep(1.6, 1.2, y) * smoothstep(-1.6, -1.1, y) * (0.05 + 0.08 * fract(aSem.w * 5.7)) * step(0.15, -mv.z);
        }`,
      fragmentShader: `
        varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = smoothstep(1.0, 0.55, d) * (0.75 + 0.25 * smoothstep(0.6, 0.9, d)) * vA;
          gl_FragColor = vec4(vec3(0.85, 0.92, 1.0) * a, 1.0);
        }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, fog: false
    });
    const p = new THREE.Points(g, mat);
    p.frustumCulled = false;
    const rango = () => g.setDrawRange(0, C.reducido ? Math.floor(C.perfil.bokeh / 2) : C.perfil.bokeh);
    rango(); U.on('perfil', rango); U.on('movimiento', rango);
    return { puntos: p, u };
  }

  /* ---------- Chispas: grupo reutilizable ---------- */
  function crearChispas(C) {
    const N = U.rendimiento.MAX.chispas;
    const P = new Float32Array(N * 3), V = new Float32Array(N * 3), T = new Float32Array(N * 3);
    const vida = new Float32Array(N), vidaMax = new Float32Array(N), retraso = new Float32Array(N), modo = new Uint8Array(N), arrastre = new Float32Array(N), grav = new Float32Array(N);
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 4), tam = new Float32Array(N), base = new Float32Array(N * 3), tamBase = new Float32Array(N);
    const g = new THREE.BufferGeometry();
    const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    const aCol = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
    const aTam = new THREE.BufferAttribute(tam, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', aPos);
    g.setAttribute('aCol', aCol);
    g.setAttribute('aTam', aTam);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uEscala: C.u.escala },
      vertexShader: `
        uniform float uEscala; attribute vec4 aCol; attribute float aTam; varying vec4 vC;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          vC = aCol;
          gl_PointSize = aCol.a > 0.002 ? max(1.5, aTam * uEscala / -mv.z) : 0.0;
        }`,
      fragmentShader: `
        varying vec4 vC;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = exp(-d * d * 7.0) + exp(-d * 3.0) * 0.3;
          gl_FragColor = vec4(vC.rgb * a * vC.a, 1.0);
        }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 8;
    let siguiente = 0, alto = 0;

    function libre() {
      const lim = C.perfil.chispas;
      for (let k = 0; k < lim; k++) {
        const i = (siguiente + k) % lim;
        if (vida[i] <= 0 && retraso[i] <= 0) { siguiente = (i + 1) % lim; return i; }
      }
      const i = siguiente; siguiente = (siguiente + 1) % lim; return i;
    }

    /** Emite n partículas desde un punto (coordenadas locales del mundo). */
    function emitir(o, n, op) {
      op = op || {};
      const c = op.color || [1, 0.9, 0.7];
      for (let k = 0; k < n; k++) {
        const i = libre();
        const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
        const vel = (op.vel || 0.2) * (0.35 + Math.random() * 0.65);
        P[i * 3] = o.x + (op.disp || 0) * (Math.random() - 0.5);
        P[i * 3 + 1] = o.y + (op.disp || 0) * (Math.random() - 0.5);
        P[i * 3 + 2] = o.z + (op.disp || 0) * (Math.random() - 0.5);
        V[i * 3] = Math.cos(a) * s * vel + (op.vx || 0);
        V[i * 3 + 1] = u * vel + (op.vy || 0);
        V[i * 3 + 2] = Math.sin(a) * s * vel + (op.vz || 0);
        vidaMax[i] = vida[i] = (op.vida || 1.6) * (0.6 + Math.random() * 0.4);
        retraso[i] = (op.retraso || 0) * Math.random();
        modo[i] = op.modo || 0;
        arrastre[i] = op.arrastre === undefined ? 1.6 : op.arrastre;
        grav[i] = op.grav === undefined ? -0.03 : op.grav;
        const mezcla = Math.random() * 0.35;
        base[i * 3] = U.lerp(c[0], 1, mezcla); base[i * 3 + 1] = U.lerp(c[1], 1, mezcla); base[i * 3 + 2] = U.lerp(c[2], 1, mezcla);
        tamBase[i] = (op.tam || 0.008) * (0.6 + Math.random() * 0.8);
        if (op.destino) { T[i * 3] = op.destino.x; T[i * 3 + 1] = op.destino.y; T[i * 3 + 2] = op.destino.z; }
        alto = Math.max(alto, i + 1);
      }
    }

    /** Cambia a modo "reunirse" las partículas vivas del desenlace. */
    function reunir(destino, dispersion) {
      for (let i = 0; i < alto; i++) {
        if (modo[i] === 3 && vida[i] > 0) {
          modo[i] = 4;
          T[i * 3] = destino.x + (Math.random() - 0.5) * dispersion;
          T[i * 3 + 1] = destino.y + (Math.random() - 0.5) * dispersion;
          T[i * 3 + 2] = destino.z + (Math.random() - 0.5) * dispersion;
          vida[i] = Math.max(vida[i], 4.5);
          vidaMax[i] = Math.max(vidaMax[i], vida[i]);
        }
      }
    }
    function apagarFinal() {
      for (let i = 0; i < alto; i++) if (modo[i] >= 3 && vida[i] > 0) { modo[i] = 0; vida[i] = Math.min(vida[i], 1.2); vidaMax[i] = 1.2; }
    }

    function actualizar(dt, t) {
      let maxVivo = 0;
      for (let i = 0; i < alto; i++) {
        if (retraso[i] > 0) { retraso[i] -= dt; col[i * 4 + 3] = 0; if (retraso[i] > 0) { maxVivo = i + 1; continue; } }
        if (vida[i] <= 0) { col[i * 4 + 3] = 0; continue; }
        vida[i] -= dt;
        const j = i * 3;
        if (modo[i] === 4) {
          // resorte hacia el punto de reunión, con giro suave alrededor
          const dx = T[j] - P[j], dy = T[j + 1] - P[j + 1], dz = T[j + 2] - P[j + 2];
          V[j] += (dx * 5.5 - dz * 1.2) * dt; V[j + 1] += dy * 5.5 * dt; V[j + 2] += (dz * 5.5 + dx * 1.2) * dt;
          const k = Math.exp(-2.6 * dt);
          V[j] *= k; V[j + 1] *= k; V[j + 2] *= k;
        } else {
          const k = Math.exp(-arrastre[i] * dt);
          V[j] *= k; V[j + 1] = V[j + 1] * k + grav[i] * dt; V[j + 2] *= k;
          if (modo[i] === 3) { // deriva ondulante del desenlace
            V[j] += Math.sin(t * 1.3 + i) * 0.02 * dt; V[j + 2] += Math.cos(t * 1.1 + i * 0.7) * 0.02 * dt;
          }
        }
        P[j] += V[j] * dt; P[j + 1] += V[j + 1] * dt; P[j + 2] += V[j + 2] * dt;
        pos[j] = P[j]; pos[j + 1] = P[j + 1]; pos[j + 2] = P[j + 2];
        const f = vida[i] / vidaMax[i];
        const alfa = Math.min(1, (1 - f) * 8) * Math.min(1, f * 2.5);
        const titileo = 0.75 + 0.25 * Math.sin(t * 6 + i * 1.7);
        col[i * 4] = base[j]; col[i * 4 + 1] = base[j + 1]; col[i * 4 + 2] = base[j + 2];
        col[i * 4 + 3] = alfa * titileo;
        tam[i] = tamBase[i] * (modo[i] === 4 ? 1.15 : 1);
        maxVivo = i + 1;
      }
      alto = maxVivo;
      g.setDrawRange(0, Math.max(1, alto));
      if (alto > 0) {
        aPos.updateRange.count = alto * 3; aPos.needsUpdate = true;
        aCol.updateRange.count = alto * 4; aCol.needsUpdate = true;
        aTam.updateRange.count = alto; aTam.needsUpdate = true;
      }
    }
    return { pts, emitir, reunir, apagarFinal, actualizar, activas: () => alto };
  }

  function crear(C) {
    const nieve = crearNieve(C);
    const bokeh = crearBokeh(C);
    const chispas = crearChispas(C);
    C.mundo.add(nieve.puntos, chispas.pts);
    C.escenaFrente.add(bokeh.puntos);
    const st = { t: 0, remolino: 0, remVel: 0, alza: 0, tb: 0 };

    /** Agitar: la velocidad de giro de la esfera alimenta el remolino de nieve. */
    function agitar(vel) {
      st.remVel += vel * 0.9;
      st.alza = Math.min(0.32, st.alza + Math.abs(vel) * 0.05);
    }
    function actualizar(dt, t) {
      const vNieve = C.amb.nieve * (C.reducido ? 0.6 : 1);
      st.t += dt * vNieve;
      st.remVel *= Math.exp(-1.4 * dt);
      st.remolino += st.remVel * dt * vNieve;
      st.alza = U.damp(st.alza, 0, 0.6, dt);
      nieve.u.uT.value = st.t;
      nieve.u.uRemolino.value = st.remolino;
      nieve.u.uAlza.value = st.alza;
      nieve.u.uViento.value = Math.sin(t * 0.07) * 0.6;
      st.tb += dt * vNieve;
      bokeh.u.uT.value = st.tb;
      chispas.actualizar(dt, t);
    }
    return { nieve, bokeh, chispas, agitar, actualizar };
  }

  U.particulas = { crear, materialLuces };
})();
