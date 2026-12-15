/* SAFEBOAT · LP "Monte seu SafeBoat" — fluxo, preço ao vivo, lead e fechamento. */
import * as PR from './precos.js';

const CONFIG = window.CONFIG || {};
const ZAP = CONFIG.zap || '5548991400063';
const SUPA_URL = 'https://ppdafbzlnjgggycecjhs.supabase.co';
const SUPA_KEY = 'sb_publishable_IN2C9q60_SfQjDgVwGCzrQ_vPCdoADp';   // chave pública, a mesma do safeboat.tech
const PIX = { chave: '52998441000128', nome: 'SAFEBOAT TECNOLOGIA LTDA', cidade: 'FLORIANOPOLIS' };

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const fmt = PR.fmt;
const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

/* ---------- estado ---------- */
const st = { motor: '', rede: 'nenhuma', modelo: '', motores: 1, bateria: false, cams: 0, vibs: 0, terms: 0, plano: 'mensal', inst: 'SB' };


/* UTMs guardadas na sessão */
const qs = new URLSearchParams(location.search);
const utm = {};
['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid'].forEach((k) => {
  const v = qs.get(k) || sessionStorage.getItem('sb_' + k);
  if (v) { utm[k] = v; sessionStorage.setItem('sb_' + k, v); }
});
const eventoOrigem = () => {
  const s = (utm.utm_source || '').toLowerCase();
  if (s.includes('ig') || s.includes('insta')) return 'instagram';
  if (utm.fbclid || s.includes('fb') || s.includes('face') || (utm.utm_medium || '').match(/cpc|paid|ads/i)) return 'ads';
  return 'outro';
};

/* ---------- 3D (carrega sem travar a página; se falhar, fica a imagem e o montador segue) ---------- */
let barco = null;
const cena = $('#cena');
import('./barco3d.js')
  .then((m) => { barco = m.criarBarco($('#cena3d'), $('#rotulos')); window.__barco = barco; cena.classList.add('viva'); if (quiz.hidden) demo.ligar(); else { sync3d(); barco.focar(focoAtual()); } })
  .catch((e) => { console.warn('3D indisponível', e); });
function sync3d() {
  if (!barco || quiz.hidden) return;
  barco.set({
    aberto: !!st.motor, rede: st.rede, motores: st.motores, kit: idx >= ORDEM.indexOf('montar'),
    bateria: st.bateria, vibs: st.vibs, terms: st.terms, cams: st.cams,
  });
}

/* ---------- hero: o barco se abre e recebe os equipamentos, um de cada vez ---------- */
const demo = (() => {
  const ZERO = { aberto: false, rede: 'nenhuma', motores: 1, kit: false, bateria: false, vibs: 0, terms: 0, cams: 0 };
  const CENAS = [
    { nome: 'Seu barco', txt: 'Vigiado 24 horas, mesmo parado na vaga.', foco: 'fora', set: ZERO, s: 2.6 },
    { nome: 'Central e sensores', txt: 'Porão, fumaça e baterias ligados numa central com rede celular própria.', foco: 'maquinas', set: { aberto: true, kit: true }, s: 6.4 },
    { nome: 'VIB, o ouvido do motor', txt: 'Sente a vibração e avisa antes de uma folga virar quebra.', foco: 'vib', set: { vibs: 1 }, s: 5 },
    { nome: 'Câmera térmica com IA', txt: 'Mostra quando algo esquenta fora do padrão.', foco: 'termica', set: { terms: 1 }, s: 5.6 },
    { nome: 'Câmeras ao vivo', txt: 'O barco no seu celular, inclusive no escuro.', foco: 'camera', set: { cams: 2 }, s: 4.8 },
    { nome: 'Tudo num app só', txt: 'E a IA responde no WhatsApp como está o barco.', foco: 'tudo', set: {}, s: 5 },
  ];
  const el = $('#legenda'); let n = 0, t = 0, on = false;
  el.innerHTML = '<div class="leg-txt"><b></b><span></span></div><div class="leg-pontos">' + CENAS.map((c, i) => `<button type="button" data-i="${i}" aria-label="${c.nome}"><i></i></button>`).join('') + '</div>';
  const pinta = () => { const c = CENAS[n]; const x = $('.leg-txt', el); x.classList.remove('entra'); void x.offsetWidth; x.classList.add('entra'); $('b', x).textContent = c.nome; $('span', x).textContent = c.txt; $$('button', el).forEach((b, i) => { b.classList.toggle('on', i === n); b.style.setProperty('--s', c.s + 's'); }); };
  function ir(i) {
    clearTimeout(t); n = (i + CENAS.length) % CENAS.length; pinta();
    if (!barco || !on) return;
    barco.set(Object.assign({}, ...CENAS.slice(0, n + 1).map((c) => c.set))); barco.focar(CENAS[n].foco);
    t = setTimeout(() => ir(n + 1), CENAS[n].s * 1000);
  }
  el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) ir(Number(b.dataset.i)); });
  pinta();
  return { ligar() { on = true; el.classList.add('viva'); if (barco) { barco.previa(null); barco.set(ZERO); } ir(0); }, parar() { on = false; clearTimeout(t); if (barco) barco.set(ZERO); } };
})();

