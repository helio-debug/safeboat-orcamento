/* SAFEBOAT · barco 3D da LP.
   Mesma cena do montador de safeboat.tech/contratar.html. A posição de cada peça segue
   o roteiro do vídeo de instalação.
   Casco paramétrico (mesmo do "SafeBoat Explicado") com acabamento de lancha de verdade.
   O costado e o convés se abrem mostrando a casa de máquinas, e cada equipamento
   aparece grande na frente da câmera, voa até o lugar dele e se liga à central. */
import * as THREE from 'three';
import { Oficina, criarEquipamentos } from './equipamentos.js';

let VERDE = '#ACDD8B';   // cor dos sinais; trocada por criarBarco(..., { cor })
const PARADO = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const V3 = (a) => new THREE.Vector3(...a);
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (x) => { x = lim(x); return x * x * (3 - 2 * x); };
const sai = (x) => 1 - Math.pow(1 - lim(x), 3);
const vaivem = (x) => { x = lim(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

/* ================= casco paramétrico ================= */
const X0 = -6, X1 = 6, WL = 0.85;
const CORTE_A = -5.35, CORTE_B = 0.92;
const tt = (x) => (x - X0) / (X1 - X0);
const Bh = (x) => { const t = tt(x); const st = t < 0.08 ? 0.95 + 0.05 * (t / 0.08) : 1; const bw = t > 0.55 ? Math.pow(Math.max(0, 1 - Math.pow((t - 0.55) / 0.45, 2.1)), 0.85) : 1; return 1.8 * st * bw; };
const Kh = (x) => { const t = tt(x); return t < 0.42 ? 0 : 1.2 * Math.pow((t - 0.42) / 0.58, 2.2); };
const Dh = (x) => 1.95 + 0.75 * Math.pow(tt(x), 2.4);
const wAt = (x, eta) => Bh(x) * (0.14 + 0.86 * Math.pow(eta, 0.62));
const yAt = (x, eta) => Kh(x) + eta * (Dh(x) - Kh(x));

/* malha a partir de uma função (i, j) → ponto */
function malha(nu, nv, f, inverter) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; if (inverter) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const mix = (a, b, t) => a + (b - a) * t;
const casca = (s, ins = 0, dy = 0) => malha(110, 22, (u, v) => { const x = mix(X0 + ins, X1, u), e = v; return [x, yAt(x, e) + dy * (1 - e), s * Math.max(0, wAt(x, e) - ins * (0.4 + 0.6 * e))]; }, s > 0);

/* ================= materiais que sabem se abrir ================= */
const uCorte = { value: CORTE_A - 0.4 }, uBrilho = { value: 0 }, uTermo = { value: 0 }, uTempo = { value: 0 };
/* zB: some tudo que estiver à frente deste z dentro da janela de corte */
function abrivel(mat, { zB = 0, yA = 0.16, yB = 9, pintura = '' } = {}) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCorte = uCorte; sh.uniforms.uBrilho = uBrilho;
    sh.vertexShader = 'varying vec3 vB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = position;');
    sh.fragmentShader = 'varying vec3 vB; uniform float uCorte, uBrilho;\n' + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float bordaC = 9.0;
        if (vB.z > ${zB.toFixed(3)}) {
          vec2 c = vec2((${CORTE_A.toFixed(3)} + uCorte) * .5, ${((yA + yB) / 2).toFixed(3)}), h = vec2((uCorte - ${CORTE_A.toFixed(3)}) * .5, ${((yB - yA) / 2).toFixed(3)});
          if (h.x > 0.) { float r = min(.28, h.x); vec2 q = abs(vB.xy - c) - h + r; bordaC = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; if (bordaC < 0.) discard; }
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${pintura}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.46,.82,.28) * uBrilho * smoothstep(.07, 0., bordaC);');
  };
  mat.customProgramCacheKey = () => 'ab' + zB + yA + yB + pintura.length;
  return mat;
}
const PINTA_CASCO = `
  float fa = fwidth(vB.y) + .004;
  vec3 fundo = vec3(.022,.05,.085), faixa = vec3(.03,.075,.12);
  diffuseColor.rgb = mix(fundo, diffuseColor.rgb, smoothstep(.93 - fa, .93 + fa, vB.y));
  float tx = (vB.x + 6.) / 12.; float topo = 1.95 + .75 * pow(clamp(tx, 0., 1.), 2.4);
  float d = topo - vB.y; float larg = .20 * smoothstep(-5.6, -1., vB.x) * (1. - smoothstep(4.6, 5.8, vB.x));
  diffuseColor.rgb = mix(diffuseColor.rgb, faixa, smoothstep(larg + fa, larg - fa, abs(d - .46)) * step(.01, larg));
`;
/* leitura térmica passando pelo motor quando a câmera térmica está em foco */
function termico(mat) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTermo, uTempo });
    sh.vertexShader = 'varying vec3 vB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = position;');
    sh.fragmentShader = `varying vec3 vB; uniform float uTermo, uTempo;
      vec3 ferro(float t){ vec3 a=vec3(.13,.04,.35), b=vec3(.55,.10,.46), c=vec3(.93,.35,.18), d=vec3(1.,.76,.20), e=vec3(1.,.97,.75); t=clamp(t,0.,1.); return t<.25?mix(a,b,t*4.):t<.5?mix(b,c,(t-.25)*4.):t<.8?mix(c,d,(t-.5)/.3):mix(d,e,(t-.8)*5.); }\n` + sh.fragmentShader
      .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
        if (uTermo > .01) {
          float q = .06 + .72 * exp(-2.0 * distance(vB, vec3(-.62, 1.2, .34))) + .30 * exp(-2.6 * distance(vB, vec3(.25, 1.1, .35))) + .12 * smoothstep(.4, 1.3, vB.y);
          float frente = mix(-1.9, 1.7, fract(uTempo * .16)); float b = smoothstep(1.1, .0, abs(vB.x - frente));
          vec3 n = normalize(vNormal); float luz = .72 + .28 * n.y;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, ferro(q) * luz, uTermo * (.35 + .6 * b));
        }`);
  };
  mat.customProgramCacheKey = () => 'termo'; return mat;
}

/* ================= barco ================= */
function construirBarco(grupo) {
  const std = (color, roughness = 0.5, metalness = 0, e = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...e });
  const DS = { side: THREE.DoubleSide };
  const por = (geo, mat) => { const m = new THREE.Mesh(geo, mat); grupo.add(m); return m; };
  const gel = () => new THREE.MeshPhysicalMaterial({ color: '#F1F3F4', roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.12, side: THREE.DoubleSide });

  /* costado, fundo e espelho de popa */
  const mCasco = abrivel(gel(), { zB: 0, yA: 0.2, pintura: PINTA_CASCO });
  por(casca(1), mCasco); por(casca(-1), mCasco);
  por(malha(60, 4, (u, v) => { const x = mix(X0, X1, u); return [x, Kh(x) - 0.06 * Math.sin(v * Math.PI), mix(-1, 1, v) * wAt(x, 0)]; }, true), mCasco);
  por(malha(16, 12, (u, v) => [X0, yAt(X0, v), mix(-1, 1, u) * wAt(X0, v)]), mCasco);
  /* forro claro da casa de máquinas */
  const mForro = abrivel(std('#AEB8C0', 0.9, 0, DS), { zB: 0, yA: 0.2, pintura: 'diffuseColor.rgb *= mix(.42, 1., smoothstep(.15, 1.75, vB.y)) * mix(.7, 1., smoothstep(-5.9, -4.6, vB.x));' });
  por(casca(1, 0.08, 0.06), mForro); por(casca(-1, 0.08, 0.06), mForro);

  /* convés, cockpit em teca, borda-falsa */
  const mConv = abrivel(gel(), { zB: -1.5 }), mTeca = abrivel(std('#A9794E', 0.75, 0, { side: THREE.DoubleSide }), { zB: -1.5, pintura: 'diffuseColor.rgb *= 1. - .45 * smoothstep(.44, .5, abs(fract(vB.z * 7.) - .5));' });
  por(malha(50, 6, (u, v) => { const x = mix(1, X1, u); return [x, Dh(x) - 0.02 + 0.05 * Math.sin(v * Math.PI), mix(-1, 1, v) * (Bh(x) - 0.01)]; }, true), mConv);
  por(malha(40, 2, (u, v) => { const x = mix(X0 + 0.05, 1.05, u); return [x, Dh(x) - 0.03, mix(-1, 1, v) * (Bh(x) - 0.1)]; }, true), mTeca);
  const altB = (x) => 0.46 * suave((x + 5.95) / 0.6) * (1 - suave((x - 0.6) / 2.6));
  const mBorda = abrivel(gel(), { zB: 0 });
  for (const s of [-1, 1]) por(malha(70, 8, (u, v) => { const x = mix(X0, 3.3, u), a = v * Math.PI, h = altB(x); const top = Math.min(1, Math.sin(a) * 2.2); return [x, Dh(x) - 0.03 + h * top, s * (Bh(x) - 0.07 + Math.cos(a) * 0.07)]; }, s < 0), mBorda);
  /* verdugo */
  const mInox = std('#DDE1E5', 0.22, 0.95), mInoxA = abrivel(std('#DDE1E5', 0.22, 0.95), { zB: 0 });
  for (const s of [-1, 1]) por(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => { const x = mix(X0, 5.96, i / 39); return new THREE.Vector3(x, Dh(x) - 0.04, s * (Bh(x) + 0.01)); })), 120, 0.028, 8), mInoxA);

  /* cabine: volume branco com janelas escuras */
  const altC = (x) => 1.02 * (1 - suave((x - 0.9) / 4.6)) + 0.02, larC = (x) => Math.max(0.02, Math.min(1.42, Bh(x) - 0.3) * (1 - 0.55 * Math.pow(lim((x - 2.4) / 2.8), 2)));
  const secao = (xa, xb, alt, lar, base) => (u, v) => { const x = mix(xa, xb, u), a = v * Math.PI, c = Math.cos(a), s = Math.sin(a); return [x, base(x) + alt(x) * Math.pow(Math.max(0, s), 0.55), Math.sign(c) * Math.pow(Math.abs(c), 0.4) * lar(x)]; };
  const mCab = abrivel(gel(), { zB: 9, pintura: `
    float bx = 2.43 + 0.; float rel = (vB.y - (1.95 + .75 * pow((vB.x + 6.) / 12., 2.4))) / max(.05, 1.02 * (1. - smoothstep(.9, 5.5, vB.x)) + .02);
    float fj = fwidth(rel) + .01, jan = smoothstep(.22 - fj, .22 + fj, rel) * smoothstep(.74 + fj, .74 - fj, rel) * smoothstep(1.05, 1.1, vB.x) * smoothstep(3.7 + .0, 3.6, vB.x + rel * .8) * step(.35, abs(vB.z));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012,.022,.035), jan);` });
  por(malha(60, 36, secao(0.95, 5.5, altC, larC, (x) => Dh(x) - 0.03), true), mCab);
  /* para-brisa e capota */
  const topoP = (x) => mix(3.98, Dh(3.35) + altC(3.35) - 0.06, suave((x - 1.35) / 2.0) * 0.35 + 0.65 * lim((x - 1.35) / 2.0));
  const baseP = (x) => Dh(x) + altC(x) * 0.8;
  const mVidro = new THREE.MeshPhysicalMaterial({ color: '#0B1A26', roughness: 0.05, metalness: 0.2, clearcoat: 1, transparent: true, opacity: 0.8, side: THREE.DoubleSide, envMapIntensity: 1.6 });
  por(malha(36, 30, secao(0.95, 3.3, (x) => Math.max(0.01, topoP(x) - baseP(x)), (x) => 1.3 - 0.12 * lim((x - 1.3) / 2), baseP), true), mVidro);
  const o = new Oficina(), f = new Oficina();
  const mBranco = std('#F1F3F4', 0.32), mCreme = abrivel(std('#E9E4DA', 0.8), { zB: -9 }), mTecaM = abrivel(std('#9A6B42', 0.6), { zB: -9 }), mEsc = std('#15202A', 0.5), mInoxF = abrivel(std('#DDE1E5', 0.22, 0.95), { zB: -9 });
  o.por(malha(40, 28, (u, v) => { const a = v * Math.PI * 2, x = mix(-1.75, 2.05, u), w = 1.46 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 7)), 0.5), c = Math.cos(a), s = Math.sin(a); return [x, 3.99 + 0.06 * (1 - Math.pow(u * 2 - 1, 2)) + Math.sign(s) * Math.pow(Math.abs(s), 0.6) * 0.075, Math.sign(c) * Math.pow(Math.abs(c), 0.35) * w]; }), mBranco);
  for (const s of [-1, 1]) { const h = new THREE.Shape(); h.moveTo(1.0, 2.3); h.lineTo(1.75, 2.3); h.lineTo(0.35, 3.96); h.lineTo(-0.75, 3.96); h.quadraticCurveTo(0.35, 3.5, 1.0, 2.3); const g = new THREE.ExtrudeGeometry(h, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); g.translate(0, 0, s * 1.36 - 0.035); o.por(g, mBranco); }
  o.cil(0.3, 0.34, 0.2, [0.7, 4.2, 0], mBranco, undefined, 36).cil(0.016, 0.022, 1.3, [0.1, 4.7, 0.85], mBranco).cil(0.016, 0.022, 1.3, [0.1, 4.7, -0.85], mBranco);
  /* plataforma de popa */
  o.caixa([1.15, 0.14, 3.0], [-6.5, 1.0, 0], mBranco, 0.07); o.caixa([1.0, 0.03, 2.8], [-6.5, 1.08, 0], std('#A9794E', 0.75), 0.012);
  /* guarda-mancebo */
  const trilho = [-1, 1].map((s) => Array.from({ length: 16 }, (_, i) => { const x = mix(1.6, 5.72, i / 15); return [x, Dh(x) + 0.52 * suave(i / 3), s * Math.max(0.04, Bh(x) - 0.12)]; }));
  o.tubo([...trilho[1], ...trilho[0].reverse()], 0.02, mInox, 140);
  for (const x of [2.5, 3.4, 4.3, 5.1]) for (const s of [-1, 1]) o.cil(0.014, 0.014, 0.52, [x, Dh(x) + 0.26, s * (Bh(x) - 0.12)], mInox, undefined, 8);
  /* solário de proa */
  o.caixa([1.1, 0.1, 1.1], [3.95, Dh(3.95) + 0.4, 0], std('#D9DEE2', 0.8), 0.05, [0, 0, -0.13]);
  /* móveis do cockpit: somem quando o barco se abre */
  f.caixa([0.62, 0.34, 2.5], [-5.15, 2.13, 0], mCreme, 0.09).caixa([0.2, 0.5, 2.5], [-5.45, 2.42, 0], mCreme, 0.08).caixa([1.7, 0.34, 0.6], [-4.0, 2.13, -1.25], mCreme, 0.09);
  f.caixa([1.0, 0.05, 0.75], [-3.95, 2.48, -0.2], mTecaM, 0.02).cil(0.05, 0.05, 0.5, [-3.95, 2.2, -0.2], mInoxF);
  f.caixa([0.6, 0.5, 1.2], [-0.55, 2.22, -0.4], mCreme, 0.1).caixa([0.16, 0.55, 1.2], [-0.82, 2.6, -0.4], mCreme, 0.07).caixa([1.5, 0.36, 0.6], [-1.7, 2.14, 1.2], mCreme, 0.09);
  o.caixa([0.35, 0.85, 1.6], [0.85, 2.4, -0.3], mBranco, 0.1).por(new THREE.TorusGeometry(0.19, 0.018, 8, 32), mEsc, [0.62, 2.72, -0.45], [0, Math.PI / 2, 0]);

  /* interior: antepara, estrado, vaus, longarina onde as peças se prendem */
  const mAnt = std('#98A4AE', 0.85, 0, DS), mEst = std('#4C5862', 0.9), mVau = std('#D3DADF', 0.75);
  por(malha(14, 14, (u, v) => { const x = 0.94; return [x, mix(0.05, Dh(x) - 0.05, v), mix(-1, 1, u) * (wAt(x, mix(0.03, 1, v)) - 0.06)]; }), mAnt);
  por(malha(30, 4, (u, v) => { const x = mix(X0 + 0.1, 0.94, u); return [x, 0.2, mix(-1, 1, v) * (wAt(x, 0.1) - 0.03)]; }, true), mEst);
  for (const z of [-0.98, -0.28, 0.28]) o.caixa([6.2, 0.12, 0.08], [-2.2, 0.26, z * 0.95], mEst, 0.02);
  for (const x of [-5.0, -3.8, -2.6, -1.4, -0.2]) o.caixa([0.07, 0.1, 1.5], [x, 1.87, -0.98], mVau, 0.015);
  o.caixa([6.2, 0.09, 0.09], [-2.2, 1.86, -0.78], mVau, 0.015);
  grupo.add(o.grupo(), f.grupo());

  /* fundo: eixo, hélice e leme entram com os motores; baterias e bomba ficam aqui */
  const p = new Oficina(), mBat = std('#59646E', 0.6), mTampa = std('#38424B', 0.55), mCob = std('#B5653A', 0.4, 0.7), mVerm = std('#C4281F', 0.5), mBomba = std('#2F6FB5', 0.5);
  p.caixa([1.75, 0.07, 0.62], [-4.35, 0.6, -0.72], mVau, 0.02);
  for (const x of [-4.78, -3.94]) { p.caixa([0.74, 0.44, 0.46], [x, 0.86, -0.72], mBat, 0.04).caixa([0.76, 0.08, 0.48], [x, 1.1, -0.72], mTampa, 0.025); p.cil(0.045, 0.05, 0.09, [x - 0.24, 1.17, -0.6], mCob).cil(0.045, 0.05, 0.09, [x + 0.24, 1.17, -0.6], mVerm); }
  p.tubo([[-4.54, 1.2, -0.6], [-4.36, 1.3, -0.58], [-4.18, 1.2, -0.6]], 0.026, mVerm, 16);
  p.cil(0.15, 0.17, 0.24, [-2.75, 0.33, 0.32], mBomba).cil(0.18, 0.19, 0.06, [-2.75, 0.23, 0.32], mTampa).cil(0.1, 0.12, 0.08, [-2.75, 0.48, 0.32], mTampa).tubo([[-2.62, 0.34, 0.32], [-2.4, 0.36, 0.2], [-2.35, 0.6, -0.5], [-2.4, 0.8, -1.05]], 0.04, mTampa, 30);
  /* o que já existe no barco e o roteiro de instalação usa como referência */
  const mCx = std('#DCE1E6', 0.5), mEscuro = std('#1B2127', 0.6);
  p.caixa([0.5, 0.5, 0.14], [-3.25, 1.2, -1.2], mCx, 0.04).caixa([0.4, 0.07, 0.02], [-3.25, 1.02, -1.125], mEscuro, 0.008);   // carregador de baterias
  for (let i = 0; i < 4; i++) p.caixa([0.34, 0.016, 0.02], [-3.25, 1.24 + i * 0.05, -1.127], mEscuro, 0.005);
  p.caixa([0.24, 0.24, 0.1], [-3.25, 1.63, -1.22], mEscuro, 0.03).cil(0.075, 0.085, 0.05, [-3.25, 1.63, -1.15], mVerm, [Math.PI / 2, 0, 0]).caixa([0.035, 0.15, 0.04], [-3.25, 1.63, -1.115], mVerm, 0.012);   // chave geral
  p.tubo([[-3.25, 1.52, -1.2], [-3.25, 1.44, -1.2]], 0.024, mVerm, 6);
  p.tubo([[-3.38, 0.96, -1.16], [-3.46, 0.84, -1.08], [-3.52, 1.02, -0.8], [-3.6, 1.24, -0.62], [-3.7, 1.2, -0.6]], 0.02, mVerm, 30).tubo([[-3.43, 0.96, -1.16], [-3.52, 0.82, -1.08], [-3.57, 1.06, -0.86], [-3.8, 1.27, -0.74], [-4.18, 1.2, -0.62]], 0.02, mEscuro, 34);
  p.caixa([0.56, 0.4, 0.05], [-4.98, 1.5, -1.42], mVau, 0.02); for (let i = 0; i < 5; i++) p.caixa([0.46, 0.035, 0.06], [-4.98, 1.37 + i * 0.065, -1.395], mEscuro, 0.008, [0.5, 0, 0]);   // entrada de ar
  p.caixa([0.5, 0.12, 0.3], [-3.5, 0.36, 0.34], std('#4C5862', 0.9), 0.015);   // apoio do sensor de alagamento, um palmo acima do fundo
  grupo.add(p.grupo());

  /* rede NMEA do barco: só aparece em quem tem */
  const n = new Oficina(), mRede = std('#23292F', 0.6), mT = std('#3A4652', 0.5);
  n.tubo([[-1.98, 1.24, -1.22], [-0.6, 1.25, -1.22], [0.8, 1.24, -1.2]], 0.022, mRede, 30);
  for (const x of [-1.72, -0.9, -0.1, 0.6]) n.caixa([0.17, 0.075, 0.075], [x, 1.245, -1.22], mT, 0.02).cil(0.03, 0.03, 0.08, [x, 1.3, -1.22], mT, undefined, 14);
  const redeNmea = n.grupo(); redeNmea.visible = false; grupo.add(redeNmea); grupo.userData.redeNmea = redeNmea;
}

/* motor diesel marítimo com reversora, eixo, hélice e leme (frente do motor em +x) */
function construirMotor() {
  const std = (c, r, m = 0) => termico(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }));
  const bloco = std('#BCC4CB', 0.5, 0.25), tampa = std('#2F4E68', 0.42, 0.2), ferro = std('#6B747C', 0.55, 0.5), aco = std('#D6DADD', 0.3, 0.8), preto = std('#22272C', 0.7), escape = std('#9A8472', 0.5, 0.6), filtro = std('#E7E3D6', 0.5);
  const o = new Oficina(), Z = [0, 0, Math.PI / 2], X = [Math.PI / 2, 0, 0];
  o.caixa([1.7, 0.26, 0.46], [0, 0.42, 0], ferro, 0.07).caixa([1.95, 0.5, 0.62], [0, 0.76, 0], bloco, 0.05).caixa([1.85, 0.2, 0.5], [0, 1.1, 0], bloco, 0.04).caixa([1.72, 0.17, 0.36], [0, 1.27, 0], tampa, 0.07);
  for (let i = 0; i < 6; i++) { const x = -0.7 + i * 0.28; o.caixa([0.035, 0.3, 0.03], [x - 0.14, 0.76, 0.315], ferro, 0.01).cil(0.05, 0.05, 0.06, [x, 1.37, 0], ferro, undefined, 16).cil(0.045, 0.045, 0.16, [x, 1.08, 0.31], escape, X, 14); o.tubo([[x, 1.38, 0], [x + 0.03, 1.46, -0.1], [x, 1.2, -0.3]], 0.012, aco, 10); }
  o.cil(0.075, 0.075, 1.6, [0, 1.08, 0.4], escape, Z).cil(0.1, 0.1, 1.5, [0, 1.12, -0.38], aco, Z).caixa([0.55, 0.2, 0.2], [0.35, 0.82, -0.42], ferro, 0.05);
  /* turbo e cotovelo */
  o.por(new THREE.TorusGeometry(0.13, 0.075, 14, 30), escape, [-0.62, 1.24, 0.44]).cil(0.1, 0.12, 0.2, [-0.62, 1.24, 0.5], aco, X).por(new THREE.TorusGeometry(0.11, 0.06, 14, 30), aco, [-0.62, 1.24, 0.3]);
  o.tubo([[-0.72, 1.2, 0.46], [-0.9, 1.1, 0.5], [-0.97, 0.8, 0.52], [-1.1, 0.42, 0.5], [-1.7, 0.32, 0.46]], 0.075, preto, 40);
  o.cil(0.085, 0.085, 0.26, [0.3, 0.64, 0.42], filtro).cil(0.085, 0.085, 0.26, [0.52, 0.64, 0.42], filtro).cil(0.088, 0.088, 0.05, [0.3, 0.79, 0.42], ferro).cil(0.088, 0.088, 0.05, [0.52, 0.79, 0.42], ferro);
  o.cil(0.14, 0.14, 0.26, [0.78, 1.0, 0.44], aco, Z).cil(0.145, 0.145, 0.04, [0.78, 1.0, 0.44], ferro, Z);
  /* polias e correia */
  o.cil(0.18, 0.18, 0.07, [1.06, 0.5, 0], preto, Z).cil(0.12, 0.12, 0.07, [1.06, 0.96, 0], aco, Z).cil(0.07, 0.07, 0.07, [1.0, 1.0, 0.44], aco, Z);
  o.por(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[1.07, 0.32, 0], [1.07, 0.45, 0.19], [1.07, 0.95, 0.51], [1.07, 1.08, 0.42], [1.07, 1.09, 0], [1.07, 0.9, -0.12], [1.07, 0.5, -0.19]].map(V3), true), 60, 0.017, 8), preto);
  /* reversora e eixo */
  o.cil(0.36, 0.33, 0.2, [-1.03, 0.74, 0], bloco, Z, 36).caixa([0.5, 0.52, 0.46], [-1.34, 0.72, 0], ferro, 0.07).cil(0.14, 0.14, 0.1, [-1.63, 0.52, 0], aco, Z);
  for (const x of [-1.3, 0.75]) for (const z of [-0.4, 0.4]) o.caixa([0.24, 0.06, 0.2], [x, 0.5, z], preto, 0.02).cil(0.06, 0.07, 0.12, [x, 0.4, z], preto);
  const A = V3([-1.65, 0.5, 0]), B = V3([-5.4, -0.36, 0]), L = A.distanceTo(B), ang = Math.atan2(A.y - B.y, A.x - B.x);
  o.cil(0.045, 0.045, L, A.clone().lerp(B, 0.5).toArray(), aco, [0, 0, ang + Math.PI / 2], 18).cil(0.1, 0.1, 0.3, [-3.5, 0.075, 0], ferro, [0, 0, ang + Math.PI / 2]);
  const g = o.grupo();
  const h = new Oficina(), bronze = new THREE.MeshStandardMaterial({ color: '#C79A52', roughness: 0.3, metalness: 0.85 });
  h.cil(0.07, 0.09, 0.22, [0, 0, 0], bronze, Z);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; h.por(new THREE.SphereGeometry(0.17, 16, 10), bronze, [0, Math.cos(a) * 0.2, Math.sin(a) * 0.2], [a, 0.6, 0], [0.12, 1.05, 0.75]); }
  const helice = h.grupo(); helice.position.set(-5.45, -0.37, 0); g.add(helice);
  const l = new Oficina(); l.caixa([0.34, 0.62, 0.05], [-5.86, -0.32, 0], bronze, 0.02); g.add(l.grupo());
  g.userData.helice = helice; return g;
}

/* ================= água ================= */
function construirAgua() {
  const u = { uT: uTempo, uAbre: { value: 0 }, uCor: { value: new THREE.Color('#12394F') }, uLuz: { value: new THREE.Color('#6FB0CC') } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 vB; varying vec3 vV; void main(){ vB = position; vec4 w = modelMatrix*vec4(position,1.); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vB; varying vec3 vV; uniform float uT, uAbre; uniform vec3 uCor, uLuz;
      float meia(float x){ float t = (x+6.)/12.; if (t<0.||t>1.) return -1.; float st = t<.08 ? .95+.05*(t/.08) : 1.; float bw = t>.55 ? pow(max(0.,1.-pow((t-.55)/.45,2.1)),.85) : 1.; float K = t<.42 ? 0. : 1.2*pow((t-.42)/.58,2.2); float D = 1.95+.75*pow(t,2.4); if (K>.84) return -1.; return 1.8*st*bw*(.14+.86*pow((.85-K)/(D-K),.62)); }
      float onda(vec2 p){ float a = sin(p.x*1.1+uT*.7+sin(p.y*.9+uT*.3))*.5+sin(p.y*1.7-uT*.6+p.x*.5)*.5; float b = sin(p.x*3.1-uT*1.1+sin(p.y*2.7))*.5+sin(p.y*4.3+uT*.9+p.x*1.3)*.5; return a*.6+b*.4; }
      void main(){ float w = meia(vB.x); float az = abs(vB.z); if (az < w-.02) discard;
        float o = onda(vB.xz); float d = w < 0. ? 9. : az-w;
        float r = length(vB.xz*vec2(.72,1.)); float some = 1.-smoothstep(3.6, 8.2, r);
        float f = pow(1.-abs(normalize(vV).y), 3.);
        vec3 c = mix(uCor, uLuz, .10 + .30*smoothstep(.45,.95,o) + .22*f);
        float esp = smoothstep(.16,.0,d+.05*o); c = mix(c, vec3(.86,.94,.97), esp*.55);
        float a = some*(.62+.2*f) + esp*.25*some; a *= mix(1., vB.z > 0. ? .16 : .55, uAbre); gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }` });
  const g = new THREE.PlaneGeometry(26, 18, 1, 1); g.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, m); mesh.position.y = WL; mesh.renderOrder = 5; mesh.userData.u = u; return mesh;
}

