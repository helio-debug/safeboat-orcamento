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

/* ---------- 3D (carrega sem travar a página; se falhar, o configurador segue) ---------- */
let barco = null;
const palco = $('#palco');
import('./barco3d.js')
  .then((m) => { barco = m.criarBarco($('#cena3d'), $('#rotulos')); window.__barco = barco; sync3d(); })
  .catch((e) => { console.warn('3D indisponível', e); palco.classList.add('sem3d'); });
function sync3d() {
  if (!barco) return;
  barco.set({
    modo: st.motor ? 'argila' : 'planta', rede: st.rede, motores: st.motores,
    bateria: st.bateria, vibs: st.vibs, terms: st.terms, cams: st.cams,
  });
}

/* ---------- opcionais: uma tela por extra ---------- */
const EXTRAS = [
  {
    id: 'vibs', tipo: 'qtd', max: 3, img: 'img/site/render-vib.png', foco: 'motor',
    nome: 'VIB · o ouvido do motor',
    pergunta: 'Quer saber da saúde do motor antes de ele quebrar?',
    gancho: 'Um sensor preso ao motor acompanha a vibração e avisa semanas antes de desalinhamento, folga de hélice ou mancal virarem retífica.',
    preco: (n) => `+ ${fmt(600 * n)} uma vez · + ${fmt(49.9 * n)}/mês`, unidade: ['sensor', 'sensores'],
    det: ['Do tamanho de uma castanha, preso com ímã na caixa reversora', 'Aprende a vibração do seu motor e desconta o balanço do mar', 'Nota de saúde de 0 a 100 por motor, no app', 'Sem fio, bateria de cerca de 1 ano'],
    nota: 'Zero falso alarme em 280 testes de bancada e mar, em motores Volvo Penta e MAN (dado SafeBoat).',
    recom: () => st.motor === 'mecanico' ? 'Recomendado pro motor mecânico: é a telemetria preditiva dele' : st.motores === 2 ? 'Um por motor' : '',
    padrao: () => st.motores,
  },
  {
    id: 'terms', tipo: 'qtd', max: 6, img: 'img/site/render-termica.jpg', foco: 'motor',
    nome: 'Câmera térmica com IA',
    pergunta: 'Quer olhos térmicos na casa de máquinas?',
    gancho: 'Olha a praça de máquinas 24 h e avisa, com a imagem, quando algo esquenta fora do padrão.',
    preco: (n) => `+ ${fmt(990 * n)} uma vez · + ${fmt(n ? 49.9 + 25 * (n - 1) : 0)}/mês`, unidade: ['câmera', 'câmeras'],
    citacao: '115 °C é normal no coletor de escape e é sinal de incêndio no chicote elétrico. A IA sabe onde está olhando.',
    det: ['Aprende a temperatura de cada equipamento parado, em lenta e em cruzeiro', 'Aponta onde está o problema: alternador, escape, mancal ou quadro', 'Alerta no mesmo app do VIB e dos sensores'],
    nota: 'Precisa de 12 V e Wi-Fi a bordo.',
    recom: () => st.motores === 2 ? 'Com 2 motores, a SafeBoat indica 4 câmeras' : 'Recomendado pra motor de centro e casa de máquinas fechada',
    padrao: () => st.motores * 2,
  },
  {
    id: 'cams', tipo: 'qtd', max: 4, img: 'img/eq/camera-wifi-intelbras.png', foco: 'cabine',
    nome: 'Câmeras ao vivo',
    pergunta: 'Quer ver o barco ao vivo pelo celular?',
    gancho: 'Cabine, cockpit e casa de máquinas de onde você estiver, inclusive no escuro.',
    preco: (n) => `+ ${fmt(472.93 * n)} uma vez · + ${fmt(29.9 * n)}/mês`, unidade: ['câmera', 'câmeras'],
    det: ['Full HD com infravermelho pra noite', 'No mesmo app dos sensores', 'Instalação discreta, ligada à central'],
    nota: 'Precisa de internet a bordo (Starlink, por exemplo).',
    recom: () => '', padrao: () => 1,
  },
  {
    id: 'bateria', tipo: 'chave', img: 'img/site/hw-sensor-bateria.png', foco: 'popa',
    nome: 'Sensor de consumo de bateria',
    pergunta: 'Quer descobrir o que está drenando a bateria?',
    gancho: 'Mede a corrente no banco de serviço: além da tensão, que o kit base já mede, você vê o consumo em amperes.',
    preco: () => `+ ${fmt(400)}, uma vez`,
    det: ['Consumo em amperes do banco de serviço', 'Histórico no app pra achar o consumidor escondido'],
    recom: () => '', padrao: () => 1,
  },
];
const valorExtra = (x) => x.id === 'bateria' ? (st.bateria ? 1 : 0) : st[x.id];
const setExtra = (x, v) => { if (x.id === 'bateria') st.bateria = v > 0; else st[x.id] = Math.max(0, Math.min(x.max, v)); };

