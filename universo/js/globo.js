/* ==========================================================================
   globo.js · Esfera de cristal, base y mesa.

   El cristal es una esfera real (geometría 3D) con un shader propio:
   - Refracción: muestra la textura del interior desplazada según la normal del
     cristal. El desplazamiento solo crece cerca del borde (como en una esfera de
     agua real); en el centro el interior se ve nítido.
     interacciones.js usa EXACTAMENTE la misma fórmula para corregir los toques.
   - Reflejos de un estudio oscuro (dos ventanas de luz suaves), brillos especulares,
     fresnel, borde luminoso sutil, ligera aberración cromática (perfil alto) e
     imperfecciones ópticas (ruido en la normal y "huellas" en el reflejo).
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  const REFRACCION = 0.2;       // fracción del radio desplazada en el borde
  const BASE_Y = -0.665;        // por debajo de esta altura el cristal queda dentro de la base

  const VS_CRISTAL = `
    varying vec3 vWPos; varying vec3 vWN; varying vec3 vVN; varying vec3 vVPos;
    void main(){
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWPos = w.xyz;
      vWN = normalize(mat3(modelMatrix) * normal);
      vec4 mv = viewMatrix * w;
      vVPos = mv.xyz;
      vVN = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mv;
    }`;

  const FS_CRISTAL = `
    uniform sampler2D tScene; uniform sampler2D tB1; uniform sampler2D tB2;
    uniform vec2 uRes; uniform float uRadio; uniform float uRefr; uniform float uCroma;
    uniform float uBloom; uniform float uVig; uniform float uOro; uniform float uBaseY; uniform float uTime;
    varying vec3 vWPos; varying vec3 vWN; varying vec3 vVN; varying vec3 vVPos;
    ${U.GLSL.ruido}
    ${U.GLSL.tono}

    float caja(vec3 r, vec3 L, vec3 T, float w, float h, float suav){
      float f = dot(r, L);
      if (f <= 0.0) return 0.0;
      vec3 B = normalize(cross(L, T));
      vec2 q = vec2(dot(r, T), dot(r, B)) / f;
      return smoothstep(w, w - suav, abs(q.x)) * smoothstep(h, h - suav, abs(q.y));
    }
    vec3 entorno(vec3 r){
      // Ventana principal (arriba a la izquierda) y luz de recorte (derecha)
      vec3 L1 = normalize(vec3(-0.55, 0.62, 0.56));
      float v1 = caja(r, L1, normalize(vec3(0.72, 0.0, 0.69)), 0.34, 0.22, 0.12);
      vec3 L2 = normalize(vec3(0.78, 0.22, 0.58));
      float v2 = caja(r, L2, normalize(vec3(0.6, 0.0, -0.8)), 0.08, 0.42, 0.06);
      float cielo = smoothstep(-0.1, 0.9, r.y) * 0.05;
      float suelo = smoothstep(0.05, -0.7, r.y) * 0.035;
      return vec3(0.78, 0.88, 1.0) * v1 * 0.42 + vec3(0.72, 0.8, 0.95) * v2 * 0.22
           + vec3(0.35, 0.48, 0.72) * cielo + vec3(0.95, 0.78, 0.55) * suelo;
    }

    void main(){
      if (vWPos.y < uBaseY) discard;
      vec3 N = normalize(vVN);
      vec3 V = normalize(-vVPos);
      float g = 1.0 - clamp(dot(N, V), 0.0, 1.0);
      vec2 uv = gl_FragCoord.xy / uRes;

      // Refracción (misma fórmula que interacciones.js)
      vec2 off = (N.xy * uRefr * uRadio * g * g) / uRes;
      vec3 refr;
      refr.r = texture2D(tScene, uv - off * (1.0 + uCroma)).r;
      refr.g = texture2D(tScene, uv - off).g;
      refr.b = texture2D(tScene, uv - off * (1.0 - uCroma)).b;
      refr += (texture2D(tB1, uv - off).rgb * 0.75 + texture2D(tB2, uv - off).rgb * 0.9) * uBloom;

      // Grosor del vidrio en el contorno: algo más oscuro y frío
      refr *= mix(1.0, 0.6, pow(g, 2.6));
      refr *= mix(vec3(1.0), vec3(0.92, 0.97, 1.04), g);

      // Reflejos en coordenadas de mundo, con imperfecciones ópticas
      vec3 p = vWPos * 6.5;
      vec3 imp = vec3(vnoise(p.xy), vnoise(p.yz + 3.1), vnoise(p.zx + 7.7)) - 0.5;
      vec3 Nw = normalize(vWN + imp * 0.03);
      vec3 Vw = normalize(cameraPosition - vWPos);
      vec3 R = reflect(-Vw, Nw);
      float F = 0.035 + 0.965 * pow(1.0 - clamp(dot(Nw, Vw), 0.0, 1.0), 5.0);
      float huella = 0.78 + 0.44 * fbm2(vWPos.xy * 2.6 + vWPos.z * 1.7);
      vec3 col = refr + entorno(R) * (F * 1.5 + 0.06) * huella;

      // Brillos especulares nítidos
      col += vec3(1.0, 0.98, 0.94) * pow(max(dot(R, normalize(vec3(-0.6, 0.74, 0.3))), 0.0), 1400.0) * 1.1;
      col += vec3(0.82, 0.9, 1.0) * pow(max(dot(R, normalize(vec3(0.74, 0.26, 0.62))), 0.0), 260.0) * 0.28;

      // Borde luminoso muy sutil y, en el desenlace, un leve halo dorado
      col += vec3(0.66, 0.85, 1.0) * smoothstep(0.84, 1.0, g) * 0.1;
      col += vec3(0.96, 0.84, 0.54) * smoothstep(0.6, 1.0, g) * uOro * 0.22;

      vec2 q = uv - 0.5; q.x *= uRes.x / uRes.y;
      col *= mix(1.0, smoothstep(1.15, 0.3, length(q)), uVig);
      gl_FragColor = vec4(tono(col) + tramado(gl_FragCoord.xy), 1.0);
    }`;

  function crearCristal(C) {
    const u = C.u;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: u.tScene, tB1: u.tB1, tB2: u.tB2, uRes: u.res, uRadio: u.radioGlobo,
        uRefr: { value: REFRACCION }, uCroma: { value: 0 }, uBloom: u.bloom, uVig: u.vig,
        uOro: u.oro, uBaseY: { value: BASE_Y }, uTime: u.time, uExpo: u.expo
      },
      vertexShader: VS_CRISTAL,
      fragmentShader: FS_CRISTAL
    });
    const malla = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), mat);
    C.escenaCristal.add(malla);
    U.on('perfil', () => { mat.uniforms.uCroma.value = C.perfil.cromatica ? 0.018 : 0; });
    mat.uniforms.uCroma.value = C.perfil.cromatica ? 0.018 : 0;
    return malla;
  }

  /* ---------- Base: madera lacada azul noche con filetes dorados ---------- */
  function entornoPMREM(C) {
    // Estudio mínimo para que el dorado y la laca tengan reflejos creíbles
    const s = new THREE.Scene();
    const fondo = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.MeshBasicMaterial({ color: 0x0a1424, side: THREE.BackSide }));
    s.add(fondo);
    const panel = (w, h, col, pos) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
      m.position.copy(pos); m.lookAt(0, 0, 0); s.add(m);
    };
    panel(6, 3, 0xbfd6ff, new THREE.Vector3(-5, 5, 5));
    panel(2, 6, 0x8fa6d6, new THREE.Vector3(6, 1, 3));
    panel(8, 2, 0xffc987, new THREE.Vector3(0, -4, 4));
    const gen = new THREE.PMREMGenerator(C.renderer);
    const rt = gen.fromScene(s, 0.02);
    gen.dispose();
    return rt.texture;
  }

  function crearBase(C) {
    const grupo = new THREE.Group();
    const env = entornoPMREM(C);
    // Perfil del torneado (radio, altura). Arriba abraza la esfera.
    const perfil = [
      [0.0, -1.30], [0.98, -1.30], [1.02, -1.28], [1.03, -1.24], [1.0, -1.21],
      [0.95, -1.19], [0.92, -1.14], [0.87, -1.03], [0.83, -0.92], [0.81, -0.83],
      [0.805, -0.76], [0.81, -0.72], [0.795, -0.685], [0.77, -0.662], [0.735, -0.662], [0.7, -0.7]
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const laca = new THREE.MeshStandardMaterial({ color: 0x0e1c33, roughness: 0.32, metalness: 0.35, envMap: env, envMapIntensity: 1.1 });
    const cuerpo = new THREE.Mesh(new THREE.LatheGeometry(perfil, 96), laca);
    grupo.add(cuerpo);

    const oro = new THREE.MeshStandardMaterial({ color: 0xe3c27a, roughness: 0.28, metalness: 1.0, envMap: env, envMapIntensity: 1.25 });
    laca.fog = false; oro.fog = false; // la niebla es solo atmósfera del mundo interior
    const anillo = (radio, y, grosor) => {
      const t = new THREE.Mesh(new THREE.TorusGeometry(radio, grosor, 10, 120), oro);
      t.rotation.x = Math.PI / 2; t.position.y = y; grupo.add(t);
    };
    anillo(0.765, -0.664, 0.012);
    anillo(0.81, -0.76, 0.006);
    anillo(1.005, -1.23, 0.01);

    // Pequeños motivos dorados: estrellitas alrededor de la base
    const estrella = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 ? 0.012 : 0.028;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) estrella.moveTo(x, y); else estrella.lineTo(x, y);
    }
    const geoE = new THREE.ExtrudeGeometry(estrella, { depth: 0.004, bevelEnabled: false });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const m = new THREE.Mesh(geoE, oro);
      const r = 0.935, y = -1.07;
      m.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
      m.rotation.y = a;
      m.rotation.x = -0.42;
      grupo.add(m);
    }

    // La base se ilumina solo con su mapa de entorno: sin luces extra que
    // también aclararían la nieve del interior.
    C.escenaRT.add(grupo);
    // Tras perder el contexto WebGL el entorno prefiltrado queda vacío: se vuelve a generar
    U.on('contexto', (ok) => {
      if (!ok) return;
      const viejo = laca.envMap, nuevo = entornoPMREM(C);
      [laca, oro].forEach((m) => { m.envMap = nuevo; m.needsUpdate = true; });
      if (viejo) viejo.dispose();
    });
    return grupo;
  }

  /* ---------- Mesa oscura con el brillo del globo ---------- */
  function crearMesa(C) {
    const tex = U.texturaRadial(512, [
      [0, 'rgba(150,170,215,0.34)'], [0.16, 'rgba(70,92,140,0.24)'], [0.38, 'rgba(18,32,60,0.55)'],
      [0.7, 'rgba(8,16,32,0.3)'], [1, 'rgba(5,12,24,0)']
    ]);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = -1.302;
    m.renderOrder = -1;
    C.escenaRT.add(m);
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({
      map: U.texturaRadial(256, [[0, 'rgba(0,0,0,0.75)'], [0.55, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]),
      transparent: true, depthWrite: false, fog: false
    }));
    sombra.rotation.x = -Math.PI / 2;
    sombra.position.y = -1.299;
    C.escenaRT.add(sombra);
  }

  function crear(C) {
    const cristal = crearCristal(C);
    const base = crearBase(C);
    crearMesa(C);
    return { cristal, base };
  }

  U.globo = { crear, REFRACCION, BASE_Y };
})();
