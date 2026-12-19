/* ==========================================================================
   aurora.js · Aurora boreal: cortinas de luz curvadas dentro de la cúpula.
   Todo es procedural en la GPU (ondulación, pliegues, rayos y color), con
   velocidades lentas y fases distintas por capa para que nunca se repita.
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  const VS = `
    uniform float uTime; uniform float uA0; uniform float uA1; uniform float uR; uniform float uY0; uniform float uH; uniform float uSemilla;
    varying vec2 vUv;
    void main(){
      vUv = uv;
      float u = uv.x;
      float a = mix(uA0, uA1, u);
      float onda = sin(u * 6.2 + uTime * 0.09 + uSemilla) * 0.055 + sin(u * 13.7 - uTime * 0.06 + uSemilla * 2.0) * 0.022;
      float r = uR + onda;
      float alto = uH * (0.82 + 0.18 * sin(u * 8.0 + uTime * 0.11 + uSemilla * 3.0));
      vec3 p = vec3(sin(a) * r, uY0 + uv.y * alto, -cos(a) * r);
      p.xz *= 1.0 + uv.y * 0.07;
      float L = length(p);
      if (L > 0.94) p *= 0.94 / L;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`;

  const FS = `
    uniform float uTime; uniform float uInt; uniform float uSemilla; uniform float uOro;
    varying vec2 vUv;
    ${U.GLSL.ruido}
    void main(){
      float u = vUv.x, v = vUv.y;
      float n1 = fbm2(vec2(u * 4.5 + uSemilla, uTime * 0.022));
      float rayos = vnoise(vec2(u * 68.0 + n1 * 7.0, uTime * 0.035 + uSemilla));
      rayos = 0.45 + 0.85 * rayos * rayos;
      float borde = smoothstep(0.0, 0.07, v - 0.035 * n1);
      float caida = exp(-v * 2.4) * 0.85 + 0.15 * (1.0 - v);
      float extremos = smoothstep(0.0, 0.14, u) * smoothstep(1.0, 0.86, u);
      float pliegues = 0.55 + 0.45 * sin(u * 19.0 + n1 * 8.0 + uTime * 0.045);
      float respira = 0.72 + 0.28 * sin(uTime * 0.045 + uSemilla * 1.7);
      float I = borde * caida * extremos * rayos * (0.55 + 0.45 * pliegues) * respira * uInt;
      vec3 bajo = vec3(0.47, 0.86, 0.74);
      vec3 medio = vec3(0.47, 0.84, 0.81);
      vec3 alto = vec3(0.62, 0.57, 0.86);
      vec3 cumbre = vec3(0.4, 0.35, 0.62);
      vec3 c = mix(bajo, medio, smoothstep(0.04, 0.3, v));
      c = mix(c, alto, smoothstep(0.32, 0.72, v));
      c = mix(c, cumbre, smoothstep(0.72, 1.0, v));
      c = mix(c, vec3(0.96, 0.84, 0.56), uOro * 0.3 * smoothstep(0.0, 0.5, v));
      gl_FragColor = vec4(c * I * 0.5, 1.0);
    }`;

  // [ángulo inicial, ángulo final, radio, altura base, alto, semilla, intensidad]
  const CAPAS = [
    [-1.25, 0.95, 0.74, 0.02, 0.5, 1.3, 1.0],
    [-0.45, 1.6, 0.8, 0.08, 0.44, 4.7, 0.8],
    [-1.75, -0.15, 0.68, 0.12, 0.4, 8.1, 0.65]
  ];

  function crear(C) {
    const capas = CAPAS.map(([a0, a1, r, y0, h, s, k], i) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: C.u.time, uA0: { value: a0 }, uA1: { value: a1 }, uR: { value: r }, uY0: { value: y0 }, uH: { value: h },
          uSemilla: { value: s }, uInt: { value: k }, uOro: C.u.oro
        },
        vertexShader: VS, fragmentShader: FS,
        blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, Math.round(150 * Math.max(0.6, C.perfil.detalle)), 1), mat);
      m.frustumCulled = false;
      m.renderOrder = -6 + i;
      m.userData.k = k;
      C.mundo.add(m);
      return m;
    });
    const visibles = () => capas.forEach((m, i) => { m.visible = i < C.perfil.auroras; });
    visibles(); U.on('perfil', visibles);

    function actualizar() {
      capas.forEach((m) => { m.material.uniforms.uInt.value = m.userData.k * C.u.aurora.value; });
    }
    return { actualizar, capas };
  }

  U.aurora = { crear };
})();
