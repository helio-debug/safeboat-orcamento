/* SAFEBOAT · equipamentos em 3D, modelados a partir das fotos reais (img/site/hw-*.png e
   render oficial da câmera térmica). A logo vem SEMPRE do vetor oficial (img/safeboat-*.svg).
   Convenção: cada peça tem ~1 unidade no maior lado e a frente olha para +z. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ---------- junta várias geometrias por material: menos chamadas de desenho no celular ---------- */
export function juntar(lista) {
  const gs = lista.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new THREE.BufferGeometry();
  for (const [nome, n] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const tot = gs.reduce((s, g) => s + g.attributes.position.count, 0);
    const arr = new Float32Array(tot * n); let o = 0;
    for (const g of gs) { const a = g.attributes[nome]; if (a) arr.set(a.array.subarray(0, a.count * n), o); o += g.attributes.position.count * n; }
    out.setAttribute(nome, new THREE.BufferAttribute(arr, n));
  }
  return out;
}
export class Oficina {
  constructor() { this.m = new Map(); }
  por(geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
    const M = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(M);
    if (!this.m.has(mat)) this.m.set(mat, []);
    this.m.get(mat).push(g); return this;
  }
  caixa(s, p, mat, raio = 0.04, r) { return this.por(new RoundedBoxGeometry(...s, 3, Math.min(raio, Math.min(...s) * 0.49)), mat, p, r); }
  cil(r1, r2, h, p, mat, r, n = 28) { return this.por(new THREE.CylinderGeometry(r1, r2, h, n), mat, p, r); }
  tubo(pts, raio, mat, n = 40) { return this.por(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), false, 'centripetal'), n, raio, 10), mat); }
  grupo() { const g = new THREE.Group(); for (const [mat, l] of this.m) g.add(new THREE.Mesh(juntar(l), mat)); return g; }
}
const X90 = [Math.PI / 2, 0, 0], Z90 = [0, 0, Math.PI / 2];

