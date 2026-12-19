/* ==========================================================================
   bosque.js · Abetos nevados (3 variantes, instanciados), viento casi imperceptible
   y pequeñas luces en algunos árboles cercanos a la casa.
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  /** Une geometrías no indexadas con position/normal/color. */
  function unir(geos) {
    let n = 0;
    geos.forEach((g) => { n += g.attributes.position.count; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    geos.forEach((g) => {
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      col.set(g.attributes.color.array, o * 3);
      o += g.attributes.position.count;
    });
    const r = new THREE.BufferGeometry();
    r.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    r.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    r.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return r;
  }

  /** Abeto de altura 1 (base en y = 0). */
  function abeto(variante, rnd) {
    const piezas = [];
    const tronco = new THREE.CylinderGeometry(0.03, 0.045, 0.16, 6).toNonIndexed();
    tronco.translate(0, 0.08, 0);
    const ct = new Float32Array(tronco.attributes.position.count * 3);
    for (let i = 0; i < ct.length; i += 3) { ct[i] = 0.26; ct[i + 1] = 0.17; ct[i + 2] = 0.12; }
    tronco.setAttribute('color', new THREE.BufferAttribute(ct, 3));
    piezas.push(tronco);

    const niveles = [5, 4, 6][variante];
    const ancho = [0.4, 0.46, 0.34][variante];
    const verdeOsc = new THREE.Color(0x14302a), verde = new THREE.Color(0x24493b), nieve = new THREE.Color(0xe8eff9);
    const c = new THREE.Color();
    for (let i = 0; i < niveles; i++) {
      const t = i / (niveles - 1);
      const radio = U.lerp(ancho, 0.1, Math.pow(t, 0.9)) * (0.92 + rnd() * 0.16);
      const alto = U.lerp(0.36, 0.22, t);
      const y0 = 0.12 + t * (0.92 - 0.12 - 0.2);
      const cono = new THREE.ConeGeometry(radio, alto, 9, 3, true).toNonIndexed();
      const p = cono.attributes.position;
      const fase = rnd() * 10;
      // ramas caídas e irregulares en el borde de cada nivel
      for (let k = 0; k < p.count; k++) {
        const y = p.getY(k);
        const frac = (y + alto / 2) / alto; // 0 base, 1 punta
        if (frac < 0.05) {
          const ang = Math.atan2(p.getZ(k), p.getX(k));
          const irreg = 1 + 0.16 * Math.sin(ang * 4.5 + fase) + 0.08 * Math.sin(ang * 9 + fase * 2);
          p.setX(k, p.getX(k) * irreg); p.setZ(k, p.getZ(k) * irreg);
          p.setY(k, y - 0.03 * irreg);
        }
      }
      cono.translate(0, y0 + alto / 2, 0);
      cono.computeVertexNormals();
      const cc = new Float32Array(p.count * 3);
      for (let k = 0; k < p.count; k++) {
        const frac = (p.getY(k) - y0 + 0.03) / (alto + 0.03);
        const ang = Math.atan2(p.getZ(k), p.getX(k));
        const manchas = 0.5 + 0.5 * Math.sin(ang * 3 + fase * 3);
        const s = U.smooth(0.5, 0.82, frac) * (0.55 + 0.45 * manchas) + (frac < 0.12 ? 0.35 * manchas : 0);
        c.copy(verdeOsc).lerp(verde, t * 0.6 + 0.2 * manchas).lerp(nieve, U.clamp(s, 0, 0.92));
        cc[k * 3] = c.r; cc[k * 3 + 1] = c.g; cc[k * 3 + 2] = c.b;
      }
      cono.setAttribute('color', new THREE.BufferAttribute(cc, 3));
      piezas.push(cono);
    }
    // copete nevado
    const punta = new THREE.ConeGeometry(0.05, 0.12, 7, 1, true).toNonIndexed();
    punta.translate(0, 0.94, 0);
    punta.computeVertexNormals();
    const cp = new Float32Array(punta.attributes.position.count * 3);
    for (let k = 0; k < cp.length; k += 3) { cp[k] = 0.9; cp[k + 1] = 0.94; cp[k + 2] = 0.99; }
    punta.setAttribute('color', new THREE.BufferAttribute(cp, 3));
    piezas.push(punta);
    return unir(piezas);
  }

  /** Posiciones del bosque: orgánicas, alejadas del lago, la casa y el camino. */
  function ubicar() {
    const P = U.paisaje;
    const rnd = U.rng(77);
    const lista = [];
    const ocupado = (x, z, r) => lista.some((a) => Math.hypot(a.x - x, a.z - z) < r);
    const zonas = [
      // [cx, cz, radio, cantidad, importancia, tamaño mín, tamaño máx]
      [-0.58, -0.08, 0.24, 14, 3, 0.11, 0.19],   // bosque izquierdo
      [0.52, 0.02, 0.22, 13, 3, 0.11, 0.2],      // bosque derecho
      [-0.12, -0.42, 0.22, 10, 2, 0.1, 0.17],    // detrás de la casa
      [0.38, -0.38, 0.18, 9, 2, 0.1, 0.17],
      [-0.42, -0.42, 0.2, 9, 1, 0.1, 0.16],
      [0.68, 0.38, 0.14, 6, 2, 0.1, 0.15],       // primer plano derecho
      [-0.7, 0.32, 0.14, 6, 2, 0.1, 0.15],       // primer plano izquierdo
      [0.0, -0.62, 0.22, 8, 1, 0.08, 0.13]       // laderas lejanas
    ];
    zonas.forEach(([cx, cz, rad, cant, imp, tmin, tmax]) => {
      let intentos = 0, puestos = 0;
      while (puestos < cant && intentos < 400) {
        intentos++;
        const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * rad;
        const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        const r = Math.hypot(x, z);
        if (r > 0.84) continue;
        if (P.enLago(x, z) < 1.55) continue;
        if (Math.hypot(x - P.CASA.x, z - P.CASA.z) < 0.2) continue;
        if (P.distCamino(x, z) < 0.075) continue;
        if (Math.hypot(x - 0.44, z - 0.3) < 0.09) continue;      // muñeco de nieve
        if (Math.hypot(x - 0.06, z - 0.27) < 0.07) continue;     // farol
        if (P.alturaMontana(x, z) > 0.07) continue;
        if (z > 0.55 && Math.abs(x) < 0.4) continue;              // vista despejada al frente
        if (ocupado(x, z, 0.055)) continue;
        const alto = U.lerp(tmin, tmax, rnd()) * (1 + Math.max(0, -z) * 0.25);
        lista.push({ x, z, y: P.altura(x, z) - 0.004, alto, ancho: 0.85 + rnd() * 0.3, rot: rnd() * 6.28, imp: imp + rnd() * 0.9, v: Math.floor(rnd() * 3) });
        puestos++;
      }
    });
    lista.sort((a, b) => b.imp - a.imp); // con menos árboles se conservan los importantes
    return lista;
  }

  function crear(C) {
    const rnd = U.rng(5);
    const geos = [abeto(0, rnd), abeto(1, rnd), abeto(2, rnd)];
    const lista = ubicar();
    const MAXA = U.rendimiento.MAX.arboles;
    const usados = lista.slice(0, MAXA);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = C.u.time;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float hh = max(transformed.y, 0.0);
          vec2 ip = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
          transformed.x += sin(uTime * 0.8 + ip.x * 11.0 + ip.y * 7.0) * 0.022 * hh * hh;
          transformed.z += cos(uTime * 0.63 + ip.x * 5.0 - ip.y * 3.0) * 0.016 * hh * hh;
        #endif`);
    };
    mat.customProgramCacheKey = () => 'abeto';

    const porVariante = [[], [], []];
    usados.forEach((a, i) => { a.orden = i; porVariante[a.v].push(a); });
    const mallas = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    porVariante.forEach((arr, v) => {
      const im = new THREE.InstancedMesh(geos[v], mat, Math.max(1, arr.length));
      arr.sort((a, b) => a.orden - b.orden);
      arr.forEach((a, i) => {
        e.set(0, a.rot, 0); q.setFromEuler(e);
        s.set(a.alto * a.ancho, a.alto, a.alto * a.ancho);
        p.set(a.x, a.y, a.z);
        m4.compose(p, q, s);
        im.setMatrixAt(i, m4);
      });
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = true;
      im.receiveShadow = true;
      im.userData.orden = arr.map((a) => a.orden);
      im.name = 'arboles';
      mallas.push(im);
      C.mundo.add(im);
    });

    function aplicarCantidad() {
      const n = C.perfil.arboles;
      mallas.forEach((im) => { im.count = im.userData.orden.filter((o) => o < n).length; });
    }
    aplicarCantidad();
    U.on('perfil', aplicarCantidad);

    /* Luces en los árboles cercanos a la casa: parpadeo lento e independiente */
    const cercanos = usados.filter((a) => Math.hypot(a.x - U.paisaje.CASA.x, a.z - U.paisaje.CASA.z) < 0.42).slice(0, 5);
    const NB = cercanos.length * 12;
    const pos = new Float32Array(NB * 3), col = new Float32Array(NB * 3), fase = new Float32Array(NB);
    const paleta = [[1.0, 0.86, 0.6], [1.0, 0.72, 0.62], [0.66, 0.9, 0.86], [0.8, 0.76, 1.0]];
    let k = 0;
    cercanos.forEach((a) => {
      for (let i = 0; i < 12; i++) {
        const t = 0.18 + (i / 12) * 0.62;
        const ang = i * 2.39 + a.rot;
        const rad = U.lerp(0.4, 0.12, t) * a.alto * a.ancho * 0.95;
        pos[k * 3] = a.x + Math.cos(ang) * rad;
        pos[k * 3 + 1] = a.y + t * a.alto;
        pos[k * 3 + 2] = a.z + Math.sin(ang) * rad;
        const pc = paleta[(i + Math.floor(a.rot * 3)) % 4];
        col[k * 3] = pc[0]; col[k * 3 + 1] = pc[1]; col[k * 3 + 2] = pc[2];
        fase[k] = rnd() * 6.28;
        k++;
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aFase', new THREE.BufferAttribute(fase, 1));
    const luces = new THREE.Points(g, U.particulas.materialLuces(C, 0.011));
    C.mundo.add(luces);
    return { mallas, lista: usados };
  }

  U.bosque = { crear };
})();
