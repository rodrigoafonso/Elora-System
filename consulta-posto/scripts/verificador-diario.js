#!/usr/bin/env node
// Verificador diário do Raio-X do Posto.
// 1. Confere NA ORIGEM (páginas oficiais da ANP) a data de atualização e os arquivos de cada fonte.
// 2. Se algo mudou (ou com --forcar), baixa e reimporta tudo (scripts/importar-dados-anp.sh).
// 3. Compara a base nova com a anterior e aponta anomalias (queda de postos, colunas que sumiram etc.).
// 4. Grava um relatório em relatorios/verificacao-AAAA-MM-DD.md e o estado em data/importado/estado-verificacao.json.
//
// Saída: 0 = sem mudança ou atualizado sem problemas · 2 = anomalia (não publique) · 1 = erro.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { numerosDaBase, referenciaAlerta } from '../server/dominio/busca.js';
import { LINKS_OFICIAIS } from '../server/config.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const forcar = process.argv.includes('--forcar');
const hoje = new Date().toISOString().slice(0, 10);
const CAMINHO_ESTADO = join(raiz, 'data/importado/estado-verificacao.json');
const CAMINHO_BASE = join(raiz, 'data/importado/base.json');

const FONTES = [
  {
    id: 'cadastro',
    nome: 'Cadastro de revendedores (diário)',
    pagina: 'https://www.gov.br/anp/pt-br/centrais-de-conteudo/dados-abertos/dados-cadastrais-dos-revendedores-varejistas-de-combustiveis-automotivos',
    data: /csv\)[^0-9]{0,8}atualizado em\s*(\d{1,2}\/\d{1,2}\/\s?\d{4})/i,
    arquivos: /dados-cadastrais-revendedores-varejistas-combustiveis-automoveis\.csv/g,
  },
  {
    id: 'fiscalizacoes',
    nome: 'Ações de fiscalização (mensal)',
    pagina: 'https://www.gov.br/anp/pt-br/centrais-de-conteudo/dados-abertos/acoes-de-fiscalizacao',
    data: /\(atualizado em\s*(\d{1,2}\/\d{1,2}\/\s?\d{4})/i,
    arquivos: /dados-fisc-[\w-]+\.xlsx/g,
  },
  {
    id: 'pmqc',
    nome: 'PMQC — qualidade e localização (mensal)',
    pagina: 'https://www.gov.br/anp/pt-br/centrais-de-conteudo/dados-abertos/pmqc-programa-de-monitoramento-da-qualidade-dos-combustiveis',
    data: /Atualizado em\s*(\d{1,2}\/\d{1,2}\/\d{4})/i,
    arquivos: /pmqc_[0-9_]+\.zip/g,
  },
  {
    id: 'app-oficial',
    nome: 'Página do app oficial ANP com VC – Postos',
    pagina: 'https://www.gov.br/anp/pt-br/centrais-de-conteudo/aplicativos/anp-com-vc-postos',
    data: /Atualizado em\s*(\d{1,2}\/\d{1,2}\/\d{4})/i,
    arquivos: null,
  },
];

function curl(url, extra = []) {
  // curl respeita o proxy do ambiente; tenta de novo em quedas de conexão (o gov.br derruba algumas).
  return execFileSync('curl', ['-fsSL', '--retry', '4', '--retry-all-errors', '--retry-delay', '3', '-m', '90', ...extra, url], {
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
  });
}

function textoDaPagina(htmlBruto) {
  return htmlBruto.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;| /g, ' ').replace(/\s+/g, ' ');
}

const paraIso = (d) => {
  const [dia, mes, ano] = d.replace(/\s/g, '').split('/');
  return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
};

async function lerJson(caminho, padrao) {
  try {
    return JSON.parse(await readFile(caminho, 'utf8'));
  } catch {
    return padrao;
  }
}

const linhas = [`# Verificação diária — ${hoje}`, ''];
const anomalias = [];
const anterior = await lerJson(CAMINHO_ESTADO, { fontes: {} });
const atual = { verificadoEm: new Date().toISOString(), fontes: {} };