function montarExtras() {
  $('#telasExtras').innerHTML = EXTRAS.map((x) => `
    <div class="tela tela-extra" data-t="x-${x.id}" data-x="${x.id}" hidden>
      <p class="rotulo">Opcional</p>
      <h2>${x.pergunta}</h2>
      <div class="extra-vitrine${x.img.endsWith('.jpg') ? ' branco' : ''}"><img src="${x.img}" alt="${x.nome}" loading="lazy"></div>
      <h3 class="extra-nome">${x.nome}</h3>
      <p class="ajuda">${x.gancho}</p>
      <span class="recom" data-recom hidden></span>
      <div class="sim-nao">
        <button type="button" class="sn" data-sim>Quero incluir</button>
        <button type="button" class="sn" data-nao>Não preciso</button>
      </div>
      ${x.tipo === 'qtd' ? `<div class="qtd-linha" data-qtdl hidden><span>Quantos?</span><div class="qtd"><button type="button" data-menos aria-label="Tirar um">−</button><output>0</output><button type="button" data-mais aria-label="Pôr mais um">+</button></div></div>` : ''}
      <p class="extra-preco" data-preco></p>
      <details class="extra-det"><summary>Como funciona</summary>
        ${x.citacao ? `<blockquote>${x.citacao}</blockquote>` : ''}<ul>${x.det.map((i) => `<li>${i}</li>`).join('')}</ul>${x.nota ? `<p class="nota">${x.nota}</p>` : ''}
      </details>
    </div>`).join('');

  $$('.tela-extra').forEach((tela) => {
    const x = EXTRAS.find((e) => e.id === tela.dataset.x);
    const mudou = () => { escolheuExtra[x.id] = true; render(); barco?.focar(x.foco); };
    tela.querySelector('[data-sim]').addEventListener('click', () => {
      if (!valorExtra(x)) setExtra(x, Math.min(x.max || 1, x.padrao()));
      mudou();
      if (x.tipo === 'chave') setTimeout(avancar, 380);
    });
    tela.querySelector('[data-nao]').addEventListener('click', () => { setExtra(x, 0); mudou(); setTimeout(avancar, 280); });
    tela.querySelector('[data-mais]')?.addEventListener('click', () => { setExtra(x, valorExtra(x) + 1); mudou(); });
    tela.querySelector('[data-menos]')?.addEventListener('click', () => { setExtra(x, valorExtra(x) - 1); mudou(); });
    tela.querySelector('.extra-det').addEventListener('toggle', (e) => { if (e.target.open) dl({ event: 'como_funciona', form_id: CONFIG.formId, extra: x.id }); });
  });
}
const escolheuExtra = {};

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
  'Central SAFEBOAT': 'img/site/hw-central.png', 'Sensor de fumaça': 'img/site/hw-detector-fumaca.png', 'Sensor de alagamento': 'img/eq/boia-sensor-de-alagamento.jpg',
  'T NMEA': 'img/site/hw-leitor-nmea.png', 'Conversor J1939-NMEA': 'img/site/hw-conversor.png', 'Sensor de consumo de bateria': 'img/site/hw-sensor-bateria.png',
  'Câmera Wi-Fi Full HD': 'img/eq/camera-wifi-intelbras.png', 'VIB · sensor de vibração': 'img/site/render-vib.png', 'Câmera térmica com IA': 'img/site/render-termica.jpg', 'Sirene de alarme': 'img/eq/sirene.svg',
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
let ultimoHoje = '';
function render() {
  const hoje = st.motor ? fmt(PR.aPagarHoje(st)) : '—';
  const assin = st.motor ? fmt(PR.assinatura(st)) + PR.PLANOS[st.plano].sufixo : '—';
  const elH = $('#hudHoje'); elH.textContent = hoje;
  if (hoje !== ultimoHoje && st.motor) { elH.classList.remove('pisca'); void elH.offsetWidth; elH.classList.add('pisca'); }
  $('#hudAssin').textContent = assin; ultimoHoje = hoje;

  if (st.motor) {
    const m = PR.MOTORES[st.motor];
    $('#planoNome').textContent = m.plano;
    $('#planoResumo').textContent = m.resumo + ' · ' + st.motores + (st.motores > 1 ? ' motores' : ' motor') + (st.modelo ? ' · ' + st.modelo : '');
    $('#planoKit').innerHTML = contarKit(PR.REDES[st.rede].kit).map(figKit).join('');
    $('#planoValor').textContent = 'Ativação ' + fmt(PR.REDES[st.rede].valor) + ' · assinatura a partir de ' + fmt(PR.PLANOS.mensal.base) + '/mês';
  }
  $$('.tela-extra').forEach((tela) => {
    const x = EXTRAS.find((e) => e.id === tela.dataset.x);
    const v = valorExtra(x);
    tela.querySelector('[data-sim]').classList.toggle('on', v > 0);
    tela.querySelector('[data-nao]').classList.toggle('on', !v && !!escolheuExtra[x.id]);
    const ql = tela.querySelector('[data-qtdl]'); if (ql) { ql.hidden = !v; ql.querySelector('output').textContent = v; }
    tela.querySelector('[data-preco]').textContent = x.tipo === 'qtd' ? (v ? `${v} ${x.unidade[v > 1 ? 1 : 0]}: ${x.preco(v)}` : 'A partir de ' + x.preco(1)) : x.preco();
    const r = tela.querySelector('[data-recom]'); const txt = x.recom(); r.hidden = !txt; if (txt) r.textContent = txt;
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
  $('#qAvanca').textContent = t.startsWith('x-') ? (valorExtra(EXTRAS.find((x) => 'x-' + x.id === t)) ? 'Continuar' : 'Pular') : 'Continuar';
  if (t === 'orcamento') montarFolha();
  sync3d();
}

/* ---------- quiz: uma pergunta por tela ---------- */
const ORDEM = ['motor', 'motores', 'kit', ...EXTRAS.map((x) => 'x-' + x.id), 'inst', 'plano', 'dados', 'orcamento'];
const TOTAL = ORDEM.length - 1;   // a última tela é o orçamento
const FOCO = { motor: 'motor', motores: 'motor', kit: 'tudo', inst: 'tudo', plano: 'tudo', dados: 'proposta', orcamento: 'proposta' };
const HUD = { motor: 'Casa de máquinas · seu barco', motores: 'Casa de máquinas · seu barco', kit: 'Seu kit', inst: 'Seu SafeBoat montado', plano: 'Seu SafeBoat montado', dados: 'Seu SafeBoat montado', orcamento: 'Seu SafeBoat montado' };
let idx = 0;
const tela = () => ORDEM[idx];
const passo = () => idx + 1;   // vai pro CRM no parcial
const quiz = $('#montar');

function abrirQuiz(origem) {
  quiz.hidden = false;
  document.documentElement.classList.add('quiz-aberto');
  history.pushState({ quiz: 1 }, '', '#orcamento');
  mostrar(idx, false);
  dl({ event: 'cta_orcamento', form_id: CONFIG.formId, origem });
}
function fecharQuiz(viaHistorico) {
  quiz.hidden = true;
  document.documentElement.classList.remove('quiz-aberto');
  if (!viaHistorico && history.state && history.state.quiz) history.back();
}
$$('[data-orc]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); abrirQuiz(a.dataset.orc); }));
$('#quizFechar').addEventListener('click', () => fecharQuiz(false));
window.addEventListener('popstate', () => { if (!quiz.hidden) fecharQuiz(true); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !quiz.hidden) fecharQuiz(false); });

function mostrar(n, animar = true) {
  idx = Math.max(0, Math.min(ORDEM.length - 1, n));
  const t = tela();
  $$('.tela').forEach((el) => { el.hidden = el.dataset.t !== t; if (!el.hidden && animar) { el.classList.remove('entra'); void el.offsetWidth; el.classList.add('entra'); } });
  const p = Math.min(idx + 1, TOTAL);
  $('#progTxt').textContent = t === 'orcamento' ? 'Seu orçamento' : `${p} de ${TOTAL}`;
  $('#progBar').style.width = (t === 'orcamento' ? 100 : (idx / TOTAL) * 100) + '%';
  $('#qVoltar').style.visibility = idx === 0 || t === 'orcamento' ? 'hidden' : 'visible';
  $('#quizRodape').classList.toggle('so-preco', t === 'orcamento');
  $('#qAvanca').style.visibility = t === 'dados' ? 'hidden' : 'visible';
  $('#hudModo').lastChild.textContent = st.motor ? (HUD[t] || 'Onde cada extra fica') : 'Planta técnica · seu barco';
  if (barco) barco.focar(t.startsWith('x-') ? EXTRAS.find((x) => 'x-' + x.id === t).foco : (t === 'motor' && !st.motor ? 'tudo' : FOCO[t]));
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
$('#qAvanca').addEventListener('click', avancar);
$('#qVoltar').addEventListener('click', () => mostrar(idx - 1));
$('#btnRefazer').addEventListener('click', () => { concluiu = false; $('#pagamento').hidden = true; mostrar(ORDEM.indexOf('kit')); });
let avisoT;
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
  render();
  if (!sessionStorage.getItem('sb_iniciou')) { sessionStorage.setItem('sb_iniciou', '1'); dl({ event: 'configurador_iniciado', form_id: CONFIG.formId, motor: st.motor }); }
  if (st.motor === 'can') setTimeout(() => $('#inModelo').focus(), 50); else setTimeout(avancar, 380);
});
$('#inModelo').addEventListener('input', (e) => { st.modelo = e.target.value.trim(); });
$('#inModelo').addEventListener('keydown', (e) => { if (e.key === 'Enter') avancar(); });
$('#segMotores').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  $$('#segMotores button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
  st.motores = Number(b.dataset.n); st.motoresEscolhido = true;
  EXTRAS.forEach((x) => { if (x.tipo === 'qtd' && st[x.id]) setExtra(x, st[x.id]); });
  render(); setTimeout(avancar, 380);
});
/* instalação e plano */
const escolha = (sel, chave) => $(sel).addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  $$(sel + ' button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
  st[chave] = b.dataset[chave]; render();
  setTimeout(avancar, 380);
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
  const btn = $('#btnGerar'); btn.disabled = true; btn.textContent = 'Montando seu orçamento…'; $('#qAvanca').disabled = true;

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
if (location.hash === '#orcamento') abrirQuiz('link');
