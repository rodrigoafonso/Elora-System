const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
const S = f => '/home/claude/testes/shots/' + f; let ok = 0, falhas = [];
const chk = (c, m) => { if (c) ok++; else falhas.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8');
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '[hidden]{display:none!important}'; document.head.appendChild(st); }); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000);
  // Cliente de locação querendo o imóvel mais caro, com renda que só paga os mais baratos
  const info = await p.evaluate(async () => { souDono = true;
    const loc = lista('imoveis').filter(im => semelhanca({ tipo: 'Locação', quer: 'apartamento' }, im) || semelhanca({ tipo: 'Locação', quer: 'casa' }, im)).map(im => ({ id: im.id, c: custoMes(im) })).filter(x => x.c > 0).sort((a, b) => a.c - b.c);
    const caro = loc[loc.length - 1], teto = loc[Math.min(2, loc.length - 2)].c, renda = Math.ceil(teto * 3 / 100) * 100 + 100;
    await store.salvar('leads', 'L-PB1', { nome: 'Carla Souza', telefone: '12991112222', tipo: 'Locação', etapa: 'qualificado', quer: 'imóvel para morar', regiao: '', criadoEm: REF, contatoEm: REF, imovelId: caro.id, canal: 'Instagram', qualif: { renda, garantia: 'seguro', muda: 'ja' }, hist: [] });
    return { caro, teto, renda, n: loc.length }; });
  console.log(info); await p.waitForTimeout(800);
  const l = await p.evaluate(() => DB.leads['L-PB1']);
  chk(await p.evaluate(() => pbFora(DB.leads['L-PB1'])), 'Imóvel de interesse fora do bolso é detectado');
  const r = await p.evaluate(() => planoBOpcoes(DB.leads['L-PB1'])); console.log('opções', r.ops.map(x => x.im.id + ' ' + x.b.preco));
  chk(r.ops.length >= 1 && r.ops.every(x => x.b.cabe === true && x.im.id !== l.imovelId), 'Plano B só traz imóveis que cabem, sem repetir o de interesse');
  const ap = await p.evaluate(() => lista('aprovacoes').find(a => String(a.id).startsWith('AP-PB-') && a.ref.id === 'L-PB1'));
  chk(!!ap, 'Ao salvar o lead, o Plano B vai sozinho para a Central de aprovações'); console.log(ap && ap.conteudo);
  chk(ap && /ficou acima/.test(ap.conteudo) && /cabe/.test(ap.conteudo) && /visitar/.test(ap.conteudo) && !/renda de R\$/.test(ap.conteudo), 'Mensagem persuasiva, sem expor a renda do cliente');
  await p.evaluate(() => store.salvar('leads', 'L-PB1', { ...DB.leads['L-PB1'], obs: 'x' })); await p.waitForTimeout(500);
  chk(await p.evaluate(() => lista('aprovacoes').filter(a => String(a.id).startsWith('AP-PB-') && a.ref.id === 'L-PB1').length) === 1, 'Não duplica o Plano B');
  // Trava: perder por preço sem alternativas
  await p.evaluate(() => { ir('comercial'); abrirPerda('L-PB1'); }); await p.waitForTimeout(300); await p.selectOption('#perda-motivo', 'preco'); await p.click('#frm-perda button[type=submit]'); await p.waitForTimeout(500);
  chk(await p.evaluate(() => DB.leads['L-PB1'].etapa) === 'qualificado', 'Perda por preço segurada: lead continua aberto');
  console.log('toast:', await p.locator('#toast').innerText());
  // Depois de enviar duas alternativas, a perda é aceita, e o lead volta quando entra imóvel que cabe
  await p.evaluate(() => { const l = DB.leads['L-PB1'], ops = planoBOpcoes(l).ops; return store.salvar('leads', l.id, { ...l, hist: [...ops.slice(0, 2).map(x => ({ em: REF, t: 'enviado', im: x.im.id, txt: 'Imóvel enviado' })), { em: REF, t: 'enviado', im: 'EL-0101', txt: 'x' }, ...(l.hist || [])] }); });
  await p.evaluate(() => abrirPerda('L-PB1')); await p.waitForTimeout(200); await p.selectOption('#perda-motivo', 'preco'); await p.click('#frm-perda button[type=submit]'); await p.waitForTimeout(500);
  chk(await p.evaluate(() => DB.leads['L-PB1'].etapa) === 'perdido', 'Com alternativas enviadas, a perda é registrada');
  const nAntes = await p.evaluate(() => lista('aprovacoes').filter(a => a.ref && a.ref.id === 'L-PB1').length);
  await p.evaluate(async () => { const base = lista('imoveis').find(im => im.id === planoBOpcoes({ ...DB.leads['L-PB1'], etapa: 'qualificado' }).ops[0]?.im.id) || lista('imoveis').find(im => semelhanca({ tipo: 'Locação', quer: '' }, im));
    await store.salvar('imoveis', 'EL-NOVO1', { ...base, id: undefined, descricao: 'Apartamento 2 dorm. novo na carteira', pedido: Math.max(500, (+base.pedido || 1000) - 200), condominio: 0 }); await pbVarredura(); });
  await p.waitForTimeout(800);
  console.log('perdido:', await p.evaluate(() => JSON.stringify({ e: DB.leads['L-PB1'].etapa, novo: !!DB.imoveis['EL-NOVO1'], sem: semelhanca(DB.leads['L-PB1'], DB.imoveis['EL-NOVO1']), cabe: cabeNoBolso(DB.leads['L-PB1'], DB.imoveis['EL-NOVO1']), ops: planoBOpcoes(DB.leads['L-PB1']).ops.map(x => x.im.id), aps: lista('aprovacoes').filter(a => a.ref && a.ref.id === 'L-PB1').map(a => a.titulo) })));
  const volta = await p.evaluate(() => lista('aprovacoes').find(a => a.ref && a.ref.id === 'L-PB1' && /Voltou a caber/.test(a.titulo)));
  chk(!!volta && /Lembrei de você/.test(volta.conteudo) && /EL-NOVO1/.test(volta.conteudo), 'Perdido por preço: imóvel novo que cabe gera "Voltou a caber"');
  // Tela
  await p.evaluate(() => ir('casamento')); await p.waitForTimeout(500);
  chk(await p.locator('#pb-sec .item').count() >= 1, 'Painel "Plano B" em Melhores opções');
  await p.screenshot({ path: S('pb1.png'), fullPage: true });
  await p.evaluate(() => { const l = { ...DB.leads['L-PB1'], etapa: 'qualificado' }; DB.leads['L-PB1'] = l; abrirAtendimento ? abrirAtendimento('L-PB1') : null; }).catch(() => {});
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => { fecharDlg(); ir('casamento'); }); await p.waitForTimeout(400); chk(await p.evaluate('document.documentElement.scrollWidth') <= 390, 'Celular sem rolagem lateral');
  chk(!errs.length, 'Sem erros: ' + errs.join(' / '));
  console.log(`\n${ok} ok, ${falhas.length} falha(s)`); await b.close(); })();