/* ---------- adesivos: logo oficial + textos, desenhados em canvas ---------- */
const carregar = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const EMBLEMA = carregar('img/safeboat-emblema-branco.svg');
const LOGO = carregar('img/safeboat-logo-branco.svg');   // 761 × 127: emblema + palavra
function adesivo(w, h, pintar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  Promise.all([EMBLEMA, LOGO, document.fonts ? document.fonts.load('700 40px SB') : 0]).then(([e, l]) => { pintar(c.getContext('2d'), e, l); t.needsUpdate = true; });
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
}
const texto = (g, t, x, y, px) => { g.fillStyle = '#EDEFF0'; g.font = `700 ${px}px SB, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };
const seta = (g, x, y, s, baixo) => { g.save(); g.translate(x, y); if (baixo) g.rotate(Math.PI); g.fillStyle = '#EDEFF0'; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.8, 0); g.lineTo(s * 0.25, 0); g.lineTo(s * 0.25, s); g.lineTo(-s * 0.25, s); g.lineTo(-s * 0.25, 0); g.lineTo(-s * 0.8, 0); g.fill(); g.restore(); };

/* placa de cantos redondos com chanfro, frente em +z, centrada */
function placa(w, h, d, r, b = 0.025) {
  const s = new THREE.Shape(), x = -w / 2 + b, y = -h / 2 + b, W = w - 2 * b, H = h - 2 * b, R = Math.max(0.005, r - b);
  s.moveTo(x + R, y); s.lineTo(x + W - R, y); s.quadraticCurveTo(x + W, y, x + W, y + R); s.lineTo(x + W, y + H - R); s.quadraticCurveTo(x + W, y + H, x + W - R, y + H); s.lineTo(x + R, y + H); s.quadraticCurveTo(x, y + H, x, y + H - R); s.lineTo(x, y + R); s.quadraticCurveTo(x, y, x + R, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -d / 2 + b); return g;
}

export function criarEquipamentos() {
  const std = (color, roughness, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const M = {
    abs: std('#24272B', 0.52), abs2: std('#191B1E', 0.6), fosco: std('#0C0D0F', 0.85),
    aco: std('#C9CDD2', 0.3, 0.9), cobre: std('#C4764A', 0.36, 0.85),
    branco: std('#EEF0F1', 0.42), borracha: std('#121315', 0.7), azul: std('#1768E0', 0.45), vermelho: std('#C4281F', 0.5),
    vidro: new THREE.MeshPhysicalMaterial({ color: '#05070C', roughness: 0.06, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04 }),
    led: new THREE.MeshBasicMaterial({ color: '#B9F08F' }),
    domo: new THREE.MeshPhysicalMaterial({ color: '#E0261C', roughness: 0.15, transparent: true, opacity: 0.88, emissive: '#B3150D', emissiveIntensity: 0.5, clearcoat: 1 }),
  };
  const dec = (g, w, h, mat, p, r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(...p); if (r) m.rotation.set(...r); m.renderOrder = 2; g.add(m); };
  const mEmblema = adesivo(512, 512, (g, e) => { if (e) g.drawImage(e, 16, 16, 480, 480); });

  const fab = {
    central() {
      const o = new Oficina();
      o.por(placa(0.94, 0.94, 0.26, 0.08), M.abs, [0, 0, 0]).por(placa(0.96, 0.96, 0.07, 0.085, 0.02), M.abs2, [0, 0, 0.12]);
      for (const x of [-0.41, 0.41]) for (const y of [-0.41, 0.41]) o.cil(0.026, 0.026, 0.014, [x, y, 0.158], M.aco, X90, 18);
      o.cil(0.055, 0.055, 0.07, [-0.28, -0.5, 0], M.borracha).cil(0.04, 0.045, 0.07, [-0.28, -0.56, 0], M.borracha);
      o.cil(0.1, 0.1, 0.03, [0, -0.485, 0], M.borracha).cil(0.092, 0.084, 0.07, [0, -0.53, 0], M.azul, undefined, 18);
      o.cil(0.058, 0.058, 0.13, [0.27, -0.53, 0], M.borracha); for (let i = 0; i < 4; i++) o.cil(0.064, 0.064, 0.01, [0.27, -0.5 - i * 0.025, 0], M.abs2);
      o.por(new THREE.SphereGeometry(0.028, 14, 10), M.led, [-0.28, 0.28, 0.157]);
      const g = o.grupo();
      dec(g, 0.62, 0.62, adesivo(640, 640, (c, e, l) => { if (e) c.drawImage(e, 215, 120, 210, 210); if (l) c.drawImage(l, 150, 0, 611, 127, 60, 365, 520, 108); }), [0, -0.02, 0.1575]);
      return g;
    },
    fumaca() {
      const o = new Oficina();
      const perfil = [[0, 0], [0.5, 0], [0.5, 0.05], [0.47, 0.1], [0.4, 0.13], [0.345, 0.135], [0.345, 0.07], [0.29, 0.07], [0.29, 0.15], [0.27, 0.17], [0, 0.17]].map(([x, y]) => new THREE.Vector2(x, y));
      o.por(new THREE.LatheGeometry(perfil, 56), M.abs, [0, 0, 0], X90);
      o.por(new THREE.TorusGeometry(0.317, 0.03, 8, 56), M.fosco, [0, 0, 0.075]);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; o.caixa([0.07, 0.05, 0.05], [Math.cos(a) * 0.317, Math.sin(a) * 0.317, 0.12], M.abs, 0.012, [0, 0, a]); }
      for (const y of [-0.385, 0.385]) o.cil(0.022, 0.022, 0.012, [0, y, 0.134], M.aco, X90, 16);
      const g = o.grupo(); dec(g, 0.23, 0.23, mEmblema, [0, 0, 0.1735]); return g;
    },
    nmea() {
      const o = new Oficina();
      o.por(placa(0.68, 0.84, 0.2, 0.12, 0.035), M.abs, [0, 0.06, 0]).cil(0.07, 0.07, 0.12, [0, -0.41, 0], M.borracha).cil(0.058, 0.058, 0.06, [0, -0.48, 0], M.aco);
      const g = o.grupo(); dec(g, 0.6, 0.74, adesivo(512, 632, (c, e) => { if (e) c.drawImage(e, 126, 60, 260, 260); texto(c, 'NMEA', 256, 410, 104); seta(c, 256, 520, 40, true); }), [0, 0.06, 0.1015]); return g;
    },
    conversor() {
      const o = new Oficina();
      o.por(placa(0.54, 0.88, 0.2, 0.08, 0.03), M.abs);
      for (const s of [-1, 1]) { o.cil(0.07, 0.07, 0.1, [0, s * 0.48, 0], M.borracha); for (const x of [-0.21, 0.21]) o.cil(0.022, 0.022, 0.012, [x, s * 0.375, 0.101], M.aco, X90, 16); }
      const g = o.grupo(); dec(g, 0.5, 0.82, adesivo(400, 656, (c, e) => { seta(c, 200, 62, 28, false); texto(c, 'NMEA', 200, 136, 62); if (e) c.drawImage(e, 100, 222, 200, 200); texto(c, 'J1939', 200, 506, 62); seta(c, 200, 584, 28, true); }), [0, 0, 0.1015]); return g;
    },
    bateria() {
      const o = new Oficina(), s = new THREE.Shape();
      s.moveTo(-0.46, -0.28); s.lineTo(0.42, -0.28); s.lineTo(0.42, 0.22); s.lineTo(0.12, 0.22); s.quadraticCurveTo(0.04, 0.22, 0.04, 0.3); s.lineTo(0.04, 0.36); s.quadraticCurveTo(0.04, 0.42, -0.02, 0.42); s.lineTo(-0.4, 0.42); s.quadraticCurveTo(-0.5, 0.42, -0.5, 0.32); s.lineTo(-0.5, -0.2); s.quadraticCurveTo(-0.5, -0.28, -0.46, -0.28);
      const corpo = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 3 }); corpo.translate(0, 0, -0.04);
      o.por(corpo, M.abs).caixa([0.22, 0.98, 0.07], [0.28, -0.02, -0.05], M.cobre, 0.03);
      for (const y of [-0.4, 0.36]) { o.cil(0.095, 0.095, 0.02, [0.28, y, -0.005], M.aco, X90, 28).cil(0.082, 0.082, 0.07, [0.28, y, 0.035], M.aco, X90, 6); }
      for (const y of [-0.19, 0.14]) o.cil(0.026, 0.026, 0.1, [0.28, y, 0.16], M.aco, X90, 14);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) o.caixa([0.045, 0.02, 0.01], [0.16 + i * 0.065, -0.11 + j * 0.042, 0.131], M.fosco, 0.004);
      o.cil(0.06, 0.06, 0.1, [-0.22, 0.48, 0.03], M.borracha);
      const g = o.grupo(); dec(g, 0.24, 0.24, mEmblema, [-0.25, 0.06, 0.133]); return g;
    },
    vib() {   // de pé, base em y = 0
      const o = new Oficina();
      o.cil(0.285, 0.3, 0.07, [0, 0.035, 0], M.abs2, undefined, 48).cil(0.27, 0.285, 0.05, [0, 0.095, 0], M.abs, undefined, 48);
      const p = placa(0.46, 0.46, 0.86, 0.1, 0.02); o.por(p, M.abs, [0, 0.55, 0], [-Math.PI / 2, 0, 0]);
      const g = o.grupo(); dec(g, 0.36, 0.36, mEmblema, [0, 0.9815, 0], [-Math.PI / 2, 0, 0]); return g;
    },
    termica() {   // presa ao teto em y = 0, cabeça para baixo e para +z (mesma geometria do render oficial)
      const k = 1 / 9, o = new Oficina(), h = new Oficina(), R = 3.1, T = 1.25, f = 0.28;
      const p = [new THREE.Vector2(0, -T)]; for (let i = 12; i >= 0; i--) { const a = (i / 12) * Math.PI / 2; p.push(new THREE.Vector2(R - f + Math.cos(a) * f, -(T - f) - Math.sin(a) * f)); } p.push(new THREE.Vector2(R, 0), new THREE.Vector2(0, 0));
      o.por(new THREE.LatheGeometry(p, 56), M.abs).cil(0.95, 1.15, 0.75, [0, -T - 0.37, 0], M.abs);
      for (const sx of [1, -1]) o.cil(0.42, 0.42, 0.03, [sx * 2, -T, 0.2 * sx], M.fosco);
      const head = new THREE.Group(); head.position.set(0, -3.05, 0); head.rotation.set(0.38, 0, 0);
      h.cil(1.32, 1.32, 3.1, [0, 0, 0], M.abs, Z90, 40); for (const sx of [1, -1]) h.cil(0.5, 0.5, 0.06, [sx * 1.56, 0, 0], M.abs2, Z90);
      h.caixa([3.1, 2.64, 3.3], [0, 0, 1.55], M.abs, 0.42).por(new RoundedBoxGeometry(4.6, 4.6, 4.6, 5, 0.42), M.abs2, [0, -0.35, 5.3]);
      h.cil(0.46, 0.46, 0.05, [1.35, 1.05, 7.6], M.fosco, X90, 32).por(new THREE.TorusGeometry(0.46, 0.07, 12, 40), M.aco, [1.35, 1.05, 7.62]).por(new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, 0.7), M.vidro, [1.35, 1.05, 7.22], X90);
      h.cil(0.36, 0.36, 0.3, [-1.62, 0.1, 1.9], M.abs, Z90);
      const hg = h.grupo(); dec(hg, 2.7, 2.7, mEmblema, [-0.15, -0.75, 7.615]); hg.position.copy(head.position); hg.rotation.copy(head.rotation); hg.updateMatrix();
      const v = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(hg.matrix).toArray();
      o.tubo([[-1.5, -1, -0.9], [-1.75, -1.9, -1.15], [-2.5, -2.9, -1], [-3.05, -3.7, -0.2], v(-2.35, 0.12, 1.85), v(-1.55, 0.1, 1.9)], 0.2, M.borracha);
      const g = new THREE.Group(), esc = new THREE.Group(); esc.add(o.grupo(), hg); esc.scale.setScalar(k); g.add(esc); return g;
    },
    camera() {   // presa ao teto em y = 0, olhando para +z
      const o = new Oficina();
      o.cil(0.24, 0.26, 0.05, [0, -0.025, -0.16], M.branco, undefined, 40).cil(0.065, 0.075, 0.26, [0, -0.17, -0.16], M.branco).por(new THREE.SphereGeometry(0.075, 18, 14), M.branco, [0, -0.31, -0.14]);
      const i = [0.14, 0, 0];
      o.por(placa(0.4, 0.42, 0.56, 0.17, 0.05), M.branco, [0, -0.46, 0.06], i).por(placa(0.385, 0.405, 0.06, 0.165, 0.02), M.vidro, [0, -0.502, 0.345], i);
      o.cil(0.1, 0.1, 0.02, [0, -0.5, 0.38], M.fosco, [Math.PI / 2 + 0.14, 0, 0]).por(new THREE.TorusGeometry(0.1, 0.012, 10, 32), M.aco, [0, -0.5, 0.39], i).por(new THREE.SphereGeometry(0.06, 18, 12), M.vidro, [0, -0.5, 0.37]);
      for (const s of [-1, 1]) { o.cil(0.02, 0.02, 0.01, [s * 0.145, -0.5, 0.382], M.aco, [Math.PI / 2 + 0.14, 0, 0], 14); o.por(new THREE.CapsuleGeometry(0.027, 0.4, 6, 12), M.branco, [s * 0.25, -0.17, -0.08], [0, 0, -s * 0.42]); }
      return o.grupo();
    },
    alagamento() {   // chave de boia: base no chão em y = 0
      const o = new Oficina();
      o.caixa([0.34, 0.07, 0.3], [-0.26, 0.035, 0], M.branco, 0.03).caixa([0.16, 0.24, 0.26], [-0.34, 0.15, 0], M.branco, 0.05).cil(0.1, 0.1, 0.24, [-0.26, 0.24, 0], M.branco, X90);
      const a = 0.2; o.caixa([0.66, 0.2, 0.28], [0.1, 0.3, 0], M.branco, 0.085, [0, 0, a]).caixa([0.4, 0.015, 0.16], [0.1, 0.402, 0], M.abs, 0.005, [0, 0, a]);
      o.cil(0.04, 0.05, 0.1, [-0.42, 0.3, 0], M.borracha, [0, 0, 0.5]);
      for (const z of [-0.025, 0.025]) o.tubo([[-0.44, 0.33, z], [-0.52, 0.42, z * 2], [-0.62, 0.34, z * 3], [-0.56, 0.2, z * 5]], 0.016, M.vermelho, 24);
      return o.grupo();
    },
    sirene() {   // de parede
      const o = new Oficina();
      o.por(placa(0.66, 0.66, 0.16, 0.12), M.abs).cil(0.27, 0.29, 0.08, [0, 0, 0.11], M.abs2, X90, 40).por(new THREE.SphereGeometry(0.235, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.domo, [0, 0, 0.14], X90, [1, 1.15, 1]);
      return o.grupo();
    },
  };
  return { fab, M };
}
