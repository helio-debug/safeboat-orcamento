/* SAFEBOAT · regras de preço da LP "Monte seu SafeBoat".
   Espelho fiel de safeboat.tech/contratar.html (que por sua vez espelha o
   sistema de propostas safeboat-leads / safeboat-proposta). Mudou lá, muda aqui. */

export const REDES = {
  nenhuma: { valor: 1100, kit: ['Central SAFEBOAT', 'Sensor de fumaça', 'Sensor de alagamento', 'Sirene de alarme'] },
  nmea: { valor: 1300, kit: ['Central SAFEBOAT', 'Sensor de fumaça', 'T NMEA', 'Cabo NMEA', 'Sensor de alagamento', 'Sirene de alarme'] },
  can: { valor: 1600, kit: ['Central SAFEBOAT', 'Sensor de fumaça', 'Conversor J1939-NMEA', 'Cabo NMEA', 'Sensor de alagamento', 'Sirene de alarme'] },
};

/* o que o cliente respondeu → kit e plano que a LP escolhe por ele */
export const MOTORES = {
  mecanico: { rede: 'nenhuma', plano: 'Kit Segurança', resumo: 'Motor mecânico · kit de segurança e baterias' },
  nmea: { rede: 'nmea', plano: 'Kit Telemetria NMEA', resumo: 'Motor eletrônico com dados na tela · rede NMEA' },
  can: { rede: 'can', plano: 'Kit Telemetria CAN', resumo: 'Motor eletrônico, dados só no painel · rede CAN + conversor' },
  naosei: { rede: 'nenhuma', plano: 'Kit Segurança', resumo: 'Kit base · rede do motor confirmada na instalação' },
};

export const BATERIA = 400;
export const CAMERA = { impl: 472.93, mensal: 29.90, anual: 299.00 };
export const VIB = { impl: 600, mensal: 49.90, anual: 499.00 };
export const TERM = { impl: 990, mensal1: 49.90, mensalAdic: 25.00, anual1: 499.00, anualAdic: 250.00 };
export const PLANOS = { mensal: { base: 249, sufixo: '/mês' }, anual: { base: 2490, sufixo: '/ano' } };
export const INST = { base: 1000, rede: 100, camera: 100, termica: 100 };
export const LIMITES = { cams: 4, vibs: 3, terms: 6 };

const r2 = (v) => Math.round(v * 100) / 100;
export const temRede = (st) => st.rede === 'nmea' || st.rede === 'can';
export const termAssin = (st, p) => st.terms
  ? (p === 'anual' ? TERM.anual1 + (st.terms - 1) * TERM.anualAdic : TERM.mensal1 + (st.terms - 1) * TERM.mensalAdic) : 0;

export const implBase = (st) => REDES[st.rede].valor + (st.bateria ? BATERIA : 0);
export const implTotal = (st) => r2(implBase(st) + st.cams * CAMERA.impl + st.vibs * VIB.impl + st.terms * TERM.impl);
export const instCalc = (st) => INST.base + (temRede(st) ? INST.rede : 0) + st.cams * INST.camera + st.terms * INST.termica;
export const instTotal = (st) => (st.inst === 'SB' ? instCalc(st) : 0);
export const unicoTotal = (st) => r2(implTotal(st) + instTotal(st));
export const assinatura = (st, p = st.plano) => p === 'anual'
  ? r2(PLANOS.anual.base + st.cams * CAMERA.anual + st.vibs * VIB.anual + termAssin(st, 'anual'))
  : r2(PLANOS.mensal.base + st.cams * CAMERA.mensal + st.vibs * VIB.mensal + termAssin(st, 'mensal'));
/* o que sai do bolso no fechamento */
export const aPagarHoje = (st) => (st.plano === 'anual' ? r2(unicoTotal(st) + assinatura(st, 'anual')) : unicoTotal(st));

export const kitAtual = (st) => {
  const k = REDES[st.rede].kit.slice();
  if (st.bateria) k.push('Sensor de consumo de bateria');
  for (let i = 0; i < st.cams; i++) k.push('Câmera Wi-Fi Full HD');
  for (let i = 0; i < st.vibs; i++) k.push('VIB · sensor de vibração');
  for (let i = 0; i < st.terms; i++) k.push('Câmera térmica com IA');
  return k;
};
/* formato que o CRM da SafeBoat entende (marcadores #CAM/#VIB/#TERM/#INST) */
export const kitProposta = (st) => {
  const k = REDES[st.rede].kit.slice();
  if (st.bateria) k.push('Sensor de consumo de bateria');
  if (st.cams) k.push('#CAM=' + st.cams);
  if (st.vibs) k.push('#VIB=' + st.vibs);
  if (st.terms) k.push('#TERM=' + st.terms);
  k.push('#INST=' + st.inst);
  return k.join(' + ');
};

export const fmt = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
