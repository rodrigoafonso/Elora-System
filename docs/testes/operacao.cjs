const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
const S = f => '/home/claude/testes/shots/' + f; let ok = 0, falhas = [];
const chk = (c, m) => { if (c) ok++; else falhas.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8');
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '[hidden]{display:none!important}'; document.head.appendChild(st); }); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  // 1. abrir o painel
  await p.evaluate(async () => { souDono = true; await store.salvar('leads', 'L-OP1', { nome: 'Marina Lopes', telefone: '12988887777', tipo: 'Locação', etapa: 'novo', quer: 'apartamento 2 dormitórios', regiao: 'Urbanova', criadoEm: REF, contatoEm: REF, canal: 'Instagram', hist: [] }); ir('terminal'); });
  await p.waitForTimeout(1200);
  chk(await p.locator('.op-et').count() === 7, '1. Painel com o fluxo da empresa (7 etapas)');
  chk(/DEMONSTRAÇÃO/.test(await p.locator('.tm-op').innerText()), 'Base com exemplos aparece como Demonstração');
  // 2. selecionar um novo contato
  await p.click('.op-et[data-k="novo"]'); await p.waitForTimeout(300);
  const item = p.locator('#dlg .item', { hasText: 'Marina Lopes' }); chk(await item.count() === 1, '2. Novo contato aparece na etapa');
  // 3. passar pelo fluxo
  await item.locator('[data-act="op-mover"]').click(); await p.waitForTimeout(500);
  chk(await p.evaluate(() => DB.leads['L-OP1'].etapa) === 'qualificado', '3. Avançar move para Qualificação');
  await p.locator('#dlg .item', { hasText: 'Marina Lopes' }).locator('[data-act="op-mover"]', { hasText: 'Devolver' }).click(); await p.waitForTimeout(500);
  chk(await p.evaluate(() => DB.leads['L-OP1'].etapa) === 'novo', 'Devolver volta a etapa');
  await p.locator('#dlg .item', { hasText: 'Marina Lopes' }).locator('[data-act="op-mover"]').click(); await p.waitForTimeout(400); await p.evaluate(() => fecharDlg());
  // 4. resposta sugerida (pedido de aprovação de um robô)
  await p.evaluate(() => aqPedir('AP-OPT1', { tipo: 'mensagem', titulo: 'Melhores opções para Marina Lopes', conteudo: 'Olá, Marina! Separei 2 opções no Urbanova. Quer visitar amanhã?', canal: 'whatsapp', origem: 'Agente casamenteiro', pedidoPor: 'Agente casamenteiro', ref: { col: 'leads', id: 'L-OP1', k: 'mt-x' } }));
  await p.evaluate(() => render()); await p.waitForTimeout(500);
  chk(await p.locator('.op-ap', { hasText: 'Marina Lopes' }).count() === 1, '4. Resposta sugerida na fila "Aguardando sua aprovação"');
  await p.locator('.op-ap', { hasText: 'Marina Lopes' }).locator('[data-act="aq-abrir"]').click(); await p.waitForTimeout(300);
  // 5. editar e aprovar sem enviar
  await p.fill('#aq-txt', 'Olá, Marina! Separei 2 apartamentos no Urbanova que cabem no seu orçamento. Quer visitar amanhã às 10h?'); await p.fill('#aq-quem', 'Rodrigo'); await p.click('[data-act="aq-aprovar"]'); await p.waitForTimeout(500);
  const a = await p.evaluate(() => DB.aprovacoes['AP-OPT1']);
  chk(a.status === 'aprovado' && a.decisao.editado && /10h/.test(a.decisao.texto) && !a.envio, '5. Editado e aprovado, sem envio externo');
  // 6. histórico e estado
  chk(a.hist.some(h => h.t === 'Aprovado' && h.por === 'Rodrigo'), '6. Histórico registra quem aprovou');
  chk(await p.evaluate(() => (DB.leads['L-OP1'].autoMsg || {})['mt-x'] && DB.leads['L-OP1'].etapa === 'qualificado'), 'Estado atualizado: lead em Qualificação, mensagem liberada para o corretor enviar');
  chk(await p.evaluate(() => DB.log.some(x => /Terminal: Marina Lopes de novo para qualificado/.test(x.txt))), 'Movimentos no fluxo ficam registrados');
  // pausa geral
  await p.click('[data-act="op-pausa"]'); await p.waitForTimeout(300); chk(await p.evaluate('pausaGeral()') && await p.locator('.op-ag .mu').count() >= 1, 'Pausar robôs: agentes aparecem pausados');
  const n0 = await p.evaluate(() => lista('aprovacoes').length); await p.evaluate(async () => { await pbVarredura(); await casarVarredura(); await roVarredura(); }); chk(await p.evaluate(() => lista('aprovacoes').length) === n0, 'Com a pausa, nenhum robô prepara nada');
  await p.click('[data-act="op-pausa"]'); await p.waitForTimeout(300); chk(!(await p.evaluate('pausaGeral()')), 'Retomar');
  await p.click('[data-act="op-f"][data-k="aprov"]'); await p.waitForTimeout(200); chk(await p.evaluate('estado.opF') === 'aprov', 'Filtro de agentes por estado');
  await p.click('[data-act="op-f"][data-k="todos"]'); await p.waitForTimeout(300);
  await p.locator('.tm-op').screenshot({ path: S('op1.png') }); await p.screenshot({ path: S('op2.png'), fullPage: true });
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400); chk(await p.evaluate('document.documentElement.scrollWidth') <= 390, 'Celular sem rolagem lateral');
  chk(!errs.length, 'Sem erros: ' + errs.join(' / '));
  console.log(`\n${ok} ok, ${falhas.length} falha(s)`); await b.close(); })();
