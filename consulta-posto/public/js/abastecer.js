// Modo abastecer: com o app aberto, acompanha a localização precisa e mostra um aviso quando a pessoa
// para num posto. Privacidade: a posição precisa NUNCA sai do aparelho. Para buscar os postos da região,
// a API recebe só a posição arredondada (~1 km); a comparação fina acontece aqui, no navegador.
import { buscarProximos } from './api.js';
import { avaliarChegada, DICAS_ABASTECER, distanciaM, estadoInicial, postoMaisProvavel, TEXTOS_CHEGADA } from './chegada.js';
import { avisoRapido, formatarData, h, icone } from './ui.js';

const RAIO_REGIAO_KM = 2;
const RECARREGAR_APOS_M = 800;

const estado = {
  ativo: false,
  watchId: null,
  timer: null,
  wakeLock: null,
  regiao: null, // { centro, postos, carregando }
  ultimaLeitura: null,
  ultimaAtualizacao: 0,
  chegada: estadoInicial(),
  referencia: null,
};
let navegar = (url) => (location.href = url);
const ouvintes = new Set();

const CHAVE_AUTO = 'raiox.modoAbastecerAuto';
const lerAuto = () => {
  try {
    return localStorage.getItem(CHAVE_AUTO) === '1';
  } catch {
    return false;
  }
};
const gravarAuto = (ligado) => {
  try {
    if (ligado) localStorage.setItem(CHAVE_AUTO, '1');
    else localStorage.removeItem(CHAVE_AUTO);
  } catch {
    /* sem armazenamento: só não lembra */
  }
};

/** A localização já foi liberada antes? (não mostra pedido de permissão) */
async function localizacaoLiberada() {
  try {
    return (await navigator.permissions?.query({ name: 'geolocation' }))?.state === 'granted';
  } catch {
    return false;
  }
}

export function iniciarAbastecer(opcoes) {
  navegar = opcoes.navegar;
  estado.referencia = opcoes.referencia ?? null;
  // Automático: quem já ligou o Modo abastecer e liberou a localização não precisa ligar de novo.
  if (lerAuto()) {
    localizacaoLiberada().then((ok) => {
      if (ok) ativarModo().catch(() => {});
    });
  }
}

export const modoAtivo = () => estado.ativo;
export function aoMudar(fn) {
  ouvintes.add(fn);
  return () => ouvintes.delete(fn);
}
const avisarMudanca = () => ouvintes.forEach((fn) => fn(estado.ativo));

// ---------------------------------------------------------------------------------------------------

function pedirPermissaoNotificacao() {
  try {
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  } catch {
    /* navegadores sem suporte */
  }
}

async function manterTelaLigada() {
  try {
    estado.wakeLock = await navigator.wakeLock?.request('screen');
  } catch {
    estado.wakeLock = null;
  }
}

