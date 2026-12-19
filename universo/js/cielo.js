/* ==========================================================================
   cielo.js · Cúpula celeste interior (degradado, nebulosas, polvo estelar),
   estrellas con titileo independiente, luna con relieve y halo, cielo exterior
   oscuro y estrellas fugaces ocasionales (dentro y fuera de la esfera).
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  const R_CUPULA = 0.972;
  const R_ESTRELLAS = 0.95;
  // Luna: al fondo a la izquierda, sobre la cordillera (se refleja en el lago)
  const LUNA_DIR = new THREE.Vector3(-0.62, 0.3, -0.72).normalize();
  const LUNA_POS = LUNA_DIR.clone().multiplyScalar(0.86);

  /* ---------- Cúpula interior ---------- */
  const FS_CUPULA = `
    uniform float uTime; uniform float uAurora; uniform float uOro; uniform float uBrillo;
    varying vec3 vDir;
    ${U.GLSL.ruido}
    ${U.GLSL.tramado}
    void main(){
      vec3 d = normalize(vDir);
      float h = d.y;
      vec3 cenit = vec3(0.027, 0.078, 0.15);
      vec3 medio = vec3(0.06, 0.15, 0.27);
      vec3 horiz = vec3(0.13, 0.27, 0.38);
      vec3 col = mix(horiz, medio, smoothstep(-0.05, 0.3, h));
      col = mix(col, cenit, smoothstep(0.25, 0.95, h));
      // Nebulosas discretas a lo largo de una franja inclinada
      float banda = exp(-pow(dot(d, normalize(vec3(0.35, 0.25, 0.9))) * 3.2, 2.0));
      float n = fbm3(d * 2.6 + vec3(0.0, uTime * 0.004, 0.0));
      float n2 = fbm3(d * 5.5 + 7.0);
      vec3 lav = vec3(0.4, 0.34, 0.62), tur = vec3(0.24, 0.5, 0.55);
      col += mix(tur, lav, n2) * smoothstep(0.42, 0.78, n) * banda * 0.16 * uBrillo;
      // Polvo estelar
      col += vec3(0.75, 0.82, 1.0) * smoothstep(0.62, 0.9, vnoise(d.xy * 90.0 + d.z * 40.0)) * smoothstep(0.5, 0.8, n2) * 0.05 * banda;
      // Resplandor de la aurora sobre el cielo y luz dorada del desenlace
      col += vec3(0.16, 0.36, 0.34) * smoothstep(0.0, 0.25, h) * smoothstep(0.75, 0.2, h) * 0.18 * uAurora;
      col += vec3(0.55, 0.42, 0.2) * uOro * smoothstep(0.1, 0.8, h) * 0.18;
      gl_FragColor = vec4(col + tramado(gl_FragCoord.xy), 1.0);
    }`;

  function crearCupula(C) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: C.u.time, uAurora: C.u.aurora, uOro: C.u.oro, uBrillo: { value: 1 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: FS_CUPULA, side: THREE.BackSide, depthWrite: false
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(R_CUPULA, 64, 40, 0, Math.PI * 2, 0, Math.PI * 0.62), mat);
    m.renderOrder = -10;
    return m;
  }

  /* ---------- Material de estrellas (sirve para interior y exterior) ---------- */
  function materialEstrellas(C, opciones) {
    return new THREE.ShaderMaterial({
      uniforms: { uTime: C.u.time, uPr: C.u.pr, uBrillo: C.u.estrellas, uTam: { value: opciones.tam }, uZoom: { value: 1 } },
      vertexShader: `
        uniform float uTime; uniform float uPr; uniform float uBrillo; uniform float uTam; uniform float uZoom;
        attribute float aTam; attribute float aLuz; attribute float aFase; attribute float aVel; attribute vec3 color;
        varying float vB; varying vec3 vC; varying float vCruz;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.72 + 0.28 * sin(uTime * aVel + aFase) * (0.75 + 0.25 * sin(uTime * aVel * 0.37 + aFase * 2.1));
          vB = aLuz * tw * uBrillo;
          vC = color;
          vCruz = smoothstep(0.82, 1.0, aLuz);
          gl_PointSize = max(1.0, aTam * uTam * uPr * uZoom * (1.0 + 0.6 * vCruz));
        }`,
      fragmentShader: `
        varying float vB; varying vec3 vC; varying float vCruz;
        void main(){
          vec2 q = gl_PointCoord - 0.5;
          float d = length(q) * 2.0;
          float nucleo = exp(-d * d * 14.0);
          float halo = exp(-d * 4.5) * 0.35;
          float cruz = (exp(-abs(q.x) * 60.0) * exp(-abs(q.y) * 5.0) + exp(-abs(q.y) * 60.0) * exp(-abs(q.x) * 5.0)) * vCruz * 0.6;
          float a = (nucleo + halo + cruz) * vB;
          gl_FragColor = vec4(vC * a, 1.0);
        }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false
    });
  }

  function geometriaEstrellas(N, rnd, generar) {
    const pos = new Float32Array(N * 3), tam = new Float32Array(N), luz = new Float32Array(N), fase = new Float32Array(N), vel = new Float32Array(N), col = new Float32Array(N * 3);
    const v = new THREE.Vector3();
    const tonos = [[1, 1, 1], [0.8, 0.88, 1.0], [1.0, 0.93, 0.82], [0.85, 0.95, 1.0], [0.92, 0.86, 1.0]];
    for (let i = 0; i < N; i++) {
      generar(v, i);
      pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      const b = Math.pow(rnd(), 3.2);
      luz[i] = 0.25 + b * 0.75;
      tam[i] = 0.9 + b * 2.6 + rnd() * 0.5;
      fase[i] = rnd() * 6.283;
      vel[i] = 0.35 + rnd() * 1.1;
      const t = tonos[Math.floor(rnd() * tonos.length)];
      col[i * 3] = t[0]; col[i * 3 + 1] = t[1]; col[i * 3 + 2] = t[2];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aTam', new THREE.BufferAttribute(tam, 1));
    g.setAttribute('aLuz', new THREE.BufferAttribute(luz, 1));
    g.setAttribute('aFase', new THREE.BufferAttribute(fase, 1));
    g.setAttribute('aVel', new THREE.BufferAttribute(vel, 1));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }

  function crearEstrellasInteriores(C) {
    const N = U.rendimiento.MAX.estrellas;
    const rnd = U.rng(21);
    const g = geometriaEstrellas(N, rnd, (v) => {
      do {
        const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        v.set(Math.cos(a) * s, u, Math.sin(a) * s);
      } while (v.y < -0.08 || v.angleTo(LUNA_DIR) < 0.1);
      v.multiplyScalar(R_ESTRELLAS);
    });
    const p = new THREE.Points(g, materialEstrellas(C, { tam: 2.1 }));
    p.renderOrder = -9;
    p.frustumCulled = false;
    const rango = () => g.setDrawRange(0, C.perfil.estrellas);
    rango(); U.on('perfil', rango);
    return { puntos: p, geo: g };
  }

  /* Red de constelaciones espontáneas para el desenlace ("las estrellas comienzan a conectarse") */
  function crearRed(C, geo) {
    const pos = geo.attributes.position.array, luz = geo.attributes.aLuz.array;
    const brillantes = [];
    for (let i = 0; i < Math.min(900, luz.length); i++) {
      if (luz[i] > 0.55 && pos[i * 3 + 1] > 0.25) brillantes.push(i);
    }
    const lineas = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    brillantes.forEach((i) => {
      a.fromArray(pos, i * 3);
      let mejor = -1, md = 9;
      brillantes.forEach((j) => {
        if (j <= i) return;
        b.fromArray(pos, j * 3);
        const d = a.distanceTo(b);
        if (d > 0.05 && d < 0.17 && d < md) { md = d; mejor = j; }
      });
      if (mejor >= 0 && lineas.length < 60) lineas.push([i, mejor]);
    });
    const N = lineas.length;
    const lp = new Float32Array(N * 6), lt = new Float32Array(N * 2), ld = new Float32Array(N * 2);
    const rnd = U.rng(31);
    lineas.forEach(([i, j], k) => {
      lp.set(pos.subarray(i * 3, i * 3 + 3), k * 6);
      lp.set(pos.subarray(j * 3, j * 3 + 3), k * 6 + 3);
      lt[k * 2] = 0; lt[k * 2 + 1] = 1;
      const d = rnd() * 2.2;
      ld[k * 2] = d; ld[k * 2 + 1] = d;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    g.setAttribute('aT', new THREE.BufferAttribute(lt, 1));
    g.setAttribute('aD', new THREE.BufferAttribute(ld, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uRed: { value: 0 } },
      vertexShader: 'attribute float aT; attribute float aD; varying float vT; varying float vD; void main(){ vT = aT; vD = aD; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uRed; varying float vT; varying float vD;
        void main(){
          float p = clamp((uRed - vD) / 1.2, 0.0, 1.0);
          if (vT > p) discard;
          gl_FragColor = vec4(vec3(0.75, 0.82, 1.0) * 0.32 * smoothstep(0.0, 0.3, p), 1.0);
        }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false
    });
    const ls = new THREE.LineSegments(g, mat);
    ls.frustumCulled = false;
    ls.renderOrder = -8;
    return ls;
  }

  /* ---------- Luna ---------- */
  function crearLuna(C) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uSol: { value: new THREE.Vector3(0.55, 0.25, 0.8).normalize() }, uOro: C.u.oro },
      vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform vec3 uSol; uniform float uOro;
        varying vec3 vN; varying vec3 vP;
        ${U.GLSL.ruido}
        void main(){
          vec3 n = normalize(vN);
          float mares = smoothstep(0.45, 0.7, fbm3(n * 2.3 + 1.7));
          float crateres = smoothstep(0.62, 0.8, vnoise3(n * 11.0)) * 0.35 + smoothstep(0.7, 0.9, vnoise3(n * 23.0 + 4.0)) * 0.25;
          vec3 base = mix(vec3(0.97, 0.96, 0.92), vec3(0.72, 0.75, 0.84), mares * 0.75);
          base *= 1.0 - crateres * 0.35;
          float luz = smoothstep(-0.25, 0.35, dot(n, uSol));
          vec3 col = base * (0.16 + 0.95 * luz);
          col = mix(col, col * vec3(1.05, 0.95, 0.78), uOro * 0.35);
          gl_FragColor = vec4(col, 1.0);
        }`,
      fog: false
    });
    const luna = new THREE.Mesh(new THREE.SphereGeometry(0.052, 32, 20), mat);
    luna.position.copy(LUNA_POS);
    luna.lookAt(0, 0, 0);
    luna.rotateY(Math.PI);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: U.texturaRadial(128, [[0, 'rgba(225,238,255,0.55)'], [0.18, 'rgba(169,221,245,0.22)'], [0.5, 'rgba(120,160,220,0.07)'], [1, 'rgba(100,140,200,0)']]),
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false
    }));
    halo.scale.set(0.42, 0.42, 1);
    halo.position.copy(LUNA_POS);
    halo.renderOrder = -7;
    const luz = new THREE.DirectionalLight(0xb9cff5, 0.72);
    luz.position.copy(LUNA_DIR).multiplyScalar(1.6);
    luz.position.y = 1.5; // más alta que la luna visible: sombras cortas, sin manchas largas en la nieve del frente
    luz.target.position.set(0, -0.3, 0);
    luz.castShadow = true;
    luz.shadow.bias = -0.0015;
    luz.shadow.normalBias = 0.01;
    const cs = luz.shadow.camera;
    cs.left = -1.05; cs.right = 1.05; cs.top = 1.05; cs.bottom = -1.05; cs.near = 0.2; cs.far = 3.4;
    const tamSombra = () => {
      const s = C.perfil.sombras || 512;
      if (luz.shadow.mapSize.x !== s) {
        luz.shadow.mapSize.set(s, s);
        if (luz.shadow.map) { luz.shadow.map.dispose(); luz.shadow.map = null; }
      }
      luz.castShadow = C.perfil.sombras > 0;
      C.renderer.shadowMap.needsUpdate = true;
    };
    tamSombra(); U.on('perfil', tamSombra);
    return { luna, halo, luz };
  }

  /* ---------- Cielo exterior ---------- */
  function crearExterior(C) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: C.u.time },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 vDir; uniform float uTime;
        ${U.GLSL.ruido}
        ${U.GLSL.tramado}
        void main(){
          vec3 d = normalize(vDir);
          vec3 col = mix(vec3(0.012, 0.03, 0.06), vec3(0.028, 0.07, 0.13), smoothstep(-0.3, 0.6, d.y));
          col = mix(col, vec3(0.02, 0.045, 0.09), smoothstep(0.6, 1.0, d.y));
          float n = fbm3(d * 1.8 + vec3(0.0, 0.0, uTime * 0.002));
          float n2 = fbm3(d * 4.2 + 3.0);
          float banda = exp(-pow(dot(d, normalize(vec3(-0.3, 0.5, 0.8))) * 2.4, 2.0));
          col += mix(vec3(0.14, 0.24, 0.32), vec3(0.24, 0.18, 0.36), n2) * smoothstep(0.45, 0.8, n) * banda * 0.22;
          gl_FragColor = vec4(col + tramado(gl_FragCoord.xy), 1.0);
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    const fondo = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), mat);
    fondo.renderOrder = -20;
    const N = U.rendimiento.MAX.estrellasExt;
    const rnd = U.rng(41);
    const g = geometriaEstrellas(N, rnd, (v) => {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      v.set(Math.cos(a) * s, u * 0.85 + 0.1, Math.sin(a) * s).normalize().multiplyScalar(70);
    });
    const est = new THREE.Points(g, materialEstrellas(C, { tam: 1.6 }));
    est.renderOrder = -19;
    est.frustumCulled = false;
    const rango = () => g.setDrawRange(0, C.perfil.estrellasExt);
    rango(); U.on('perfil', rango);
    return { fondo, est };
  }

  /* ---------- Estrellas fugaces ---------- */
  function crearFugaz(C, color, ancho) {
    const N = 24;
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
      uniforms: {
        uCola: { value: new THREE.Vector3() }, uCabeza: { value: new THREE.Vector3() }, uMedio: { value: new THREE.Vector3() },
        uAncho: { value: ancho }, uAlfa: { value: 0 }, uColor: { value: new THREE.Color(color) }
      },
      vertexShader: `
        uniform vec3 uCola; uniform vec3 uCabeza; uniform vec3 uMedio; uniform float uAncho;
        attribute float aT; attribute float aLado; varying float vT; varying float vL;
        void main(){
          vec3 p = mix(mix(uCola, uMedio, aT), mix(uMedio, uCabeza, aT), aT);
          vec3 p2 = mix(mix(uCola, uMedio, aT + 0.02), mix(uMedio, uCabeza, aT + 0.02), aT + 0.02);
          vec4 v1 = modelViewMatrix * vec4(p, 1.0);
          vec4 v2 = modelViewMatrix * vec4(p2, 1.0);
          vec3 dir = normalize(v2.xyz - v1.xyz + vec3(1e-5));
          vec3 lad = normalize(cross(dir, vec3(0.0, 0.0, 1.0)));
          v1.xyz += lad * aLado * uAncho * (0.25 + 0.75 * aT);
          vT = aT; vL = aLado;
          gl_Position = projectionMatrix * v1;
        }`,
      fragmentShader: `
        uniform float uAlfa; uniform vec3 uColor; varying float vT; varying float vL;
        void main(){
          float a = pow(vT, 2.2) * exp(-vL * vL * 3.0) * uAlfa;
          vec3 c = mix(uColor, vec3(1.0), smoothstep(0.85, 1.0, vT) * 0.7);
          gl_FragColor = vec4(c * a, 1.0);
        }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.visible = false;
    return m;
  }

  /** Programador de estrellas fugaces: aparición impredecible y frecuencia moderada. */
  function programador(malla, opciones, C, rnd) {
    const st = { activa: false, t: 0, dur: 1, eje: new THREE.Vector3(), ini: new THREE.Vector3(), ang: 0, radio: 1, proxima: opciones.primera };
    const q = new THREE.Quaternion(), tmp = new THREE.Vector3();
    const u = malla.material.uniforms;
    function lanzar() {
      st.activa = true; st.t = 0;
      st.dur = opciones.dur[0] + rnd() * (opciones.dur[1] - opciones.dur[0]);
      st.radio = opciones.radio;
      const az = (rnd() * 2 - 1) * opciones.az, el = opciones.el[0] + rnd() * (opciones.el[1] - opciones.el[0]);
      st.ini.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
      const haciaAbajo = new THREE.Vector3(rnd() * 2 - 1, -0.6 - rnd() * 0.5, rnd() * 0.4 - 0.2).normalize();
      st.eje.crossVectors(st.ini, haciaAbajo).normalize();
      st.ang = opciones.arco[0] + rnd() * (opciones.arco[1] - opciones.arco[0]);
      malla.visible = true;
    }
    function puntoEn(f, out) {
      q.setFromAxisAngle(st.eje, st.ang * f);
      return out.copy(st.ini).applyQuaternion(q).multiplyScalar(st.radio);
    }
    return {
      actualizar(dt, permitido) {
        if (!st.activa) {
          st.proxima -= dt;
          if (st.proxima <= 0 && permitido) lanzar();
          if (st.proxima <= 0 && !permitido) st.proxima = 4;
          return;
        }
        st.t += dt;
        const f = st.t / st.dur;
        if (f >= 1.25) {
          st.activa = false; malla.visible = false;
          st.proxima = opciones.cada[0] + rnd() * (opciones.cada[1] - opciones.cada[0]);
          return;
        }
        const cab = Math.min(1, f), cola = U.clamp(f - 0.35, 0, 1);
        puntoEn(cab, u.uCabeza.value);
        puntoEn(cola, u.uCola.value);
        puntoEn((cab + cola) / 2, tmp); u.uMedio.value.copy(tmp);
        u.uAlfa.value = U.smooth(0, 0.12, f) * (1 - U.smooth(0.85, 1.25, f)) * opciones.alfa;
      },
      lanzar
    };
  }

  function crear(C) {
    const cupula = crearCupula(C);
    const est = crearEstrellasInteriores(C);
    const red = crearRed(C, est.geo);
    const luna = crearLuna(C);
    const ext = crearExterior(C);
    C.mundo.add(cupula, est.puntos, red, luna.luna, luna.halo, luna.luz, luna.luz.target);
    C.escenaRT.add(ext.fondo, ext.est);

    const hemi = new THREE.HemisphereLight(0x3a5a8c, 0xc9d6ee, 0.62);
    C.mundo.add(hemi);
    // Relleno frontal muy tenue: luz de nieve rebotada que deja leer las laderas de cara al observador
    const relleno = new THREE.DirectionalLight(0x9fb6e0, 0.3);
    relleno.position.set(0.25, 0.45, 1);
    C.mundo.add(relleno);
    const colorHemi = new THREE.Color(0x3a5a8c), colorAurora = new THREE.Color(0x4f9a94), colorOro = new THREE.Color(0xc79a52);

    const rnd = U.rng(Date.now() % 100000);
    const fugazInt = crearFugaz(C, 0xcfe4ff, 0.006);
    const fugazExt = crearFugaz(C, 0xbcd4ff, 0.18);
    C.mundo.add(fugazInt);
    C.escenaRT.add(fugazExt);
    const progInt = programador(fugazInt, { radio: 0.86, az: 1.1, el: [0.45, 1.05], arco: [0.35, 0.6], dur: [0.7, 1.3], cada: [16, 40], primera: 9 + rnd() * 8, alfa: 1 }, C, rnd);
    const progExt = programador(fugazExt, { radio: 60, az: 1.3, el: [0.2, 0.75], arco: [0.18, 0.32], dur: [0.9, 1.6], cada: [24, 60], primera: 22 + rnd() * 15, alfa: 0.8 }, C, rnd);

    function actualizar(dt, t, permitirFugaces) {
      const auroraN = U.clamp((C.u.aurora.value - 1) * 0.5, 0, 1);
      hemi.color.copy(colorHemi).lerp(colorAurora, 0.18 + 0.25 * auroraN).lerp(colorOro, C.u.oro.value * 0.35);
      hemi.intensity = 0.62 * (1 - C.amb.oscuro * 0.25) + C.u.oro.value * 0.12;
      luna.luz.intensity = 0.72 * (1 - C.amb.oscuro * 0.3);
      luna.halo.material.opacity = 0.9 + 0.1 * Math.sin(t * 0.2);
      red.material.uniforms.uRed.value = C.amb.red;
      const p = permitirFugaces && !C.reducido;
      progInt.actualizar(dt, p);
      progExt.actualizar(dt, p);
    }

    return { actualizar, cupula, estrellas: est, luna, hemi, LUNA_POS, LUNA_DIR, crearFugaz };
  }

  U.cielo = { crear, LUNA_POS, LUNA_DIR, R_ESTRELLAS, materialEstrellas };
})();
