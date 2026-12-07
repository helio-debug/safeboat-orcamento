/* SAFEBOAT · barco 3D da LP.
   O casco paramétrico e as peças vêm do motor do "SafeBoat Explicado"
   (modelos/safeboat-explicado/motor/src/safeboat/geo.ts, mat.ts, Mundo.tsx),
   portados para three.js puro. Dois estilos, como no vídeo:
   A · planta técnica (linha branca) → B · argila com corte na casa de máquinas.
   Cada opcional que o cliente liga aparece no barco com contorno verde. */
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const COR = { verde: '#ACDD8B', branco: '#F4F7F8', nevoa: '#98A3BE', argila: '#8E9094', linhaFina: '#C9D6E4' };

/* ---------------- casco paramétrico (geo.ts) ---------------- */
const X0 = -6, X1 = 6, WL = 0.85;
const tt = (x) => (x - X0) / (X1 - X0);
const Bh = (x) => { const t = tt(x); const st = t < 0.08 ? 0.95 + 0.05 * (t / 0.08) : 1; const bw = t > 0.55 ? Math.pow(Math.max(0, 1 - Math.pow((t - 0.55) / 0.45, 2.1)), 0.85) : 1; return 1.8 * st * bw; };
const Kh = (x) => { const t = tt(x); return t < 0.42 ? 0 : 1.2 * Math.pow((t - 0.42) / 0.58, 2.2); };
const Dh = (x) => 1.95 + 0.75 * Math.pow(tt(x), 2.4);
const wAt = (x, eta) => Bh(x) * (0.14 + 0.86 * Math.pow(eta, 0.62));
const yAt = (x, eta) => Kh(x) + eta * (Dh(x) - Kh(x));
const P = (x, eta, s) => [x, yAt(x, eta), s * wAt(x, eta)];
const seg = (pl, out) => { for (let i = 0; i < pl.length - 1; i++) out.push(...pl[i], ...pl[i + 1]); };