/** Liga o modo. Deve ser chamado a partir de um toque/clique (pedidos de permissão). */
export function ativarModo() {
  return new Promise((resolver, rejeitar) => {
    if (estado.ativo) return resolver();
    if (!('geolocation' in navigator)) return rejeitar(new Error('Este navegador não oferece localização.'));
    pedirPermissaoNotificacao();
    let primeira = true;
    estado.watchId = navigator.geolocation.watchPosition(
      (p) => {
        registrarLeitura(p);
        if (primeira) {
          primeira = false;
          estado.ativo = true;
          gravarAuto(true);
          manterTelaLigada();
          estado.timer = setInterval(() => {
            renovarSeParado();
            avaliar();
          }, 3000);
          mostrarStatus();
          avisarMudanca();
          resolver();
        }
        avaliar();
      },
      (e) => {
        if (!primeira) {
          // Já ligado: falhas passageiras (sinal fraco, parado) não desligam o modo. Só a permissão revogada desliga.
          if (e.code === 1) {
            desativarModo();
            avisoRapido('A localização foi desligada. O Modo abastecer parou.');
          }
          return;
        }
        desativarModo();
        rejeitar(new Error(e.code === 1
          ? 'A localização não foi liberada (pela pessoa ou por este navegador/página). O Modo abastecer precisa dela.'
          : 'Não foi possível obter sua localização agora.'));
      },
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
  });
}

function registrarLeitura(p) {
  estado.ultimaLeitura = {
    lat: p.coords.latitude,
    lon: p.coords.longitude,
    precisao: p.coords.accuracy,
    velocidade: Number.isFinite(p.coords.speed) ? p.coords.speed : null,
  };
  estado.ultimaAtualizacao = Date.now();
}

/**
 * Alguns aparelhos param de mandar posições novas (ou repetem a última) quando a pessoa fica parada.
 * A cada ~9 s pede uma leitura avulsa para não depender só do acompanhamento contínuo.
 */
let ultimaRenovacao = 0;
function renovarSeParado() {
  if (Date.now() - ultimaRenovacao < 9_000) return;
  ultimaRenovacao = Date.now();
  navigator.geolocation.getCurrentPosition(
    (p) => {
      if (!estado.ativo) return;
      registrarLeitura(p);
      avaliar();
    },
    () => {},
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
  );
}

export function desativarModo() {
  if (estado.watchId != null) navigator.geolocation.clearWatch(estado.watchId);
  clearInterval(estado.timer);
  estado.wakeLock?.release?.().catch(() => {});
  Object.assign(estado, { ativo: false, watchId: null, timer: null, wakeLock: null, regiao: null, ultimaLeitura: null, ultimaAtualizacao: 0, chegada: estadoInicial() });
  document.querySelector('.abastecer-status')?.remove();
  avisarMudanca();
}

async function garantirRegiao(leitura) {
  const r = estado.regiao;
  if (r?.carregando) return;
  if (r?.postos && distanciaM(r.centro, leitura) < RECARREGAR_APOS_M) return;
  const centro = { lat: Math.round(leitura.lat * 100) / 100, lon: Math.round(leitura.lon * 100) / 100 }; // ~1 km
  estado.regiao = { centro: leitura, postos: r?.postos ?? null, carregando: true };
  try {
    const res = await buscarProximos({ ...centro, raio: RAIO_REGIAO_KM, limite: 200 });
    estado.regiao = { centro: leitura, postos: res.itens, carregando: false };
    estado.referencia ??= res.itens.find((p) => p.alerta?.referencia)?.alerta.referencia ?? null;
  } catch {
    estado.regiao = { centro: leitura, postos: r?.postos ?? null, carregando: false };
  }
}

async function avaliar() {
  const leitura = estado.ultimaLeitura;
  if (!estado.ativo || !leitura) return;
  await garantirRegiao(leitura);
  const postos = estado.regiao?.postos;
  if (!postos) return;
  const { estado: novo, evento } = avaliarChegada(estado.chegada, leitura, postos, Date.now());
  estado.chegada = novo;
  if (evento) mostrarChegada(evento);
}

// --- Interface --------------------------------------------------------------------------------------

function mostrarStatus() {
  if (document.querySelector('.abastecer-status')) return;
  const desligar = h('button', { type: 'button', class: 'abastecer-status__desligar' }, 'Desligar');
  desligar.addEventListener('click', () => {
    gravarAuto(false);
    desativarModo();
    avisoRapido('Modo abastecer desligado.');
  });
  document.body.append(
    h('div', { class: 'abastecer-status', role: 'status' },
      h('span', { class: 'abastecer-status__pulso', 'aria-hidden': 'true' }),
      h('span', {}, h('strong', {}, 'Modo abastecer ligado'), h('span', {}, 'Avisamos quando você parar num posto')),
      desligar,
    ),
  );
}

function notificarSistema(posto, textos) {
  try {
    if (document.visibilityState === 'visible') return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const n = new Notification(`${textos.titulo} · ${posto.nome}`, {
      body: posto.alerta?.motivo ? `${posto.alerta.motivo} (${formatarData(posto.alerta.data)}) — registro oficial da ANP` : textos.subtitulo,
      tag: `chegada-${posto.id}`,
      icon: '/img/icone.svg',
    });
    n.onclick = () => {
      window.focus();
      navegar(`/posto/${posto.id}`);
      n.close();
    };
  } catch {
    /* sem notificação do sistema: o aviso na tela continua */
  }
}

/**
 * Mostra o aviso de chegada. Também usado pela simulação ("Ver como funciona").
 * @param evento { posto, distanciaM, alternativas }
 */
export function mostrarChegada(evento, { simulado = false } = {}) {
  document.querySelector('.chegada')?.remove();
  const { posto } = evento;
  const nivel = posto.alerta?.nivel ?? 'sem_registro';
  const textos = TEXTOS_CHEGADA[nivel];
  const fechar = () => {
    painel.classList.add('chegada--saindo');
    setTimeout(() => painel.remove(), 250);
  };
  const urgente = nivel === 'alerta' || nivel === 'atencao';

  const painel = h('section', { class: `chegada chegada--${nivel}`, role: urgente ? 'alert' : 'status', 'aria-labelledby': 'chegada-titulo' },
    simulado ? h('p', { class: 'chegada__simulacao' }, 'SIMULAÇÃO · é assim que o aviso aparece quando você para num posto') : null,
    h('div', { class: 'chegada__cabeca' },
      h('span', { class: 'chegada__onde' }, icone('pino'), `Você parou em · ${evento.distanciaM ?? '?'} m`),
      h('button', { type: 'button', class: 'chegada__fechar', 'aria-label': 'Fechar aviso', onclick: fechar }, '×'),
    ),
    h('p', { class: 'chegada__nome' }, posto.nome),
    h('div', { class: 'chegada__status' },
      h('span', { class: 'chegada__bola', 'aria-hidden': 'true' }, nivel === 'sem_alerta' ? icone('check') : null),
      h('div', {},
        h('h2', { id: 'chegada-titulo', class: 'chegada__titulo' }, textos.titulo),
        h('p', { class: 'chegada__subtitulo' }, textos.subtitulo),
      ),
    ),
    urgente && posto.alerta?.motivo
      ? h('p', { class: 'chegada__motivo' }, h('strong', {}, posto.alerta.motivo), ` · ${formatarData(posto.alerta.data)}`)
      : null,
    h('ul', { class: 'chegada__dicas' }, DICAS_ABASTECER.map((d) => h('li', {}, d))),
    evento.alternativas?.length
      ? h('div', { class: 'chegada__alternativas' },
          h('span', {}, 'Não é este posto?'),
          evento.alternativas.map((a) =>
            h('button', { type: 'button', class: 'chegada__alt', onclick: () => mostrarChegada({ posto: a.posto, distanciaM: a.distanciaM, alternativas: [{ posto, distanciaM: evento.distanciaM }] }, { simulado }) },
              `${a.posto.nome} (${a.distanciaM} m)`)),
        )
      : null,
    h('div', { class: 'chegada__acoes' },
      h('button', { type: 'button', class: 'botao botao--primario', onclick: () => { fechar(); navegar(`/posto/${posto.id}`); } }, 'Ver raio-x completo'),
      h('button', { type: 'button', class: 'botao botao--secundario', onclick: fechar }, 'Ok, entendi'),
    ),
    h('p', { class: 'chegada__rodape' },
      `Registros oficiais da ANP${posto.alerta?.referencia || estado.referencia ? ` até ${formatarData(posto.alerta?.referencia ?? estado.referencia)}` : ''}. `,
      'Não é garantia sobre o combustível de hoje.'),
  );
  document.body.append(painel);
  try {
    if (!simulado) navigator.vibrate?.(urgente ? [180, 80, 180] : 120);
  } catch {
    /* sem vibração */
  }
  if (!simulado) notificarSistema(posto, textos);
  painel.querySelector('.chegada__acoes .botao')?.focus({ preventScroll: true });
}

// --- "Estou num posto agora" -------------------------------------------------------------------------

function posicaoAgora() {
  return new Promise((ok, falha) => {
    if (!('geolocation' in navigator)) return falha(Object.assign(new Error('sem-geo'), { code: 2 }));
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude, precisao: p.coords.accuracy, velocidade: null }),
      (e) => falha(e),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 },
    );
  });
}