// 1) Conferência na origem ------------------------------------------------------------------------
linhas.push('## Fontes na origem', '', '| Fonte | Atualizado em (página oficial) | Arquivos | Mudou? |', '|---|---|---|---|');
let mudou = forcar;
for (const f of FONTES) {
  let info;
  try {
    const html = curl(f.pagina);
    const texto = textoDaPagina(html);
    const data = texto.match(f.data)?.[1];
    const arquivos = f.arquivos ? [...new Set(html.match(f.arquivos) ?? [])].sort() : [];
    info = { atualizadoEm: data ? paraIso(data) : null, arquivos };
    if (!data) anomalias.push(`${f.nome}: não achei a data de atualização na página (o layout pode ter mudado).`);
    if (f.arquivos && !arquivos.length) anomalias.push(`${f.nome}: nenhum arquivo de dados encontrado na página.`);
  } catch (e) {
    info = { erro: String(e.message).split('\n')[0] };
    anomalias.push(`${f.nome}: página oficial inacessível (${info.erro}).`);
  }
  const antes = anterior.fontes[f.id];
  const diferente = !antes || antes.atualizadoEm !== info.atualizadoEm || JSON.stringify(antes.arquivos) !== JSON.stringify(info.arquivos);
  if (diferente && f.arquivos && !info.erro) mudou = true;
  atual.fontes[f.id] = info;
  linhas.push(`| ${f.nome} | ${info.atualizadoEm ?? info.erro ?? '—'} | ${info.arquivos?.length ?? 0} | ${antes ? (diferente ? '**sim**' : 'não') : 'primeira verificação'} |`);
}

// Links oficiais usados no app continuam no ar?
linhas.push('', '## Links oficiais exibidos no app', '');
for (const [id, l] of Object.entries(LINKS_OFICIAIS)) {
  try {
    curl(l.url, ['-o', '/dev/null']);
    linhas.push(`- ✅ ${l.rotulo}`);
  } catch {
    linhas.push(`- ❌ ${l.rotulo} — ${l.url}`);
    anomalias.push(`Link oficial fora do ar: ${id} (${l.url}).`);
  }
}

// 2) Reimportação --------------------------------------------------------------------------------
const baseAntes = existsSync(CAMINHO_BASE) ? JSON.parse(await readFile(CAMINHO_BASE, 'utf8')) : null;
const numerosAntes = baseAntes ? numerosDaBase(baseAntes) : null;
let atualizado = false;
linhas.push('', '## Importação', '');
if (!mudou && baseAntes) {
  linhas.push('Nenhuma fonte mudou desde a última verificação. Base mantida.');
} else {
  try {
    const saida = execFileSync(join(raiz, 'scripts/importar-dados-anp.sh'), { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 50 * 1024 * 1024 });
    linhas.push('```', ...saida.split('\n').filter((l) => l && !/^(PMQC:|Coordenadas:|Amostras PMQC|Baixando)/.test(l)), '```');
    atualizado = true;
  } catch (e) {
    anomalias.push(`Importação falhou: ${String(e.stderr || e.message).split('\n').filter(Boolean).slice(-3).join(' | ')}`);
  }
}

