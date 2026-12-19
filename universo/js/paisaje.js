/* ==========================================================================
   paisaje.js · Terreno nevado, nieve acumulada contra el cristal, cordilleras,
   lago congelado y la estrella escondida en una montaña.
   Coordenadas del mundo interior: esfera de radio 1; el frente mira a +z;
   la cordillera ocupa el fondo (-z).
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  const Y0 = -0.36;
  const LAGO = { x: -0.34, z: 0.21, rx: 0.25, rz: 0.165, y: Y0 - 0.004 };
  const CASA = { x: 0.14, z: -0.1, rot: -0.32 };
  const CAMINO = [[0.12, 0.0], [0.09, 0.14], [0.05, 0.28], [0.0, 0.44], [-0.03, 0.6], [-0.02, 0.78]];
  const R_INT = 0.985; // radio interior del vidrio

  const ruido = U.crearRuido(11);

  function distSegmento(px, pz, ax, az, bx, bz) {
    const vx = bx - ax, vz = bz - az;
    const t = U.clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz), 0, 1);
    return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
  }
  function distCamino(x, z) {
    let d = 9;
    for (let i = 0; i < CAMINO.length - 1; i++) d = Math.min(d, distSegmento(x, z, CAMINO[i][0], CAMINO[i][1], CAMINO[i + 1][0], CAMINO[i + 1][1]));
    return d;
  }
  function enLago(x, z) {
    return ((x - LAGO.x) / LAGO.rx) ** 2 + ((z - LAGO.z) / LAGO.rz) ** 2;
  }

  /** Altura del suelo nevado (sin montañas). */
  function alturaSuelo(x, z) {
    const r = Math.hypot(x, z);
    let h = Y0 + 0.024 * ruido.fbm2(x * 2.4 + 3.1, z * 2.4 - 1.7, 4) + 0.008 * ruido.fbm2(x * 9, z * 9, 2);
    h += U.smooth(0.7, 0.96, r) * 0.09;                 // la nieve sube contra el vidrio
    h += U.smooth(-0.15, -0.55, z) * 0.03;              // el fondo se eleva hacia las montañas
    const le = enLago(x, z);
    h = U.lerp(LAGO.y - 0.01, h, U.smooth(0.82, 1.7, le)); // cuenca del lago
    const dc = Math.hypot(x - CASA.x, z - CASA.z);
    h = U.lerp(Y0 + 0.006, h, U.smooth(0.12, 0.26, dc)); // claro de la casa
    const dp = distCamino(x, z);
    h -= (1 - U.smooth(0.0, 0.045, dp)) * 0.004;          // camino apisonado
    return h;
  }

  /* ---------- Cordillera: picos colocados a mano + crestas de ruido ---------- */
  // [ángulo (0 = fondo), radio, altura, ancho angular, ancho radial]
  const PICOS = [
    [-1.62, 0.80, 0.40, 0.26, 0.12], [-1.12, 0.83, 0.56, 0.24, 0.12], [-0.62, 0.85, 0.47, 0.2, 0.11],
    [-0.16, 0.87, 0.63, 0.26, 0.12], [0.34, 0.85, 0.5, 0.21, 0.11], [0.82, 0.83, 0.6, 0.24, 0.12],
    [1.3, 0.81, 0.45, 0.25, 0.12], [1.72, 0.79, 0.3, 0.22, 0.12],
    [-1.3, 0.65, 0.2, 0.22, 0.09], [-0.82, 0.63, 0.3, 0.18, 0.08], [-0.34, 0.61, 0.17, 0.2, 0.08],
    [0.56, 0.63, 0.27, 0.19, 0.08], [1.06, 0.65, 0.21, 0.22, 0.09]
  ];
  const PICO_ESTRELLA = 10; // la estrella escondida corona el pico [0.56, 0.63]

  function alturaMontanaPolar(a, r) {
    let h = 0, suma = 0;
    for (let i = 0; i < PICOS.length; i++) {
      const p = PICOS[i];
      const da = (a - p[0]) / (p[3] * 1.45), dr = (r - p[1]) / (p[4] * 1.3);
      const d = Math.sqrt(da * da + dr * dr);
      // perfil de macizo: cumbre firme y laderas que se abren (no conos aislados)
      const v = p[2] * 0.8 * Math.pow(Math.max(0, 1 - d * 0.5), 1.8);
      h = Math.max(h, v);
      suma += v * 0.25;
    }
    h = h + suma * 0.35;
    if (h < 0.004) return 0;
    const cr = ruido.crestas(a * 3.2 + 7, r * 6.5, 4);
    h *= 0.84 + 0.24 * cr;
    h += 0.025 * ruido.fbm2(a * 9, r * 14, 3) * U.smooth(0.02, 0.15, h);
    const lado = U.smooth(2.0, 1.4, Math.abs(a)); // se funden con el suelo a los lados
    return Math.max(0, h * lado);
  }
  function alturaMontana(x, z) {
    const r = Math.hypot(x, z);
    const a = Math.atan2(x, -z);
    if (r < 0.45 || Math.abs(a) > 2.05) return 0;
    return alturaMontanaPolar(a, r) * U.smooth(0.45, 0.55, r);
  }
  function altura(x, z) {
    return alturaSuelo(x, z) + alturaMontana(x, z);
  }

  /* ---------- Brillo de la nieve: destellos diminutos que dependen del ángulo de vista ---------- */
  function brilloNieve(mat, C, intensidad) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = C.u.time;
      sh.uniforms.uDestello = { value: intensidad };
      sh.vertexShader = 'varying vec3 vGL; varying vec3 vGW;\n' + sh.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vGL = transformed; vGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform float uTime; uniform float uDestello; varying vec3 vGL; varying vec3 vGW;\n' + sh.fragmentShader.replace(
        '#include <tonemapping_fragment>',
        `{
          vec3 celda = floor(vGL * 240.0);
          float h = fract(sin(dot(celda, vec3(12.989, 78.233, 37.719))) * 43758.5453);
          vec3 vd = normalize(cameraPosition - vGW);
          float tw = sin(dot(vd, vec3(31.0, 17.0, 23.0)) * 2.6 + h * 40.0 + uTime * 0.25);
          float sp = step(0.986, h) * smoothstep(0.55, 1.0, tw);
          gl_FragColor.rgb += vec3(0.86, 0.93, 1.0) * sp * uDestello;
        }
        #include <tonemapping_fragment>`);
    };
    mat.customProgramCacheKey = () => 'nieve' + intensidad;
  }

  /* ---------- Terreno (malla polar) + nieve acumulada hasta la base ---------- */
  function crearTerreno(C) {
    const NR = Math.round(40 * C.perfil.detalle + 8), NS = Math.round(140 * C.perfil.detalle + 20), NFALDA = 7;
    const pos = [], col = [], idx = [];
    const c = new THREE.Color();
    const colorNieve = (x, z, y, falda) => {
      const n = ruido.fbm2(x * 6, z * 6, 3);
      c.setRGB(0.92 + 0.04 * n, 0.95 + 0.03 * n, 1.0);
      const dp = distCamino(x, z);
      const camino = 1 - U.smooth(0.0, 0.05, dp);
      c.lerp(new THREE.Color(0.8, 0.85, 0.94), camino * 0.55);
      const le = enLago(x, z);
      c.lerp(new THREE.Color(0.78, 0.88, 0.98), (1 - U.smooth(1.0, 1.5, le)) * 0.35);
      if (falda) c.lerp(new THREE.Color(0.74, 0.8, 0.92), U.smooth(-0.3, -0.75, y) * 0.6);
      col.push(c.r, c.g, c.b);
    };
    pos.push(0, alturaSuelo(0, 0), 0);
    colorNieve(0, 0, 0, false);
    for (let i = 1; i <= NR; i++) {
      for (let j = 0; j < NS; j++) {
        const t = (j / NS) * Math.PI * 2;
        const ct = Math.cos(t), st = Math.sin(t);
        let r = 0.955 * Math.pow(i / NR, 0.92);
        if (i === NR) {
          // el último anillo toca el vidrio a la altura que tenga la nieve ahí
          let h = alturaSuelo(st * 0.95, ct * 0.95);
          for (let k = 0; k < 3; k++) { r = R_INT * Math.sqrt(1 - h * h); h = alturaSuelo(st * r, ct * r); }
        }
        const x = st * r, z = ct * r;
        const y = alturaSuelo(x, z);
        pos.push(x, y, z);
        colorNieve(x, z, y, false);
      }
    }
    for (let j = 0; j < NS; j++) idx.push(0, 1 + j, 1 + ((j + 1) % NS));
    for (let i = 1; i < NR; i++) {
      const a0 = 1 + (i - 1) * NS, a1 = 1 + i * NS;
      for (let j = 0; j < NS; j++) {
        const j1 = (j + 1) % NS;
        idx.push(a0 + j, a1 + j, a1 + j1, a0 + j, a1 + j1, a0 + j1);
      }
    }
    // Falda: sigue la pared de vidrio hasta la base
    const borde = 1 + (NR - 1) * NS;
    for (let s = 1; s <= NFALDA; s++) {
      for (let j = 0; j < NS; j++) {
        const yb = pos[(borde + j) * 3 + 1];
        const y = U.lerp(yb, -0.82, s / NFALDA);
        const r = R_INT * Math.sqrt(Math.max(0, 1 - y * y));
        const t = (j / NS) * Math.PI * 2;
        const x = Math.sin(t) * r, z = Math.cos(t) * r;
        pos.push(x, y, z);
        colorNieve(x, z, y, true);
      }
      const a0 = borde + (s - 1) * NS, a1 = borde + s * NS;
      for (let j = 0; j < NS; j++) {
        const j1 = (j + 1) % NS;
        idx.push(a0 + j, a1 + j, a1 + j1, a0 + j, a1 + j1, a0 + j1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    brilloNieve(mat, C, 0.55);
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    m.name = 'terreno';
    return m;
  }

  function crearMontanas(C) {
    const NA = Math.round(230 * C.perfil.detalle + 30), NRr = Math.round(36 * C.perfil.detalle + 6);
    const A0 = -2.08, A1 = 2.08, R0 = 0.47, R1 = 0.955;
    const pos = [], idx = [];
    for (let i = 0; i <= NRr; i++) {
      const r = U.lerp(R0, R1, i / NRr);
      for (let j = 0; j <= NA; j++) {
        const a = U.lerp(A0, A1, j / NA);
        const x = Math.sin(a) * r, z = -Math.cos(a) * r;
        const hm = alturaMontanaPolar(a, r) * U.smooth(0.45, 0.55, r);
        let y = alturaSuelo(x, z) + hm - 0.012 * (1 - U.smooth(0.0, 0.03, hm));
        y = Math.min(y, 0.95 * Math.sqrt(Math.max(0, 1 - r * r)) - 0.03);
        pos.push(x, y, z);
      }
    }
    for (let i = 0; i < NRr; i++) {
      for (let j = 0; j < NA; j++) {
        const a = i * (NA + 1) + j, b = a + NA + 1;
        idx.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    // Color: roca azulada en pendientes, nieve en cumbres y repisas
    const nrm = geo.attributes.normal.array;
    const col = new Float32Array(pos.length);
    const roca = new THREE.Color(0x3a4a6c), rocaClara = new THREE.Color(0x5a6a8c), nieve = new THREE.Color(0xeaf1fd);
    const c = new THREE.Color();
    for (let k = 0; k < pos.length / 3; k++) {
      const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2];
      const rel = y - alturaSuelo(x, z);
      const pend = 1 - nrm[k * 3 + 1];
      const n = ruido.fbm2(x * 14, z * 14 + y * 9, 3);
      const lineaNieve = 0.06 + n * 0.07;
      let s = U.smooth(lineaNieve - 0.04, lineaNieve + 0.03, rel) * (1 - U.smooth(0.5, 0.72, pend));
      s = Math.max(s, (1 - U.smooth(0.18, 0.34, pend)) * U.smooth(0.0, 0.06, rel));
      s = Math.max(s, 1 - U.smooth(0.0, 0.035, rel)); // base nevada
      c.copy(roca).lerp(rocaClara, U.clamp(0.5 + n, 0, 1) * 0.6).lerp(nieve, U.clamp(s, 0, 1));
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    brilloNieve(mat, C, 0.4);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    m.name = 'montanas';
    return m;
  }

  /* ---------- Lago congelado ---------- */
  const VS_LAGO = `
    varying vec3 vW; varying vec2 vL; varying vec3 vLocal;
    void main(){
      vL = position.xy; vLocal = position;
      vec4 w = modelMatrix * vec4(position, 1.0);
      vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const FS_LAGO = `
    uniform float uTime; uniform float uAurora; uniform float uOro;
    uniform vec3 uLuna; uniform vec3 uArriba; uniform vec4 uOnda;
    varying vec3 vW; varying vec2 vL; varying vec3 vLocal;
    ${U.GLSL.ruido}
    vec2 hash22(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
    float grietas(vec2 p){
      vec2 i = floor(p); vec2 f = fract(p); float d1 = 8.0; float d2 = 8.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y)); vec2 o = hash22(i + g);
        float d = length(g + o - f);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
      }
      return 1.0 - smoothstep(0.0, 0.06, d2 - d1);
    }
    void main(){
      float e = length(vL);                       // 0 centro, 1 orilla
      vec3 N = normalize(uArriba + vec3(vnoise(vL * 22.0) - 0.5, 0.0, vnoise(vL * 22.0 + 4.0) - 0.5) * 0.06);
      vec3 V = normalize(cameraPosition - vW);
      vec3 R = reflect(-V, N);
      float fres = 0.18 + 0.7 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);

      // Cielo reflejado: degradado nocturno + franja de aurora + estela de la luna
      float el = clamp(dot(R, uArriba), -1.0, 1.0);
      vec3 cielo = mix(vec3(0.07, 0.17, 0.29), vec3(0.03, 0.07, 0.15), smoothstep(0.0, 0.7, el));
      float az = atan(R.x, -R.z);
      float aur = smoothstep(0.05, 0.3, el) * smoothstep(0.85, 0.35, el) * fbm2(vec2(az * 3.2 + uTime * 0.02, uTime * 0.03 + el * 2.0));
      vec3 cAur = mix(vec3(0.42, 0.85, 0.76), vec3(0.64, 0.58, 0.86), smoothstep(0.2, 0.6, el));
      cielo += cAur * aur * 0.55 * uAurora;
      float dm = dot(R, uLuna);
      float luna = pow(max(dm, 0.0), 90.0) * 1.2 + pow(max(dm, 0.0), 12.0) * 0.12;
      cielo += vec3(0.85, 0.9, 1.0) * luna;
      cielo += vec3(0.98, 0.82, 0.48) * uOro * (0.25 + 0.5 * pow(max(dm, 0.0), 6.0));

      // Hielo: base azul profunda con vetas, grietas finas y escarcha hacia la orilla
      float vetas = fbm2(vL * 5.0 + 3.0);
      vec3 hielo = mix(vec3(0.07, 0.19, 0.3), vec3(0.2, 0.4, 0.52), vetas);
      hielo += vec3(0.55, 0.75, 0.9) * grietas(vL * 7.0 + 1.3) * 0.16;
      hielo += vec3(0.6, 0.8, 0.95) * grietas(vL * 15.0) * 0.07;
      float brillo = 0.5 + 0.5 * sin(uTime * 0.35 + vL.x * 6.0 + vL.y * 4.0);
      hielo += vec3(0.35, 0.6, 0.75) * pow(fbm2(vL * 9.0 + uTime * 0.03), 3.0) * 0.25 * brillo;

      vec3 col = mix(hielo, cielo, fres);
      // Onda de luz al tocar el hielo
      float t = uTime - uOnda.w;
      float dOnda = length(vLocal.xy - uOnda.xy);
      float anillo = exp(-pow((dOnda - t * 0.11) * 40.0, 2.0)) * exp(-t * 1.4) * step(0.0, t);
      col += vec3(0.75, 0.92, 1.0) * anillo * 0.7;

      float escarcha = smoothstep(0.72, 1.0, e + (vnoise(vL * 18.0) - 0.5) * 0.18);
      col = mix(col, vec3(0.86, 0.92, 1.0), escarcha * 0.85);
      gl_FragColor = vec4(col, 1.0);
    }`;

  function crearLago(C) {
    const geo = new THREE.CircleGeometry(1, 64);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: C.u.time, uAurora: C.u.aurora, uOro: C.u.oro,
        uLuna: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
        uArriba: { value: new THREE.Vector3(0, 1, 0) },
        uOnda: { value: new THREE.Vector4(0, 0, 0, -99) }
      },
      vertexShader: VS_LAGO, fragmentShader: FS_LAGO
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(LAGO.rx * 1.06, LAGO.rz * 1.06, 1);
    m.position.set(LAGO.x, LAGO.y + 0.003, LAGO.z);
    m.name = 'lago';
    return m;
  }

  /* ---------- Estrella escondida en la cumbre ---------- */
  function crearEstrellaEscondida(C) {
    const p = PICOS[PICO_ESTRELLA];
    const a = p[0], r = p[1];
    const x = Math.sin(a) * r, z = -Math.cos(a) * r;
    let y = altura(x, z);
    // busca el punto más alto cerca del pico
    let mejor = { x, z, y };
    for (let k = 0; k < 60; k++) {
      const ang = (k / 60) * Math.PI * 2, rr = 0.02 + (k % 3) * 0.015;
      const xx = x + Math.cos(ang) * rr, zz = z + Math.sin(ang) * rr;
      const yy = altura(xx, zz);
      if (yy > mejor.y) mejor = { x: xx, z: zz, y: yy };
    }
    const forma = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const an = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const rad = i % 2 ? 0.0075 : 0.018;
      if (i === 0) forma.moveTo(Math.cos(an) * rad, Math.sin(an) * rad); else forma.lineTo(Math.cos(an) * rad, Math.sin(an) * rad);
    }
    const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0015, bevelSegments: 1 });
    geo.center();
    const mat = new THREE.MeshLambertMaterial({ color: 0xf5d58a, emissive: 0x6a4a12 });
    const est = new THREE.Mesh(geo, mat);
    est.position.set(mejor.x, mejor.y + 0.022, mejor.z);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: U.texturaRadial(64, [[0, 'rgba(255,230,170,0.9)'], [0.3, 'rgba(255,210,140,0.25)'], [1, 'rgba(255,200,120,0)']]),
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false
    }));
    halo.scale.set(0.09, 0.09, 1);
    halo.position.copy(est.position);
    const g = new THREE.Group();
    g.add(est, halo);
    return { grupo: g, malla: est, halo, mat };
  }

  function crear(C) {
    const terreno = crearTerreno(C);
    const montanas = crearMontanas(C);
    const lago = crearLago(C);
    const estrella = crearEstrellaEscondida(C);
    C.mundo.add(terreno, montanas, lago, estrella.grupo);
    C.ocluyentes.push(terreno, montanas);
    return { terreno, montanas, lago, estrella };
  }

  U.paisaje = { crear, alturaSuelo, alturaMontana, altura, distCamino, enLago, Y0, LAGO, CASA, CAMINO, R_INT };
})();
