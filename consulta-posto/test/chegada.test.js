import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avaliarChegada, distanciaM, estadoInicial, PERMANENCIA_MS, REPETIR_APOS_MS } from '../public/js/chegada.js';

// Dois postos a ~25 m um do outro e um terceiro a ~1 km
const A = { id: 'A', coordenadas: { lat: -25.42840, lon: -49.27330 } };
const B = { id: 'B', coordenadas: { lat: -25.42840, lon: -49.27305 } };
const C = { id: 'C', coordenadas: { lat: -25.43740, lon: -49.27330 } };
const postos = [A, B, C, { id: 'sem', coordenadas: null }];
const noA = { lat: -25.42842, lon: -49.27335, precisao: 12, velocidade: 0 };

function rodar(leituras) {
  let estado = estadoInicial();
  const eventos = [];
  for (const [leitura, t] of leituras) {
    const r = avaliarChegada(estado, leitura, postos, t);
    estado = r.estado;
    if (r.evento) eventos.push({ t, ...r.evento });
  }
  return { estado, eventos };
}

test('distância em metros', () => {
  const d = distanciaM(A.coordenadas, B.coordenadas);
  assert.ok(d > 20 && d < 30, `d=${d}`);
});

test('avisa só depois de ficar parado perto do posto', () => {
  const { eventos } = rodar([[noA, 0], [noA, 5_000], [noA, PERMANENCIA_MS - 1], [noA, PERMANENCIA_MS + 1]]);
  assert.equal(eventos.length, 1);
  assert.equal(eventos[0].posto.id, 'A');
  assert.equal(eventos[0].t, PERMANENCIA_MS + 1);
});

test('posto vizinho muito próximo aparece como alternativa', () => {
  const { eventos } = rodar([[noA, 0], [noA, PERMANENCIA_MS]]);
  assert.deepEqual(eventos[0].alternativas.map((x) => x.posto.id), ['B']);
});

test('passar de carro em frente não avisa', () => {
  const rapido = { ...noA, velocidade: 12 };
  const { eventos } = rodar([[rapido, 0], [rapido, 10_000], [rapido, 20_000], [rapido, 40_000]]);
  assert.equal(eventos.length, 0);
});

test('GPS impreciso é ignorado', () => {
  const ruim = { ...noA, precisao: 250 };
  assert.equal(rodar([[ruim, 0], [ruim, PERMANENCIA_MS * 2]]).eventos.length, 0);
});

test('longe de qualquer posto não avisa', () => {
  const longe = { lat: -25.4330, lon: -49.2733, precisao: 10, velocidade: 0 };
  assert.equal(rodar([[longe, 0], [longe, PERMANENCIA_MS * 2]]).eventos.length, 0);
});

test('não repete o aviso do mesmo posto em 30 minutos, mas avisa depois', () => {
  const t1 = PERMANENCIA_MS;
  const { eventos } = rodar([
    [noA, 0], [noA, t1], [noA, t1 + 60_000],
    [{ ...noA, lat: -25.44 }, t1 + 70_000], // saiu
    [noA, t1 + 80_000], [noA, t1 + 80_000 + PERMANENCIA_MS], // voltou cedo: não repete
  ]);
  assert.equal(eventos.length, 1);
  const { eventos: depois } = rodar([[noA, 0], [noA, t1], [{ ...noA, lat: -25.44 }, t1 + 1], [noA, t1 + REPETIR_APOS_MS], [noA, t1 + REPETIR_APOS_MS + PERMANENCIA_MS]]);
  assert.equal(depois.length, 2);
});

test('"Estou num posto": acha o posto na hora, com vizinho como alternativa', async () => {
  const { postoMaisProvavel } = await import('../public/js/chegada.js');
  const r = postoMaisProvavel({ ...noA, precisao: 30 }, postos);
  assert.equal(r.posto.id, 'A');
  assert.deepEqual(r.alternativas.map((x) => x.posto.id), ['B']);
});

test('"Estou num posto": longe de tudo devolve lista para escolher', async () => {
  const { postoMaisProvavel } = await import('../public/js/chegada.js');
  const r = postoMaisProvavel({ lat: -25.4330, lon: -49.2733, precisao: 20 }, postos);
  assert.equal(r.posto, null);
  assert.deepEqual(r.perto.map((x) => x.posto.id), ['C', 'A', 'B']);
});