function linhasCasco() {
  const fino = [], forte = [];
  for (let x = X0; x <= X1 - 0.5; x += 1) {
    const pl = [];
    for (let j = 20; j >= 0; j--) pl.push(P(x, j / 20, -1));
    for (let j = 0; j <= 20; j++) pl.push(P(x, j / 20, 1));
    seg(pl, fino);
  }
  for (const eta of [0.2, 0.42, 0.66]) for (const s of [-1, 1]) { const pl = []; for (let i = 0; i <= 70; i++) pl.push(P(X0 + (i / 70) * (X1 - X0), eta, s)); seg(pl, fino); }
  for (const s of [-1, 1]) { const pl = []; for (let i = 0; i <= 90; i++) pl.push(P(X0 + (i / 90) * (X1 - X0), 1, s)); seg(pl, forte); }
  { const pl = []; for (let i = 0; i <= 90; i++) pl.push(P(X0 + (i / 90) * (X1 - X0), 0, 0)); seg(pl, forte); }
  for (const s of [-1, 1]) { const pl = []; for (let i = 0; i <= 70; i++) { const x = X0 + (i / 70) * (X1 - X0); const k = Kh(x); if (k < WL - 0.02) { const eta = (WL - k) / (Dh(x) - k); pl.push([x, WL, s * wAt(x, eta)]); } } seg(pl, forte); }
  { const pl = []; for (let j = 20; j >= 0; j--) pl.push(P(X0, j / 20, -1)); for (let j = 0; j <= 20; j++) pl.push(P(X0, j / 20, 1)); seg(pl, forte); }
  return { fino, forte };
}
function casca(inset, dy) {
  const NX = 110, NY = 20, pos = [], idx = [];
  const at = (i, j, s) => { const x = X0 + (i / NX) * (X1 - X0) + (i === 0 ? inset * 0.9 : 0); const eta = j / NY; const w = Math.max(0, wAt(x, eta) - inset * (0.4 + 0.6 * eta)); return [x, yAt(x, eta) + dy * (1 - eta), s * w]; };
  for (const s of [1, -1]) { const base = pos.length / 3; for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) pos.push(...at(i, j, s)); for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const a = base + i * (NY + 1) + j, b = a + NY + 1, c = b + 1, d = a + 1; if (s > 0) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); } }
  const off = pos.length / 3; for (let j = 0; j <= NY; j++) pos.push(...at(0, j, 1), ...at(0, j, -1));
  for (let j = 0; j < NY; j++) { const a = off + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function aroGeo() {
  const NX = 110, pos = [], idx = [];
  for (const s of [1, -1]) { const b = pos.length / 3; for (let i = 0; i <= NX; i++) { const x = X0 + (i / NX) * (X1 - X0); pos.push(...P(x, 1, s)); const w = Math.max(0, wAt(x, 1) - 0.09); pos.push(x, yAt(x, 1), s * w); } for (let i = 0; i < NX; i++) { const a = b + i * 2; if (s > 0) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function convesGeo(xa) {
  const NX = 40, pos = [], idx = [];
  for (let i = 0; i <= NX; i++) { const x = xa + (i / NX) * (X1 - xa); const y = Dh(x) - 0.03, w = Bh(x) - 0.04; pos.push(x, y, -w, x, y, w); }
  for (let i = 0; i < NX; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const segGeo = (arr) => { const g = new LineSegmentsGeometry(); g.setPositions(arr); return g; };

/* ---------------- materiais com corte e varredura (mat.ts) ---------------- */
const U = () => ({ uCutX: { value: -999 }, uSweep: { value: -99 }, uSweepMode: { value: 0 } });
const DECL = 'varying vec3 vWP; uniform float uCutX,uSweep,uSweepMode;\n';
const TEST = `
 if (vWP.z > 0.06 && vWP.x < uCutX && vWP.y < 1.84) discard;
 if (uSweepMode > 0.5) { if (uSweepMode < 1.5) { if (vWP.x < uSweep) discard; } else { if (vWP.x > uSweep) discard; } }
`;
function patch(m, u, linha, chave) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    const vIn = linha
      ? '#include <clipping_planes_vertex>\n vWP = (inverse(viewMatrix) * mvPosition).xyz;'
      : '#include <begin_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;';
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace(linha ? '#include <clipping_planes_vertex>' : '#include <begin_vertex>', vIn);
    sh.fragmentShader = DECL + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + TEST);
  };
  m.customProgramCacheKey = () => chave;
  return m;
}
const todasLinhas = [];
function linhaMat(u, cor, w, op = 1, chave = 'sbL') {
  const m = new LineMaterial({ color: new THREE.Color(cor).getHex(), linewidth: w, transparent: true, opacity: op, worldUnits: false, depthWrite: false });
  todasLinhas.push(m);
  return patch(m, u, true, chave);
}
const argilaMat = (u, cor = COR.argila, chave = 'sbM') => patch(new THREE.MeshStandardMaterial({ color: cor, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }), u, false, chave);

/* ---------------- peças ---------------- */
const geoMesh = (q) => q.t === 'box' ? new RoundedBoxGeometry(q.s[0], q.s[1], q.s[2], 3, Math.min(0.07, Math.min(...q.s) * 0.3)) : new THREE.CylinderGeometry(q.s[0], q.s[0], q.s[1], 28);
const arestas = (q) => { const g = q.t === 'box' ? new THREE.BoxGeometry(q.s[0], q.s[1], q.s[2]) : new THREE.CylinderGeometry(q.s[0], q.s[0], q.s[1], 20); const e = new THREE.EdgesGeometry(g, 30); return segGeo(Array.from(e.attributes.position.array)); };
const V = (x, y, z) => [x, y, z];
const CENTRAL = V(-2.2, 1.45, -1.38);

/* motor como lista relativa ao centro (para poder ter 1 ou 2 motores) */
function pecasMotor() {
  const q = [];
  const b = (s, p) => q.push({ t: 'box', s, p });
  const c = (r, h, p, r3) => q.push({ t: 'cil', s: [r, h], p, r: r3 });
  b([2.0, 0.85, 1.0], V(0, 0.85, 0)); b([1.7, 0.28, 0.8], V(0, 1.4, 0)); b([0.7, 0.7, 0.8], V(-1.2, 0.8, 0));
  for (const x of [-0.55, -0.15, 0.25, 0.65]) b([0.28, 0.16, 0.62], V(x, 1.6, 0));
  c(0.2, 0.38, V(0.3, 1.0, 0.62), [Math.PI / 2, 0, 0]); c(0.14, 1.5, V(0.1, 1.62, -0.55), [0, 0, Math.PI / 2]); c(0.15, 0.42, V(-0.6, 0.85, 0.62));
  for (const z of [-0.5, 0.5]) b([2.6, 0.22, 0.2], V(-0.2, 0.4, z));
  return q;
}
function pecasFixas() {
  const q = [];
  const b = (id, s, p) => q.push({ id, t: 'box', s, p });
  const c = (id, r, h, p, r3) => q.push({ id, t: 'cil', s: [r, h], p, r: r3 });
  c('eixo', 0.07, 3.72, V(-3.475, 0.45, 0), [0, 0, -1.3813]); c('selo', 0.19, 0.28, V(-4.85, 0.19, 0), [0, 0, -1.3813]);
  c('hub', 0.12, 0.22, V(-5.4, 0.06, 0), [0, 0, -1.3813]);
  for (const a of [0, 2.094, 4.189]) q.push({ id: 'helice', t: 'box', s: [0.05, 0.8, 0.22], p: V(-5.45, 0.06 + 0.45 * Math.cos(a), 0.45 * Math.sin(a)), r: [a, 0, 0] });
  c('bomba', 0.2, 0.34, V(-3.0, 0.32, -0.35)); c('bomba', 0.12, 0.1, V(-3.0, 0.54, -0.35)); b('bomba', [0.5, 0.05, 0.5], V(-3.0, 0.14, -0.35));
  b('alag', [0.36, 0.2, 0.36], V(-3.0, 0.9, -0.35)); c('alag', 0.02, 0.12, V(-3.07, 0.74, -0.35)); c('alag', 0.02, 0.12, V(-2.93, 0.74, -0.35));
  b('bat', [0.8, 0.5, 0.4], V(-4.3, 0.97, -0.85)); b('bat', [0.9, 0.07, 0.55], V(-4.3, 0.7, -0.85)); c('bat', 0.05, 0.1, V(-4.55, 1.27, -0.85)); c('bat', 0.05, 0.1, V(-4.05, 1.27, -0.85));
  b('central', [0.9, 0.95, 0.3], CENTRAL);
  c('fumaca', 0.16, 0.08, V(-0.9, 1.86, 0.45));
  b('cab', [2.6, 0.95, 2.2], V(3.0, 2.8, 0)); b('cab', [2.0, 0.08, 1.9], V(2.9, 3.3, 0));
  b('cab', [0.9, 0.3, 2.28], V(2.55, 2.9, 0)); b('cab', [0.7, 0.3, 2.28], V(3.6, 2.9, 0));
  return q;
}

/* ---------------- montagem ---------------- */
export function criarBarco(canvas, rotulosEl) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enableZoom = false; controls.enablePan = false;
  controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.45;
  controls.autoRotateSpeed = 0.55;

  scene.add(new THREE.HemisphereLight('#DDE6F0', '#2B2F36', 1.25));
  const sol = new THREE.DirectionalLight('#ffffff', 2.0); sol.position.set(-9, 16, 12); scene.add(sol);
  const contra = new THREE.DirectionalLight('#B9C8E0', 0.55); contra.position.set(10, 6, -8); scene.add(contra);

  const barco = new THREE.Group(); scene.add(barco);
  const uL = U(), uC = U(), uFoco = U();
  uC.uSweepMode.value = 1; uC.uSweep.value = 99;   // argila escondida até o cliente escolher o motor
  uL.uSweepMode.value = 2; uL.uSweep.value = -99;  // planta começa apagada e se desenha

  /* A · planta */
  const LC = linhasCasco();
  const linFina = new LineSegments2(segGeo(LC.fino), linhaMat(uL, COR.linhaFina, 1.1, 0.5));
  const linForte = new LineSegments2(segGeo(LC.forte), linhaMat(uL, COR.branco, 2.0));
  barco.add(linFina, linForte);
  const matEq = linhaMat(uL, COR.branco, 1.4, 0.9);

  /* B · argila */
  const mArg = argilaMat(uC);
  const mInt = argilaMat(uC, '#9C9EA2');
  const argila = new THREE.Group();
  argila.add(new THREE.Mesh(casca(0, 0), mArg), new THREE.Mesh(casca(0.09, 0.07), mInt), new THREE.Mesh(aroGeo(), mArg), new THREE.Mesh(convesGeo(1.3), mArg));
  barco.add(argila);

  const addPeca = (q, grupoArg, grupoLin, matArg = mArg) => {
    const m = new THREE.Mesh(geoMesh(q), matArg); m.position.set(...q.p); if (q.r) m.rotation.set(...q.r); grupoArg.add(m);
    const l = new LineSegments2(arestas(q), matEq); l.position.copy(m.position); l.rotation.copy(m.rotation); grupoLin.add(l);
    return { m, l };
  };
  const fixArg = new THREE.Group(), fixLin = new THREE.Group();
  argila.add(fixArg); barco.add(fixLin);
  const porId = {};
  for (const q of pecasFixas()) { const r = addPeca(q, fixArg, fixLin); (porId[q.id] ||= []).push(r); }

  /* motores: 1 ou 2 */
  const motores = [];
  const mkMotor = () => {
    const ga = new THREE.Group(), gl = new THREE.Group();
    for (const q of pecasMotor()) addPeca(q, ga, gl);
    argila.add(ga); barco.add(gl);
    return { ga, gl };
  };
  motores.push(mkMotor(), mkMotor());

  /* contorno verde = peça em foco (estilo B) */
  const matVerde = linhaMat(uFoco, COR.verde, 2.4, 1, 'sbV');
  const verdeSolido = new THREE.MeshBasicMaterial({ color: COR.verde });

  /* ---------- opcionais (aparecem conforme o cliente escolhe) ---------- */
  const opc = new THREE.Group(); barco.add(opc);
  const mkSensor = (q, cor) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(geoMesh(q), argilaMat(uFoco, cor || '#33383E', 'sbS'));
    if (q.r) m.rotation.set(...q.r);
    const l = new LineSegments2(arestas(q), matVerde); l.rotation.copy(m.rotation);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), verdeSolido);
    led.position.set(0, (q.t === 'box' ? q.s[1] : q.s[1]) / 2 + 0.04, 0);
    g.add(m, l, led); g.position.set(...q.p); g.scale.setScalar(0.001); g.userData.alvo = 0; g.userData.led = led;
    opc.add(g); return g;
  };
  const sens = {
    sbat: mkSensor({ t: 'box', s: [0.34, 0.18, 0.22], p: V(-4.3, 1.34, -0.85) }),
    rede: mkSensor({ t: 'box', s: [0.32, 0.2, 0.12], p: V(-2.2, 0.82, -1.36) }),
    vib: [0, 1].map(() => mkSensor({ t: 'cil', s: [0.1, 0.07], p: V(0, 0, 0), r: [Math.PI / 2, 0, 0] }, '#1E2226')),
    term: Array.from({ length: 6 }, () => mkSensor({ t: 'box', s: [0.18, 0.12, 0.18], p: V(0, 1.8, 0) }, '#D9DCDF')),
    cam: Array.from({ length: 4 }, () => mkSensor({ t: 'cil', s: [0.1, 0.1], p: V(0, 0, 0) }, '#E9ECEF')),
  };
  /* cone de visão da térmica */
  const coneGeo = new THREE.ConeGeometry(0.55, 1.1, 24, 1, true); coneGeo.translate(0, -0.55, 0);
  const coneMat = new THREE.MeshBasicMaterial({ color: COR.verde, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false });
  sens.term.forEach((g) => { const c = new THREE.Mesh(coneGeo, coneMat); c.position.y = -0.06; g.add(c); });

  /* fluxo de dados até a central: pontos que correm por curvas */
  const fluxos = [];
  const pontoGeo = new THREE.SphereGeometry(0.028, 10, 8);
  const mkFluxo = () => {
    const pts = Array.from({ length: 3 }, () => { const s = new THREE.Mesh(pontoGeo, verdeSolido); s.visible = false; opc.add(s); return s; });
    const f = { curva: null, pts, on: false, k: Math.random() }; fluxos.push(f); return f;
  };
  const curva = (a, b, alto = 0.5) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const M = A.clone().lerp(B, 0.5); M.y = Math.max(A.y, B.y) + alto;
    return new THREE.QuadraticBezierCurve3(A, M, B);
  };
  const fxMotor = [mkFluxo(), mkFluxo()];
  const fxBomba = mkFluxo(), fxBat = mkFluxo(), fxFum = mkFluxo();
  fxBomba.curva = curva([-3.0, 0.6, -0.35], [CENTRAL[0], CENTRAL[1] - 0.3, CENTRAL[2] + 0.18], 0.3);
  fxFum.curva = curva([-0.9, 1.84, 0.45], [CENTRAL[0], CENTRAL[1] + 0.3, CENTRAL[2] + 0.18], 0.05);
  fxBat.curva = curva([-4.3, 1.4, -0.85], [CENTRAL[0] - 0.3, CENTRAL[1], CENTRAL[2] + 0.18], 0.3);
  const fxVib = [mkFluxo(), mkFluxo()], fxTerm = mkFluxo();

  /* água: linhas finas em volta do casco */
  {
    const a = [];
    for (let i = -7; i <= 7; i++) { const z = i * 0.55; const half = 11 - Math.abs(i) * 0.6; a.push(-half, WL - 0.01, z, half, WL - 0.01, z); }
    const agua = new LineSegments2(segGeo(a), linhaMat(U(), COR.nevoa, 1, 0.22, 'sbA'));
    scene.add(agua);
  }

  /* ---------- estado ---------- */
  const st = { modo: 'planta', rede: null, motores: 1, bateria: false, vibs: 0, terms: 0, cams: 0, foco: 'tudo' };
  let sweep = X1 + 1, sweepAlvo = X1 + 1;

  function layoutMotores() {
    const dois = st.motores === 2;
    motores.forEach((mo, i) => {
      const vis = i === 0 || dois;
      const z = dois ? (i === 0 ? 0.62 : -0.62) : 0;
      const s = dois ? 0.72 : 1;
      for (const g of [mo.ga, mo.gl]) { g.visible = vis; g.position.set(-0.1, dois ? 0.12 : 0, z); g.scale.set(s, s, dois ? 0.66 : 1); }
    });
    /* VIB na lateral da reversora de cada motor */
    sens.vib.forEach((g, i) => {
      const z = dois ? (i === 0 ? 0.62 : -0.62) : 0;
      g.position.set(-0.1 - 1.2 * (dois ? 0.72 : 1), 0.86 * (dois ? 0.72 : 1) + (dois ? 0.12 : 0), z + (dois ? 0.3 : 0.44) * (i === 0 ? 1 : -1));
    });
    fxMotor.forEach((f, i) => {
      const z = dois ? (i === 0 ? 0.62 : -0.62) : 0;
      f.curva = curva([0.2, 1.75, z], [CENTRAL[0] + 0.3, CENTRAL[1] + 0.25, CENTRAL[2] + 0.18], 0.25);
    });
    fxVib.forEach((f, i) => { f.curva = curva(sens.vib[i].position.toArray(), [CENTRAL[0] + 0.2, CENTRAL[1] - 0.2, CENTRAL[2] + 0.18], 0.4); });
  }
  function layoutCameras() {
    /* térmicas no teto da casa de máquinas, distribuídas ao longo dos motores */
    const n = st.terms;
    sens.term.forEach((g, i) => {
      const xs = n <= 1 ? [-0.3] : Array.from({ length: n }, (_, k) => -1.5 + (2.4 * k) / (n - 1));
      const z = st.motores === 2 ? (i % 2 ? -0.55 : 0.55) * (n > 1 ? 1 : 0) : 0;
      g.position.set(xs[i] ?? -0.3, 1.82, z);
      g.userData.alvo = i < n ? 1 : 0;
    });
    fxTerm.curva = curva([-0.3, 1.82, 0], [CENTRAL[0] + 0.3, CENTRAL[1] + 0.3, CENTRAL[2] + 0.18], 0.05);
    /* câmeras de vigilância: cockpit, cabine, proa, casa de máquinas */
    const lugares = [V(-4.2, 2.25, 0.9), V(2.9, 3.38, 0.6), V(4.6, 2.75, 0), V(-2.4, 1.86, 0.9)];
    sens.cam.forEach((g, i) => { g.position.set(...lugares[i]); g.userData.alvo = i < st.cams ? 1 : 0; });
  }

  function atualizar() {
    const argilaOn = st.modo !== 'planta';
    sweepAlvo = argilaOn ? X0 - 1.5 : X1 + 1.5;
    uC.uCutX.value = argilaOn ? 1.2 : -999;
    sens.sbat.userData.alvo = st.bateria ? 1 : 0;
    sens.rede.userData.alvo = st.rede === 'nmea' || st.rede === 'can' ? 1 : 0;
    sens.vib[0].userData.alvo = st.vibs >= 1 ? 1 : 0;
    sens.vib[1].userData.alvo = st.vibs >= 2 && st.motores === 2 ? 1 : 0;
    layoutCameras();
    fxMotor.forEach((f, i) => { f.on = argilaOn && (st.rede === 'nmea' || st.rede === 'can') && (i === 0 || st.motores === 2); });
    fxBomba.on = argilaOn; fxFum.on = argilaOn;
    fxBat.on = argilaOn && st.bateria;
    fxVib.forEach((f, i) => { f.on = argilaOn && sens.vib[i].userData.alvo > 0; });
    fxTerm.on = argilaOn && st.terms > 0;
    marcarRotulos();
  }

  /* ---------- rótulos HTML projetados ---------- */
  const rotulos = [];
  const rotulo = (txt, alvoFn, quando) => {
    const el = document.createElement('div'); el.className = 'rot'; el.innerHTML = '<i></i><span>' + txt + '</span>';
    rotulosEl.appendChild(el); const r = { el, alvoFn, quando }; rotulos.push(r); return r;
  };
  rotulo('CENTRAL', () => new THREE.Vector3(CENTRAL[0], CENTRAL[1] + 0.55, CENTRAL[2]), () => st.modo !== 'planta');
  rotulo('BOMBA DE PORÃO', () => new THREE.Vector3(-3.0, 0.62, -0.35), () => st.modo !== 'planta' && st.foco === 'popa');
  rotulo('ALAGAMENTO', () => new THREE.Vector3(-3.0, 1.08, -0.35), () => st.modo !== 'planta' && st.foco === 'popa');
  rotulo('FUMAÇA', () => new THREE.Vector3(-0.9, 1.98, 0.45), () => st.modo !== 'planta' && st.foco !== 'cabine');
  rotulo('BATERIA', () => new THREE.Vector3(-4.3, 1.55, -0.85), () => st.modo !== 'planta' && st.bateria);
  rotulo('LEITOR DE REDE', () => new THREE.Vector3(-2.2, 1.0, -1.3), () => st.modo !== 'planta' && (st.rede === 'nmea' || st.rede === 'can'));
  rotulo('VIB · REVERSORA', () => sens.vib[0].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.2, 0)), () => st.modo !== 'planta' && st.vibs > 0);
  rotulo('TÉRMICA', () => sens.term[0].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.2, 0)), () => st.modo !== 'planta' && st.terms > 0);
  rotulo('CÂMERA', () => sens.cam[0].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.2, 0)), () => st.modo !== 'planta' && st.cams > 0);
  rotulo('MOTOR', () => new THREE.Vector3(0.6, 2.0, st.motores === 2 ? 0.62 : 0), () => st.modo !== 'planta' && st.foco === 'motor');
  /* no celular, só os rótulos do que o cliente escolheu: o resto vira ruído */
  const ESSENCIAIS = ['BATERIA', 'VIB · REVERSORA', 'TÉRMICA', 'CÂMERA', 'CENTRAL'];
  function marcarRotulos() { rotulos.forEach((r) => r.el.classList.toggle('on', !!r.quando() && (!compacto || ESSENCIAIS.includes(r.el.textContent)))); }
  const vTmp = new THREE.Vector3();
  function posRotulos(w, h) {
    for (const r of rotulos) {
      if (!r.el.classList.contains('on')) continue;
      vTmp.copy(r.alvoFn()).project(camera);
      const vis = vTmp.z < 1 && Math.abs(vTmp.x) < 1.05 && Math.abs(vTmp.y) < 1.05;
      r.el.style.opacity = vis ? '' : '0';
      r.el.style.transform = `translate(${(vTmp.x * 0.5 + 0.5) * w}px, ${(-vTmp.y * 0.5 + 0.5) * h}px)`;
    }
  }

  /* ---------- câmera: enquadramentos ---------- */
  const QUADROS = {
    tudo: { alvo: V(0.2, 1.5, 0), r: 21, th: 0.62, ph: 1.08 },
    motor: { alvo: V(-1.2, 1.0, 0), r: 10.5, th: 0.28, ph: 1.16 },
    popa: { alvo: V(-3.0, 1.0, -0.4), r: 8.6, th: 0.05, ph: 1.12 },
    cabine: { alvo: V(0.4, 2.0, 0), r: 15, th: 0.95, ph: 0.95 },
    proposta: { alvo: V(0.0, 1.4, 0), r: 19, th: 0.75, ph: 1.12 },
  };
  let anim = null;
  function focar(nome, dur = 1.2) {
    st.foco = nome; marcarRotulos();
    const q = QUADROS[nome] || QUADROS.tudo;
    const k = compacto ? (w / h < 1.2 ? 1.75 : 1.35) : 1;
    const alvo = new THREE.Vector3(...q.alvo); if (compacto) alvo.y += 0.9;   // topo e HUD cobrem o alto do palco no celular
    const fim = alvo.clone().add(new THREE.Vector3().setFromSphericalCoords(q.r * k, q.ph, q.th));
    anim = { t0: performance.now(), dur: dur * 1000, cIni: camera.position.clone(), tIni: controls.target.clone(), cFim: fim, tFim: alvo };
  }
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  /* ---------- loop ---------- */
  let compacto = false, w = 1, h = 1, rodando = true, ultimo = performance.now();
  function tamanho() {
    const r = canvas.getBoundingClientRect(); w = Math.max(1, r.width); h = Math.max(1, r.height);
    compacto = w < 700;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compacto ? 2 : 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    todasLinhas.forEach((m) => m.resolution.set(w, h));
    if (typeof marcarRotulos === 'function') marcarRotulos();
  }
  new ResizeObserver(tamanho).observe(canvas);
  tamanho();
  const ini = QUADROS.tudo;
  controls.target.set(...ini.alvo);
  camera.position.copy(new THREE.Vector3(...ini.alvo).add(new THREE.Vector3().setFromSphericalCoords(ini.r * 1.35, ini.ph - 0.25, ini.th - 0.9)));
  focar('tudo', 2.6);
  new IntersectionObserver(([e]) => { rodando = e.isIntersecting; if (rodando) { ultimo = performance.now(); requestAnimationFrame(loop); } }).observe(canvas);

  /* desenho inicial da planta: as linhas varrem da popa à proa */
  let desenho = 0;
  function loop(agora) {
    if (!rodando) return;
    const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
    desenho = Math.min(1, desenho + dt / 2.2);
    if (desenho < 1) { uL.uSweepMode.value = 2; uL.uSweep.value = X0 - 1 + (X1 - X0 + 2) * ease(desenho); }
    else {
      /* troca A → B com a mesma frente de varredura, como no vídeo */
      sweep += (sweepAlvo - sweep) * Math.min(1, dt * 2.4);
      uC.uSweepMode.value = 1; uC.uSweep.value = sweep;
      uL.uSweepMode.value = 2; uL.uSweep.value = sweep;
    }
    if (anim) {
      const k = Math.min(1, (agora - anim.t0) / anim.dur), e = ease(k);
      camera.position.lerpVectors(anim.cIni, anim.cFim, e); controls.target.lerpVectors(anim.tIni, anim.tFim, e);
      if (k >= 1) anim = null;
    }
    controls.autoRotate = !anim && (st.foco === 'tudo' || st.foco === 'proposta');
    controls.update();
    /* sensores entram com mola */
    for (const g of opc.children) {
      if (g.userData.alvo === undefined) continue;
      const s = g.scale.x, alvo = g.userData.alvo ? 1 : 0.001;
      const ns = s + (alvo - s) * Math.min(1, dt * 7);
      g.scale.setScalar(ns); g.visible = ns > 0.01;
      if (g.userData.led) g.userData.led.scale.setScalar(0.8 + 0.4 * Math.abs(Math.sin(agora / 380)));
    }
    coneMat.opacity = st.terms > 0 && st.modo !== 'planta' ? 0.06 + 0.03 * Math.sin(agora / 500) : 0;
    for (const f of fluxos) {
      f.pts.forEach((p, i) => {
        p.visible = f.on && !!f.curva;
        if (!p.visible) return;
        const u = (agora / 1600 + f.k + i / f.pts.length) % 1;
        f.curva.getPoint(u, p.position);
        p.scale.setScalar(0.4 + 0.8 * Math.sin(u * Math.PI));
      });
    }
    renderer.render(scene, camera);
    posRotulos(w, h);
    requestAnimationFrame(loop);
  }
  layoutMotores(); atualizar();
  requestAnimationFrame(loop);

  return {
    set(p) { Object.assign(st, p); if ('motores' in p) layoutMotores(); atualizar(); },
    focar,
    get estado() { return { ...st }; },
  };
}