function painelBase(classe, ...filhos) {
  document.querySelector('.chegada')?.remove();
  const painel = h('section', { class: `chegada ${classe}`, role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'chegada-titulo' });
  const fechar = h('button', { type: 'button', class: 'chegada__fechar', 'aria-label': 'Fechar', onclick: () => painel.remove() }, '×');
  painel.append(h('div', { class: 'chegada__cabeca' }, h('span', { class: 'chegada__onde' }, icone('pino'), 'Estou num posto'), fechar), ...filhos);
  document.body.append(painel);
  return painel;
}

function mostrarCarregando() {
  painelBase('chegada--carregando', h('div', { class: 'chegada__status' }, h('span', { class: 'giro', 'aria-hidden': 'true' }),
    h('h2', { id: 'chegada-titulo', class: 'chegada__titulo' }, 'Procurando o posto onde você está…')));
}

function mostrarEscolha(perto) {
  const painel = painelBase('chegada--escolha',
    h('h2', { id: 'chegada-titulo', class: 'chegada__titulo' }, 'Em qual posto você está?'),
    h('p', { class: 'chegada__subtitulo' }, perto.length
      ? 'Não achamos um posto colado na sua posição (o GPS pode estar impreciso). Escolha:'
      : 'Nenhum posto com localização registrada pela ANP a menos de 1 km. Busque pelo nome ou CNPJ.'),
  );
  if (perto.length) {
    painel.append(h('ul', { class: 'chegada__lista' }, perto.map((x) =>
      h('li', {}, h('button', { type: 'button', class: 'chegada__opcao', onclick: () => mostrarChegada({ posto: x.posto, distanciaM: x.distanciaM, alternativas: [] }) },
        h('span', { class: `selo-status selo-status--${x.posto.alerta?.nivel ?? 'sem_registro'}` }, h('span', { class: 'bola', 'aria-hidden': 'true' }), x.posto.alerta?.rotulo ?? ''),
        h('strong', {}, x.posto.nome),
        h('span', {}, `${x.distanciaM} m · ${x.posto.endereco?.logradouro ?? ''}`))))));
  }
  painel.append(h('div', { class: 'chegada__acoes' },
    h('button', { type: 'button', class: 'botao botao--secundario', onclick: () => { painel.remove(); navegar('/'); setTimeout(() => document.getElementById('q')?.focus(), 300); } }, 'Buscar pelo nome ou CNPJ')));
}

