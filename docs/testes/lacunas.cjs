const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
const S = f => '/home/claude/testes/shots/' + f; let ok = 0, falhas = [];
const chk = (c, m) => { if (c) ok++; else falhas.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8');
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '[hidden]{display:none!important}'; document.head.appendChild(st); }); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  // três famílias com renda de R$ 5 mil querendo apartamento para alugar no Jardim Satélite: nenhum imóvel cabe
  await p.evaluate(async () => { souDono = true; for (const i of [1, 2, 3]) await store.salvar('leads', 'L-LC' + i, { nome: 'Cliente ' + i, telefone: '1299000000' + i, tipo: 'Locação', etapa: 'qualificado', quer: 'apartamento 2 dormitórios', regiao: 'Jardim Satélite', criadoEm: REF, contatoEm: REF, qualif: { renda: 5000, garantia: 'seguro', muda: 'ja' }, hist: [] }); });
  await p.evaluate(() => lacunasGravar(true)); await p.waitForTimeout(400);
  const L = await p.evaluate(() => DB.config.lacunas); console.log(JSON.stringify(L.itens.slice(0, 3)));
  const x = L.itens.find(i => i.negocio === 'locacao' && i.tipologia === 'Apartamento' && i.bairros.includes('Jardim Satélite'));
  chk(!!x && x.falta >= 3 && x.teto > 0, 'Falta de estoque detectada na faixa (apartamento para alugar, Jardim Satélite)');
  chk(L.hist && L.hist.length === 1 && L.hist[0].falta >= 3, 'Histórico diário da falta guardado');
  // achado do agente que cobre a falta sobe na nota
  const sc = await p.evaluate(t => { const base = { id: 'PR-T', achado: true, etapa: 'mapeado', negocio: 'locacao', descricao: 'Apartamento 2 dorm., 60 m²', bairro: 'Vila Industrial, São José dos Campos', preco: Math.round(t * 0.9), anunciante: '' }; DB.prospects['PR-T'] = base; const com = achadoScore(base); const sem = achadoScore({ ...base, preco: t * 2 }); return { com: com.s, sem: sem.s, mot: com.mot }; }, x.teto);
  console.log(sc); chk(sc.com >= sc.sem + 15 && sc.mot.some(m => /falta de estoque/.test(m)), 'Achado que cobre a falta ganha +15 e o motivo');
  // painel em Captação
  await p.evaluate(() => { delete DB.prospects['PR-T']; ir('prospeccao'); }); await p.waitForTimeout(500);
  chk(await p.locator('#lac').count() === 1 && /Jardim Satélite/.test(await p.locator('#lac').innerText()), 'Painel "Falta de estoque" no alto da Captação');
  await p.locator('#lac [data-act="lac-mapear"]').first().click(); await p.waitForTimeout(300);
  chk(await p.inputValue('#pr-neg') === 'locacao' && /até R\$/.test(await p.inputValue('#pr-desc')), 'Mapear imóvel da faixa abre o cadastro preenchido');
  await p.evaluate(() => fecharDlg());
  await p.screenshot({ path: S('lac1.png') });
  // robô da operação
  const n = await p.evaluate(() => roCasos('estoque_falta', 2).length); chk(n >= 1, 'Robô "Falta de estoque" enxerga a faixa');
  await p.evaluate(async () => { const r = RO_RECEITAS.find(r => r.quando === 'estoque_falta'); await store.salvar('automacoes', 'AU-RO-LC', { ...r, ativa: true, se: {} }); await roVarredura(); });
  await p.waitForTimeout(600);
  chk(await p.evaluate(() => lista('tarefas').some(t => t.auto === 'AU-RO-LC' && /Captar/.test(t.titulo))), 'Robô cria tarefa de captação para a faixa');
  // corretor não vê o painel
  chk(!errs.length, 'Sem erros: ' + errs.join(' / '));
  console.log(`\n${ok} ok, ${falhas.length} falha(s)`); await b.close(); })();
