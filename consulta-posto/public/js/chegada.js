// Regra de "chegou a um posto" do Modo abastecer. Função pura (sem DOM), testada em test/chegada.test.js.
//
// Ideia: a pessoa precisa ficar parada ou bem devagar perto de um posto por alguns segundos.
// Passar de carro em frente a um posto não dispara o aviso.

export const LIMIAR_M = 70; // distância máxima até a coordenada do posto
export const PRECISAO_MAX_M = 100; // leituras de GPS piores que isso são ignoradas
export const PERMANENCIA_MS = 15_000; // tempo parado perto do posto antes de avisar
export const VELOCIDADE_MAX_MS = 4; // ~14 km/h: acima disso a pessoa está passando, não parando
export const REPETIR_APOS_MS = 30 * 60_000; // não repete o aviso do mesmo posto por 30 min
export const AMBIGUIDADE_M = 30; // outro posto a menos de 30 m a mais vira "não é este posto?"

export function distanciaM(a, b) {
  const rad = (g) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

export function estadoInicial() {
  return { candidatoId: null, desde: 0, avisados: {} };
}

/**
 * @param estado  { candidatoId, desde, avisados: { [postoId]: timestamp } }
 * @param leitura { lat, lon, precisao (m), velocidade (m/s ou null) }
 * @param postos  itens com { id, coordenadas: { lat, lon } }
 * @param agora   timestamp em ms
 * @returns { estado, evento } — evento: null | { tipo: 'chegada', posto, distanciaM, alternativas: [{ posto, distanciaM }] }
 */
export function avaliarChegada(estado, leitura, postos, agora) {
  const novo = { ...estado, avisados: { ...estado.avisados } };
  if (!leitura || !(leitura.precisao <= PRECISAO_MAX_M)) return { estado: novo, evento: null };

  const perto = [];
  for (const p of postos) {
    if (!p.coordenadas) continue;
    const d = distanciaM(leitura, p.coordenadas);
    if (d <= LIMIAR_M + Math.min(leitura.precisao, 40)) perto.push({ posto: p, distanciaM: Math.round(d) });
  }
  perto.sort((a, b) => a.distanciaM - b.distanciaM);
  const [maisPerto] = perto;

  if (!maisPerto) {
    novo.candidatoId = null;
    return { estado: novo, evento: null };
  }
  if (leitura.velocidade != null && leitura.velocidade > VELOCIDADE_MAX_MS) {
    novo.candidatoId = null; // em movimento: zera a contagem
    return { estado: novo, evento: null };
  }
  if (novo.candidatoId !== maisPerto.posto.id) {
    novo.candidatoId = maisPerto.posto.id;
    novo.desde = agora;
    return { estado: novo, evento: null };
  }
  const ultimoAviso = novo.avisados[maisPerto.posto.id];
  if (agora - novo.desde < PERMANENCIA_MS || (ultimoAviso && agora - ultimoAviso < REPETIR_APOS_MS)) {
    return { estado: novo, evento: null };
  }
  novo.avisados[maisPerto.posto.id] = agora;
  return {
    estado: novo,
    evento: {
      tipo: 'chegada',
      posto: maisPerto.posto,
      distanciaM: maisPerto.distanciaM,
      alternativas: perto.slice(1).filter((x) => x.distanciaM - maisPerto.distanciaM <= AMBIGUIDADE_M).slice(0, 2),
    },
  };
}

/** Textos do aviso de chegada para cada nível. */
export const TEXTOS_CHEGADA = {
  alerta: { titulo: 'Atenção antes de abastecer', subtitulo: 'Há registro oficial recente de problema neste posto.' },
  atencao: { titulo: 'Fique atento neste posto', subtitulo: 'Há auto de infração ou registro sério nos últimos 24 meses.' },
  sem_alerta: { titulo: 'Posto aprovado', subtitulo: 'Fiscalizado pela ANP nos últimos 24 meses sem registro de problemas.' },
  sem_registro: { titulo: 'Sem fiscalização recente', subtitulo: 'A ANP não registrou fiscalização deste posto nos últimos 24 meses.' },
};

export const DICAS_ABASTECER = [
  'Confira se a bomba está zerada antes de começar.',
  'Compare o preço da bomba com o do painel.',
  'Peça a nota fiscal: ela é sua prova se algo der errado.',
];

// --- "Estou num posto agora" (consulta imediata, sem esperar) --------------------------------------
export const LIMIAR_IMEDIATO_M = 120;

/**
 * Para quem toca em "Estou num posto": escolhe o posto mais provável na hora.
 * @returns { posto, distanciaM, alternativas, perto } — posto = null quando nenhum está perto o bastante;
 *          perto = até 6 postos em 1 km para a pessoa escolher.
 */
export function postoMaisProvavel(leitura, postos) {
  const lista = postos
    .filter((p) => p.coordenadas)
    .map((p) => ({ posto: p, distanciaM: Math.round(distanciaM(leitura, p.coordenadas)) }))
    .sort((a, b) => a.distanciaM - b.distanciaM);
  const perto = lista.filter((x) => x.distanciaM <= 1000).slice(0, 6);
  const limiar = LIMIAR_IMEDIATO_M + Math.min(Number.isFinite(leitura.precisao) ? leitura.precisao : 0, 80);
  const [primeiro] = lista;
  if (!primeiro || primeiro.distanciaM > limiar) return { posto: null, distanciaM: null, alternativas: [], perto };
  return {
    posto: primeiro.posto,
    distanciaM: primeiro.distanciaM,
    alternativas: lista.slice(1).filter((x) => x.distanciaM - primeiro.distanciaM <= AMBIGUIDADE_M).slice(0, 2),
    perto,
  };
}
