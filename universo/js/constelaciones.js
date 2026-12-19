/* ==========================================================================
   constelaciones.js · Tres constelaciones interactivas en la cúpula interior.
   Las figuras se definen tal como se ven desde la vista inicial (x, y) y se
   proyectan sobre la cúpula, así conservan su forma reconocible.
   - Estrellas dormidas: respiran despacio, distintas de las decorativas.
   - Al tocarlas se encienden; cada línea crece desde la estrella encendida antes.
   - Al completarse: destello, líneas iluminadas, partículas y mensaje.
   El progreso se guarda en sessionStorage (sobrevive a recargas y giros).
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  const RC = 0.9;
  const FIGURAS = [
    { // La Luna Creciente
      estrellas: [[-0.336, 0.672], [-0.482, 0.633], [-0.504, 0.506], [-0.336, 0.428], [-0.402, 0.492], [-0.405, 0.6]],
      lineas: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]
    },
    { // La Flor de Invierno
      estrellas: [[0.03, 0.722], [0.03, 0.83], [-0.072, 0.755], [-0.033, 0.635], [0.093, 0.635], [0.132, 0.755], [0.048, 0.53]],
      lineas: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6]]
    },
    { // La Estrella de Cinco Puntas
      estrellas: [[0.45, 0.632], [0.326, 0.54], [0.374, 0.394], [0.526, 0.394], [0.574, 0.54]],
      lineas: [[0, 2], [2, 4], [4, 1], [1, 3], [3, 0]]
    }
  ];
  const CLAVE = 'universo.sesion.v1';

  function aCupula(x, y) {
    const z2 = RC * RC - x * x - y * y;
    return new THREE.Vector3(x, y, -Math.sqrt(Math.max(0.01, z2)));
  }

  function leerSesion() {
    try { return JSON.parse(sessionStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; }
  }
  function guardarSesion(d) {
    try { sessionStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { /* sin almacenamiento: se queda en memoria */ }
  }

  const VS_ESTRELLA = `
    uniform float uTime; uniform float uPr; uniform float uRadio;
    attribute float aEnc; attribute float aPulso; attribute float aPista; attribute float aFase;
    varying float vEnc; varying float vPulso; varying float vPista; varying float vRes;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      vEnc = aEnc; vPulso = aPulso; vPista = aPista;
      vRes = 0.6 + 0.4 * sin(uTime * 1.15 + aFase);
      float zoom = clamp(uRadio / (230.0 * uPr), 0.85, 2.1);
      gl_PointSize = (15.0 + aEnc * 9.0 + aPulso * 18.0 + aPista * 16.0) * uPr * zoom;
    }`;
  const FS_ESTRELLA = `
    varying float vEnc; varying float vPulso; varying float vPista; varying float vRes;
    uniform float uTime;
    void main(){
      vec2 q = gl_PointCoord - 0.5;
      float d = length(q) * 2.0;
      float nucleo = exp(-d * d * 30.0);
      float halo = exp(-d * 5.0);
      float cruz = (exp(-abs(q.x) * 70.0) * exp(-abs(q.y) * 6.0) + exp(-abs(q.y) * 70.0) * exp(-abs(q.x) * 6.0));
      vec3 dormida = vec3(0.78, 0.88, 1.0);
      vec3 encendida = vec3(1.0, 0.9, 0.66);
      vec3 c = mix(dormida, encendida, vEnc);
      float a = nucleo * (0.85 + 0.15 * vRes) + halo * mix(0.22 + 0.22 * vRes, 0.55, vEnc) + cruz * mix(0.25 * vRes, 0.55, vEnc);
      a += vPulso * (halo * 0.9 + nucleo);
      float anillo = exp(-pow((d - fract(uTime * 0.45) * 0.9) * 9.0, 2.0)) * (1.0 - fract(uTime * 0.45)) * vPista;
      gl_FragColor = vec4(c * a + vec3(0.8, 0.9, 1.0) * anillo * 0.7, 1.0);
    }`;

  function crearLinea(C, A, B) {
    const N = 16;
    const pos = new Float32Array(N * 2 * 3), t = new Float32Array(N * 2), lado = new Float32Array(N * 2), idx = [];
    for (let i = 0; i < N; i++) {
      t[i * 2] = t[i * 2 + 1] = i / (N - 1);
      lado[i * 2] = -1; lado[i * 2 + 1] = 1;
      if (i < N - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aT', new THREE.BufferAttribute(t, 1));
    g.setAttribute('aLado', new THREE.BufferAttribute(lado, 1));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: A.clone() }, uB: { value: B.clone() }, uProg: { value: 0 }, uBrillo: { value: 1 }, uAncho: { value: 0.0042 }, uTime: C.u.time },
      vertexShader: `
        uniform vec3 uA; uniform vec3 uB; uniform float uAncho;
        attribute float aT; attribute float aLado; varying float vT; varying float vL;
        void main(){
          vec4 a = modelViewMatrix * vec4(uA, 1.0);
          vec4 b = modelViewMatrix * vec4(uB, 1.0);
          vec3 dir = normalize(b.xyz - a.xyz);
          vec3 lad = normalize(cross(dir, vec3(0.0, 0.0, 1.0)));
          vec4 p = mix(a, b, aT);
          p.xyz += lad * aLado * uAncho;
          vT = aT; vL = aLado;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        uniform float uProg; uniform float uBrillo; uniform float uTime; varying float vT; varying float vL;
        void main(){
          if (vT > uProg) discard;
          float borde = exp(-vL * vL * 5.0);
          float nucleo = exp(-vL * vL * 40.0);
          float punta = smoothstep(uProg - 0.12, uProg, vT) * step(uProg, 0.999);
          float ext = smoothstep(0.0, 0.08, vT) * smoothstep(1.0, 0.92, vT);
          float b = (borde * 0.35 + nucleo * 0.7) * (0.85 + 0.15 * sin(uTime * 1.4 + vT * 6.0)) * uBrillo * mix(0.5, 1.0, ext) + punta * nucleo * 1.4;
          gl_FragColor = vec4(vec3(1.0, 0.86, 0.58) * b, 1.0);
        }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = 3;
    return m;
  }

  function crear(C, chispas) {
    const sesion = leerSesion();
    const datos = FIGURAS.map((f, c) => {
      const pos = f.estrellas.map(([x, y]) => aCupula(x, y));
      const enc = (sesion.enc && sesion.enc[c]) || f.estrellas.map(() => false);
      const centro = pos.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / pos.length);
      const radio = Math.max(...pos.map((p) => p.distanceTo(centro)));
      return {
        c, pos, enc: enc.slice(), centro, radio, lineas: f.lineas,
        ordenEnc: enc.map((e, i) => (e ? i : -1)).filter((i) => i >= 0),
        completa: enc.every(Boolean),
        mallas: f.lineas.map(([a, b]) => crearLinea(C, pos[a], pos[b])),
        prog: f.lineas.map(() => (enc.every(Boolean) ? 1 : 0)),
        dir: f.lineas.map(() => 1),
        pulso: 0, relumbre: 0
      };
    });
    const orden = (sesion.orden || []).filter((c) => datos[c] && datos[c].completa);

    // Puntos de todas las estrellas interactivas
    const lista = [];
    datos.forEach((d) => d.pos.forEach((p, i) => lista.push({ c: d.c, i, p })));
    const N = lista.length;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3), aEnc = new Float32Array(N), aPulso = new Float32Array(N), aPista = new Float32Array(N), aFase = new Float32Array(N);
    lista.forEach((e, k) => { pos.set([e.p.x, e.p.y, e.p.z], k * 3); aFase[k] = k * 1.7; });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const atEnc = new THREE.BufferAttribute(aEnc, 1), atPulso = new THREE.BufferAttribute(aPulso, 1), atPista = new THREE.BufferAttribute(aPista, 1);
    g.setAttribute('aEnc', atEnc); g.setAttribute('aPulso', atPulso); g.setAttribute('aPista', atPista);
    g.setAttribute('aFase', new THREE.BufferAttribute(aFase, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: C.u.time, uPr: C.u.pr, uRadio: C.u.radioGlobo },
      vertexShader: VS_ESTRELLA, fragmentShader: FS_ESTRELLA,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false
    });
    const puntos = new THREE.Points(g, mat);
    puntos.frustumCulled = false;
    puntos.renderOrder = 4;
    C.mundo.add(puntos);
    datos.forEach((d) => d.mallas.forEach((m) => C.mundo.add(m)));

    const encVis = new Float32Array(N); // valor animado (0..1) de encendido por estrella
    lista.forEach((e, k) => { encVis[k] = datos[e.c].enc[e.i] ? 1 : 0; });
    let pistaK = -1, pistaHasta = 0;

    function guardar() {
      guardarSesion(Object.assign(leerSesion(), { enc: datos.map((d) => d.enc), orden }));
    }

    /** Enciende una estrella; devuelve 'nueva', 'completa' o null. */
    function encender(c, i) {
      const d = datos[c];
      if (d.completa || d.enc[i]) return null;
      d.enc[i] = true;
      d.ordenEnc.push(i);
      const k = lista.findIndex((e) => e.c === c && e.i === i);
      aPulso[k] = 1;
      if (pistaK === k) pistaK = -1;
      // las líneas que ya tienen ambos extremos crecen desde la estrella encendida antes
      d.lineas.forEach(([a, b], li) => {
        if ((a === i && d.enc[b]) || (b === i && d.enc[a])) {
          const desde = a === i ? b : a;
          d.dir[li] = desde === a ? 1 : -1;
          const m = d.mallas[li].material.uniforms;
          if (d.dir[li] < 0) { const t = m.uA.value.clone(); m.uA.value.copy(m.uB.value); m.uB.value.copy(t); }
        }
      });
      const p = d.pos[i];
      chispas.emitir(p, 14, { vel: 0.05, vida: 1.1, tam: 0.006, color: [1, 0.9, 0.68], grav: 0 });
      let res = 'nueva';
      if (d.enc.every(Boolean)) {
        d.completa = true;
        d.pulso = 1;
        orden.push(c);
        chispas.emitir(d.centro, 70, { vel: 0.16, vida: 2.2, tam: 0.008, color: [1, 0.88, 0.62], grav: -0.01, arrastre: 1.2 });
        res = 'completa';
      }
      guardar();
      return res;
    }

    function posMundo(c, i, out) { return out.copy(datos[c].pos[i]).applyMatrix4(C.mundo.matrixWorld); }
    function centroMundo(c, out) { return out.copy(datos[c].centro).applyMatrix4(C.mundo.matrixWorld); }

    /** Lista de estrellas con su posición en el mundo (para seleccionar). */
    function estrellas() { return lista; }

    function relumbrar(c) { datos[c].relumbre = 1; }

    function pista() {
      // la primera estrella dormida de la constelación incompleta más visible
      const v = new THREE.Vector3();
      let mejor = null, mejorD = 9;
      datos.forEach((d) => {
        if (d.completa) return;
        centroMundo(d.c, v).project(C.camera);
        const dist = v.z < 1 ? Math.hypot(v.x, v.y) : 9;
        if (dist < mejorD) { mejorD = dist; mejor = d; }
      });
      if (!mejor) return false;
      const i = mejor.enc.findIndex((e) => !e);
      pistaK = lista.findIndex((e) => e.c === mejor.c && e.i === i);
      pistaHasta = C.tiempo + 7;
      return true;
    }

    function actualizar(dt) {
      lista.forEach((e, k) => {
        const d = datos[e.c];
        encVis[k] = U.damp(encVis[k], d.enc[e.i] ? 1 : 0, 4, dt);
        aEnc[k] = encVis[k];
        // el máximo (no la suma) entre el pulso que se apaga y el objetivo: nunca se acumula de un cuadro a otro
        const objetivo = d.pulso * 0.8 + d.relumbre * 0.9 + C.amb.oro * 0.25 * (d.completa ? 1 : 0);
        aPulso[k] = Math.max(aPulso[k] - dt * 1.4, objetivo, 0);
        aPista[k] = k === pistaK && C.tiempo < pistaHasta ? 1 : 0;
      });
      atEnc.needsUpdate = true; atPulso.needsUpdate = true; atPista.needsUpdate = true;
      datos.forEach((d) => {
        d.pulso = Math.max(0, d.pulso - dt * 0.7);
        d.relumbre = Math.max(0, d.relumbre - dt * 0.45);
        d.lineas.forEach(([a, b], li) => {
          const lista2 = d.enc[a] && d.enc[b];
          if (lista2 && d.prog[li] < 1) d.prog[li] = Math.min(1, d.prog[li] + dt / 0.9);
          const u = d.mallas[li].material.uniforms;
          u.uProg.value = U.suave(d.prog[li]);
          u.uBrillo.value = 0.75 + d.pulso * 1.6 + d.relumbre * 1.4 + C.amb.oro * 0.5 * (d.completa ? 1 : 0);
        });
      });
    }

    return {
      datos, orden, encender, estrellas, posMundo, centroMundo, relumbrar, pista, actualizar, puntos,
      completas: () => datos.filter((d) => d.completa).length,
      indiceMensaje: (c) => orden.indexOf(c)
    };
  }

  U.constelaciones = { crear, leerSesion, guardarSesion, CLAVE };
})();