/* ---------- kit base: o que cada peça faz ---------- */
const KIT = {
  'Central SAFEBOAT': { img: 'central', id: 'central', curto: 'Central', faz: 'Recebe todos os sensores e fala pela rede celular, sem depender do Wi-Fi da marina.' },
  'Sensor de fumaça': { img: 'fumaca', id: 'fumaca', curto: 'Fumaça', faz: 'Vai no teto da casa de máquinas, porque a fumaça sobe. Alerta imediato no app e no WhatsApp.' },
  'Sensor de alagamento': { img: 'alagamento', id: 'alagamento', curto: 'Alagamento', faz: 'Fica um palmo acima do fundo do porão e avisa quando a água sobe.' },
  'Sirene de alarme': { svg: 'img/eq/sirene.svg', id: 'sirene', curto: 'Sirene', faz: 'Soa a bordo quando um alarme dispara.' },
  'T NMEA': { img: 'nmea', id: 'nmea', curto: 'Leitor NMEA', faz: 'Vai na rede NMEA do barco e manda rotação, temperatura, pressão e consumo sem fio pra central.' },
  'Conversor J1939-NMEA': { img: 'conversor', id: 'conversor', curto: 'Conversor', faz: 'Vai no conector J1939 do motor e manda a telemetria sem fio pra central.' },
};

/* sem equipamento novo: o que a própria central já lê no barco */
const MONITORA = {
  energia: { foco: 'energia', nome: 'Baterias e chave geral', faz: 'A central lê a tensão de todos os bancos de bateria e avisa se a chave geral está ligada.' },
  bomba: { foco: 'porao', nome: 'Bomba de porão', faz: 'A central fica ligada à bomba de porão e mostra cada acionamento no app.' },
  ambiente: { foco: 'central', nome: 'Temperatura e umidade', faz: 'A própria central mede a temperatura e a umidade da casa de máquinas, 24 horas por dia.' },
  gps: { foco: 'gps', nome: 'Posição por GPS', faz: 'A antena leva o GPS e o sinal de celular da central. Você vê a posição do barco em tempo real, com alarme de âncora.' },
};

/* ---------- opcionais: todos na mesma tela ---------- */
const EXTRAS = [
  {
    id: 'vibs', tipo: 'qtd', max: PR.LIMITES.vibs, img: 'vib', peca: 'vib', foco: 'vib',
    nome: 'VIB, o ouvido do motor',
    gancho: 'Sente a vibração e avisa antes de desalinhamento ou folga virarem retífica.',
    preco: (n) => [PR.VIB.impl * n, PR.VIB.mensal * n], unidade: ['sensor', 'sensores'],
    det: ['Do tamanho de uma castanha, preso com ímã na caixa reversora', 'Aprende a vibração do seu motor e desconta o balanço do mar', 'Nota de saúde de 0 a 100 por motor, no app', 'Sem fio, bateria de cerca de 1 ano'],
    nota: 'Zero falso alarme em 280 testes de bancada e mar, em motores Volvo Penta e MAN (dado SafeBoat).',
    recom: () => st.motor === 'mecanico' ? 'Recomendado pro motor mecânico' : st.motores === 2 ? 'Indicado: um por motor' : '',
    padrao: () => st.motores,
  },
  {
    id: 'terms', tipo: 'qtd', max: PR.LIMITES.terms, img: 'termica', peca: 'termica', foco: 'termica',
    nome: 'Câmera térmica com IA',
    gancho: 'Olha a casa de máquinas 24 h e avisa, com imagem, quando algo esquenta demais.',
    preco: (n) => [PR.TERM.impl * n, n ? PR.TERM.mensal1 + PR.TERM.mensalAdic * (n - 1) : 0], unidade: ['câmera', 'câmeras'],
    det: ['Aprende a temperatura de cada equipamento parado, em lenta e em cruzeiro', 'Aponta onde está o problema: alternador, escape, mancal ou quadro', 'Alerta no mesmo app do VIB e dos sensores'],
    nota: 'Precisa de 12 V e Wi-Fi a bordo.',
    recom: () => st.motores === 2 ? 'Com 2 motores, o indicado são 4' : 'Indicado: 2 câmeras',
    padrao: () => st.motores * 2,
  },
  {
    id: 'cams', tipo: 'qtd', max: PR.LIMITES.cams, img: 'camera', peca: 'camera', foco: 'camera',
    nome: 'Câmeras ao vivo',
    gancho: 'Cabine, cockpit e casa de máquinas no celular, inclusive no escuro.',
    preco: (n) => [PR.CAMERA.impl * n, PR.CAMERA.mensal * n], unidade: ['câmera', 'câmeras'],
    det: ['Full HD com infravermelho pra noite', 'No mesmo app dos sensores', 'Instalação discreta, ligada à central'],
    nota: 'Precisa de internet a bordo (Starlink, por exemplo).',
    recom: () => '', padrao: () => 1,
  },
  {
    id: 'bateria', tipo: 'chave', max: 1, img: 'bateria', peca: 'bateria', foco: 'bateria',
    nome: 'Sensor de consumo de bateria',
    gancho: 'Além da tensão, que o kit já mede, mostra o consumo em amperes.',
    preco: () => [PR.BATERIA, 0],
    det: ['Consumo em amperes do banco de serviço', 'Histórico no app pra achar o consumidor escondido'],
    recom: () => '', padrao: () => 1,
  },
];
const valorExtra = (x) => x.id === 'bateria' ? (st.bateria ? 1 : 0) : st[x.id];
const setExtra = (x, v) => { if (x.id === 'bateria') st.bateria = v > 0; else st[x.id] = Math.max(0, Math.min(x.max, v)); };
const txtPreco = ([uma, mes]) => `<b>+ ${fmt(uma)}</b>` + (mes ? ` e ${fmt(mes)}/mês` : ' uma vez');