/* ================= onde cada peça fica =================
   p: posição · r: rotação · e: escala · cabo: caminho até a central (sem cabo = sem fio) */
const CENTRAL = [-2.55, 1.42, -1.2];
const NA_CENTRAL = [-2.55, 1.1, -1.16];
function lugar(id, i, st) {
  const dois = st.motores === 2, zM = (k) => (dois ? (k === 0 ? 0.6 : -0.6) : 0), eM = dois ? 0.74 : 1;
  const noMotor = (k, x, y, z) => [x * eM - 0.12, y * eM + (dois ? 0.1 : 0), z * eM + zM(k)];
  switch (id) {
    case 'central': return { p: CENTRAL, r: [0, 0, 0], e: 0.66 };
    case 'fumaca': return { p: [-3.8, 1.78, -0.44], r: [1.08, 0, 0], e: 0.42, cabo: [[-3.8, 1.82, -0.6], [-3.74, 1.8, -1.1], [-3.5, 1.78, -1.4], [-2.96, 1.66, -1.32], [-2.92, 1.1, -1.2]] };   // no teto: a fumaça sobe
    case 'sirene': return { p: [-4.04, 1.29, -1.2], r: [0.1, 0, 0], e: 0.34, cabo: [[-3.95, 1.16, -1.28], [-3.8, 0.84, -1.15], [-2.85, 0.82, -1.14]] };   // perto da entrada de ar
    case 'alagamento': return { p: [-3.45, 0.42, 0.34], r: [0, -0.35, 0], e: 0.62, cabo: [[-3.8, 0.6, 0.2], [-3.7, 0.62, -0.5], [-3.1, 0.75, -1.02], [-2.7, 0.95, -1.12]] };
    case 'rede': return st.rede === 'can' ? { p: noMotor(0, -0.2, 1.62, 0), r: [-0.1, 0.1, 0], e: 0.42 * eM } : { p: [-1.72, 1.52, -1.22], r: [0, 0, 0], e: 0.44 };   // no motor (J1939) ou na rede NMEA; fala sem fio com o receptor
    case 'bateria': return { p: [-3.94, 1.36, -0.66], r: [-0.28, 0.1, 0], e: 0.46, cabo: [[-3.84, 1.2, -0.98], [-3.6, 0.8, -1.08], [-2.85, 0.8, -1.13]] };
    case 'vib': {
      const k = dois ? (i < 2 ? i : 0) : 0, extra = dois ? i === 2 : i > 0;
      return { p: extra ? noMotor(k, i === 2 && !dois ? 0.2 : 0.72, 1.35, 0) : noMotor(k, -1.36, 0.97, 0), r: [0, 0.35, 0], e: 0.36 };
    }
    case 'termica': {
      const n = Math.max(1, st.terms), x = n === 1 ? -0.6 : mix(-1.55, 0.45, n === 1 ? 0.5 : i / (n - 1));
      return { p: [x, 1.82, -0.78], r: [0, n === 1 ? 0.15 : mix(0.45, -0.3, i / (n - 1)), 0], e: n > 4 ? 0.4 : n > 2 ? 0.46 : 0.54 };
    }
    case 'camera': return [
      { p: [-1.45, 3.9, 0.95], r: [0, -0.75, 0], e: 0.62 }, { p: [1.15, 3.86, 1.05], r: [0, 0.35, 0], e: 0.56 },
      { p: [-4.75, 1.82, -0.78], r: [0, 0.35, 0], e: 0.48 }, { p: [1.9, 3.9, -0.4], r: [0, 1.2, 0], e: 0.56 }][i];
  }
}
/* o cabo corre encostado no forro, nunca atrás dele */
const naParede = ([x, y, z]) => [x, y, Math.max(z, -(wAt(x, lim(y / Dh(x), 0.02)) - 0.15))];
const NOMES = { central: 'Central', fumaca: 'Fumaça', sirene: 'Sirene', alagamento: 'Alagamento', rede: 'Leitor NMEA', bateria: 'Consumo de bateria', vib: 'VIB', termica: 'Câmera térmica', camera: 'Câmera ao vivo', bomba: 'Bomba de porão', ambiente: 'Temperatura e umidade', gps: 'Antena de GPS', baterias: 'Baterias', chave: 'Chave geral', receptor: 'Receptor sem fio' };
const MAX = { central: 1, fumaca: 1, sirene: 1, alagamento: 1, rede: 1, bateria: 1, vib: 3, termica: 6, camera: 4 };
/* pose de apresentação: inclinação e tamanho relativo quando a peça está em destaque */
const POSE = { vib: { x: 0.62, dy: -0.5 }, termica: { x: -0.12, dy: 0.42, dz: -0.3, g: 0.95 }, camera: { x: 0.12, dy: 0.36, y: -0.5 }, alagamento: { x: 0.45, dy: -0.2, g: 0.95 }, fumaca: { x: 0.1 }, central: { x: 0.08, dy: 0.05 } };

