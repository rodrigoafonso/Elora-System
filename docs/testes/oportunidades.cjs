const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
let ok = 0, fal = []; const chk = (c, m) => { c ? ok++ : fal.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
const SP = '/tmp/claude-0/-home-claude/9d1e72e3-4704-580a-856c-bb9fb706fb1b/scratchpad/';
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8'); const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html#prospeccao'); await p.waitForTimeout(2500);
  await p.evaluate(() => { souDono = true; salvarConfig({ reguaOff: true }); ir('prospeccao'); }); await p.waitForTimeout(300);
  chk(/Prioridade \d+/.test(await p.locator('main').innerText()), 'Lista mostra a prioridade de cada oportunidade');
  // novo prospect com dados
  const ref = await p.evaluate(() => { const im = lista('imoveis').find(i => contratoAtivoDo(i.id) && i.area > 0); return { bairro: bairro(im), local: im.local, area: im.area, alug: contratoAtivoDo(im.id).aluguel, desc: im.descricao }; });
  await p.click('[data-act="pr-novo"]'); await p.waitForTimeout(200);
  await p.fill('#pr-desc', ref.desc); await p.fill('#pr-bai', ref.local); await p.selectOption('#pr-tipo', 'casa'); await p.fill('#pr-area', String(ref.area)); await p.selectOption('#pr-areasit', 'confirmado');
  await p.fill('#pr-preco', String(Math.round(ref.alug * 0.8))); await p.selectOption('#pr-precosit', 'declarado'); await p.selectOption('#pr-precof', 'proprietario'); await p.fill('#pr-q', '3'); await p.fill('#pr-tel', '(12) 99000-1111'); await p.fill('#pr-end', 'Rua Teste, 10');
  await p.click('#frm-pr button[type=submit]'); await p.waitForTimeout(300);
  const pid = await p.evaluate(() => lista('prospects').sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)))[0].id);
  const pr = await p.evaluate(id => DB.prospects[id], pid);
  chk(pr.area === ref.area && pr.areaSit === 'confirmado' && pr.precoSit === 'declarado' && pr.precoData && pr.tipoImovel === 'casa' && pr.quartos === 3, 'Ficha grava dados com a situação de cada um');
  // ficha
  await p.evaluate(id => abrirProsp(id), pid); await p.waitForTimeout(200);
  const ficha = await p.locator('#dlg').innerText();
  chk(/Ficha da oportunidade/.test(ficha) && /Declarado pelo proprietário/.test(ficha) && /Confirmado/.test(ficha), 'Ficha mostra confirmado/declarado');
  chk(/Prioridade \d+\/100/.test(ficha) && /nunca dados pessoais/i.test(ficha), 'Pontuação com fatores e aviso de que não usa dado pessoal');
  chk(/Comparação de preço/.test(ficha) && /Como foi calculado/.test(ficha), 'Comparação com método');
  const c = await p.evaluate(id => { const r = opComparar(DB.prospects[id]); return { n: r.todos.length, fech: r.fech.length, av: r.avisos, leit: r.leitura }; }, pid);
  chk(c.n > 0 && c.fech > 0, `Usa comparáveis da Elora (${c.n}, ${c.fech} fechados)`);
  chk(!/abaixo do mercado/i.test(c.leit) && !/abaixo do mercado/i.test(ficha), 'Nunca diz "abaixo do mercado"');
  chk(c.av.some(a => /amostra pequena|heterog/i.test(a)) || c.fech >= 3, 'Avisa amostra pequena ou heterogênea');
  // referências externas
  await p.click('#dlg [data-act="op-ref"]'); await p.waitForTimeout(150);
  for (const [v, a] of [['2.500', '120'], ['2.700', '130'], ['2.400', '110']]) { await p.evaluate(id => opNovaRef(id), pid); await p.waitForTimeout(80); await p.selectOption('#or-tipo', 'fechado'); await p.fill('#or-v', v); await p.fill('#or-a', a); await p.fill('#or-b', 'Bairro Teste'); await p.fill('#or-l', 'https://exemplo.com/a'); await p.click('#frm-op-ref button[type=submit]'); await p.waitForTimeout(120); }
  const c2 = await p.evaluate(id => { const r = opComparar(DB.prospects[id]); return { ext: r.todos.filter(x => x.origem !== 'Elora').length, mF: r.mF }; }, pid);
  chk(c2.ext === 3, 'Referências externas com link e data entram na comparação');
  // origem do contato e pontuação
  const n1 = await p.evaluate(id => opPontuar(DB.prospects[id]).nota, pid);
  await p.evaluate(id => ACOES['op-origem']({ id }), pid); await p.waitForTimeout(100);
  for (const cb of await p.locator('#frm-op-or input[type=checkbox]').all()) await cb.check(); await p.click('#frm-op-or button[type=submit]'); await p.waitForTimeout(150);
  const n2 = await p.evaluate(id => ({ n: opPontuar(DB.prospects[id]).nota, ok: !!DB.prospects[id].contatoOrigemOk }), pid);
  chk(n2.ok && n2.n > n1, `Confirmar origem do contato registra e soma no "próximo passo" (${n1} → ${n2.n})`);
  chk(await p.evaluate(() => { const p0 = { ...lista('prospects')[0], obs: 'proprietário endividado, idoso, doente, divorciando', motivado: true }; const p1 = { ...p0, obs: '' }; delete p1.motivado; return opPontuar(p0).nota === opPontuar(p1).nota; }), 'Observações pessoais não mudam a pontuação');
  // histórico de etapa
  await p.evaluate(id => abrirProsp(id), pid); await p.waitForTimeout(150);
  await p.selectOption('#pr-etapa', 'conversa'); await p.click('#frm-pr button[type=submit]'); await p.waitForTimeout(150);
  chk(await p.evaluate(id => DB.prospects[id].etapa !== 'conversa', pid), 'Mudar etapa sem motivo é recusado');
  await p.fill('#pr-motivo', 'Conversou por telefone'); await p.click('#frm-pr button[type=submit]'); await p.waitForTimeout(200);
  const h = await p.evaluate(id => DB.prospects[id].hist, pid);
  chk(h && h.length === 1 && h[0].para === 'conversa' && h[0].motivo === 'Conversou por telefone' && h[0].quem && h[0].em, 'Histórico registra quem, quando, de/para e motivo');
  await p.evaluate(id => ACOES['pr-res']({ id, r: 'sem_resposta' }), pid); await p.waitForTimeout(150);
  chk(await p.evaluate(id => (DB.prospects[id].hist || []).length >= 1 && !('_motivo' in DB.prospects[id]), pid), 'Campo interno _motivo não fica gravado');
  // relatório
  const rel = await p.evaluate(id => { let out = null; const o = window.entregar; window.entregar = (n, c) => { out = { n, c }; }; opRelatorio(DB.prospects[id]); window.entregar = o; return out; }, pid);
  chk(rel && /não é laudo/.test(rel.c) && /FECHADO/.test(rel.c) && !/Rua Teste/.test(rel.c), 'Relatório de preço sem endereço exato, com limitações e referências');
  // por bairro e prioridade
  await p.evaluate(() => { fecharDlg(); estado.prF = 'bairro'; ir('prospeccao'); }); await p.waitForTimeout(200);
  chk(/Prioridade média/i.test(await p.locator('main').innerText()) && /geocodificação/.test(await p.locator('main').innerText()), 'Visão por bairro e aviso do mapa');
  await p.evaluate(() => { estado.prF = 'prioridade'; ir('prospeccao'); }); await p.waitForTimeout(200);
  const ord = await p.evaluate(() => [...document.querySelectorAll('main .list .item')].map(el => +((el.innerText.match(/Prioridade (\d+)/) || [])[1] || -1)).filter(x => x >= 0).slice(-30));
  chk(ord.length > 1 && ord.every((v, i) => i === 0 || ord[i - 1] >= v), 'Ordenação por prioridade');
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(id => abrirProsp(id), pid); await p.waitForTimeout(200);
  chk(await p.evaluate('document.documentElement.scrollWidth') <= 391, 'Celular sem rolagem lateral');
  await p.screenshot({ path: SP + 'op-cel.png' }); await p.setViewportSize({ width: 1440, height: 1000 }); await p.waitForTimeout(150); await p.screenshot({ path: SP + 'op-ficha.png', fullPage: false });
  chk(!errs.length, 'Sem erros ' + errs.join(' | '));
  console.log(`${ok} ok, ${fal.length} falhas`); await b.close(); })();
