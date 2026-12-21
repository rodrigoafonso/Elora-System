const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
let ok = 0, fal = []; const chk = (c, m) => { c ? ok++ : fal.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8'); const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html'); await p.waitForTimeout(2500);
  await p.evaluate(() => { souDono = true; salvarConfig({ reguaOff: true }); ir('rede'); }); await p.waitForTimeout(400);
  let t = await p.locator('main').innerText();
  chk(/Candidatos a associado/i.test(t), 'Painel de candidatos aparece na rede');
  chk(/Saída do corretor/i.test(t) && /12 meses/.test(t), 'Regra de saída aparece nas regras em vigor');
  // novo candidato pelo formulário
  await p.click('[data-act="novo"][data-col="candidatos"]'); await p.waitForTimeout(200);
  await p.fill('#f-nome', 'Ana Teste'); await p.fill('#f-telefone', '(12) 99111-2222'); await p.fill('#f-creci', 'CRECI-SP 999.999-F'); await p.fill('#f-cidade', 'Jacareí');
  await p.click('#frm button[type=submit]'); await p.waitForTimeout(300);
  const cid = await p.evaluate(() => lista('candidatos').find(c => c.nome === 'Ana Teste').id);
  chk(await p.evaluate(id => DB.candidatos[id].etapa === 'novo' && !!DB.candidatos[id].entradaEm, cid), 'Candidato entra como Novo, com data');
  for (let i = 0; i < 4; i++) { await p.evaluate(id => ACOES['cand-av']({ id }), cid); await p.waitForTimeout(120); }
  const c = await p.evaluate(id => DB.candidatos[id], cid);
  chk(c.etapa === 'ativo' && c.creciOkEm && c.hist.length === 4, 'Avança pelas 4 etapas com histórico');
  const k = await p.evaluate(id => DB.corretores[id], c.corretorId);
  chk(k && k.nome === 'Ana Teste' && k.creciSit === 'ativo' && k.creciConferidoEm && k.regioes === 'Jacareí', 'Ativar cria o corretor com CRECI conferido');
  // sem CRECI
  await p.evaluate(() => store.salvar('candidatos', 'CD-x', { id: 'CD-x', nome: 'Beto Sem Creci', etapa: 'novo', entradaEm: REF })); await p.evaluate(() => render()); await p.waitForTimeout(150);
  t = await p.locator('main').innerText(); chk(/Sem CRECI/.test(t) && /em formação/i.test(t), 'Sem CRECI aparece como em formação, sem trava');
  for (let i = 0; i < 4; i++) await p.evaluate(() => ACOES['cand-av']({ id: 'CD-x' }));
  chk(await p.evaluate(() => { const kk = DB.corretores[DB.candidatos['CD-x'].corretorId]; return kk && kk.creciSit === 'em_verificacao' && !apto(kk); }), 'Sem CRECI vira corretor em verificação (participação retida)');
  // recusa com confirmação
  await p.evaluate(() => store.salvar('candidatos', 'CD-y', { id: 'CD-y', nome: 'Caio Recusa', etapa: 'novo', entradaEm: REF }));
  await p.evaluate(() => ACOES['cand-rec']({ id: 'CD-y' })); chk(await p.evaluate(() => DB.candidatos['CD-y'].etapa === 'novo'), 'Recusa pede confirmação');
  await p.evaluate(() => ACOES['cand-rec']({ id: 'CD-y' })); chk(await p.evaluate(() => DB.candidatos['CD-y'].etapa === 'recusado'), 'Recusa confirmada grava');
  // regra de saída
  const r = await p.evaluate(() => { const c = lista('contratos').find(c => c.status === 'ativo' && DB.corretores[imovelDe(c).corretorId]); const kid = imovelDe(c).corretorId, k0 = DB.corretores[kid];
    const antes = recorrenciaC(c, kid); const comp = mesRef();
    const sai = (em, mot) => { DB.corretores[kid] = { ...k0, saidaEm: em, saidaMotivo: mot }; };
    sai(somaMeses(REF, -3), 'termos'); const dentro = recorrenciaC(c, kid), corta1 = saidaCorta(DB.corretores[kid], comp);
    sai(somaMeses(REF, -13), 'termos'); const fora = recorrenciaC(c, kid);
    sai(somaMeses(REF, -1), 'aliciamento'); const ali = recorrenciaC(c, kid);
    const rk = ranquearCorretores({ tipo: 'Locação', quer: '' }).find(x => x.id === kid);
    const ls = linhas([comp]).filter(l => l.id === c.id);
    DB.corretores[kid] = k0; return { antes, dentro, corta1, fora, ali, rkFora: rk && !rk.apto, linha0: ls.length ? ls[0].previstoC : null }; });
  chk(r.antes > 0 && r.dentro === r.antes && !r.corta1, 'Saída em bons termos: recorrência segue dentro do prazo');
  chk(r.fora === 0 && r.ali === 0, 'Depois do prazo, ou com aliciamento, a recorrência para');
  chk(r.rkFora, 'Quem saiu não recebe leads do rodízio');
  chk(r.linha0 === 0, 'No Financeiro, a parte do corretor que saiu vai para a Elora');
  await p.evaluate(() => { const k = lista('corretores')[0]; store.salvar('corretores', k.id, { ...k, saidaEm: somaMeses(REF, -1), saidaMotivo: 'termos' }); render(); }); await p.waitForTimeout(150);
  chk(/Saiu em/.test(await p.locator('main').innerText()), 'Rede mostra quem saiu');
  await p.fill('#cand-link', 'http://errado'); await p.click('[data-act="cand-link"]'); chk(await p.evaluate(() => !DB.config.recrutaLink), 'Link sem https é recusado');
  await p.fill('#cand-link', 'https://claude.ai/x'); await p.click('[data-act="cand-link"]'); await p.waitForTimeout(150); chk(await p.evaluate(() => DB.config.recrutaLink === 'https://claude.ai/x'), 'Link da página salvo');
  await p.setViewportSize({ width: 390, height: 900 }); await p.waitForTimeout(200);
  chk(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Celular sem rolagem lateral');
  chk(!errs.length, 'Sem erros de página ' + errs.join(' | '));
  console.log(`\n${ok} ok, ${fal.length} falhas`, fal); await b.close(); })();