/* enquadramentos: a câmera calcula a distância para caber esta largura × altura */
const QUADROS = {
  fora: { a: [-0.35, 2.0, 0], l: 7.0, h: 3.3, th: 0.62, ph: 1.28 },
  tudo: { a: [-0.35, 1.95, 0], l: 6.9, h: 3.2, th: 0.34, ph: 1.3 },
  maquinas: { a: [-2.15, 1.15, -0.4], l: 3.55, h: 1.35, th: 0.1, ph: 1.31 },
  central: { a: [-2.8, 1.2, -0.8], l: 1.9, h: 1.0, th: 0.06, ph: 1.36 },
  motor: { a: [-0.5, 1.0, 0], l: 2.15, h: 1.2, th: 0.24, ph: 1.26 },
  vib: { a: [-1.2, 1.05, 0], l: 1.45, h: 0.95, th: 0.2, ph: 1.22 },
  termica: { a: [-0.55, 1.2, -0.3], l: 1.95, h: 1.15, th: 0.2, ph: 1.4 },
  bateria: { a: [-4.0, 1.1, -0.6], l: 1.4, h: 0.9, th: 0.16, ph: 1.22 },
  porao: { a: [-3.2, 0.7, 0], l: 1.5, h: 0.95, th: 0.12, ph: 1.16 },
  gps: { a: [-3.95, 1.5, -1.1], l: 1.9, h: 1.0, th: 0.1, ph: 1.4 },
  energia: { a: [-3.5, 1.15, -0.9], l: 1.75, h: 1.0, th: 0.12, ph: 1.32 },
  camera: { a: [-0.1, 3.0, 0.2], l: 3.1, h: 1.7, th: -0.28, ph: 1.4 },
};