/* ver de perto: a peça vem pra frente da câmera; some ao soltar a tela por alguns segundos */
let perto = null, focoT = 0;
function verPeca(id) {
  perto = id; barco?.previa(id); clearTimeout(focoT);
  $$('#planoKit [data-peca]').forEach((b) => { const on = b.dataset.peca === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  marcarMonitora(null);
  const k = id && Object.values(KIT).find((v) => v.id === id);
  const f = $('#kitFaz'); f.textContent = k ? k.faz : ''; f.hidden = !k;
}
function marcarMonitora(id) { $$('#planoKit [data-ver]').forEach((b) => { const on = b.dataset.ver === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); }
function verMonitora(id) {
  verPeca(null); if (!id) { barco?.focar(focoAtual()); return; }
  marcarMonitora(id); const f = $('#kitFaz'); f.textContent = MONITORA[id].faz; f.hidden = false; focarUmPouco(MONITORA[id].foco);
}
function focarUmPouco(f) { if (!barco) return; barco.focar(f); clearTimeout(focoT); focoT = setTimeout(() => { if (tela() === 'montar') barco.focar('maquinas'); }, 6500); }

function montarExtras() {
  $('#extras').innerHTML = EXTRAS.map((x) => `
    <article class="extra" data-x="${x.id}">
      <img src="img/mini/${x.img}.webp" alt="" width="76" height="76">
      <div class="extra-txt">
        <h4>${x.nome}</h4><p>${x.gancho}</p>
        <small class="recom" data-recom hidden></small>
      </div>
      <div class="extra-pe">
        <span class="extra-preco" data-preco></span>
        <button type="button" class="add" data-add>Adicionar</button>
        <div class="qtd" data-qtd hidden><button type="button" data-menos aria-label="Tirar: ${x.nome}">−</button><output></output><button type="button" data-mais aria-label="Adicionar mais: ${x.nome}">+</button></div>
      </div>
      <details class="extra-det"><summary>Como funciona</summary><ul>${x.det.map((i) => `<li>${i}</li>`).join('')}</ul>${x.nota ? `<p>${x.nota}</p>` : ''}</details>
    </article>`).join('');
  $$('#extras .extra').forEach((el) => {
    const x = EXTRAS.find((e) => e.id === el.dataset.x), det = $('.extra-det', el);
    const muda = (v) => {
      const antes = valorExtra(x); setExtra(x, v); if (valorExtra(x) === antes) return;
      render(); if (perto) verPeca(null); focarUmPouco(x.foco);
      dl({ event: 'extra_alterado', form_id: CONFIG.formId, extra: x.id, qtd: valorExtra(x) });
    };
    $('[data-add]', el).addEventListener('click', () => { muda(Math.min(x.max, x.padrao())); $('[data-mais]', el).focus({ preventScroll: true }); });
    $('[data-mais]', el).addEventListener('click', () => muda(valorExtra(x) + 1));
    $('[data-menos]', el).addEventListener('click', () => { muda(valorExtra(x) - 1); if (!valorExtra(x)) $('[data-add]', el).focus({ preventScroll: true }); });
    $('img', el).addEventListener('click', () => { det.open = !det.open; });
    det.addEventListener('toggle', () => {
      if (det.open) { $$('#extras .extra-det').forEach((d) => { if (d !== det) d.open = false; }); verPeca(x.peca); dl({ event: 'como_funciona', form_id: CONFIG.formId, extra: x.id }); }
      else if (perto === x.peca) verPeca(null);
    });
  });
}

/* ---------- o que fica monitorado (mesma lista do safeboat.tech) ---------- */
function gruposMonit() {
  const g = [['Embarcação · 24 h', ['Rastreio e posição em tempo real', 'Alarme de âncora e cerca virtual', 'Acionamentos da bomba de porão', 'Alarme de alagamento', 'Alarme de fumaça', 'Tensão de todos os bancos de bateria', 'Posição da chave geral', 'Temperatura e umidade da casa de máquinas']]];
  if (PR.temRede(st)) g.push(['Motores · ' + (st.rede === 'can' ? 'rede CAN convertida' : 'rede NMEA'), ['Horímetro automático', 'Rotação (RPM)', 'Pressão e temperatura de óleo', 'Temperatura de arrefecimento', 'Pressão de combustível e de turbina', 'Consumo instantâneo e por trajeto', 'Níveis de tanques']]);
  if (st.vibs) g.push(['Saúde do motor · VIB', ['Nota de saúde 0–100 por motor', 'Alinhamento motor × eixo', 'Fixação e coxins', 'Combustão e injetores', 'Rolamentos e reversora', 'Hélice e eixo'].concat(st.rede === 'nenhuma' ? ['RPM e horímetro estimados pela vibração'] : [])]);
  if (st.terms) g.push(['Praça de máquinas · térmica', ['Temperatura de cada equipamento, 24 h', 'Normal aprendido por regime', 'Alerta com imagem térmica no app']]);
  const ex = []; if (st.cams) ex.push(st.cams + '× câmera ao vivo, com visão noturna'); if (st.bateria) ex.push('Consumo em amperes do banco de serviço');
  if (ex.length) g.push(['Extras', ex]);
  return g;
}

const IMG_KIT = {
  'Central SAFEBOAT': 'img/mini/central.webp', 'Sensor de fumaça': 'img/mini/fumaca.webp', 'Sensor de alagamento': 'img/mini/alagamento.webp',
  'T NMEA': 'img/mini/nmea.webp', 'Conversor J1939-NMEA': 'img/mini/conversor.webp', 'Sensor de consumo de bateria': 'img/mini/bateria.webp',
  'Câmera Wi-Fi Full HD': 'img/mini/camera.webp', 'VIB · sensor de vibração': 'img/mini/vib.webp', 'Câmera térmica com IA': 'img/mini/termica.webp', 'Sirene de alarme': 'img/eq/sirene.svg',
};
const contarKit = (lista) => { const c = {}; lista.filter((n) => n !== 'Cabo NMEA').forEach((n) => { c[n] = (c[n] || 0) + 1; }); return Object.entries(c); };
const figKit = ([n, q]) => `<figure>${IMG_KIT[n] ? `<img src="${IMG_KIT[n]}" alt="" loading="lazy">` : '<span class="sem-img">+</span>'}<figcaption>${q > 1 ? q + '× ' : ''}${n}</figcaption></figure>`;
function montarFolha() {
  const m = PR.MOTORES[st.motor] || PR.MOTORES.naosei;
  $('#folhaBarco').textContent = m.plano + ' · ' + m.resumo + (st.modelo ? ' · ' + st.modelo : '') + ' · ' + st.motores + (st.motores > 1 ? ' motores' : ' motor');
  $('#folhaKit').innerHTML = contarKit(PR.kitAtual(st)).map(figKit).join('');
  $('#folhaMonit').innerHTML = '<div class="monit-grade">' + gruposMonit().map(([t, i]) => `<div><b>${t}</b><ul>${i.map((x) => `<li>${x}</li>`).join('')}</ul></div>`).join('') + '</div>';
  $('#propData').textContent = new Date().toLocaleDateString('pt-BR');
}

/* ---------- render geral ---------- */
let ultimoHoje = '', kitPintado = '';
function render() {
  $('#quizPreco').classList.toggle('vazio', !st.motor);
  if (st.motor) {
    const hoje = fmt(PR.aPagarHoje(st)), elH = $('#hudHoje'); elH.textContent = hoje;
    if (hoje !== ultimoHoje) { elH.classList.remove('pisca'); void elH.offsetWidth; elH.classList.add('pisca'); }
    $('#hudAssin').textContent = fmt(PR.assinatura(st)) + PR.PLANOS[st.plano].sufixo; ultimoHoje = hoje;
    $('#planoNome').textContent = PR.MOTORES[st.motor].plano;
    if (kitPintado !== st.rede) {
      kitPintado = st.rede;
      $('#planoKit').innerHTML = '<div class="kit-fila">' + contarKit(PR.REDES[st.rede].kit).map(([n]) => { const k = KIT[n]; return `<button type="button" data-peca="${k.id}" aria-pressed="false"><img src="${k.svg || `img/mini/${k.img}.webp`}" alt="" width="64" height="64"><span>${k.curto}</span></button>`; }).join('') + '</div><div class="monitora"><span>A central também monitora</span>' + Object.entries(MONITORA).map(([id, m]) => `<button type="button" data-ver="${id}" aria-pressed="false">${m.nome}</button>`).join('') + '</div><p class="kit-faz" id="kitFaz" aria-live="polite" hidden></p>';
      $$('#planoKit [data-ver]').forEach((b) => b.addEventListener('click', () => { $$('#extras .extra-det').forEach((d) => { d.open = false; }); verMonitora(b.classList.contains('on') ? null : b.dataset.ver); }));
      $$('#planoKit [data-peca]').forEach((b) => b.addEventListener('click', () => { $$('#extras .extra-det').forEach((d) => { d.open = false; }); verPeca(perto === b.dataset.peca ? null : b.dataset.peca); }));
    }
  }
  $$('#extras .extra').forEach((el) => {
    const x = EXTRAS.find((e) => e.id === el.dataset.x), v = valorExtra(x);
    el.classList.toggle('on', v > 0);
    $('[data-add]', el).hidden = v > 0; $('[data-qtd]', el).hidden = !v; $('output', el).textContent = v;
    $('[data-mais]', el).disabled = v >= x.max;
    $('[data-preco]', el).innerHTML = txtPreco(x.preco(v || 1));
    const r = $('[data-recom]', el), txt = x.recom(); r.hidden = !txt; r.textContent = txt;
  });
  $('#instPreco').textContent = fmt(PR.instCalc(st));
  $('#pvMensal').textContent = fmt(PR.assinatura(st, 'mensal')) + '/mês';
  $('#pvAnual').textContent = fmt(PR.assinatura(st, 'anual')) + '/ano';
  const lin = (a, b) => `<div class="lin"><span>${a}</span><b>${b}</b></div>`;
  $('#folhaTotais').innerHTML =
    lin('Ativação do kit (equipamento em comodato)', fmt(PR.implTotal(st))) +
    lin(st.inst === 'SB' ? 'Instalação pela rede SafeBoat' : 'Instalação pelo seu instalador', st.inst === 'SB' ? fmt(PR.instTotal(st)) : 'sem custo') +
    (st.plano === 'anual' ? lin('Assinatura anual (12 meses pelo preço de 10)', fmt(PR.assinatura(st, 'anual'))) : '') +
    `<div class="grande"><div><small>Hoje, uma vez</small><b>${fmt(PR.aPagarHoje(st))}</b></div>` +
    (st.plano === 'mensal' ? `<div class="dir"><small>Depois</small><b>${fmt(PR.assinatura(st, 'mensal'))}/mês</b></div>` : '<div class="dir"><small>Próxima cobrança</small><b>em 12 meses</b></div>') + '</div>' +
    (st.motor === 'naosei' ? '<p class="folha-nota">Valor do kit base. Se a instalação confirmar rede de motor, o ajuste é combinado antes.</p>' : '');
  const t = tela();
  $('#qAvanca').textContent = t === 'dados' ? 'Ver meu orçamento' : 'Continuar';
  if (t === 'orcamento') montarFolha();
  sync3d();
}

/* ---------- montador: 5 passos ---------- */
const ORDEM = ['motor', 'motores', 'montar', 'fechar', 'dados', 'orcamento'];
const TOTAL = ORDEM.length - 1;   // a última tela é o orçamento
/* o CRM guarda o número do passo da versão de 10 telas: mantém a mesma escala */
const PASSO_CRM = { motor: 1, motores: 2, montar: 4, fechar: 9, dados: 10, orcamento: 11 };
const focoAtual = () => ({ motor: st.motor ? 'motor' : 'fora', motores: 'motor', montar: 'maquinas' }[tela()] || 'tudo');
$('#prog').innerHTML = '<i></i>'.repeat(TOTAL);
let idx = 0;
const tela = () => ORDEM[idx];
const passo = () => PASSO_CRM[tela()];   // vai pro CRM no parcial
const quiz = $('#montar');

function abrirQuiz(origem) {
  if (!quiz.hidden) return;
  demo.parar(); quiz.hidden = false; $('#palco').appendChild(cena);
  document.documentElement.classList.add('quiz-aberto');
  history.pushState({ quiz: 1 }, '', '#orcamento');
  mostrar(idx, false);
  dl({ event: 'cta_orcamento', form_id: CONFIG.formId, origem });
}
function fecharQuiz(viaHistorico) {
  quiz.hidden = true;
  document.documentElement.classList.remove('quiz-aberto');
  clearTimeout(focoT); $('#heroCena').prepend(cena); demo.ligar();
  if (!viaHistorico && history.state && history.state.quiz) history.back();
}
$$('[data-orc]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); abrirQuiz(a.dataset.orc); }));
$('#quizFechar').addEventListener('click', () => fecharQuiz(false));
window.addEventListener('popstate', () => { if (!quiz.hidden) fecharQuiz(true); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !quiz.hidden) fecharQuiz(false); });

const verPecaSeguro = () => { if (perto) verPeca(null); $$('#extras .extra-det').forEach((d) => { d.open = false; }); };
function mostrar(n, animar = true) {
  idx = Math.max(0, Math.min(ORDEM.length - 1, n));
  const t = tela();
  $$('.tela').forEach((el) => { el.hidden = el.dataset.t !== t; if (!el.hidden && animar) { el.classList.remove('entra'); void el.offsetWidth; el.classList.add('entra'); } });
  const pg = $('#prog'); pg.setAttribute('aria-valuenow', Math.min(idx + 1, TOTAL)); pg.setAttribute('aria-valuetext', t === 'orcamento' ? 'Orçamento pronto' : `Passo ${idx + 1} de ${TOTAL}`);
  $$('i', pg).forEach((i, k) => { i.className = k < idx ? 'feito' : k === idx ? 'on' : ''; });
  $('#qVoltar').style.visibility = idx === 0 || t === 'orcamento' ? 'hidden' : 'visible';
  $('#quizRodape').hidden = t === 'orcamento';
  quiz.dataset.t = t; verPecaSeguro(); clearTimeout(focoT); barco?.focar(focoAtual());
  $('.telas').scrollTop = 0;
  render();
  enviarParcial();
  if (t === 'orcamento') dl({ event: 'proposta_vista', form_id: CONFIG.formId });
  dl({ event: 'quiz_tela', form_id: CONFIG.formId, tela: t, n: idx + 1 });
}
function valida() {
  const t = tela();
  if (t === 'motor') {
    if (!st.motor) { aviso('Escolha como é o motor. Se não souber, toque em “Não sei dizer”.'); return false; }
    if (st.motor === 'can' && st.modelo.length < 3) { aviso('Informe a marca e o modelo do motor: a equipe confirma o protocolo antes de ir ao barco.'); $('#inModelo').focus(); return false; }
  }
  if (t === 'motores' && !st.motoresEscolhido) { aviso('Toque em 1 ou 2 motores.'); return false; }
  return true;
}
function avancar() {
  if (tela() === 'dados') { $('#formLead').requestSubmit(); return; }
  if (!valida()) return;
  mostrar(idx + 1);
}
$('#qAvanca').addEventListener('click', () => { clearTimeout(irT); avancar(); });
$('#qVoltar').addEventListener('click', () => { clearTimeout(irT); mostrar(idx - 1); });
$('#btnRefazer').addEventListener('click', () => { concluiu = false; $('#pagamento').hidden = true; mostrar(ORDEM.indexOf('montar')); });
let avisoT, irT;   // irT: avanço automático depois de uma escolha única
function aviso(txt) {
  let el = $('#quizAviso'); if (!el) { el = document.createElement('p'); el.id = 'quizAviso'; el.className = 'quiz-aviso'; $('.painel').appendChild(el); }
  el.textContent = txt; el.classList.add('on'); clearTimeout(avisoT); avisoT = setTimeout(() => el.classList.remove('on'), 3200);
}

/* motor */
$('#opMotor').addEventListener('click', (e) => {
  const b = e.target.closest('.opcao'); if (!b) return;
  $$('#opMotor .opcao').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
  st.motor = b.dataset.motor; st.rede = PR.MOTORES[st.motor].rede;
  $('#boxModelo').hidden = st.motor !== 'can';
  barco?.focar('motor');
  render(); clearTimeout(irT);
  if (!sessionStorage.getItem('sb_iniciou')) { sessionStorage.setItem('sb_iniciou', '1'); dl({ event: 'configurador_iniciado', form_id: CONFIG.formId, motor: st.motor }); }
  if (st.motor === 'can') setTimeout(() => $('#boxModelo').scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50); else irT = setTimeout(avancar, 650);
});
$('#inModelo').addEventListener('input', (e) => { st.modelo = e.target.value.trim(); });
$('#inModelo').addEventListener('keydown', (e) => { if (e.key === 'Enter') avancar(); });
$('#segMotores').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  $$('#segMotores button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
  st.motores = Number(b.dataset.n); st.motoresEscolhido = true;
  EXTRAS.forEach((x) => { if (x.tipo === 'qtd' && st[x.id]) setExtra(x, st[x.id]); });
  render(); clearTimeout(irT); irT = setTimeout(avancar, 650);
});
/* instalação e plano */
const escolha = (sel, chave) => $(sel).addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  $$(sel + ' button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
  st[chave] = b.dataset[chave]; render();
});
escolha('#escInst', 'inst'); escolha('#escPlano', 'plano');

/* ---------- WhatsApp ---------- */
const zapLink = (txt) => 'https://wa.me/' + ZAP + '?text=' + encodeURIComponent(txt);
$$('[data-zap]').forEach((a) => a.addEventListener('click', () => {
  a.href = zapLink(st.motor ? 'Olá! Estou montando meu SafeBoat no site e quero falar com um especialista.\n\n' + resumoTexto() : 'Olá! Quero entender como o SafeBoat funciona no meu barco.');
  dl({ event: 'clique_whatsapp', form_id: CONFIG.formId, origem: a.dataset.zap });
}));

/* ---------- resumo (vai pro CRM e pro WhatsApp) ---------- */
let propostaRef = null;
function resumoTexto() {
  const m = PR.MOTORES[st.motor] || PR.MOTORES.naosei;
  return 'ORÇAMENTO SAFEBOAT · feito na LP' +
    (propostaRef ? '\nOrçamento Nº ' + String(propostaRef.numero).padStart(4, '0') : '') +
    '\nKit: ' + m.plano + ' (' + m.resumo + ')' + (st.modelo ? ' · motor ' + st.modelo : '') +
    '\nMotores: ' + st.motores +
    '\nItens: ' + PR.kitAtual(st).join(', ') +
    '\nAtivação (comodato): ' + fmt(PR.implTotal(st)) +
    '\nInstalação: ' + (st.inst === 'SB' ? 'rede SafeBoat · ' + fmt(PR.instTotal(st)) : 'instalador do cliente (kit enviado)') +
    '\nAssinatura: ' + fmt(PR.assinatura(st)) + PR.PLANOS[st.plano].sufixo + ' (' + st.plano + ')' +
    '\nHoje: ' + fmt(PR.aPagarHoje(st)) +
    (Object.keys(utm).length ? '\nCampanha: ' + Object.entries(utm).map(([k, v]) => k + '=' + v).join(' ') : '');
}

/* ---------- CRM da SafeBoat (mesmas RPCs do safeboat.tech/contratar.html) ---------- */
const SID = sessionStorage.getItem('sb_sid') || (() => { const v = crypto.randomUUID ? crypto.randomUUID() : 'sid' + Date.now() + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('sb_sid', v); return v; })();
const rpc = (fn, body) => fetch(SUPA_URL + '/rest/v1/rpc/' + fn, {
  method: 'POST', keepalive: true,
  headers: { 'content-type': 'application/json', apikey: SUPA_KEY, authorization: 'Bearer ' + SUPA_KEY },
  body: JSON.stringify(body),
});
const contato = () => ({ nome: $('#inNome').value.trim(), tel: $('#inTel').value.trim(), email: $('#inEmail').value.trim(), barco: $('#inBarco').value.trim(), cidade: $('#inCidade').value.trim() });
let concluiu = false, parcialTimer = null;
/* quem começa a preencher e não conclui entra como parcial pra equipe abordar */
function enviarParcial() {
  if (concluiu) return;
  const d = contato();
  if (!(d.nome.length >= 2 || d.tel.replace(/\D/g, '').length >= 10 || d.email.includes('@'))) return;
  rpc('landing_parcial', { p_sid: SID, p_nome: d.nome, p_tel: d.tel, p_email: d.email, p_barco: d.barco, p_cidade: d.cidade, p_passo: passo(), p_resumo: resumoTexto(), p_evento: eventoOrigem() }).catch(() => {});
}
/* telefone se formata sozinho; teclado aberto no celular recolhe o 3D */
$('#inTel').addEventListener('input', (e) => { const el = e.target; if (el.selectionStart !== el.value.length) return; const d = el.value.replace(/\D/g, '').replace(/^55(?=\d{10,})/, '').slice(0, 11); el.value = d.length < 3 ? d : `(${d.slice(0, 2)}) ` + (d.length > 10 ? d.slice(2, 7) + '-' + d.slice(7) : d.length > 6 ? d.slice(2, 6) + '-' + d.slice(6) : d.slice(2)); });
quiz.addEventListener('focusin', (e) => quiz.classList.toggle('digitando', e.target.matches('input:not([type=checkbox])')));
['inNome', 'inTel', 'inEmail', 'inBarco', 'inCidade'].forEach((i) => $('#' + i).addEventListener('input', () => { clearTimeout(parcialTimer); parcialTimer = setTimeout(enviarParcial, 1500); }));

async function gravarLeadEProposta(d) {
  try {
    const r = await rpc('landing_lead', { p_nome: d.nome, p_tel: d.tel, p_email: d.email, p_barco: d.barco, p_cidade: d.cidade, p_evento: eventoOrigem(), p_notas: resumoTexto(), p_sid: SID });
    const leadId = r.ok ? await r.json() : null;
    if (!leadId) return null;
    const p = await rpc('landing_proposta', { p_lead_id: leadId, p_cliente: d.nome, p_barco: d.barco, p_rede: st.rede, p_valor: PR.implBase(st), p_kit: PR.kitProposta(st) });
    if (p.ok) { const j = await p.json(); if (j && j.numero && j.token) return j; }
  } catch (e) { /* sem CRM, o WhatsApp cobre: a proposta segue na tela */ }
  return null;
}

/* ---------- dataLayer ---------- */
window.dataLayer = window.dataLayer || [];
function dl(o) { window.dataLayer.push(o); }

/* ---------- envio (Regra 6: lead_gerado só depois da validação) ---------- */
$('#formLead').addEventListener('submit', (e) => {
  e.preventDefault();
  const d = contato();
  const erro = $('#erroForm');
  const tel = d.tel.replace(/\D/g, '');
  if (d.nome.length < 2) { erro.textContent = 'Informe seu nome.'; erro.hidden = false; $('#inNome').focus(); return; }
  if (tel.length < 10 || tel.length > 13) { erro.textContent = 'Informe um WhatsApp válido, com DDD.'; erro.hidden = false; $('#inTel').focus(); return; }
  if (d.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) { erro.textContent = 'Confira o e-mail, ou deixe em branco.'; erro.hidden = false; $('#inEmail').focus(); return; }
  erro.hidden = true;
  concluiu = true; clearTimeout(parcialTimer);
  const btn = $('#qAvanca'); btn.disabled = true; btn.textContent = 'Montando…';

  /* o envio do lead nunca segura a tela: dispara e segue */
  const envio = gravarLeadEProposta(d).then((ref) => { if (ref) { propostaRef = ref; atualizarNumero(); } });

  let mostrou = false;
  function go() {
    if (mostrou) return;
    mostrou = true;
    mostrarFechamento(d);
  }
  window.dataLayer.push({
    event: 'lead_gerado',
    form_id: CONFIG.formId,
    pagina: location.pathname,
    utm_source: utm.utm_source || '',
    utm_medium: utm.utm_medium || '',
    utm_campaign: utm.utm_campaign || '',
    valor_hoje: PR.aPagarHoje(st),
    plano: st.plano,
    eventCallback: go,
    eventTimeout: 1500,
  });
  setTimeout(go, 1800);   // GTM bloqueado ou lento nunca segura a proposta
  window.__envioLead = envio;
});

function primeiroNome(n) { return n.split(/\s+/)[0]; }
function mostrarFechamento(d) {
  $('#qAvanca').disabled = false;
  $('#fecharOk').innerHTML = '<b>' + esc(primeiroNome(d.nome)) + ', seu orçamento está pronto.</b> Fale com um especialista pra tirar dúvidas e agendar a instalação. Ele recebe tudo já preenchido.';
  mostrar(ORDEM.indexOf('orcamento'));
  atualizarNumero();
}
function atualizarNumero() {
  if (propostaRef) $('#propNum').textContent = 'Nº ' + String(propostaRef.numero).padStart(4, '0');
  const d = contato();
  $('#btnZap').href = zapLink('Olá! Fiz meu orçamento do SafeBoat no site e quero falar com um especialista.\n\nNome: ' + d.nome + '\n' + resumoTexto());
  if (!$('#pagamento').hidden) montarPagamento();
}
$('#btnZap').addEventListener('click', () => dl({ event: 'clique_whatsapp', form_id: CONFIG.formId, origem: 'proposta' }));
$('#btnPagar').addEventListener('click', () => {
  const p = $('#pagamento'); p.hidden = !p.hidden;
  $('#btnPagar').textContent = p.hidden ? 'Prefiro pagar agora' : 'Fechar pagamento';
  if (!p.hidden) { montarPagamento(); dl({ event: 'pagamento_aberto', form_id: CONFIG.formId, valor_hoje: PR.aPagarHoje(st) }); p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
});

/* ---------- pagamento: mesmas tabelas Mercado Pago e PIX do safeboat.tech ---------- */
/* pagamentos.js declara as tabelas com const num script clássico: ficam no escopo global, não em window */
const TABELAS = () => ({
  MP_PLANOS: typeof MP_PLANOS !== 'undefined' ? MP_PLANOS.full : {},   // eslint-disable-line no-undef
  MP_IMPL: typeof MP_IMPL !== 'undefined' ? MP_IMPL : {},              // eslint-disable-line no-undef
  MP_ANUAL: typeof MP_ANUAL !== 'undefined' ? MP_ANUAL : {},           // eslint-disable-line no-undef
});
const mp = (tab, v) => TABELAS()[tab][Number(v).toFixed(2)] || null;
function normAscii(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7E]/g, '').toUpperCase(); }
function crc16(s) { let c = 0xFFFF; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; } return c.toString(16).toUpperCase().padStart(4, '0'); }
function pixPayload(valor, txid) {
  const f = (id, v) => id + String(v.length).padStart(2, '0') + v;
  let pl = f('00', '01') + f('26', f('00', 'br.gov.bcb.pix') + f('01', PIX.chave)) + f('52', '0000') + f('53', '986') + f('54', Number(valor).toFixed(2));
  pl += f('58', 'BR') + f('59', normAscii(PIX.nome).slice(0, 25)) + f('60', normAscii(PIX.cidade).slice(0, 15)) + f('62', f('05', txid.slice(0, 25))) + '6304';
  return pl + crc16(pl);
}
let aceitou = false;
function montarPagamento() {
  const box = $('#pagamento');
  const impl = PR.unicoTotal(st), mensal = PR.assinatura(st, 'mensal'), anual = PR.assinatura(st, 'anual');
  const contrato = propostaRef ? `https://safeboat.tech/proposta/termos-b2c.html?p=${propostaRef.numero}-${propostaRef.token}` : 'https://safeboat.tech/contratar.html';
  let h = `<label class="pg-aceite"><input type="checkbox" id="pgAceite" ${aceitou ? 'checked' : ''}> <span>Li e aceito o <a href="${contrato}" target="_blank" rel="noopener">contrato de serviço SafeBoat</a>${propostaRef ? ', já preenchido com a proposta Nº ' + String(propostaRef.numero).padStart(4, '0') : ''}.</span></label>`;
  if (!aceitou) { box.innerHTML = h; $('#pgAceite').addEventListener('change', (e) => { aceitou = e.target.checked; montarPagamento(); }); return; }
  const txid = 'SBLP' + Date.now().toString(36).toUpperCase();
  const valorPix = st.plano === 'mensal' ? impl : PR.aPagarHoje(st);
  if (st.plano === 'mensal') {
    const rec = mp('MP_PLANOS', mensal), imp = mp('MP_IMPL', impl);
    h += `<div class="pg-bloco"><h4>1 · Assinatura mensal no cartão</h4><div class="v">${fmt(mensal)}/mês</div>` +
      (rec ? `<p>Débito automático pelo Mercado Pago, sem comprometer o limite. A recorrência só começa depois da instalação.</p><a class="btn btn-tinta" href="${rec}" target="_blank" rel="noopener" data-pg="assinatura">Ativar no cartão</a>`
        : `<p>Pra esta combinação, a equipe manda o link da assinatura (${fmt(mensal)}/mês) pelo WhatsApp logo depois do pagamento da ativação.</p>`) + '</div>';
    h += `<div class="pg-bloco"><h4>2 · ${PR.instTotal(st) ? 'Ativação + instalação' : 'Ativação'}, uma vez</h4><div class="v">${fmt(impl)}</div>` +
      (imp ? `<a class="btn btn-tinta" href="${imp}" target="_blank" rel="noopener" data-pg="ativacao">Pagar no cartão</a><p>ou no PIX:</p>` : '<p>No PIX:</p>');
  } else {
    const tot = PR.aPagarHoje(st), ano = mp('MP_ANUAL', tot);
    h += `<div class="pg-bloco"><h4>Pagamento único · ativação${PR.instTotal(st) ? ' + instalação' : ''} + 12 meses</h4><div class="v">${fmt(tot)}</div><p>Assinatura anual de ${fmt(anual)}, com 2 meses de cortesia.</p>` +
      (ano ? `<a class="btn btn-tinta" href="${ano}" target="_blank" rel="noopener" data-pg="anual">Pagar no cartão</a><p>Em 1x sem juros ou até 12x com juros da operadora. Ou no PIX:</p>` : '<p>No PIX:</p>');
  }
  const payload = pixPayload(valorPix, txid);
  h += `<div class="pg-pix"><div id="pgQr"></div><div><p>Favorecido: ${PIX.nome}</p><div class="pg-copia">${payload}</div><button type="button" class="btn btn-linha" id="pgCopia" style="color:var(--tinta);border-color:var(--papel-linha)">Copiar código PIX</button></div></div></div>`;
  h += `<p class="folha-nota">Pagou? <a id="pgComprovante" href="#" target="_blank" rel="noopener">Mande o comprovante no WhatsApp</a> e a equipe agenda a instalação em até 30 dias.</p>`;
  box.innerHTML = h;
  $('#pgAceite').addEventListener('change', (e) => { aceitou = e.target.checked; montarPagamento(); });
  if (window.qrcode) { const q = window.qrcode(0, 'M'); q.addData(payload); q.make(); $('#pgQr').innerHTML = q.createImgTag(4, 6); }
  $('#pgCopia').addEventListener('click', (e) => navigator.clipboard.writeText(payload).then(() => { e.target.textContent = 'Código copiado'; }));
  $('#pgComprovante').href = zapLink('Olá! Paguei meu SafeBoat pelo site e vou mandar o comprovante.\n\nNome: ' + contato().nome + '\n' + resumoTexto());
  $$('[data-pg]', box).forEach((a) => a.addEventListener('click', () => dl({ event: 'checkout_iniciado', form_id: CONFIG.formId, tipo: a.dataset.pg })));
}

/* ---------- início ---------- */
montarExtras();
render();
/* link direto do anúncio (…/#orcamento): já abre no montador; fechar leva pra página */
if (location.hash === '#orcamento') { history.replaceState(null, '', location.pathname + location.search); abrirQuiz('link'); }
/* celular: botão fixo quando a chamada do hero sai da tela */
{ const vis = new Set(), bar = $('#barraCta'), io = new IntersectionObserver((es) => { es.forEach((e) => vis[e.isIntersecting ? 'add' : 'delete'](e.target)); bar.classList.toggle('on', !vis.size); }); $$('#ctaHero, [data-orc="chamada"], [data-orc="time"]').forEach((b) => io.observe(b)); }
