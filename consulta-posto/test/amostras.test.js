import { test } from 'node:test';
import assert from 'node:assert/strict';
import { amostraConforme } from '../server/importador/coordenadasPmqc.js';
import { calcularAlerta } from '../server/dominio/alerta.js';
import { aplicarAmostras } from '../server/importador/importar.js';

test('regra oficial do PMQC: Aspecto isolado não reprova etanol/diesel, mas reprova gasolina', () => {
  assert.equal(amostraConforme('Etanol', new Set(['Aspecto'])).conforme, true);
  assert.equal(amostraConforme('Óleo Diesel', new Set(['Aspecto'])).conforme, true);
  assert.equal(amostraConforme('Gasolina', new Set(['Aspecto'])).conforme, false);
  const r = amostraConforme('Etanol', new Set(['Aspecto', 'Resíduo por Evaporação']));
  assert.equal(r.conforme, false);
  assert.deepEqual(r.ensaios, ['Resíduo por Evaporação']);
  assert.equal(amostraConforme('Gasolina', new Set()).conforme, true);
});

const REF = '2026-11-06';
const amostra = (data, conforme, ensaios = []) => ({ data, produto: 'GASOLINA C COMUM', conforme, ensaiosNaoConformes: ensaios });

test('amostra reprovada nos últimos 24 meses gera Atenção com o ensaio no motivo', () => {
  const a = calcularAlerta([], REF, [amostra('2026-05-01', false, ['Teor de Etanol'])]);
  assert.equal(a.nivel, 'atencao');
  assert.match(a.motivo, /PMQC.*Teor de Etanol/);
});

test('só amostras conformes recentes contam como Aprovado; nada recente = sem registro', () => {
  assert.equal(calcularAlerta([], REF, [amostra('2026-05-01', true)]).nivel, 'sem_alerta');
  assert.equal(calcularAlerta([], REF, [amostra('2023-05-01', false)]).nivel, 'sem_registro');
});

test('fiscalização grave continua mandando (Alerta) mesmo com amostras conformes', () => {
  const f = [{ data: '2026-09-01', tipo: 'Auto de Interdição', resultado: 'Interdição total', ocorrencias: [] }];
  assert.equal(calcularAlerta(f, REF, [amostra('2026-10-01', true)]).nivel, 'alerta');
});

test('amostras são ligadas aos postos e registram as distribuidoras da última coleta', () => {
  const base = {
    meta: { fontes: {}, camposConfiaveis: {} },
    postos: [{ id: '11222333000181', cnpj: '11222333000181' }],
  };
  const n = aplicarAmostras(base, {
    1: ['11222333000181', '2026-01-06', 'ETANOL', 'BANDEIRA BRANCA', 1, []],
    2: ['11222333000181', '2026-01-06', 'GASOLINA', 'DISTRIBUIDORA X', 0, ['Teor de Etanol']],
    3: ['11222333000181', '2025-01-06', 'GASOLINA', 'DISTRIBUIDORA Y', 1, []],
    4: ['99999999000199', '2026-01-06', 'GASOLINA', 'Z', 1, []],
  }, { nome: 'PMQC', url: 'https://www.gov.br/anp', licenca: 'Aberta', obtidoEm: '2026-12-02' });
  assert.equal(n, 3);
  assert.deepEqual(base.postos[0].distribuidoraColeta, { data: '2026-01-06', nomes: ['BANDEIRA BRANCA', 'DISTRIBUIDORA X'] });
  assert.throws(() => aplicarAmostras(base, {}, { nome: 'x' }));
});
