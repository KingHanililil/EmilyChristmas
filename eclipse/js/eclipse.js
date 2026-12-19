/* ==========================================================================
   ECLIPSE — El misterio de las cinco estrellas
   Lógica del juego: cinco niveles, pistas progresivas, códigos y validación final.
   Toda la verificación pasa por EclipseSello (sello.js): las respuestas se comprueban
   por hash y los códigos solo existen si la respuesta fue correcta.
   ========================================================================== */
(function () {
  'use strict';

  const S = window.EclipseSello;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const escenario = $('#escenario');
  const rastreador = $('#rastreador');
  const velo = $('#velo');
  const bitacora = $('#bitacora');
  const bitacoraLista = $('#bitacora-lista');
  const btnBitacora = $('#btn-bitacora');

  const ROMANOS = ['I', 'II', 'III', 'IV', 'V'];
  const STAR_PATH = 'M12 1.6l2.85 6.55 7.1.62-5.38 4.68 1.6 6.95L12 16.75 5.83 20.4l1.6-6.95L2.05 8.77l7.1-.62z';
  const starSvg = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${STAR_PATH}"/></svg>`;

  const RUTA_RECOMPENSA = '../primer_recompenza.html';
  const RUTA_ROSA = '../rosa/rosa.html';
  const RUTA_UNIVERSO = '../universo/universo.html';

  const CIFRADO = 'YN AVRIR THNEQN YN YHM';
  const CRISTALES = [
    { id: 'H', nombre: 'Hielo', color: '#cfe6ff' },
    { id: 'C', nombre: 'Cielo', color: '#8fb8ee' },
    { id: 'O', nombre: 'Oro', color: '#f3d28b' },
    { id: 'N', nombre: 'Nieve', color: '#fff8ee' },
    { id: 'L', nombre: 'Lavanda', color: '#c9b8f0' }
  ];

  let progreso = S.loadProgress();
  let recienResuelto = 0;

  /* ---------------- Utilidades ---------------- */
  function desplazar(texto, k) {
    return texto.replace(/[A-Z]/g, (ch) => String.fromCharCode(((ch.charCodeAt(0) - 65 + k) % 26 + 26) % 26 + 65));
  }

  function formatoCodigo(c) {
    return c.slice(0, 3) + '-' + c.slice(3);
  }

  function sinAcentos(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function respuestaLegible(nivel, respuesta) {
    switch (nivel) {
      case 1: return respuesta;
      case 2: return respuesta + ' m';
      case 3: return desplazar(CIFRADO, 13);
      case 4: {
        const [x, y] = respuesta.split(',');
        return `(${x.replace('-', '−')}, ${y.replace('-', '−')})`;
      }
      case 5: return respuesta.split('').map((id) => CRISTALES.find((c) => c.id === id).nombre).join(' · ');
      default: return respuesta;
    }
  }

  function el(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  function agitar(nodo) {
    nodo.classList.remove('agitar');
    void nodo.offsetWidth;
    nodo.classList.add('agitar');
  }

  function irA(url) {
    velo.classList.remove('abierto');
    velo.classList.add('salida');
    setTimeout(() => { window.location.href = url; }, 1450);
  }

  /* ---------------- Rastreador de estrellas ---------------- */
  function pintarRastreador() {
    rastreador.innerHTML = '';
    for (let i = 1; i <= 5; i++) {
      const hecho = i <= progreso.solvedCount;
      const actual = i === progreso.solvedCount + 1;
      const b = el(`<button class="astro${hecho ? ' hecho' : ''}${actual ? ' actual' : ''}${i === recienResuelto ? ' recien' : ''}" type="button"
        aria-label="Estrella ${ROMANOS[i - 1]}${hecho ? ' (restaurada)' : actual ? ' (en curso)' : ' (apagada)'}">${starSvg()}<span class="num">${ROMANOS[i - 1]}</span></button>`);
      if (hecho) b.addEventListener('click', () => mostrarRevision(i));
      else b.tabIndex = -1;
      rastreador.appendChild(b);
    }
  }

  /* ---------------- Bitácora ---------------- */
  const NOMBRES = ['Secuencia de estrellas', 'Laboratorio congelado', 'Mensaje de Navidad', 'Geometría del universo', 'La última estrella'];

  function pintarBitacora() {
    bitacoraLista.innerHTML = '';
    for (let i = 1; i <= 5; i++) {
      const s = progreso.solved[i];
      const nodo = el(`<div class="registro${s ? '' : ' pendiente'}">
        <h4>Estrella ${ROMANOS[i - 1]} · ${NOMBRES[i - 1]}</h4>
        ${s
          ? `<div class="fila">Resultado: <b></b></div><div class="fila">Código de luz: <span class="mono">${formatoCodigo(s.code)}</span></div>`
          : '<div class="fila">Aún apagada.</div>'}
      </div>`);
      if (s) $('b', nodo).textContent = respuestaLegible(i, s.answer);
      bitacoraLista.appendChild(nodo);
    }
  }

  function abrirBitacora(abrir) {
    bitacora.classList.toggle('abierta', abrir);
    bitacora.setAttribute('aria-hidden', abrir ? 'false' : 'true');
    btnBitacora.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    if (abrir) pintarBitacora();
  }
  btnBitacora.addEventListener('click', () => abrirBitacora(!bitacora.classList.contains('abierta')));
  $('#cerrar-bitacora').addEventListener('click', () => abrirBitacora(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') abrirBitacora(false); });

  /* ---------------- Componentes comunes ---------------- */
  function montarPistas(contenedor, pistas, alRevelar) {
    const caja = el(`<div class="pistas">
      <div class="pistas-botones"></div>
      <div class="pistas-lista"></div>
    </div>`);
    const botones = $('.pistas-botones', caja);
    const lista = $('.pistas-lista', caja);
    pistas.forEach((texto, i) => {
      const b = el(`<button class="pista-btn" type="button"${i > 0 ? ' disabled' : ''}>Pista ${i + 1}</button>`);
      b.addEventListener('click', () => {
        if (b.classList.contains('vista')) return;
        b.classList.add('vista');
        b.setAttribute('aria-pressed', 'true');
        const t = el(`<div class="pista-texto"><b>Pista ${i + 1}.</b> <span></span></div>`);
        $('span', t).innerHTML = texto;
        lista.appendChild(t);
        const sig = botones.children[i + 1];
        if (sig) sig.disabled = false;
        if (alRevelar) alRevelar(i + 1);
      });
      botones.appendChild(b);
    });
    contenedor.appendChild(caja);
  }

  /**
   * Formulario de respuesta de texto: normaliza, verifica por hash y, si es correcto,
   * guarda la respuesta y muestra la pantalla de éxito.
   */
  function montarRespuesta(contenedor, nivel, opciones) {
    const form = el(`<form class="respuesta" autocomplete="off" novalidate>
      <input type="text" aria-label="Tu respuesta" />
      <button class="btn" type="submit">Verificar</button>
    </form>`);
    const input = $('input', form);
    input.placeholder = opciones.placeholder || 'Tu respuesta';
    if (opciones.inputmode) input.setAttribute('inputmode', opciones.inputmode);
    if (opciones.mayusculas) {
      input.setAttribute('autocapitalize', 'characters');
      input.setAttribute('spellcheck', 'false');
      input.setAttribute('autocorrect', 'off');
    }
    const msg = el('<p class="mensaje" role="status"></p>');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const norm = opciones.normalizar(input.value);
      if (!norm) {
        msg.className = 'mensaje info';
        msg.textContent = 'Escribe una respuesta antes de verificar.';
        return;
      }
      intentar(nivel, norm, msg, form, opciones.casiCorrecto);
    });
    contenedor.appendChild(form);
    contenedor.appendChild(msg);
    return { input, msg, form };
  }

  function intentar(nivel, normalizada, msg, nodoAgitar, casiCorrecto) {
    if (S.checkAnswer(nivel, normalizada)) {
      S.saveAnswer(nivel, normalizada);
      progreso = S.loadProgress();
      recienResuelto = nivel;
      mostrarExito(nivel);
      return true;
    }
    const casi = casiCorrecto ? casiCorrecto(normalizada) : null;
    msg.className = 'mensaje error';
    msg.textContent = casi || ERRORES[nivel];
    agitar(nodoAgitar);
    return false;
  }

  const ERRORES = {
    1: 'Ese valor no encaja con la serie. Observa cómo crecen los saltos entre estrellas.',
    2: 'La compuerta sigue cerrada. Revisa el tiempo de apertura y las unidades.',
    3: 'El mensaje todavía no tiene sentido. Comprueba la clave y descifra letra por letra.',
    4: 'El telescopio no encuentra nada en ese punto. Revisa las condiciones del mapa.',
    5: 'La luz no se enfoca todavía. Revisa qué condición no se cumple.'
  };

  function cabeceraNivel(n, area) {
    return `<span class="etiqueta">Estrella ${ROMANOS[n - 1]} · ${area}</span><h2>${NOMBRES[n - 1]}</h2>`;
  }

  /* ---------------- Pantallas ---------------- */
  function pantalla(html) {
    escenario.innerHTML = '';
    const nodo = el(`<section class="pantalla">${html}</section>`);
    escenario.appendChild(nodo);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return nodo;
  }

  function mostrarIntro() {
    const p = pantalla(`<div class="panel">
      <span class="etiqueta">Observatorio Polar · Solsticio de invierno</span>
      <h1>La noche más larga del año</h1>
      <p class="narrativa">Durante la noche del solsticio, cinco estrellas guía se apagaron sobre el observatorio.
        Los instrumentos registraron lo último que emitió cada una antes de desaparecer: una serie de destellos,
        un laboratorio congelado, un mensaje cifrado, una posición oculta y una combinación de cristales.</p>
      <p class="narrativa">Cada estrella guarda un <b>código de luz</b> que solo aparece cuando se resuelve el fenómeno que la apagó.
        Con los cinco códigos, en orden, el telescopio principal podrá abrirse.</p>
      <p class="suave">Cada desafío tiene tres pistas progresivas. Puedes intentarlo tantas veces como necesites:
        tu avance se guarda en este dispositivo.</p>
      <div class="acciones"><button class="btn" type="button" id="comenzar">Comenzar la observación</button></div>
    </div>`);
    $('#comenzar', p).addEventListener('click', () => mostrarNivel(1));
  }

  function mostrarActual() {
    pintarRastreador();
    if (progreso.solvedCount >= 5) mostrarTelescopio();
    else if (progreso.solvedCount === 0) mostrarIntro();
    else mostrarNivel(progreso.solvedCount + 1);
  }

  function mostrarNivel(n) {
    if (n > progreso.solvedCount + 1) n = progreso.solvedCount + 1; // no se puede saltar niveles
    recienResuelto = 0;
    pintarRastreador();
    NIVELES[n]();
  }

  function mostrarExito(n) {
    pintarRastreador();
    const s = progreso.solved[n];
    const textos = {
      1: 'La serie de destellos se completó: el brillo de la estrella vuelve a crecer en saltos que se duplican.',
      2: 'La compuerta se abrió a 0 °C y el robot llegó a tiempo para recuperar los instrumentos.',
      3: 'El mensaje descifrado restableció la comunicación con la tercera estrella.',
      4: 'El telescopio giró hacia la posición correcta y la cuarta estrella apareció en el mapa.',
      5: 'Los cristales enfocaron la luz en el orden exacto y la última estrella volvió a brillar.'
    };
    const p = pantalla(`<div class="panel exito">
      <div class="exito-halo">${starSvg()}</div>
      <span class="etiqueta">Estrella ${ROMANOS[n - 1]} restaurada</span>
      <h2>${NOMBRES[n - 1]}</h2>
      <p class="narrativa">${textos[n]}</p>
      <p class="suave">Código de luz de esta estrella:</p>
      <div class="codigo" aria-label="Código">${formatoCodigo(s.code)}</div>
      <p class="suave">Quedó guardado en tu bitácora. Lo necesitarás al final.</p>
      <div class="acciones" style="justify-content:center"><button class="btn" type="button" id="continuar">${n < 5 ? 'Siguiente estrella' : 'Ir al telescopio principal'}</button></div>
    </div>`);
    $('#continuar', p).addEventListener('click', () => {
      recienResuelto = 0;
      if (n < 5) mostrarNivel(n + 1);
      else { pintarRastreador(); mostrarTelescopio(); }
    });
  }

  function mostrarRevision(n) {
    const s = progreso.solved[n];
    if (!s) return;
    recienResuelto = 0;
    pintarRastreador();
    const p = pantalla(`<div class="panel exito">
      <div class="exito-halo">${starSvg()}</div>
      <span class="etiqueta">Estrella ${ROMANOS[n - 1]} · restaurada</span>
      <h2>${NOMBRES[n - 1]}</h2>
      <p class="suave">Resultado registrado: <b class="res"></b></p>
      <div class="codigo">${formatoCodigo(s.code)}</div>
      <div class="acciones" style="justify-content:center"><button class="btn" type="button" id="volver">Volver a la observación</button></div>
    </div>`);
    $('.res', p).textContent = respuestaLegible(n, s.answer);
    $('#volver', p).addEventListener('click', mostrarActual);
  }

  /* ---------------- NIVEL 1 · Secuencia de estrellas ---------------- */
  function nivel1() {
    const valores = [2, 3, 5, 9, 17, 33];
    const estrellas = valores.map((v, i) =>
      `<div class="estrella-num" style="--t:${Math.round(40 + i * 6)}px">${v}</div>`).join('') +
      '<div class="estrella-num oculta" style="--t:78px">?</div>';
    const p = pantalla(`<div class="panel">
      ${cabeceraNivel(1, 'Matemáticas y patrones')}
      <p class="narrativa">El registro de brillo de la primera estrella muestra una serie de destellos. Antes de apagarse,
        la estrella emitió un último destello, pero ese valor se perdió en la tormenta de nieve.</p>
      <p class="narrativa">Los destellos no son aleatorios: cada uno se obtiene del anterior siguiendo siempre la misma regla.</p>
      <div class="secuencia" aria-label="Secuencia: 2, 3, 5, 9, 17, 33 y un valor desconocido">${estrellas}</div>
      <p class="pregunta">¿Qué valor tenía el último destello?</p>
    </div>`);
    const panel = $('.panel', p);
    montarRespuesta(panel, 1, {
      placeholder: 'Un número',
      inputmode: 'numeric',
      normalizar: (v) => String(v).replace(/[^0-9]/g, '')
    });
    montarPistas(panel, [
      'Compara cada destello con el siguiente: ¿cuánto aumenta de uno a otro?',
      'Escribe las diferencias entre valores consecutivos: 1, 2, 4, 8… ¿Qué tienen en común esos saltos?',
      'Cada salto es el doble del anterior. Calcula el siguiente salto después de 16 y súmalo al último valor conocido.'
    ]);
  }

  /* ---------------- NIVEL 2 · Laboratorio congelado ---------------- */
  function nivel2() {
    const p = pantalla(`<div class="panel">
      ${cabeceraNivel(2, 'Física básica')}
      <p class="narrativa">El laboratorio de criogenia quedó sellado. Su compuerta solo se abre cuando el interior alcanza
        <b>0 °C</b>. Un calefactor eleva la temperatura a un ritmo constante.</p>
      <p class="narrativa">En el mismo instante en que se enciende el calefactor, un robot de rescate parte hacia el laboratorio
        y avanza en línea recta a velocidad constante.</p>
      <svg class="lab-ilustracion" viewBox="0 0 640 150" role="img" aria-label="Termómetro a menos 24 grados y robot a 900 metros de la compuerta">
        <defs>
          <linearGradient id="termo" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stop-color="#a8c8f0"/><stop offset="1" stop-color="#cfe6ff"/>
          </linearGradient>
        </defs>
        <rect x="26" y="16" width="20" height="104" rx="10" fill="rgba(207,230,255,.08)" stroke="rgba(207,230,255,.5)"/>
        <rect x="30" y="74" width="12" height="44" rx="6" fill="url(#termo)"/>
        <circle cx="36" cy="126" r="15" fill="#a8c8f0" stroke="rgba(207,230,255,.6)"/>
        <text x="58" y="26" fill="#b4bfd8" font-size="13">0 °C</text>
        <text x="58" y="80" fill="#cfe6ff" font-size="13">−24 °C</text>
        <line x1="130" y1="112" x2="560" y2="112" stroke="rgba(168,200,240,.45)" stroke-width="2" stroke-dasharray="6 6"/>
        <g transform="translate(134 84)">
          <rect x="0" y="6" width="34" height="22" rx="6" fill="#c9b8f0"/>
          <rect x="7" y="-6" width="20" height="14" rx="4" fill="#fff8ee"/>
          <circle cx="13" cy="1" r="2.4" fill="#1c2150"/><circle cx="21" cy="1" r="2.4" fill="#1c2150"/>
          <circle cx="8" cy="30" r="4" fill="#a8c8f0"/><circle cx="26" cy="30" r="4" fill="#a8c8f0"/>
        </g>
        <rect x="566" y="44" width="56" height="72" rx="6" fill="rgba(207,230,255,.1)" stroke="#cfe6ff"/>
        <rect x="580" y="62" width="28" height="54" rx="3" fill="rgba(168,200,240,.25)" stroke="rgba(207,230,255,.6)"/>
        <text x="594" y="36" fill="#f3d28b" font-size="12" text-anchor="middle">compuerta</text>
        <text x="345" y="136" fill="#b4bfd8" font-size="13" text-anchor="middle">900 m</text>
      </svg>
      <div class="datos">
        <div class="dato"><b>−24 °C</b><span>Temperatura inicial del laboratorio</span></div>
        <div class="dato"><b>1,5 °C / min</b><span>Ritmo del calefactor</span></div>
        <div class="dato"><b>900 m</b><span>Distancia inicial del robot a la compuerta</span></div>
        <div class="dato"><b>0,75 m / s</b><span>Velocidad constante del robot</span></div>
      </div>
      <div class="formulas" aria-label="Fórmulas">
        <div>Cambio de temperatura: ΔT = r · t &nbsp;⇒&nbsp; t = ΔT ⁄ r</div>
        <div>Distancia recorrida: d = v · t</div>
        <div>Conversión: 1 min = 60 s</div>
      </div>
      <p class="pregunta">¿A cuántos metros de la compuerta estará el robot en el momento en que se abra?</p>
    </div>`);
    const panel = $('.panel', p);
    montarRespuesta(panel, 2, {
      placeholder: 'Distancia en metros',
      inputmode: 'decimal',
      normalizar: (v) => {
        const m = String(v).replace(',', '.').match(/-?\d+(\.\d+)?/);
        if (!m) return '';
        const n = Number(m[0]);
        if (!isFinite(n)) return '';
        return Math.abs(n - Math.round(n)) < 1e-9 ? String(Math.round(n)) : String(n);
      },
      casiCorrecto: (v) => {
        if (v === '720') return 'Esa es la distancia que recorre el robot. La pregunta es cuánto le falta para llegar a la compuerta.';
        if (v === '888') return 'Cuidado con las unidades: el tiempo está en minutos y la velocidad en metros por segundo.';
        return null;
      }
    });
    montarPistas(panel, [
      'El problema tiene dos partes. Primero: ¿cuánto tarda la compuerta en abrirse? Después: ¿qué hace el robot durante ese tiempo?',
      'La temperatura debe subir 24 °C. A 1,5 °C por minuto eso toma 16 minutos. Ojo: la velocidad del robot está en metros por <b>segundo</b>.',
      '16 minutos son 960 segundos. Calcula cuántos metros recorre el robot en ese tiempo y réstalos de los 900 m iniciales.'
    ]);
  }

  /* ---------------- NIVEL 3 · Mensaje de Navidad ---------------- */
  function nivel3() {
    const letras = Array.from({ length: 26 }, (_, i) =>
      `<div class="letra">${String.fromCharCode(65 + i)}<small>${i}</small></div>`).join('');
    const p = pantalla(`<div class="panel">
      ${cabeceraNivel(3, 'Criptografía')}
      <p class="narrativa">Antes de apagarse, la tercera estrella envió un mensaje al observatorio. Los operadores lo protegieron
        con un <b>cifrado por desplazamiento</b>.</p>
      <h3>Reglas del cifrado</h3>
      <ul class="reglas">
        <li>Se usa el alfabeto de 26 letras, de la A a la Z (sin Ñ). Cada letra tiene una posición, de 0 a 25.</li>
        <li>Para cifrar, cada letra del mensaje original se movió <b>hacia adelante</b> k posiciones. Al pasar de la Z se vuelve a la A.</li>
        <li>Para descifrar, mueve cada letra <b>hacia atrás</b> k posiciones. Los espacios no cambian.</li>
        <li>La clave k es el <b>residuo</b> de dividir el resultado de la Estrella I entre 26.</li>
      </ul>
      <div class="alfabeto" aria-label="Alfabeto con posiciones">${letras}</div>
      <p class="suave">Ejemplo con k = 2: la letra C (posición 2) se descifra como A (posición 0).</p>
      <div class="cifrado" aria-label="Mensaje cifrado">${CIFRADO}</div>
      <p class="pregunta">¿Cuál es el mensaje original?</p>
    </div>`);
    const panel = $('.panel', p);
    montarRespuesta(panel, 3, {
      placeholder: 'Mensaje descifrado',
      mayusculas: true,
      normalizar: (v) => sinAcentos(v).toUpperCase().replace(/[^A-Z]/g, '')
    });
    montarPistas(panel, [
      'Empieza por la clave: divide el resultado de la Estrella I entre 26 y quédate con lo que sobra. Lo tienes en tu bitácora.',
      'La clave es 13. Con 13 posiciones, retroceder o avanzar da el mismo resultado, porque 13 + 13 = 26. Por ejemplo: Y → L y N → A.',
      'Las dos primeras palabras son «LA NIEVE». Sigue igual con las demás: T → G, H → U, N → A…'
    ]);
  }

  /* ---------------- NIVEL 4 · Geometría del universo ---------------- */
  function nivel4() {
    const A = [-4, 2], B = [2, -4], C = [0, -1];
    let rejilla = '', marcas = '';
    for (let i = -6; i <= 6; i++) {
      rejilla += `<line x1="${i}" y1="-6.4" x2="${i}" y2="6.4"/><line x1="-6.4" y1="${i}" x2="6.4" y2="${i}"/>`;
      if (i !== 0 && i % 2 === 0) {
        marcas += `<text x="${i}" y="0.62" text-anchor="middle">${String(i).replace('-', '−')}</text>`;
        marcas += `<text x="-0.25" y="${-i + 0.15}" text-anchor="end">${String(i).replace('-', '−')}</text>`;
      }
    }
    const fondo = [];
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 46; i++) {
      fondo.push(`<circle cx="${(rnd() * 13.2 - 6.6).toFixed(2)}" cy="${(rnd() * 13.2 - 6.6).toFixed(2)}" r="${(0.03 + rnd() * 0.05).toFixed(3)}" fill="#cfe6ff" opacity="${(0.25 + rnd() * 0.35).toFixed(2)}"/>`);
    }
    const estrella = (p, nombre, color) => `
      <g transform="translate(${p[0]} ${-p[1]})">
        <circle r="0.55" fill="url(#halo)"/>
        <path d="M0 -0.34 L0.09 -0.09 L0.34 0 L0.09 0.09 L0 0.34 L-0.09 0.09 L-0.34 0 L-0.09 -0.09 Z" fill="${color}"/>
        <text class="nombre" x="0.32" y="-0.3">${nombre}</text>
      </g>`;

    const p = pantalla(`<div class="panel">
      ${cabeceraNivel(4, 'Geometría y razonamiento espacial')}
      <p class="narrativa">La cuarta estrella no se apagó: quedó <b>oculta</b>. Su posición se puede deducir a partir de tres estrellas
        visibles en el mapa celeste. Después, el telescopio debe girar para apuntarla.</p>
      <ul class="reglas">
        <li>La estrella oculta <b>H</b> está a la misma distancia de <b>A</b> que de <b>B</b>.</li>
        <li><b>H</b> está exactamente a <b>5 unidades</b> de <b>C</b>.</li>
        <li><b>H</b> se encuentra por encima del eje horizontal (y &gt; 0).</li>
        <li>El telescopio gira el mapa <b>90° en sentido antihorario</b> alrededor del origen (0, 0). Marca en el mapa
          el punto donde queda <b>H después del giro</b>.</li>
      </ul>
      <div class="formulas">
        <div>Distancia: <span class="nw">d = √((x₂ − x₁)² + (y₂ − y₁)²)</span></div>
        <div>Giro de 90° antihorario: <span class="nw">(x, y) → (−y, x)</span></div>
      </div>
      <div class="mapa-envoltura">
        <svg class="mapa" id="mapa" viewBox="-6.8 -6.8 13.6 13.6" role="img" aria-label="Mapa celeste con cuadrícula de −6 a 6. A en (−4, 2), B en (2, −4), C en (0, −1).">
          <defs>
            <radialGradient id="halo"><stop offset="0" stop-color="rgba(255,248,238,.8)"/><stop offset="1" stop-color="rgba(207,230,255,0)"/></radialGradient>
          </defs>
          <g>${fondo.join('')}</g>
          <g class="rejilla">${rejilla}</g>
          <g class="ejes"><line x1="-6.5" y1="0" x2="6.5" y2="0"/><line x1="0" y1="-6.5" x2="0" y2="6.5"/></g>
          <g class="marcas">${marcas}</g>
          <line class="guia" data-pista="1" x1="${A[0]}" y1="${-A[1]}" x2="${B[0]}" y2="${-B[1]}"/>
          <circle class="guia-punto" data-pista="1" cx="-1" cy="1" r="0.14"/>
          <line class="guia" data-pista="2" x1="-6.4" y1="6.4" x2="6.4" y2="-6.4"/>
          <circle class="guia" data-pista="2" cx="${C[0]}" cy="${-C[1]}" r="5"/>
          <circle class="guia-punto" data-pista="3" cx="3" cy="-3" r="0.16"/>
          <circle class="guia-punto" data-pista="3" cx="-4" cy="4" r="0.16"/>
          ${estrella(A, 'A', '#fff8ee')}
          ${estrella(B, 'B', '#fff8ee')}
          ${estrella(C, 'C', '#f3d28b')}
          <g class="sonda" id="sonda" opacity="0">
            <circle r="0.36" fill="none" stroke="#f3d28b" stroke-width="0.07"/>
            <circle r="0.1" fill="#f3d28b"/>
          </g>
        </svg>
      </div>
      <p class="coordenadas" id="coords">Toca un cruce de la cuadrícula para marcar un punto.</p>
      <div class="acciones" style="justify-content:center"><button class="btn" type="button" id="confirmar" disabled>Confirmar posición</button></div>
      <p class="mensaje" role="status" id="msg4"></p>
    </div>`);
    const panel = $('.panel', p);
    const mapa = $('#mapa', p);
    const sonda = $('#sonda', p);
    const coords = $('#coords', p);
    const confirmar = $('#confirmar', p);
    const msg = $('#msg4', p);
    let elegido = null;

    function marcar(clientX, clientY) {
      const ctm = mapa.getScreenCTM();
      if (!ctm) return;
      const pt = mapa.createSVGPoint();
      pt.x = clientX; pt.y = clientY;
      const q = pt.matrixTransform(ctm.inverse());
      const x = Math.max(-6, Math.min(6, Math.round(q.x)));
      const y = Math.max(-6, Math.min(6, Math.round(-q.y)));
      elegido = [x, y];
      sonda.setAttribute('transform', `translate(${x} ${-y})`);
      sonda.setAttribute('opacity', '1');
      coords.textContent = `Punto marcado: (${String(x).replace('-', '−')}, ${String(y).replace('-', '−')})`;
      confirmar.disabled = false;
      msg.textContent = '';
    }
    mapa.addEventListener('click', (e) => marcar(e.clientX, e.clientY));

    confirmar.addEventListener('click', () => {
      if (!elegido) return;
      intentar(4, `${elegido[0]},${elegido[1]}`, msg, $('.mapa-envoltura', p), (v) => {
        if (v === '3,3') return 'Encontraste la estrella oculta H. Falta el último paso: girar el mapa 90° en sentido antihorario.';
        if (v === '-4,-4') return 'Ese punto cumple dos condiciones, pero no está por encima del eje horizontal.';
        return null;
      });
      msg.className = 'mensaje error';
    });

    montarPistas(panel, [
      'Los puntos que están a la misma distancia de A y de B forman una recta: la <b>mediatriz</b> del segmento AB. Pasa por su punto medio y es perpendicular a AB. (Ahora se ven en el mapa.)',
      'La mediatriz de AB es la recta <b>y = x</b>. Busca sobre ella los puntos que están a 5 unidades de C: son los cruces con la circunferencia que ahora aparece en el mapa.',
      'La recta y = x corta la circunferencia en dos puntos marcados en el mapa; solo uno tiene y &gt; 0. Ese es H. Aplícale (x, y) → (−y, x) y marca el resultado.'
    ], (n) => {
      $$(`[data-pista="${n}"]`, mapa).forEach((g) => g.classList.add('ver'));
    });
  }

  /* ---------------- NIVEL 5 · La última estrella ---------------- */
  function nivel5() {
    const ranuras = [null, null, null, null, null];
    const p = pantalla(`<div class="panel">
      ${cabeceraNivel(5, 'Lógica y deducción')}
      <p class="narrativa">El telescopio que apunta a la última estrella tiene cinco ranuras para cristales de enfoque, numeradas
        del 1 al 5 de izquierda a derecha. Solo con el orden correcto la luz llega a la lente.</p>
      <p class="narrativa">Los registros de las estrellas anteriores contienen la información que falta. Consulta tu bitácora.</p>
      <ol class="condiciones">
        <li><b>Oro</b> ocupa la ranura cuyo número es la coordenada <b>y</b> del punto que marcaste en la Estrella IV.</li>
        <li><b>Hielo</b> está inmediatamente a la izquierda de <b>Cielo</b>.</li>
        <li><b>Nieve</b> no ocupa ninguno de los extremos.</li>
        <li><b>Lavanda</b> y <b>Nieve</b> están en ranuras vecinas.</li>
        <li>El cristal de la ranura 5 empieza con la misma letra que el mensaje descifrado en la Estrella III.</li>
      </ol>
      <div class="ranuras" id="ranuras"></div>
      <div class="cristales" id="cristales"></div>
      <p class="suave centro">Toca un cristal para colocarlo en la primera ranura libre. Toca una ranura para retirar su cristal.</p>
      <div class="acciones" style="justify-content:center">
        <button class="btn-sec" type="button" id="vaciar">Vaciar ranuras</button>
        <button class="btn" type="button" id="verificar5" disabled>Verificar</button>
      </div>
      <p class="mensaje" role="status" id="msg5"></p>
    </div>`);
    const panel = $('.panel', p);
    const contRanuras = $('#ranuras', p);
    const contCristales = $('#cristales', p);
    const verificar = $('#verificar5', p);
    const msg = $('#msg5', p);

    function pintar() {
      contRanuras.innerHTML = '';
      ranuras.forEach((id, i) => {
        const c = id && CRISTALES.find((k) => k.id === id);
        const b = el(`<button class="ranura${c ? ' llena' : ''}" type="button" aria-label="Ranura ${i + 1}${c ? ': ' + c.nombre : ' vacía'}">
          <span class="n">${i + 1}</span>${c ? `<span class="gema" style="--c:${c.color}"></span>${c.nombre}` : 'vacía'}</button>`);
        b.addEventListener('click', () => { ranuras[i] = null; pintar(); });
        contRanuras.appendChild(b);
      });
      contCristales.innerHTML = '';
      CRISTALES.forEach((c) => {
        const usado = ranuras.includes(c.id);
        const b = el(`<button class="cristal" type="button"${usado ? ' disabled' : ''}><span class="gema" style="--c:${c.color}"></span>${c.nombre}</button>`);
        b.addEventListener('click', () => {
          const libre = ranuras.indexOf(null);
          if (libre >= 0) { ranuras[libre] = c.id; pintar(); }
        });
        contCristales.appendChild(b);
      });
      verificar.disabled = ranuras.includes(null);
      msg.textContent = '';
    }
    pintar();

    $('#vaciar', p).addEventListener('click', () => { ranuras.fill(null); pintar(); });
    verificar.addEventListener('click', () => {
      if (ranuras.includes(null)) return;
      intentar(5, ranuras.join(''), msg, contRanuras);
    });

    montarPistas(panel, [
      'Empieza por lo seguro: las condiciones 1 y 5 fijan dos ranuras directamente. Busca en tu bitácora los resultados de las estrellas III y IV.',
      'Oro va en la ranura 3 y Lavanda en la 5. Con la condición 4, ¿dónde tiene que estar Nieve?',
      'Si Nieve ocupa la ranura 4, solo quedan juntas las ranuras 1 y 2. La condición 2 te dice en qué orden van Hielo y Cielo.'
    ]);
  }

  const NIVELES = { 1: nivel1, 2: nivel2, 3: nivel3, 4: nivel4, 5: nivel5 };

  /* ---------------- Telescopio principal ---------------- */
  function mostrarTelescopio() {
    pintarRastreador();
    if (progreso.key) {
      const p = pantalla(`<div class="panel centro">
        <div class="eclipse-anillo luz"></div>
        <span class="etiqueta">Telescopio principal</span>
        <h2>El telescopio está abierto</h2>
        <p class="narrativa">Las cinco estrellas brillan de nuevo y los códigos ya fueron validados.</p>
        <div class="acciones">
          <button class="btn" type="button" id="ir-recompensa">Ver la primera recompensa</button>
          ${progreso.finalUnlocked ? '<button class="btn-sec" type="button" id="ir-rosa">Ver la rosa</button>' : ''}
          ${progreso.universoUnlocked ? '<button class="btn-sec" type="button" id="ir-universo">Ir a nuestro pequeño universo</button>' : ''}
        </div>
      </div>`);
      $('#ir-recompensa', p).addEventListener('click', () => irA(`${RUTA_RECOMPENSA}#k=${progreso.key}`));
      const rosa = $('#ir-rosa', p);
      if (rosa) rosa.addEventListener('click', () => irA(`${RUTA_ROSA}#k=${progreso.key}`));
      const universo = $('#ir-universo', p);
      if (universo) universo.addEventListener('click', () => irA(`${RUTA_UNIVERSO}#k=${progreso.key}`));
      return;
    }

    const filas = ROMANOS.map((r, i) => `<div class="codigo-fila">
        <label for="cod${i + 1}">Estrella ${r}</label>
        <input id="cod${i + 1}" type="text" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" autocorrect="off" placeholder="XXX-XXX" />
      </div>`).join('');
    const p = pantalla(`<div class="panel">
      <div class="eclipse-anillo" id="anillo"></div>
      <span class="etiqueta">Telescopio principal</span>
      <h2>El eclipse final</h2>
      <p class="narrativa">Las cinco estrellas vuelven a brillar, pero la lente del telescopio principal sigue cubierta por un eclipse.
        Introduce los cinco códigos de luz <b>en el orden de las estrellas</b>, de la I a la V.</p>
      <form id="form-codigos" autocomplete="off" novalidate>
        <div class="codigos-entrada">${filas}</div>
        <div class="acciones" style="justify-content:center"><button class="btn" type="submit">Abrir el telescopio</button></div>
      </form>
      <p class="mensaje" role="status" id="msg-final"></p>
      <p class="suave centro">Los códigos están en tu bitácora.</p>
    </div>`);
    const form = $('#form-codigos', p);
    const inputs = $$('input', form);
    const msg = $('#msg-final', p);
    inputs.forEach((inp) => inp.addEventListener('input', () => {
      inp.classList.remove('mal', 'bien');
      msg.textContent = '';
    }));

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const valores = inputs.map((i) => i.value);
      const normal = valores.map(S.normalizeCode);
      if (normal.some((v) => !v)) {
        msg.className = 'mensaje error';
        msg.textContent = 'Faltan códigos. Necesitas los cinco, uno por estrella.';
        agitar(form);
        return;
      }
      const correctos = normal.map((v, i) => S.checkCode(i + 1, v));
      inputs.forEach((inp, i) => {
        inp.classList.toggle('bien', correctos[i]);
        inp.classList.toggle('mal', !correctos[i]);
      });
      if (correctos.every(Boolean)) {
        const llave = S.keyFromCodes(normal);
        if (S.isValidKey(llave) && S.saveKey(llave) !== false) {
          progreso = S.loadProgress();
          progreso.key = llave;
          inputs.forEach((i) => { i.disabled = true; });
          $('button[type="submit"]', form).disabled = true;
          msg.className = 'mensaje info';
          msg.textContent = 'Los cinco códigos coinciden. El eclipse se retira…';
          $('#anillo', p).classList.add('luz');
          setTimeout(() => irA(`${RUTA_RECOMPENSA}#k=${llave}`), 1900);
          return;
        }
      }
      const fueraDeOrden = normal.some((v, i) =>
        !correctos[i] && [1, 2, 3, 4, 5].some((j) => j !== i + 1 && S.checkCode(j, v)));
      msg.className = 'mensaje error';
      msg.textContent = fueraDeOrden
        ? 'Algunos códigos son correctos, pero no están en el orden de las estrellas.'
        : 'Hay códigos que no corresponden a su estrella. Revísalos en la bitácora.';
      agitar(form);
    });
  }

  /* ---------------- Cielo de fondo (estrellas y nieve sutil) ---------------- */
  function cielo() {
    const cv = $('#cielo');
    const ctx = cv.getContext('2d');
    const reducir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, dpr = 1, estrellas = [], copos = [], raf = 0, ultimo = 0;

    function crear() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const nE = Math.round(Math.min(220, (W * H) / 6500));
      estrellas = Array.from({ length: nE }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        r: 0.4 + Math.pow(Math.random(), 3) * 1.4,
        a: 0.35 + Math.random() * 0.5,
        f: 0.25 + Math.random() * 0.6,
        p: Math.random() * 6.28,
        c: Math.random() < 0.18 ? '243,210,139' : Math.random() < 0.4 ? '201,184,240' : '226,238,255'
      }));
      const nC = Math.round(Math.min(46, W / 22));
      copos = Array.from({ length: nC }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        r: 0.8 + Math.random() * 1.6,
        v: 8 + Math.random() * 16,
        d: Math.random() * 6.28,
        a: 0.18 + Math.random() * 0.3
      }));
    }

    function pintar(t, dt) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (const s of estrellas) {
        const k = s.a * (0.8 + 0.2 * Math.sin(t * s.f + s.p));
        ctx.fillStyle = `rgba(${s.c},${k.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
      }
      for (const c of copos) {
        c.y += c.v * dt;
        c.x += Math.sin(t * 0.4 + c.d) * 6 * dt;
        if (c.y > H + 4) { c.y = -4; c.x = Math.random() * W; }
        ctx.fillStyle = `rgba(255,248,238,${c.a})`;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 6.283); ctx.fill();
      }
    }

    function bucle(now) {
      raf = requestAnimationFrame(bucle);
      const dt = Math.min(0.05, (now - ultimo) / 1000 || 0.016);
      ultimo = now;
      pintar(now / 1000, dt);
    }

    crear();
    if (reducir) { pintar(0, 0); }
    else raf = requestAnimationFrame(bucle);
    window.addEventListener('resize', () => { crear(); if (reducir) pintar(0, 0); });
    document.addEventListener('visibilitychange', () => {
      if (reducir) return;
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else if (!raf) { ultimo = performance.now(); raf = requestAnimationFrame(bucle); }
    });
  }

  /* ---------------- Inicio ---------------- */
  cielo();
  mostrarActual();
  requestAnimationFrame(() => requestAnimationFrame(() => velo.classList.add('abierto')));
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      velo.classList.remove('salida');
      velo.classList.add('abierto');
      progreso = S.loadProgress();
      mostrarActual();
    }
  });
})();
