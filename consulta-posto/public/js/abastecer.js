// Modo abastecer: com o app aberto, acompanha a localização precisa e mostra um aviso quando a pessoa
// para num posto. Privacidade: a posição precisa NUNCA sai do aparelho. Para buscar os postos da região,
// a API recebe só a posição arredondada (~1 km); a comparação fina acontece aqui, no navegador.
import { buscarProximos } from './api.js';
import { avaliarChegada, DICAS_ABASTECER, distanciaM, estadoInicial, TEXTOS_CHEGADA } from './chegada.js';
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

export function iniciarAbastecer(opcoes) {
  navegar = opcoes.navegar;
  estado.referencia = opcoes.referencia ?? null;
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
