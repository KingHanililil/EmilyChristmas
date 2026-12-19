/* ==========================================================================
   ECLIPSE · sello.js
   Núcleo compartido por el juego y las recompensas:
   - SHA-256 en JavaScript puro (funciona también al abrir los archivos con file://,
     donde crypto.subtle no siempre está disponible).
   - Guardado del progreso en localStorage (con respaldo en memoria).
   - Verificación criptográfica: las respuestas no están en texto plano, los códigos
     se derivan de la respuesta correcta y las recompensas solo se abren con la llave
     que se obtiene al validar los cinco códigos en orden.
   ========================================================================== */
(function (global) {
  'use strict';

  /* ---------------- SHA-256 ---------------- */
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function utf8(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    const s = unescape(encodeURIComponent(str));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  function sha256Bytes(str) {
    const msg = utf8(str);
    const bitLen = msg.length * 8;
    const total = ((msg.length + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(total);
    buf.set(msg);
    buf[msg.length] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(total - 4, bitLen >>> 0);
    dv.setUint32(total - 8, Math.floor(bitLen / 0x100000000));

    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
                               0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const W = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    const out = new Uint8Array(32);
    const ov = new DataView(out.buffer);
    for (let i = 0; i < 8; i++) ov.setUint32(i * 4, H[i]);
    return out;
  }

  function sha256(str) {
    const b = sha256Bytes(str);
    let s = '';
    for (let i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16);
    return s;
  }

  /* ---------------- Constantes de verificación ---------------- */
  const ANS = {
    1: '1088e6d0a1a0e7dd2fc0abee81cf7b111d0755e23a7d480848f791547a5e83dd',
    2: 'fa72018d3823bec3253cffdde38356540593fc9231d3fdb3b9dc9d61e12af614',
    3: '263c0246a12e13c7ac112d1542e7ffa956e5264a5906b1e311aadc459fb77e7c',
    4: 'ab60995196b3996daf6fd91d201a8bd8205acc205cf7312332123662e6859c24',
    5: '1ab3fe0c16c2c53bd49795b61f22a011d0cf70efc01bade74668df1f9583d834'
  };
  const CHK = {
    1: 'f371e0c757cee12440ce436f9e09439975ade8dc536f7ab11e90e6ac528d65c1',
    2: '747cbf77f41dd7a02600e223d7efa0718df6fc81ee417d697a09cd4ed1f50f9b',
    3: 'f3ee15fee6f10db5b400a46502a7211580cbc93a83f5526a0a3fe8d9ddf3ee23',
    4: '7765a6c9af128c5acf1bc83ab207ea71903cbdaf7104a0ffbf84ded6b9e36e70',
    5: 'c3c4fe106ff679e9659ebf08e9a01690e5ca2fb0cf2edff4752f835a4b011a93'
  };
  const GATE = '066eba78b5d928985d1cd8189d412c938137f67f098634867052872b1e7ed77c';
  const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

  function checkAnswer(level, normalized) {
    return sha256('ECLIPSE|ans|' + level + '|' + normalized) === ANS[level];
  }

  function deriveCode(level, normalized) {
    const b = sha256Bytes('ECLIPSE|code|' + level + '|' + normalized);
    let c = '';
    for (let i = 0; i < 6; i++) c += CODE_ALPHABET[b[i] % CODE_ALPHABET.length];
    return c;
  }

  function normalizeCode(raw) {
    return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  function checkCode(level, raw) {
    return sha256('ECLIPSE|chk|' + level + '|' + normalizeCode(raw)) === CHK[level];
  }

  function keyFromCodes(codes) {
    return sha256('ECLIPSE|key|' + codes.map(normalizeCode).join('|')).slice(0, 32);
  }

  function isValidKey(key) {
    return typeof key === 'string' && key.length === 32 && sha256('ECLIPSE|gate|' + key) === GATE;
  }

  /* ---------------- Guardado ---------------- */
  const STORE_KEY = 'eclipse.progreso.v1';
  let memoryStore = null;

  function readRaw() {
    try {
      const v = global.localStorage.getItem(STORE_KEY);
      if (v) return JSON.parse(v);
    } catch (e) { /* almacenamiento no disponible */ }
    return memoryStore ? JSON.parse(JSON.stringify(memoryStore)) : {};
  }

  function writeRaw(data) {
    memoryStore = data;
    try { global.localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (e) { /* sin persistencia */ }
  }

  /**
   * Devuelve el progreso verificado. Un nivel solo cuenta como resuelto si su respuesta
   * guardada supera la verificación y todos los niveles anteriores también lo hacen.
   * Editar localStorage a mano no sirve para saltarse niveles.
   */
  function loadProgress() {
    const raw = readRaw();
    const answers = raw.answers || {};
    const solved = {};
    let count = 0;
    for (let i = 1; i <= 5; i++) {
      const a = answers[i];
      if (typeof a === 'string' && checkAnswer(i, a)) {
        solved[i] = { answer: a, code: deriveCode(i, a) };
        count = i;
      } else {
        break;
      }
    }
    const key = isValidKey(raw.key) ? raw.key : null;
    return {
      solved,
      solvedCount: count,
      key,
      firstRewardSeen: !!(key && raw.firstRewardSeen),
      finalUnlocked: !!(key && raw.finalUnlocked),
      universoUnlocked: !!(key && raw.universoUnlocked)
    };
  }

  function saveAnswer(level, normalized) {
    if (!checkAnswer(level, normalized)) return false;
    const raw = readRaw();
    raw.answers = raw.answers || {};
    raw.answers[level] = normalized;
    writeRaw(raw);
    return true;
  }

  function saveKey(key) {
    if (!isValidKey(key)) return false;
    const raw = readRaw();
    raw.key = key;
    writeRaw(raw);
    return true;
  }

  function setFlag(name) {
    const raw = readRaw();
    if (!isValidKey(raw.key)) return false;
    raw[name] = true;
    writeRaw(raw);
    return true;
  }

  /** Llave recibida por URL (#k=...) o guardada. Sirve aunque localStorage no exista. */
  function currentKey() {
    const m = /[#&]k=([0-9a-f]{32})/.exec(global.location.hash || '');
    if (m && isValidKey(m[1])) {
      saveKey(m[1]);
      return m[1];
    }
    return loadProgress().key;
  }

  global.EclipseSello = {
    sha256,
    checkAnswer,
    deriveCode,
    normalizeCode,
    checkCode,
    keyFromCodes,
    isValidKey,
    loadProgress,
    saveAnswer,
    saveKey,
    setFlag,
    currentKey
  };
})(window);
