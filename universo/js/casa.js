/* ==========================================================================
   casa.js · La casita de madera y los pequeños secretos del mundo:
   farol con campanilla, muñeco de nieve y huellas sobre la nieve.
   Cada objeto tocable se registra en C.tocables con su propia reacción.
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  function texturaTroncos() {
    const c = U.lienzo(256, 256);
    const x = c.getContext('2d');
    const n = 9, h = 256 / n;
    const rnd = U.rng(3);
    for (let i = 0; i < n; i++) {
      const y = i * h;
      const g = x.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, '#3b2516'); g.addColorStop(0.12, '#6f4a2f'); g.addColorStop(0.5, '#8a5f3d');
      g.addColorStop(0.88, '#5c3b24'); g.addColorStop(1, '#2a190e');
      x.fillStyle = g; x.fillRect(0, y, 256, h);
      x.strokeStyle = 'rgba(40,24,12,0.35)'; x.lineWidth = 1;
      for (let k = 0; k < 4; k++) {
        x.beginPath();
        const yy = y + h * (0.3 + rnd() * 0.4);
        x.moveTo(0, yy);
        for (let xx = 0; xx <= 256; xx += 16) x.lineTo(xx, yy + Math.sin(xx * 0.05 + k) * 1.2);
        x.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function texturaTablas() {
    const c = U.lienzo(128, 128);
    const x = c.getContext('2d');
    for (let i = 0; i < 8; i++) {
      x.fillStyle = i % 2 ? '#6b4529' : '#5d3b23';
      x.fillRect(i * 16, 0, 16, 128);
      x.fillStyle = 'rgba(25,14,6,0.6)';
      x.fillRect(i * 16, 0, 1.5, 128);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 6);
    return t;
  }

  /** Interior visto por la ventana: cortinas, chimenea encendida y un arbolito con luces. */
  function texturasVentana() {
    const c = U.lienzo(128, 128);
    const x = c.getContext('2d');
    let g = x.createRadialGradient(64, 76, 4, 64, 70, 90);
    g.addColorStop(0, '#ffe8bd'); g.addColorStop(0.45, '#f6b56b'); g.addColorStop(1, '#b8692f');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    g = x.createRadialGradient(34, 112, 2, 34, 112, 36);
    g.addColorStop(0, 'rgba(255,170,80,0.9)'); g.addColorStop(1, 'rgba(255,120,40,0)');
    x.fillStyle = g; x.fillRect(0, 60, 80, 68);
    // arbolito
    x.fillStyle = '#3a4f2c';
    for (let i = 0; i < 4; i++) {
      const w = 26 - i * 6, y = 120 - i * 13;
      x.beginPath(); x.moveTo(92 - w / 2, y); x.lineTo(92 + w / 2, y); x.lineTo(92, y - 20); x.closePath(); x.fill();
    }
    x.fillStyle = '#ffe9a8'; x.beginPath(); x.arc(92, 66, 3, 0, 7); x.fill();
    // cortinas
    for (const lado of [0, 1]) {
      const x0 = lado ? 104 : 0;
      g = x.createLinearGradient(x0, 0, x0 + 24, 0);
      g.addColorStop(0, 'rgba(150,62,48,0.9)'); g.addColorStop(0.5, 'rgba(190,92,66,0.85)'); g.addColorStop(1, 'rgba(140,56,42,0.9)');
      x.fillStyle = g; x.fillRect(x0, 0, 24, 128);
    }
    x.fillStyle = 'rgba(160,70,52,0.9)'; x.fillRect(0, 0, 128, 12);
    // marco y cruz
    x.fillStyle = '#3a2716';
    x.fillRect(0, 0, 128, 6); x.fillRect(0, 122, 128, 6); x.fillRect(0, 0, 6, 128); x.fillRect(122, 0, 6, 128);
    x.fillRect(61, 0, 6, 128); x.fillRect(0, 61, 128, 6);
    const base = new THREE.CanvasTexture(c);

    const m = U.lienzo(128, 128);
    const y = m.getContext('2d');
    y.fillStyle = '#000'; y.fillRect(0, 0, 128, 128);
    y.fillStyle = '#fff';
    [[86, 112], [98, 110], [90, 99], [96, 92], [87, 86], [93, 79], [82, 104], [101, 101]].forEach(([a, b]) => { y.beginPath(); y.arc(a, b, 2.6, 0, 7); y.fill(); });
    const mascara = new THREE.CanvasTexture(m);
    return { base, mascara };
  }

  const FS_VENTANA = `
    uniform sampler2D map; uniform sampler2D mascara; uniform float uGlow; uniform float uAct; uniform float uTime;
    varying vec2 vUv;
    void main(){
      float llama = 0.9 + 0.05 * sin(uTime * 3.1) + 0.04 * sin(uTime * 5.3 + 1.7) + 0.03 * sin(uTime * 1.3);
      vec3 base = texture2D(map, vUv).rgb * llama * uGlow;
      float m = texture2D(mascara, vUv).r;
      vec3 ciclo = 0.55 + 0.45 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + uTime * 0.12 + vUv.x * 2.0));
      vec3 luces = m * mix(vec3(1.0, 0.88, 0.6), ciclo, uAct) * (0.45 + 0.75 * uAct) * (0.8 + 0.2 * sin(uTime * 1.6 + vUv.y * 20.0));
      gl_FragColor = vec4(base + luces, 1.0);
    }`;

  function caja(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return m;
  }

  function crearCasa(C, grupo) {
    const W = 0.2, D = 0.15, HW = 0.1, RISE = 0.075;
    const troncos = new THREE.MeshLambertMaterial({ map: texturaTroncos() });
    const tablas = new THREE.MeshLambertMaterial({ map: texturaTablas() });
    const maderaOsc = new THREE.MeshLambertMaterial({ color: 0x3d2a1c });
    const piedra = new THREE.MeshLambertMaterial({ color: 0x666c80 });
    const nieve = new THREE.MeshLambertMaterial({ color: 0xedf2fb });
    const crema = new THREE.MeshLambertMaterial({ color: 0xe4d4b6 });
    U.paisaje.brilloNieveMaterial && U.paisaje.brilloNieveMaterial(nieve);
    const partes = [];

    const zocalo = caja(W + 0.01, 0.014, D + 0.01, piedra, 0, 0.004, 0);
    const muros = caja(W, HW, D, troncos, 0, HW / 2 + 0.008, 0);
    partes.push(zocalo, muros);

    // Hastiales (prisma bajo el techo)
    const tri = new THREE.Shape();
    tri.moveTo(-W / 2, 0); tri.lineTo(W / 2, 0); tri.lineTo(0, RISE); tri.closePath();
    const prisma = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: D, bevelEnabled: false }), tablas);
    prisma.position.set(0, HW + 0.008, -D / 2);
    partes.push(prisma);

    // Techo a dos aguas con nieve y carámbanos
    const th = Math.atan2(RISE, W / 2);
    const L = Math.hypot(W / 2, RISE) + 0.032;
    const cumbre = new THREE.Vector3(0, HW + 0.008 + RISE, 0);
    for (const lado of [1, -1]) {
      const dir = new THREE.Vector3(Math.cos(th) * lado, -Math.sin(th), 0);
      const nor = new THREE.Vector3(Math.sin(th) * lado, Math.cos(th), 0);
      const tabla = caja(L, 0.01, D + 0.05, maderaOsc, 0, 0, 0);
      tabla.position.copy(cumbre).addScaledVector(dir, L / 2 - 0.004).addScaledVector(nor, 0.005);
      tabla.rotation.z = -th * lado;
      const gNieve = new THREE.BoxGeometry(L + 0.008, 0.02, D + 0.064, 12, 1, 5);
      const pn = gNieve.attributes.position;
      for (let k = 0; k < pn.count; k++) {
        if (pn.getY(k) > 0) {
          const u = pn.getX(k) / L, v = pn.getZ(k) / (D + 0.064);
          pn.setY(k, pn.getY(k) + 0.004 * Math.cos(u * 3) * Math.cos(v * 3) + 0.002 * Math.sin(u * 23 + v * 17));
        }
      }
      gNieve.computeVertexNormals();
      const capa = new THREE.Mesh(gNieve, nieve);
      capa.position.copy(cumbre).addScaledVector(dir, L / 2 - 0.004).addScaledVector(nor, 0.019);
      capa.rotation.z = -th * lado;
      partes.push(tabla, capa);
      // carámbanos en el alero
      const alero = cumbre.clone().addScaledVector(dir, L - 0.004).addScaledVector(nor, 0.0);
      const rnd = U.rng(lado > 0 ? 9 : 13);
      for (let i = 0; i < 9; i++) {
        const len = 0.008 + rnd() * 0.016;
        const ic = new THREE.Mesh(new THREE.ConeGeometry(0.0022, len, 5), nieve);
        ic.rotation.x = Math.PI;
        ic.position.set(alero.x, alero.y - len / 2 - 0.002, -D / 2 - 0.02 + (i + 0.5) * (D + 0.04) / 9);
        partes.push(ic);
      }
    }

    // Chimenea de piedra
    const chX = 0.052, chZ = -0.035;
    const techoEn = (x) => HW + 0.008 + RISE * (1 - Math.abs(x) / (W / 2));
    const chBase = techoEn(chX + 0.014);
    const chimenea = caja(0.03, 0.085, 0.03, piedra, chX, chBase + 0.03, chZ);
    const chCapa = caja(0.036, 0.01, 0.036, nieve, chX, chBase + 0.077, chZ);
    partes.push(chimenea, chCapa);
    const bocaChimenea = new THREE.Vector3(chX, chBase + 0.085, chZ);

    // Puerta, marco, picaporte, corona y escalón
    const marco = caja(0.048, 0.074, 0.004, crema, 0, 0.045, D / 2 + 0.001);
    const puerta = caja(0.038, 0.066, 0.006, maderaOsc, 0, 0.042, D / 2 + 0.002);
    const picaporte = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 6), new THREE.MeshLambertMaterial({ color: 0xf5d58a, emissive: 0x4a3510 }));
    picaporte.position.set(0.012, 0.04, D / 2 + 0.006);
    const corona = new THREE.Mesh(new THREE.TorusGeometry(0.0105, 0.0035, 6, 18), new THREE.MeshLambertMaterial({ color: 0x2e5a3e }));
    corona.position.set(0, 0.058, D / 2 + 0.007);
    const lazo = caja(0.007, 0.004, 0.003, new THREE.MeshLambertMaterial({ color: 0xc4555a, emissive: 0x2a0808 }), 0, 0.048, D / 2 + 0.009);
    const escalon = caja(0.064, 0.012, 0.03, nieve, 0, 0.004, D / 2 + 0.016);
    partes.push(marco, puerta, picaporte, corona, lazo, escalon);

    // Ventanas con interior animado
    const tv = texturasVentana();
    const matVentana = new THREE.ShaderMaterial({
      uniforms: { map: { value: tv.base }, mascara: { value: tv.mascara }, uGlow: { value: 1 }, uAct: { value: 0 }, uTime: C.u.time },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: FS_VENTANA
    });
    const ventanas = [];
    const halos = [];
    const texHalo = U.texturaRadial(64, [[0, 'rgba(255,214,150,0.8)'], [0.35, 'rgba(255,190,110,0.22)'], [1, 'rgba(255,170,90,0)']]);
    const ponerVentana = (x, y, z, rotY) => {
      const g = new THREE.Group();
      const v = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.034), matVentana);
      g.add(v);
      const t = 0.0035;
      g.add(caja(0.044, t, 0.004, crema, 0, 0.019, 0.001), caja(0.044, t, 0.004, crema, 0, -0.019, 0.001),
        caja(t, 0.04, 0.004, crema, 0.0205, 0, 0.001), caja(t, 0.04, 0.004, crema, -0.0205, 0, 0.001));
      g.add(caja(0.048, 0.006, 0.014, nieve, 0, -0.023, 0.005));
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      partes.push(g);
      ventanas.push(v);
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: texHalo, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
      h.scale.set(0.11, 0.11, 1);
      const off = new THREE.Vector3(0, 0, 0.012).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      h.position.set(x + off.x, y, z + off.z);
      halos.push(h);
      partes.push(h);
    };
    ponerVentana(-0.06, 0.054, D / 2 + 0.0015, 0);
    ponerVentana(0.06, 0.054, D / 2 + 0.0015, 0);
    ponerVentana(W / 2 + 0.0015, 0.054, 0.0, Math.PI / 2);

    // Farolito del porche
    const porche = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffdda1 }));
    porche.position.set(0.032, 0.082, D / 2 + 0.008);
    partes.push(porche);

    // Guirnalda de luces en el hastial delantero
    const NB = 22;
    const pos = new Float32Array(NB * 3), col = new Float32Array(NB * 3), fase = new Float32Array(NB);
    const paleta = [[0.96, 0.84, 0.54], [0.91, 0.56, 0.48], [0.47, 0.85, 0.81], [0.66, 0.6, 0.85]];
    for (let i = 0; i < NB; i++) {
      const t = i / (NB - 1);
      const lado = t < 0.5 ? -1 : 1;
      const f = t < 0.5 ? t * 2 : (1 - t) * 2;   // 0 alero, 1 cumbre
      const x = lado * (W / 2 + 0.03) * (1 - f);
      const y = HW + 0.006 + (RISE + 0.004) * f + 0.004 - 0.012 * (1 - f);
      pos[i * 3] = x; pos[i * 3 + 1] = y + 0.005; pos[i * 3 + 2] = D / 2 + 0.034;
      const pc = paleta[i % 4];
      col[i * 3] = pc[0]; col[i * 3 + 1] = pc[1]; col[i * 3 + 2] = pc[2];
      fase[i] = i * 0.7;
    }
    const gl = new THREE.BufferGeometry();
    gl.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    gl.setAttribute('color', new THREE.BufferAttribute(col, 3));
    gl.setAttribute('aFase', new THREE.BufferAttribute(fase, 1));
    const guirnalda = new THREE.Points(gl, U.particulas.materialLuces(C, 0.009));
    partes.push(guirnalda);

    partes.forEach((p) => { grupo.add(p); if (p.isMesh) { p.castShadow = true; p.receiveShadow = true; } });
    halos.forEach((h) => { h.castShadow = false; });

    // Luz cálida que derrama la casa sobre la nieve
    const luz = new THREE.PointLight(0xffc27a, 0.9, 0.55, 2);
    luz.position.set(0, 0.06, D / 2 + 0.09);
    grupo.add(luz);

    return { muros, prisma, ventanas, matVentana, halos, luz, bocaChimenea, partes };
  }

  /* ---------- Humo de la chimenea: partículas calculadas en la GPU ---------- */
  function crearHumo(C, origen) {
    const N = U.rendimiento.MAX.humo;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3), semilla = new Float32Array(N);
    for (let i = 0; i < N; i++) { semilla[i] = i / N; pos[i * 3] = origen.x; pos[i * 3 + 1] = origen.y; pos[i * 3 + 2] = origen.z; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSemilla', new THREE.BufferAttribute(semilla, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: C.u.time, uEscala: C.u.escala, uViento: { value: 1 }, uExtra: { value: 0 } },
      vertexShader: `
        uniform float uTime; uniform float uEscala; uniform float uViento; uniform float uExtra;
        attribute float aSemilla; varying float vA; varying float vS;
        void main(){
          float edad = fract(uTime * (0.075 + uExtra * 0.04) + aSemilla);
          vec3 p = position;
          p.y += edad * 0.34;
          p.x += edad * edad * 0.12 * uViento + sin(edad * 6.0 + aSemilla * 20.0) * 0.012 * edad;
          p.z += sin(edad * 4.0 + aSemilla * 13.0) * 0.01 * edad;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (0.016 + edad * 0.07) * uEscala / -mv.z;
          vA = smoothstep(0.0, 0.08, edad) * pow(1.0 - edad, 1.6) * (0.3 + uExtra * 0.15);
          vS = aSemilla;
        }`,
      fragmentShader: `
        varying float vA; varying float vS;
        void main(){
          vec2 q = gl_PointCoord - 0.5;
          float d = length(q);
          float n = 0.75 + 0.25 * sin(q.x * 9.0 + vS * 30.0) * sin(q.y * 8.0 + vS * 17.0);
          float a = smoothstep(0.5, 0.0, d) * n * vA;
          gl_FragColor = vec4(vec3(0.78, 0.82, 0.9), a);
        }`,
      transparent: true, depthWrite: false
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    U.on('perfil', () => g.setDrawRange(0, C.perfil.humo));
    g.setDrawRange(0, C.perfil.humo);
    return { pts, mat };
  }

  /* ---------- Farol con campanilla ---------- */
  function crearFarol(C) {
    const P = U.paisaje;
    const x = 0.075, z = 0.27;
    const y = P.alturaSuelo(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const hierro = new THREE.MeshLambertMaterial({ color: 0x1f2533 });
    const nieve = new THREE.MeshLambertMaterial({ color: 0xedf2fb });
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.005, 0.125, 6), hierro);
    poste.position.y = 0.0625;
    const brazo = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.003, 0.003), hierro);
    brazo.position.set(0.016, 0.112, 0);
    const caja = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.024, 0.02), hierro);
    caja.position.y = 0.138;
    const vidrio = new THREE.Mesh(new THREE.BoxGeometry(0.0165, 0.02, 0.0165), new THREE.MeshBasicMaterial({ color: 0xffdda1 }));
    vidrio.position.y = 0.138;
    const techo = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.012, 4), hierro);
    techo.position.y = 0.156; techo.rotation.y = Math.PI / 4;
    const gorro = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), nieve);
    gorro.position.y = 0.159; gorro.scale.y = 0.5;
    const monticulo = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), nieve);
    monticulo.scale.y = 0.4;
    [poste, brazo, caja, techo, gorro, monticulo].forEach((m) => { m.castShadow = true; });
    g.add(poste, brazo, caja, vidrio, techo, gorro, monticulo);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: U.texturaRadial(64, [[0, 'rgba(255,220,160,0.85)'], [0.3, 'rgba(255,200,130,0.25)'], [1, 'rgba(255,190,110,0)']]),
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false
    }));
    halo.position.y = 0.138; halo.scale.set(0.12, 0.12, 1);
    g.add(halo);
    const luz = new THREE.PointLight(0xffcf8a, 0.45, 0.32, 2);
    luz.position.y = 0.14;
    g.add(luz);

    // Campanilla dorada colgada del brazo
    const pivote = new THREE.Group();
    pivote.position.set(0.03, 0.11, 0);
    const perfil = [[0.0, 0.0], [0.004, 0.0], [0.0055, -0.004], [0.007, -0.012], [0.0105, -0.019], [0.011, -0.021], [0.0, -0.021]].map((p) => new THREE.Vector2(p[0], p[1]));
    const campana = new THREE.Mesh(new THREE.LatheGeometry(perfil, 14), new THREE.MeshLambertMaterial({ color: 0xe8c370, emissive: 0x3d2a08 }));
    campana.position.y = -0.004;
    const badajo = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 5), new THREE.MeshLambertMaterial({ color: 0xb08a3a }));
    badajo.position.y = -0.024;
    const lazo = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.003), new THREE.MeshLambertMaterial({ color: 0xc4555a, emissive: 0x2a0808 }));
    lazo.position.y = -0.002;
    pivote.add(campana, badajo, lazo);
    g.add(pivote);
    return { grupo: g, vidrio, halo, luz, pivote, campana, partes: [poste, caja, vidrio, techo] };
  }

  /* ---------- Muñeco de nieve ---------- */
  function crearMuneco(C) {
    const P = U.paisaje;
    const x = 0.44, z = 0.3;
    const g = new THREE.Group();
    g.position.set(x, P.alturaSuelo(x, z) - 0.006, z);
    g.rotation.y = -0.55;
    const nieve = new THREE.MeshLambertMaterial({ color: 0xf0f4fc });
    const negro = new THREE.MeshLambertMaterial({ color: 0x1c1f28 });
    const cuerpo = new THREE.Group();
    const esf = (r, y) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), nieve); m.position.y = y; m.castShadow = true; cuerpo.add(m); return m; };
    esf(0.04, 0.036); esf(0.03, 0.094); const cabeza = esf(0.022, 0.138);
    const ojo = (dx) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 5), negro); m.position.set(dx, 0.144, 0.019); cuerpo.add(m); };
    ojo(-0.008); ojo(0.008);
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.003, 6, 5), negro); b.position.set(0, 0.075 + i * 0.016, 0.028 - Math.abs(i - 1) * 0.002); cuerpo.add(b); }
    const nariz = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.02, 6), new THREE.MeshLambertMaterial({ color: 0xe0874a }));
    nariz.rotation.x = Math.PI / 2; nariz.position.set(0, 0.137, 0.03);
    const bufanda = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0058, 6, 16), new THREE.MeshLambertMaterial({ color: 0xb9585c }));
    bufanda.rotation.x = Math.PI / 2; bufanda.position.y = 0.117;
    const cola = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.028, 0.004), bufanda.material);
    cola.position.set(0.012, 0.1, 0.018); cola.rotation.z = 0.25;
    const sombrero = new THREE.Group();
    const ala = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.003, 14), negro);
    const copa = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.014, 0.022, 14), negro);
    copa.position.y = 0.012;
    const cinta = new THREE.Mesh(new THREE.CylinderGeometry(0.0142, 0.0142, 0.004, 14), bufanda.material);
    cinta.position.y = 0.004;
    sombrero.add(ala, copa, cinta);
    sombrero.position.y = 0.157; sombrero.rotation.z = 0.12;
    const brazoMat = new THREE.MeshLambertMaterial({ color: 0x4a3423 });
    for (const lado of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0022, 0.05, 4), brazoMat);
      b.position.set(lado * 0.045, 0.1, 0); b.rotation.z = lado * -1.05;
      cuerpo.add(b);
    }
    cuerpo.add(nariz, bufanda, cola, sombrero);
    g.add(cuerpo);
    return { grupo: g, cuerpo, sombrero, cabeza };
  }

  /* ---------- Huellas desde la puerta hasta el lago ---------- */
  function crearHuellas(C) {
    const P = U.paisaje;
    const pts = [[0.1, 0.07], [0.04, 0.11], [-0.03, 0.14], [-0.09, 0.17], [-0.13, 0.2]];
    const N = 22;
    const geo = new THREE.CircleGeometry(1, 10);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshLambertMaterial({ color: 0xa9b8d6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const im = new THREE.InstancedMesh(geo, mat, N);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
    for (let i = 0; i < N; i++) {
      const t = (i / (N - 1)) * (pts.length - 1);
      const k = Math.min(pts.length - 2, Math.floor(t)), f = t - k;
      const x = U.lerp(pts[k][0], pts[k + 1][0], f), z = U.lerp(pts[k][1], pts[k + 1][1], f);
      const dx = pts[k + 1][0] - pts[k][0], dz = pts[k + 1][1] - pts[k][1];
      const ang = Math.atan2(dx, dz);
      const lado = i % 2 ? 1 : -1;
      const ox = Math.cos(ang) * 0.007 * lado, oz = -Math.sin(ang) * 0.007 * lado;
      e.set(0, ang, 0); q.setFromEuler(e);
      s.set(0.0045, 1, 0.0075);
      p.set(x + ox, P.alturaSuelo(x + ox, z + oz) + 0.0012, z + oz);
      m4.compose(p, q, s);
      im.setMatrixAt(i, m4);
    }
    im.receiveShadow = true;
    return im;
  }

  function crear(C) {
    const P = U.paisaje;
    const grupo = new THREE.Group();
    grupo.position.set(P.CASA.x, P.alturaSuelo(P.CASA.x, P.CASA.z) - 0.002, P.CASA.z);
    grupo.rotation.y = P.CASA.rot;
    const casa = crearCasa(C, grupo);
    C.mundo.add(grupo);
    grupo.updateMatrixWorld(true);
    const boca = casa.bocaChimenea.clone().applyMatrix4(grupo.matrix);
    const humo = crearHumo(C, boca);
    C.mundo.add(humo.pts);
    const farol = crearFarol(C);
    const muneco = crearMuneco(C);
    const huellas = crearHuellas(C);
    C.mundo.add(farol.grupo, muneco.grupo, huellas);
    C.ocluyentes.push(casa.muros, casa.prisma);

    // Estado de las animaciones
    const est = { brillo: 1, brilloMeta: 1, act: 0, farol: 1, farolMeta: 1, salto: -9, campAng: 0, campVel: 0, humoExtra: 0 };

    C.tocables.push({
      tipo: 'casa', mallas: [casa.muros, casa.prisma, ...casa.ventanas],
      accion() {
        est.brilloMeta = 1.75; est.act = 1; est.humoExtra = 1;
        setTimeout(() => { est.brilloMeta = 1; }, 7000);
        U.emit('casa');
      }
    });
    C.tocables.push({
      tipo: 'farol', mallas: farol.partes.concat([farol.campana]),
      accion(punto, malla) {
        if (malla === farol.campana) { est.campVel += 5.5; U.emit('campana'); return; }
        est.farolMeta = 2.1;
        setTimeout(() => { est.farolMeta = 1; }, 3500);
        est.campVel += 2.2;
        U.emit('farol', farol.grupo.localToWorld(new THREE.Vector3(0, 0.14, 0)));
      }
    });
    const cuerpoMallas = [];
    muneco.cuerpo.traverse((o) => { if (o.isMesh) cuerpoMallas.push(o); });
    C.tocables.push({
      tipo: 'muneco', mallas: cuerpoMallas,
      accion() { est.salto = C.tiempo; U.emit('muneco', muneco.grupo.localToWorld(new THREE.Vector3(0, 0.16, 0))); }
    });

    function actualizar(dt, t) {
      const meta = est.brilloMeta * (C.amb.ventanas || 1);
      est.brillo = U.damp(est.brillo, meta, 1.6, dt);
      est.act = Math.max(0, est.act - dt / 9);
      est.humoExtra = Math.max(0, est.humoExtra - dt / 8);
      casa.matVentana.uniforms.uGlow.value = est.brillo;
      casa.matVentana.uniforms.uAct.value = Math.max(est.act, U.clamp((C.amb.ventanas - 1) * 0.8, 0, 1));
      casa.halos.forEach((h) => { h.material.opacity = U.clamp(0.25 + (est.brillo - 1) * 0.55, 0, 1); h.scale.setScalar(0.1 + (est.brillo - 1) * 0.05); });
      casa.luz.intensity = 0.85 * est.brillo;
      humo.mat.uniforms.uExtra.value = est.humoExtra;

      est.farol = U.damp(est.farol, est.farolMeta * (C.amb.linterna || 1), 2.2, dt);
      const parpadeo = 0.94 + 0.04 * Math.sin(t * 2.3) + 0.02 * Math.sin(t * 5.1);
      farol.luz.intensity = 0.42 * est.farol * parpadeo;
      farol.halo.material.opacity = U.clamp(0.55 * est.farol * parpadeo, 0, 1);
      farol.halo.scale.setScalar(0.1 + 0.035 * (est.farol - 1));

      // Campanilla: péndulo amortiguado
      est.campVel += (-est.campAng * 38 - est.campVel * 2.2) * dt;
      est.campAng += est.campVel * dt;
      farol.pivote.rotation.z = est.campAng * 0.35;

      // Muñeco: saltito con aplastamiento y sombrero que rebota
      const ts = t - est.salto;
      if (ts >= 0 && ts < 1.2) {
        const s = Math.sin(Math.min(1, ts / 0.55) * Math.PI);
        muneco.cuerpo.position.y = s * 0.022;
        muneco.cuerpo.scale.set(1 + (1 - s) * 0.06 * (ts < 0.6 ? 1 : 0), 1 - (1 - s) * 0.05 * (ts < 0.6 ? 1 : 0), 1);
        muneco.sombrero.rotation.z = 0.12 + Math.sin(ts * 14) * 0.25 * Math.exp(-ts * 3);
        muneco.sombrero.position.y = 0.157 + Math.max(0, Math.sin(Math.min(1, (ts - 0.08) / 0.5) * Math.PI)) * 0.01;
      } else {
        muneco.cuerpo.position.y = 0; muneco.cuerpo.scale.set(1, 1, 1);
      }
    }

    return { actualizar, grupo, casa, farol, muneco, est, centro: () => grupo.localToWorld(new THREE.Vector3(0, 0.07, 0.03)) };
  }

  U.casa = { crear };
})();