function mostrarSemLocalizacao(codigo) {
  const naPaginaClaude = Boolean(window.__CONSULTA_POSTO_ESTATICO__);
  const painel = painelBase('chegada--escolha',
    h('h2', { id: 'chegada-titulo', class: 'chegada__titulo' }, 'Não consegui sua localização'),
    h('p', { class: 'chegada__subtitulo' }, codigo === 1
      ? naPaginaClaude
        ? 'Esta versão do app roda dentro de uma página do Claude, que bloqueia a localização. Na versão no endereço próprio do app, este botão acha o posto na hora.'
        : 'A localização está bloqueada para este site. Libere em: ícone de cadeado ao lado do endereço › Permissões › Localização › Permitir. Depois toque de novo.'
      : 'O GPS não respondeu a tempo. Vá para um lugar aberto e tente de novo.'),
  );
  const cep = h('input', { id: 'cep-rapido', inputmode: 'numeric', placeholder: 'Seu CEP', maxlength: 9, class: 'chegada__cep' });
  const ir = h('button', { type: 'button', class: 'botao botao--primario' }, 'Ver postos pelo CEP');
  ir.addEventListener('click', async () => {
    const d = cep.value.replace(/\D/g, '');
    if (d.length !== 8) return cep.focus();
    ir.disabled = true;
    try {
      const r = await buscarProximos({ cep: d, raio: 2, limite: 6 });
      mostrarEscolha(r.itens.map((p) => ({ posto: p, distanciaM: Math.round((p.distanciaKm ?? 0) * 1000) })));
    } catch (e) {
      avisoRapido(e.message);
      ir.disabled = false;
    }
  });
  painel.append(h('div', { class: 'chegada__acoes' }, cep, ir),
    h('div', { class: 'chegada__acoes' }, h('button', { type: 'button', class: 'botao botao--secundario', onclick: () => { painel.remove(); navegar('/'); } }, 'Buscar pelo nome ou CNPJ')));
}

/** Botão "Estou num posto agora": localização única + resposta imediata. */
export async function estouNumPosto() {
  mostrarCarregando();
  let leitura;
  try {
    leitura = await posicaoAgora();
  } catch (e) {
    return mostrarSemLocalizacao(e?.code);
  }
  let postos;
  try {
    const centro = { lat: Math.round(leitura.lat * 100) / 100, lon: Math.round(leitura.lon * 100) / 100 };
    postos = (await buscarProximos({ ...centro, raio: RAIO_REGIAO_KM, limite: 200 })).itens;
  } catch (e) {
    document.querySelector('.chegada')?.remove();
    return avisoRapido(e.message || 'Não foi possível carregar os postos agora.');
  }
  const r = postoMaisProvavel(leitura, postos);
  if (r.posto) mostrarChegada({ posto: r.posto, distanciaM: r.distanciaM, alternativas: r.alternativas });
  else mostrarEscolha(r.perto);
  // Já que a pessoa liberou a localização, deixa o modo automático ligado daqui em diante.
  if (!estado.ativo) ativarModo().catch(() => {});
}