export function criarBarco(canvas, rotulosEl, { cor = VERDE, traduz = (t) => t } = {}) {
  VERDE = cor;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0); renderer.autoClear = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 120); scene.add(camera);

  /* luz de estúdio: ambiente gerado com painéis, mais sol e contraluz */
  {
    const e = new THREE.Scene(), p = (c, i, s, pos) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(...pos); e.add(m); };
    e.add(new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), new THREE.MeshBasicMaterial({ color: '#42586A', side: THREE.BackSide })));
    p('#ffffff', 7, [16, 0.5, 10], [0, 16, 3]); p('#E8F2FF', 5, [0.5, 9, 12], [-18, 6, 8]); p('#FFF4E2', 4, [14, 7, 0.5], [6, 5, 20]); p('#9FC4DE', 2.4, [0.5, 8, 18], [20, 5, -4]); p('#0E2634', 1, [60, 0.5, 60], [0, -8, 0]);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(e, 0.03).texture; pm.dispose(); scene.environmentIntensity = 0.72;
  }
  const luzes = [new THREE.DirectionalLight('#FFF6EA', 1.7), new THREE.DirectionalLight('#BFD6EA', 0.9), new THREE.HemisphereLight('#E6EEF5', '#3B4A55', 0.55)];
  luzes[0].position.set(-5, 12, 11); luzes[1].position.set(9, 5, -9); luzes.forEach((l) => { l.layers.enableAll(); scene.add(l); });

  const barco = new THREE.Group(); scene.add(barco); construirBarco(barco);
  const motores = [construirMotor()]; motores.push(motores[0].clone(true)); motores[1].userData.helice = motores[1].children[motores[0].children.indexOf(motores[0].userData.helice)]; motores.forEach((m) => barco.add(m));
  const agua = construirAgua(); scene.add(agua);

  const { fab, M } = criarEquipamentos();
  const modelo = {}; const peca = (t) => (modelo[t] ||= fab[t]()).clone(true);

  /* ---------- véu que escurece o barco enquanto a peça está em destaque ---------- */
  const veu = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: '#0B1D28', transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }));
  veu.position.z = -20; veu.renderOrder = -10; veu.layers.set(2); camera.add(veu);
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(206,226,238,.95)'); r.addColorStop(0.45, 'rgba(150,186,206,.5)'); r.addColorStop(1, 'rgba(110,150,175,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false })); m.position.z = -19; m.renderOrder = -9; m.layers.set(2); camera.add(m); return m; })();

  /* ---------- cabos com pulso até a central ---------- */
  const mkCabo = () => {
    const u = { uCresce: { value: 0 }, uT: uTempo, uForca: { value: 1 } };
    const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, vertexShader: 'varying vec2 vU; varying vec3 vN; void main(){ vU = uv; vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vU; varying vec3 vN; uniform float uCresce, uT; void main(){ if (vU.x > uCresce) discard; float p = fract(vU.x*1. - uT*.55); float g = smoothstep(.78,1.,p); vec3 c = vec3(.10,.12,.14)*(.6+.6*max(0.,vN.y)) ; c = mix(c, vec3(.56,.93,.38), g); gl_FragColor = vec4(c,1.);\n#include <colorspace_fragment>\n }' });
    const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.visible = false; barco.add(m); m.userData.u = u; return m;
  };
  /* sem fio: pontos em arco */
  const mPonto = new THREE.MeshBasicMaterial({ color: VERDE, toneMapped: false }), gPonto = new THREE.SphereGeometry(0.026, 10, 8);
  const mkArco = () => { const g = new THREE.Group(); for (let i = 0; i < 4; i++) g.add(new THREE.Mesh(gPonto, mPonto)); g.visible = false; barco.add(g); return g; };
  /* anel de "encaixou" */
  const gAnel = new THREE.RingGeometry(0.86, 1, 56);
  const aneis = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(gAnel, new THREE.MeshBasicMaterial({ color: VERDE, transparent: true, opacity: 0, side: THREE.DoubleSide, depthTest: false, toneMapped: false })); m.renderOrder = 20; m.visible = false; m.userData.t = 9; scene.add(m); return m; });
  const anel = (pos, raio = 0.5) => { const a = aneis.reduce((x, y) => (y.userData.t > x.userData.t ? y : x)); a.userData.t = 0; a.userData.r = raio; a.position.copy(pos); a.visible = true; };

  /* ---------- vagas: cada equipamento possível no barco ---------- */
  const vagas = [];
  for (const id of Object.keys(MAX)) for (let i = 0; i < MAX[id]; i++) {
    const g = id === 'rede' ? new THREE.Group() : peca(id);
    if (id === 'rede') { g.add(peca('nmea'), peca('conversor')); }
    g.visible = false; barco.add(g);
    const v = { id, i, g, on: false, fase: 'fora', t: 0, espera: 0, cabo: null, arco: null, desde: -9 };
    vagas.push(v);
  }
  const st = { aberto: false, rede: 'nenhuma', motores: 1, kit: false, bateria: false, vibs: 0, terms: 0, cams: 0 };
  let previa = null, foco = 'fora', agoraS = 0, mEntra2 = 0, camIdx = {};

  /* o que a central monitora sem equipamento novo: a bomba de porão do próprio barco (por cabo)
     e a temperatura e a umidade, medidas na própria central */
  const pontos = [
    { id: 'bomba', p: [-2.75, 0.52, 0.32], cabo: [[-2.75, 0.5, 0.32], [-2.86, 0.66, 0.12], [-2.84, 0.72, -0.5], [-2.66, 0.84, -1.05]] },
    { id: 'ambiente', p: [-2.2, 1.24, -1.1] },
    /* GPS e celular: perto de uma saída de ar, fora de caixa metálica */
    { id: 'gps', p: [-4.46, 1.58, -1.24], cabo: [[-4.24, 1.58, -1.26], [-4.1, 1.7, -1.34], [-3.6, 1.74, -1.36], [-3.0, 1.6, -1.3], [-2.94, 1.1, -1.2]] },
    /* tensão dos bancos lida na saída do carregador; o fio verde vai depois da chave geral */
    { id: 'baterias', p: [-4.36, 1.2, -0.6], cabo: [[-3.2, 0.96, -1.14], [-3.1, 0.86, -1.1], [-2.8, 0.88, -1.12]], rotulo: () => !st.bateria },
    { id: 'chave', p: [-3.25, 1.68, -1.12], cabo: [[-3.13, 1.63, -1.2], [-2.99, 1.5, -1.2], [-2.96, 1.14, -1.18]] },
    /* receptor sem fio plugado na entrada NMEA da central */
    { id: 'receptor', p: [-2.24, 0.82, -1.06], cabo: [[-2.24, 0.96, -1.08], [-2.3, 1.02, -1.12]], fim: [-2.37, 1.08, -1.18], se: () => st.rede === 'nmea' || st.rede === 'can' },
  ].map((o) => { const g = new THREE.Object3D(); g.position.set(...o.p); barco.add(g); return { ...o, i: 0, g, fase: 'fora', desde: -9, alvo: { e: o.id === 'gps' ? 0.4 : 0 }, fio: null }; });
  {
    const a = new Oficina(), preto = new THREE.MeshStandardMaterial({ color: '#202327', roughness: 0.45 });
    a.caixa([0.34, 0.075, 0.13], [0, 0, 0], preto, 0.03).cil(0.026, 0.026, 0.07, [0.2, 0, 0], M.aco, [0, 0, Math.PI / 2], 14);
    pontos.find((o) => o.id === 'gps').g.add(a.grupo());
    const r = peca('nmea'); r.scale.setScalar(0.32); pontos.find((o) => o.id === 'receptor').g.add(r);
    for (const o of pontos) o.g.visible = false;
  }
  function passoPontos(dt) {
    const base = vagas.some((v) => v.id === 'central' && v.on && v.fase === 'posta');
    for (const o of pontos) {
      const ok = base && (!o.se || o.se());
      if (ok && o.fase === 'fora') {
        o.fase = 'posta'; o.desde = agoraS; o.g.visible = true;
        if (o.cabo) {
          o.fio ||= mkCabo(); const c = new THREE.CatmullRomCurve3([...o.cabo, o.fim || NA_CENTRAL].map(naParede).map(V3), false, 'centripetal');
          o.fio.geometry.dispose(); o.fio.geometry = new THREE.TubeGeometry(c, 60, 0.017, 7); o.fio.userData.u.uCresce.value = 0; o.fio.visible = true;
          if (o.id === 'bomba' || o.id === 'gps') { o.g.getWorldPosition(vt); anel(vt, 0.32); }
        }
      } else if (!ok && o.fase !== 'fora') { o.fase = 'fora'; o.g.visible = false; if (o.fio) o.fio.visible = false; }
      if (o.fase !== 'posta') continue;
      if (o.fio) { const u = o.fio.userData.u.uCresce; u.value = Math.min(1, u.value + dt * 1.6); }
      /* pulso no ponto que está sendo mostrado de perto */
      const mostra = (o.id === 'bomba' && foco === 'porao') || (o.id === 'ambiente' && foco === 'central') || (o.id === 'gps' && foco === 'gps');
      if (mostra && Math.floor(agoraS / 1.5) !== Math.floor((agoraS - dt) / 1.5)) { if (o.id === 'ambiente') vt.set(...CENTRAL).applyMatrix4(barco.matrixWorld); else o.g.getWorldPosition(vt); anel(vt, o.id === 'ambiente' ? 0.55 : 0.32); }
    }
  }

  function pose(v) {
    const l = lugar(v.id, v.i, st); v.alvo = { p: V3(l.p), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(...l.r, 'YXZ')), e: l.e }; return l;
  }
  function ligarCabo(v) {
    const l = lugar(v.id, v.i, st);
    if (v.id === 'central') return;
    if (l.cabo) {
      v.cabo ||= mkCabo(); const c = new THREE.CatmullRomCurve3([...l.cabo, NA_CENTRAL].map(naParede).map(V3), false, 'centripetal');
      v.cabo.geometry.dispose(); v.cabo.geometry = new THREE.TubeGeometry(c, 60, 0.017, 7); v.cabo.userData.u.uCresce.value = 0; v.cabo.visible = true;
    } else {
      v.arco ||= mkArco(); const a = V3(l.p).add(new THREE.Vector3(0, v.id === 'vib' ? 0.36 : -0.12, 0)), b = v.id === 'rede' ? V3([-2.24, 0.9, -0.98]) : V3(CENTRAL).add(new THREE.Vector3(0, 0.1, 0.12)), m = a.clone().lerp(b, 0.5); m.y = Math.max(a.y, b.y) + (v.id === 'camera' ? 0.1 : 0.25); m.z += 0.25;
      v.curva = new THREE.QuadraticBezierCurve3(a, m, b); v.arco.visible = true;
    }
  }
  function ligar(v, on, ordem, tot = 1) {
    if (v.on === on) { if (on && v.fase === 'posta') { pose(v); v.reposiciona = true; if (v.arco || v.cabo) ligarCabo(v); } return; }
    v.on = on;
    if (on) { pose(v); v.fase = 'destaque'; v.t = 0; v.col = ordem; v.tot = tot; v.espera = PARADO ? 0 : ordem * 0.09; v.segura = tot > 1 ? 1.0 + ordem * 0.2 : previa === v.id ? 0.05 : 0.62; v.voo = 0.85; if (previa === v.id) previa = null; }
    else { v.fase = 'saindo'; v.t = 0; if (v.cabo) v.cabo.visible = false; if (v.arco) v.arco.visible = false; }
  }

  function atualizar() {
    const rede = st.rede === 'nmea' || st.rede === 'can';
    const q = { central: +st.kit, fumaca: +st.kit, alagamento: +st.kit, sirene: +st.kit, rede: +(st.kit && rede), bateria: +st.bateria, vib: st.vibs, termica: st.terms, camera: st.cams };
    const novas = vagas.filter((v) => !v.on && v.i < q[v.id]).length; let n = 0;
    for (const v of vagas) {
      const on = v.i < q[v.id];
      if (v.id === 'rede') { barco.userData.redeNmea.visible = st.rede === 'nmea'; v.g.children[0].visible = st.rede !== 'can'; v.g.children[1].visible = st.rede === 'can'; }
      if (on && !v.on) ligar(v, true, n++, novas); else ligar(v, on, 0);
    }
  }

  /* ---------- rótulos ---------- */
  /* quem vem primeiro ganha o espaço quando dois rótulos se encostam */
  const rot = [vagas[0], ...pontos, ...vagas.slice(1)].map((v) => { const el = document.createElement('div'); el.className = 'rot'; el.innerHTML = '<i></i><span></span>'; rotulosEl.appendChild(el); return { v, el, txt: el.querySelector('span') }; });
  const MOSTRA = { maquinas: ['central', 'bomba', 'ambiente', 'gps', 'baterias', 'chave', 'fumaca', 'alagamento', 'rede', 'bateria', 'vib', 'termica', 'sirene'], central: ['central', 'ambiente', 'fumaca', 'rede'], vib: ['vib'], motor: ['vib'], termica: ['termica'], bateria: ['bateria'], porao: ['bomba', 'alagamento'], gps: ['gps', 'central'], energia: ['baterias', 'chave', 'central'], camera: ['camera'], tudo: ['central', 'vib', 'termica', 'camera'] };
  const vt = new THREE.Vector3();
  function posRotulos() {
    const lista = MOSTRA[foco] || [], postos = [];
    for (const r of rot) {
      const v = r.v; let ver = !previa && (!v.rotulo || v.rotulo()) && v.fase === 'posta' && (agoraS - v.desde < 2.4 || (lista.includes(v.id) && v.i === 0));
      if (ver) {
        v.g.getWorldPosition(vt); if (v.id === 'vib') vt.y += 0.36; else if (v.id === 'termica' || v.id === 'camera') vt.y -= 0.1; else vt.y += v.alvo.e * 0.45;
        vt.project(camera); const x = (vt.x * 0.5 + 0.5) * w, y = (-vt.y * 0.5 + 0.5) * h;
        const lg = (r.txt.offsetWidth || NOMES[v.id].length * 7) + 16, esq = x + lg + 14 > w;
        const cx = esq ? x - lg : x, choca = postos.some((p) => Math.abs(p.y - y) < 26 && cx < p.x + p.l && cx + lg > p.x);
        if (x < 6 || x > w - 6 || y < 34 || y > h - 6 || choca) ver = false;
        else { postos.push({ x: cx, y, l: lg }); r.el.classList.toggle('esq', esq); r.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; const n = vagas.filter((o) => o.id === v.id && o.on).length; const t = traduz(v.id === 'rede' && st.rede === 'can' ? 'Conversor J1939' : NOMES[v.id]) + (n > 1 && !(agoraS - v.desde < 2.4 && v.i) ? ' ×' + n : ''); if (r.txt.textContent !== t) r.txt.textContent = t; }
      }
      r.el.classList.toggle('on', ver);
    }
  }

  /* ---------- câmera com amortecimento: nunca corta, sempre desliza ---------- */
  const cam = { a: new THREE.Vector3(-0.35, 2.2, 0), r: 34, th: -0.5, ph: 1.15, vA: new THREE.Vector3(), vr: 0, vth: 0, vph: 0 };
  let gira = 0, sobe = 0, auto = 0, w = 1, h = 1, margemB = 0;
  const alvoCam = () => {
    const q = QUADROS[foco] || QUADROS.tudo, t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), hu = h - margemB;
    const r = Math.max(q.l / ((w / h) * t), (q.h * 1.12) / (t * (hu / h))) * (w / h < 1 ? 0.96 : 1.04);
    return { a: q.a, r, th: q.th + gira + auto, ph: lim(q.ph + sobe, 0.7, 1.5) };
  };
  const mola = (x, v, alvo, k, dt) => { const e = Math.exp(-k * dt), d = x - alvo, j = (v + k * d) * dt; return [alvo + (d + j) * e, (v - k * j) * e]; };
  function moverCamera(dt) {
    const q = alvoCam(), k = PARADO ? 30 : 3.6;
    for (const [i, c] of ['x', 'y', 'z'].entries()) [cam.a[c], cam.vA[c]] = mola(cam.a[c], cam.vA[c], q.a[i], k, dt);
    [cam.r, cam.vr] = mola(cam.r, cam.vr, q.r, k, dt); [cam.th, cam.vth] = mola(cam.th, cam.vth, q.th, k + 1, dt); [cam.ph, cam.vph] = mola(cam.ph, cam.vph, q.ph, k + 1, dt);
    camera.position.setFromSphericalCoords(cam.r, cam.ph, cam.th).add(cam.a); camera.lookAt(cam.a); camera.updateMatrixWorld();
  }
  /* arrastar gira; no celular o gesto vertical continua rolando a página */
  canvas.style.touchAction = 'pan-y';
  let pega = null, giroPrevia = 0;
  canvas.addEventListener('pointerdown', (e) => { pega = { x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ok */ } });
  canvas.addEventListener('pointermove', (e) => { if (!pega) return; const dx = e.clientX - pega.x, dy = e.clientY - pega.y; pega = { x: e.clientX, y: e.clientY }; if (previa) giroPrevia += dx * 0.012; else { gira = lim(gira - dx * 0.007, -2.6, 2.6); sobe = lim(sobe - dy * 0.004, -0.5, 0.25); } });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { pega = null; });

  /* ---------- destaque: peça grande na frente da câmera ---------- */
  const qx = new THREE.Quaternion(), ex = new THREE.Euler(), mInv = new THREE.Matrix4(), mW = new THREE.Matrix4();
  function poseDestaque(id, giro, out, col = 0, tot = 1) {
    const P = POSE[id] || {}, d = 5, vh = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), vw = vh * (w / h), util = (h - margemB) / h;
    const cel = (vw * 0.94) / tot, e = Math.min(vh * util * 0.56, vw * 0.5, tot > 1 ? cel * 0.86 : 99) * (P.g || 0.9);
    ex.set(0.1 + (P.x || 0), (P.y || 0) + giro, 0, 'XYZ'); qx.setFromEuler(ex);
    out.q.copy(camera.quaternion).multiply(qx); out.e = e;
    out.p.set((col - (tot - 1) / 2) * cel, (P.dy || 0) * e + (vh * (1 - util)) / 2, (P.dz || 0) * e).add(new THREE.Vector3(0, 0, -d)).applyMatrix4(camera.matrixWorld);
    halo.position.y = ((vh * (1 - util)) / 2 / d) * 19; halo.scale.set((e / d) * 19 * (tot > 1 ? tot * 1.5 : 2.5), (e / d) * 19 * 2.5, 1);
    return out;
  }
  const camada = (g, n) => g.traverse((o) => o.layers.set(n));
  const D = { p: new THREE.Vector3(), q: new THREE.Quaternion(), e: 1 }, W = { p: new THREE.Vector3(), q: new THREE.Quaternion(), e: 1 };
  const vitrine = {}; let vitA = 0, vitId = null;
  function aplicar(g, p, q, e) { mW.compose(p, q, vt.set(e, e, e)).premultiply(mInv); mW.decompose(g.position, g.quaternion, g.scale); }

  /* ---------- laço ---------- */
  let pronto = false, abre = 0, visivel = true, ult = performance.now(), destaqueA = 0, lento = 0, dpr = 1, quadro = 0;
  function tamanho() {
    const r = canvas.getBoundingClientRect(); if (!r.width || !r.height || (r.width === w && r.height === h)) return;
    w = r.width; h = r.height; dpr = Math.min(window.devicePixelRatio || 1, w < 700 ? 2 : 1.75);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (pronto) { passo(0.0001); desenhar(); }   // mudar o tamanho limpa a tela: redesenha no mesmo quadro
  }
  new ResizeObserver(tamanho).observe(canvas); tamanho();
  new IntersectionObserver(([e]) => { const antes = visivel; visivel = e.isIntersecting; if (visivel && !antes) { ult = performance.now(); requestAnimationFrame(laco); } }).observe(canvas);

  function passo(dt) {
    agoraS += dt; uTempo.value = agoraS;
    /* abrir e fechar o casco */
    const alvo = st.aberto ? 1 : 0; abre = PARADO ? alvo : abre + Math.sign(alvo - abre) * Math.min(Math.abs(alvo - abre), dt / 1.25);
    uCorte.value = mix(CORTE_A - 0.02, CORTE_B, vaivem(abre)); uBrilho.value = Math.sin(Math.PI * abre) * 1.6 + abre * 0.1; agua.userData.u.uAbre.value = suave(abre);
    /* balanço leve */
    if (!PARADO) { barco.position.y = Math.sin(agoraS * 0.9) * 0.025; barco.rotation.x = Math.sin(agoraS * 0.7) * 0.008; barco.rotation.z = Math.sin(agoraS * 0.55 + 1) * 0.005; }
    auto = (foco === 'fora' || foco === 'tudo') && !PARADO ? Math.sin(agoraS * 0.22) * 0.2 : auto * Math.exp(-3 * dt);
    if (!pega) { gira *= Math.exp(-dt * 0.25); }
    moverCamera(dt); barco.updateMatrixWorld(); mInv.copy(barco.matrixWorld).invert();

    /* 1 ou 2 motores: o segundo entra deslizando */
    mEntra2 += ((st.motores === 2 ? 1 : 0) - mEntra2) * (1 - Math.exp(-5 * dt));
    motores.forEach((m, i) => { const s = mix(1, 0.74, mEntra2); m.scale.setScalar(i ? 0.74 : s); m.position.set(-0.12, mix(0, 0.1, mEntra2), i ? mix(-2.0, -0.6, mEntra2) : mix(0, 0.6, mEntra2)); m.visible = i === 0 || mEntra2 > 0.06; m.userData.helice.rotation.x += dt * 1.6; });
    uTermo.value += ((foco === 'termica' && vagas.some((v) => v.id === 'termica' && v.fase === 'posta') ? 1 : 0) - uTermo.value) * (1 - Math.exp(-3 * dt));
    M.domo.emissiveIntensity = 0.35 + 0.35 * Math.max(0, Math.sin(agoraS * 2.2)); M.led.color.set('#3F97FF').multiplyScalar(0.8 + 0.5 * Math.abs(Math.sin(agoraS * 2)));

    passoPontos(dt);
    let emDestaque = 0;
    for (const v of vagas) {
      if (v.fase === 'fora') continue;
      if (v.espera > 0) { v.espera -= dt; continue; }
      v.t += dt;
      if (v.fase === 'destaque') {
        if (PARADO) { v.t = 99; }
        const fim = v.segura + v.voo, a = sai(v.t / 0.35), p = vaivem((v.t - v.segura) / v.voo);
        poseDestaque(v.id, mix(-0.9, 0.35, sai(v.t / (v.segura + 0.3))), D, v.col, v.tot);
        W.p.copy(v.alvo.p).applyMatrix4(barco.matrixWorld); W.q.copy(barco.quaternion).multiply(v.alvo.q);
        const e = Math.exp(mix(Math.log(D.e * mix(0.5, 1, a)), Math.log(v.alvo.e), p));
        D.p.lerp(W.p, p); D.p.y += Math.sin(p * Math.PI) * 0.25; D.q.slerp(W.q, p);
        if (!v.g.visible) { v.g.visible = true; camada(v.g, 1); }
        if (p > 0.9 && v.g.children[0].layers.mask !== 1) camada(v.g, 0);
        aplicar(v.g, D.p, D.q, e); emDestaque = Math.max(emDestaque, a * (1 - suave((v.t - v.segura) / (v.voo * 0.7))));
        if (v.t >= fim) { v.fase = 'posta'; v.desde = agoraS; v.t = 0; camada(v.g, 0); v.g.position.copy(v.alvo.p); v.g.quaternion.copy(v.alvo.q); v.g.scale.setScalar(v.alvo.e); v.g.getWorldPosition(vt); if (v.id === 'termica' || v.id === 'camera') vt.y -= v.alvo.e * 0.5; if (v.id === 'vib') vt.y += 0.18; anel(vt, v.alvo.e * 0.75); ligarCabo(v); }
      } else if (v.fase === 'posta') {
        if (v.reposiciona) { const k = 1 - Math.exp(-7 * dt); v.g.position.lerp(v.alvo.p, k); v.g.quaternion.slerp(v.alvo.q, k); v.g.scale.setScalar(mix(v.g.scale.x, v.alvo.e, k)); if (v.g.position.distanceTo(v.alvo.p) < 0.002) v.reposiciona = false; }
        if (v.cabo) { const u = v.cabo.userData.u.uCresce; u.value = Math.min(1, u.value + dt * 1.6); }
        if (v.arco) v.arco.children.forEach((s, i) => { const u = (agoraS * 0.45 + i / 4 + v.i * 0.13) % 1; v.curva.getPoint(u, s.position); s.scale.setScalar(Math.sin(u * Math.PI) * Math.min(1, v.t * 2)); });
        if (v.id === 'vib' && foco === 'vib' && Math.floor(v.t / 1.3) !== Math.floor((v.t - dt) / 1.3)) { v.g.getWorldPosition(vt); anel(vt, 0.34); }
      } else if (v.fase === 'saindo') { const k = 1 - sai(v.t / 0.28); v.g.scale.setScalar(Math.max(0.001, (v.alvo?.e || 1) * k)); if (v.t > 0.28) { v.fase = 'fora'; v.g.visible = false; } }
    }
    /* prévia: a peça fica girando até o cliente decidir */
    if (previa && previa !== vitId) { if (vitId) vitrine[vitId].visible = false; vitId = previa; vitrine[vitId] ||= (() => { const g = peca(vitId); barco.add(g); camada(g, 1); return g; })(); vitrine[vitId].visible = true; giroPrevia = -0.5; vitA = Math.min(vitA, 0.2); }
    vitA += ((previa ? 1 : 0) - vitA) * (1 - Math.exp(-(previa ? 7 : 12) * dt));
    if (vitId) { if (!pega) giroPrevia += dt * 0.55 * (PARADO ? 0 : 1); const g = vitrine[vitId]; if (vitA < 0.03 && !previa) { g.visible = false; vitId = null; } else { poseDestaque(vitId, Math.sin(giroPrevia) * 0.75, D); aplicar(g, D.p, D.q, D.e * vitA); emDestaque = Math.max(emDestaque, vitA); } }
    destaqueA += (emDestaque - destaqueA) * (1 - Math.exp(-12 * dt)); veu.material.opacity = destaqueA * 0.66; halo.material.opacity = destaqueA * 0.62;

    for (const a of aneis) { a.userData.t += dt; const k = a.userData.t / 0.9; if (k > 1) { a.visible = false; continue; } a.quaternion.copy(camera.quaternion); a.scale.setScalar(a.userData.r * (0.35 + 1.1 * sai(k))); a.material.opacity = (1 - k) * 0.9; }
  }
  function desenhar() {
    renderer.clear(); camera.layers.set(0); renderer.render(scene, camera);
    if (destaqueA > 0.004 || vagas.some((v) => v.fase === 'destaque')) { camera.layers.set(2); renderer.render(scene, camera); renderer.clearDepth(); camera.layers.set(1); renderer.render(scene, camera); camera.layers.set(0); }
    posRotulos();
  }
  function laco(t) {
    if (!visivel) return;
    const bruto = (t - ult) / 1000; ult = t; const dt = lim(bruto, 0, 0.05);
    /* aparelho lento: baixa a resolução em vez de engasgar */
    if (++quadro > 40 && bruto < 0.2) { lento = lento * 0.95 + bruto * 0.05; if (lento > 0.03 && dpr > 1) { dpr = Math.max(1, dpr - 0.35); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); lento = 0.016; quadro = 0; } }
    passo(dt); desenhar(); requestAnimationFrame(laco);
  }
  atualizar(); pronto = true; requestAnimationFrame(laco);

  return {
    set(p) { Object.assign(st, p); atualizar(); },
    focar(q, opc = {}) { if (q !== foco) { gira = 0; sobe = 0; } foco = q; if (opc.margemB !== undefined) margemB = opc.margemB; },
    previa(id) { previa = id; },
    margem(px) { margemB = px; },
    /* adianta o tempo (usado para gerar imagens e testes) */
    avancar(s) { for (let i = 0; i < s * 60; i++) passo(1 / 60); desenhar(); },
    get estado() { return { ...st, foco, previa }; },
  };
}
