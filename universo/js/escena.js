/* ==========================================================================
   escena.js · Renderer, cámara, escenas y pasadas de dibujo.

   Orden de dibujo de cada fotograma:
   1. escenaRT  → textura: fondo celeste, mesa, base y todo el mundo interior.
   2. bloom     → (perfiles alto/medio) brillo difuso a 1/4 y 1/8 de resolución.
   3. pantalla  → cuadro completo con la textura + la esfera de cristal, que muestra
                  esa misma textura refractada (shader propio, ver globo.js).
   4. escenaFrente → copos desenfocados por delante del cristal.
   Así el cristal nunca tapa ni oscurece el interior por errores de transparencia.
   ========================================================================== */
(function () {
  'use strict';
  const U = window.UNI;

  const VS_CUADRO = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  const FS_COMPOSICION = `
    uniform sampler2D tScene; uniform sampler2D tB1; uniform sampler2D tB2;
    uniform float uBloom; uniform float uVig; uniform vec2 uRes;
    varying vec2 vUv;
    ${U.GLSL.tono}
    void main(){
      vec3 c = texture2D(tScene, vUv).rgb;
      c += (texture2D(tB1, vUv).rgb * 0.75 + texture2D(tB2, vUv).rgb * 0.9) * uBloom;
      vec2 q = vUv - 0.5; q.x *= uRes.x / uRes.y;
      c *= mix(1.0, smoothstep(1.15, 0.3, length(q)), uVig);
      gl_FragColor = vec4(tono(c) + tramado(gl_FragCoord.xy), 1.0);
    }`;

  const FS_BRILLO = `
    uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uUmbral;
    varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb
             + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
      c *= 0.25;
      float l = max(c.r, max(c.g, c.b));
      gl_FragColor = vec4(c * smoothstep(uUmbral, uUmbral + 0.3, l), 1.0);
    }`;

  // Desenfoque gaussiano separable de 9 muestras con 5 lecturas (muestreo lineal)
  const FS_DESENFOQUE = `
    uniform sampler2D tSrc; uniform vec2 uDir;
    varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tSrc, vUv).rgb * 0.2270270270;
      c += texture2D(tSrc, vUv + uDir * 1.3846153846).rgb * 0.3162162162;
      c += texture2D(tSrc, vUv - uDir * 1.3846153846).rgb * 0.3162162162;
      c += texture2D(tSrc, vUv + uDir * 3.2307692308).rgb * 0.0702702703;
      c += texture2D(tSrc, vUv - uDir * 3.2307692308).rgb * 0.0702702703;
      gl_FragColor = vec4(c, 1.0);
    }`;

  const FS_COPIA = `uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tSrc, vUv).rgb, 1.0); }`;

  function pasada(fs, uniforms) {
    const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VS_CUADRO, fragmentShader: fs, depthTest: false, depthWrite: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    m.frustumCulled = false;
    const s = new THREE.Scene();
    s.add(m);
    return { escena: s, mat };
  }

  function crear(canvas, perfilNombre) {
    const renderer = new THREE.WebGLRenderer({
      canvas, antialias: true, alpha: false, stencil: false, depth: true,
      powerPreference: 'high-performance', preserveDrawingBuffer: false
    });
    renderer.autoClear = false;
    renderer.outputEncoding = THREE.LinearEncoding;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(0x050c18, 1);
    renderer.shadowMap.enabled = false;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;

    if (!perfilNombre) perfilNombre = U.rendimiento.detectar(renderer);

    const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.05, 260);

    const negro = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
    negro.needsUpdate = true;

    // Uniformes compartidos por varios materiales (un único objeto = un único valor)
    const u = {
      time: { value: 0 },
      expo: { value: 1 },
      aurora: { value: 1 },
      oro: { value: 0 },
      estrellas: { value: 1 },
      escala: { value: 800 },      // px por unidad de mundo a distancia 1 (tamaño de puntos)
      pr: { value: 1 },
      tScene: { value: negro },
      tB1: { value: negro },
      tB2: { value: negro },
      bloom: { value: 0 },
      res: { value: new THREE.Vector2(1, 1) },
      vig: { value: 0.32 },
      radioGlobo: { value: 300 }
    };

    const C = {
      renderer, camera, u, negro,
      perfilNombre, perfil: U.rendimiento.PERFILES[perfilNombre],
      escenaRT: new THREE.Scene(),
      escenaCristal: new THREE.Scene(),
      escenaFrente: new THREE.Scene(),
      mundo: new THREE.Group(),         // contenido interior: gira con el globo
      amb: { aurora: 1, oro: 0, expo: 1, estrellas: 1, nieve: 1, ventanas: 1, linterna: 1, red: 0, oscuro: 0 },
      ocluyentes: [],                    // mallas opacas que tapan estrellas al seleccionar
      tocables: [],                      // objetos con reacción al toque
      tiempo: 0,
      reducido: false,
      perdido: false
    };
    C.escenaRT.add(C.mundo);
    C.escenaRT.fog = new THREE.Fog(0x1a3152, 3, 6);

    const comp = pasada(FS_COMPOSICION, {
      tScene: u.tScene, tB1: u.tB1, tB2: u.tB2, uBloom: u.bloom, uVig: u.vig, uRes: u.res, uExpo: u.expo
    });
    const brillo = pasada(FS_BRILLO, { tSrc: { value: negro }, uTexel: { value: new THREE.Vector2() }, uUmbral: { value: 0.62 } });
    const desenfoque = pasada(FS_DESENFOQUE, { tSrc: { value: negro }, uDir: { value: new THREE.Vector2() } });
    const copia = pasada(FS_COPIA, { tSrc: { value: negro } });
    const camCuadro = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const rts = {};
    function crearRT(w, h, muestras) {
      const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false };
      if (muestras > 0 && renderer.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget) {
        const t = new THREE.WebGLMultisampleRenderTarget(w, h, o);
        t.samples = muestras;
        return t;
      }
      return new THREE.WebGLRenderTarget(w, h, o);
    }
    function crearRTs() {
      Object.keys(rts).forEach((k) => { rts[k].dispose(); delete rts[k]; });
      const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false };
      rts.escena = crearRT(4, 4, C.perfil.msaa);
      rts.b1a = new THREE.WebGLRenderTarget(4, 4, o);
      rts.b1b = new THREE.WebGLRenderTarget(4, 4, o);
      rts.b2a = new THREE.WebGLRenderTarget(4, 4, o);
      rts.b2b = new THREE.WebGLRenderTarget(4, 4, o);
      u.tScene.value = rts.escena.texture;
      tam();
    }

    let W = 1, H = 1, pr = 1;
    function tam() {
      const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
      pr = U.rendimiento.prDe(C.perfil);
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h, false);
      W = Math.round(w * pr); H = Math.round(h * pr);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      u.res.value.set(W, H);
      u.pr.value = pr;
      u.escala.value = H / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      if (rts.escena) {
        rts.escena.setSize(W, H);
        const w4 = Math.max(1, W >> 2), h4 = Math.max(1, H >> 2);
        const w8 = Math.max(1, W >> 3), h8 = Math.max(1, H >> 3);
        rts.b1a.setSize(w4, h4); rts.b1b.setSize(w4, h4);
        rts.b2a.setSize(w8, h8); rts.b2b.setSize(w8, h8);
      }
      C.ancho = w; C.alto = h; C.pr = pr;
      U.emit('tam', C);
    }

    function aplicarPerfil(nombre) {
      C.perfilNombre = nombre;
      C.perfil = U.rendimiento.PERFILES[nombre];
      const conSombras = C.perfil.sombras > 0;
      const cambiaSombras = renderer.shadowMap.enabled !== conSombras;
      renderer.shadowMap.enabled = conSombras;
      if (cambiaSombras) {
        C.escenaRT.traverse((o) => {
          if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; });
        });
      }
      crearRTs();
      U.emit('perfil', C);
      renderer.shadowMap.needsUpdate = true;
    }

    function radioGloboPx() {
      // Radio aparente de la esfera (radio 1, centrada en el origen) en píxeles del búfer
      const d = Math.max(1.0001, camera.position.length());
      const ang = 1 / Math.sqrt(d * d - 1);
      return (ang / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) * (H / 2);
    }

    function render() {
      if (C.perdido) return;
      u.radioGlobo.value = radioGloboPx();
      renderer.setRenderTarget(rts.escena);
      renderer.clear();
      renderer.render(C.escenaRT, camera);

      const niveles = C.perfil.bloom;
      if (niveles > 0) {
        brillo.mat.uniforms.tSrc.value = rts.escena.texture;
        brillo.mat.uniforms.uTexel.value.set(1 / W, 1 / H);
        renderer.setRenderTarget(rts.b1a); renderer.render(brillo.escena, camCuadro);
        desenfoque.mat.uniforms.tSrc.value = rts.b1a.texture;
        desenfoque.mat.uniforms.uDir.value.set(1 / rts.b1a.width, 0);
        renderer.setRenderTarget(rts.b1b); renderer.render(desenfoque.escena, camCuadro);
        desenfoque.mat.uniforms.tSrc.value = rts.b1b.texture;
        desenfoque.mat.uniforms.uDir.value.set(0, 1 / rts.b1a.height);
        renderer.setRenderTarget(rts.b1a); renderer.render(desenfoque.escena, camCuadro);
        u.tB1.value = rts.b1a.texture;
        if (niveles > 1) {
          copia.mat.uniforms.tSrc.value = rts.b1a.texture;
          renderer.setRenderTarget(rts.b2a); renderer.render(copia.escena, camCuadro);
          desenfoque.mat.uniforms.tSrc.value = rts.b2a.texture;
          desenfoque.mat.uniforms.uDir.value.set(1.5 / rts.b2a.width, 0);
          renderer.setRenderTarget(rts.b2b); renderer.render(desenfoque.escena, camCuadro);
          desenfoque.mat.uniforms.tSrc.value = rts.b2b.texture;
          desenfoque.mat.uniforms.uDir.value.set(0, 1.5 / rts.b2a.height);
          renderer.setRenderTarget(rts.b2a); renderer.render(desenfoque.escena, camCuadro);
          u.tB2.value = rts.b2a.texture;
        } else {
          u.tB2.value = negro;
        }
        u.bloom.value = 0.85;
      } else {
        u.tB1.value = negro; u.tB2.value = negro; u.bloom.value = 0;
      }

      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(comp.escena, camCuadro);
      renderer.render(C.escenaCristal, camera);
      renderer.render(C.escenaFrente, camera);
    }

    /* ---------- Pérdida y recuperación del contexto WebGL ---------- */
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      C.perdido = true;
      U.emit('contexto', false);
    }, false);
    canvas.addEventListener('webglcontextrestored', () => {
      // r128 no marca las texturas de render target: solo se vuelven a subir las que tienen imagen real
      const subible = (t) => t && t.isTexture && t.image && (t.image.data || t.image instanceof HTMLCanvasElement || t.image instanceof HTMLImageElement);
      const tocar = (m) => {
        m.needsUpdate = true;
        Object.keys(m).forEach((k) => { if (subible(m[k])) m[k].needsUpdate = true; });
        if (m.uniforms) Object.keys(m.uniforms).forEach((k) => { const v = m.uniforms[k].value; if (subible(v)) v.needsUpdate = true; });
      };
      [C.escenaRT, C.escenaCristal, C.escenaFrente].forEach((s) => s.traverse((o) => {
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(tocar);
      }));
      [comp, brillo, desenfoque, copia].forEach((p) => tocar(p.mat));
      negro.needsUpdate = true;
      crearRTs();
      renderer.shadowMap.needsUpdate = true;
      C.perdido = false;
      U.emit('contexto', true);
    }, false);

    Object.assign(C, { tam, render, aplicarPerfil, radioGloboPx, crearRTs });
    renderer.shadowMap.enabled = C.perfil.sombras > 0;
    crearRTs();
    return C;
  }

  U.escena = { crear };
})();