// 3) Comparação e anomalias ----------------------------------------------------------------------
if (atualizado) {
  const base = JSON.parse(await readFile(CAMINHO_BASE, 'utf8'));
  const n = numerosDaBase(base);
  const ref = referenciaAlerta(base);
  const fmt = (v) => (v ?? 0).toLocaleString('pt-BR');
  const delta = (a, b) => (b == null ? '—' : `${a - b >= 0 ? '+' : ''}${fmt(a - b)}`);
  linhas.push('', '## Números da base', '', '| Item | Agora | Variação |', '|---|---|---|');
  const itens = [
    ['Postos em operação', n.postos, numerosAntes?.postos],
    ['Fiscalizações', n.fiscalizacoes, numerosAntes?.fiscalizacoes],
    ['Com localização', n.comLocalizacao, numerosAntes?.comLocalizacao],
    ['Amostras PMQC', base.amostras?.length ?? 0, baseAntes?.amostras?.length],
    ['🔴 Alerta', n.porNivel.alerta, numerosAntes?.porNivel.alerta],
    ['🟠 Atenção', n.porNivel.atencao, numerosAntes?.porNivel.atencao],
    ['🟢 Aprovado', n.porNivel.sem_alerta, numerosAntes?.porNivel.sem_alerta],
    ['⚪ Sem fiscalização recente', n.porNivel.sem_registro, numerosAntes?.porNivel.sem_registro],
  ];
  for (const [nome, a, b] of itens) linhas.push(`| ${nome} | ${fmt(a)} | ${delta(a, b)} |`);
  linhas.push('', `Fiscalizações registradas até: **${ref}**.`);

  if (numerosAntes) {
    if (n.postos < numerosAntes.postos * 0.95) anomalias.push(`Postos caíram mais de 5% (${fmt(numerosAntes.postos)} → ${fmt(n.postos)}).`);
    if (n.fiscalizacoes < numerosAntes.fiscalizacoes * 0.98) anomalias.push(`Fiscalizações diminuíram (${fmt(numerosAntes.fiscalizacoes)} → ${fmt(n.fiscalizacoes)}).`);
    if (n.comLocalizacao < numerosAntes.comLocalizacao * 0.95) anomalias.push('Postos com localização caíram mais de 5%.');
    if ((base.amostras?.length ?? 0) < (baseAntes.amostras?.length ?? 0) * 0.9) anomalias.push('Amostras do PMQC caíram mais de 10%.');
  }
  if (n.postos < 30000) anomalias.push(`Base com poucos postos (${fmt(n.postos)}): confira o mapeamento de colunas.`);

  // Postos que mudaram para Alerta desde a última base (útil para redes sociais e para conferência)
  if (baseAntes) {
    const { calcularAlerta } = await import('../server/dominio/alerta.js');
    const { amostrasDoPosto, agruparFiscalizacoes } = await import('../server/dominio/busca.js');
    const nivelPorId = (b) => {
      const g = agruparFiscalizacoes(b.fiscalizacoes);
      const r = referenciaAlerta(b);
      return new Map(b.postos.map((p) => [p.id, calcularAlerta(g.get(p.id) ?? [], r, amostrasDoPosto(b, p.id))]));
    };
    const antesN = nivelPorId(baseAntes);
    const agoraN = nivelPorId(base);
    const novosAlertas = base.postos.filter((p) => agoraN.get(p.id)?.nivel === 'alerta' && antesN.get(p.id)?.nivel !== 'alerta');
    linhas.push('', `## Novos postos em Alerta (${novosAlertas.length})`, '');
    for (const p of novosAlertas.slice(0, 30)) {
      const a = agoraN.get(p.id);
      linhas.push(`- ${p.razaoSocial} — ${p.endereco.municipio}/${p.endereco.uf} · ${a.motivo} (${a.data})`);
    }
    if (novosAlertas.length > 30) linhas.push(`- … e mais ${novosAlertas.length - 30}.`);
  }
}

// 4) Relatório -----------------------------------------------------------------------------------
linhas.push('', '## Resultado', '');
if (anomalias.length) {
  linhas.push('**ANOMALIAS — não publique antes de conferir:**', '', ...anomalias.map((a) => `- ${a}`));
} else {
  linhas.push(atualizado ? '✅ Base atualizada sem anomalias. Pode publicar.' : '✅ Nada mudou nas fontes oficiais.');
}
atual.resultado = { atualizado, anomalias };
await mkdir(join(raiz, 'relatorios'), { recursive: true });
const relatorio = join(raiz, `relatorios/verificacao-${hoje}.md`);
await writeFile(relatorio, `${linhas.join('\n')}\n`);
await writeFile(CAMINHO_ESTADO, JSON.stringify(atual, null, 1));
console.log(linhas.join('\n'));
console.log(`\nRelatório: ${relatorio}`);
console.log(`RESULTADO=${anomalias.length ? 'anomalia' : atualizado ? 'atualizado' : 'sem-mudanca'}`);
process.exitCode = anomalias.length ? 2 : 0;
