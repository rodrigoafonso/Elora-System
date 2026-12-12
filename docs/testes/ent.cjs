const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
let ok = 0, fal = []; const chk = (c, m) => { c ? ok++ : fal.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
const SP = '/tmp/claude-0/-home-claude/9d1e72e3-4704-580a-856c-bb9fb706fb1b/scratchpad/';
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8'); const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html#entrada'); await p.waitForTimeout(2500);
  await p.evaluate(() => { souDono = true; amostra = null; ir('entrada'); }); await p.waitForTimeout(300);
  chk(await p.locator('#ent-txt').count() === 1 && /Jogue aqui/.test(await p.locator('h1').first().innerText()), 'Aba Jogue aqui abre');
  chk(await p.evaluate(() => GRUPOS_TELA[0][1][0] === 'entrada'), 'Primeira aba do grupo Hoje');
  // Sem IA
  await p.fill('#ent-txt', 'Ligou pedindo casa de 3 quartos para alugar até R$ 2.800, telefone (12) 98877-6655. Quer visita dia 15/12 às 10:00.');
  await p.click('#frm-ent button[type=submit]'); await p.waitForTimeout(300);
  const t1 = await p.evaluate(() => ENT.analise.acoes.map(a => a.tipo));
  chk(t1.includes('lead_novo') && t1.includes('tarefa'), 'Sem IA: separa lead e visita');
  chk(await p.evaluate(() => { const t = ENT.analise.acoes.find(a => a.tipo === 'tarefa'); return t.dados.data === REF.slice(0,4)+'-12-15' && t.dados.hora === '10:00' && t.dados.tipo === 'visita'; }), 'Sem IA: data, hora e tipo da visita');
  chk(/Nome/.test(await p.locator('#ent-f-0').innerText()), 'Mostra o que falta (nome)');
  await p.click('#ent-a-0 [data-act="ent-fazer"]'); await p.waitForTimeout(200);
  chk(await p.evaluate(() => !ENT.analise.acoes[0].feito), 'Não grava sem o obrigatório');
  await p.fill('#ent-0-nome', 'Mariana Teste'); await p.dispatchEvent('#ent-0-nome', 'change'); await p.waitForTimeout(100);
  chk(await p.locator('#ent-f-0').isHidden(), 'Pendência some ao completar');
  await p.click('[data-act="ent-tudo"]'); await p.waitForTimeout(600);
  const L = await p.evaluate(() => lista('leads').find(l => l.nome === 'Mariana Teste'));
  chk(L && L.canal === 'Jogue aqui' && L.valorMax === 2800 && L.quartosMin === 3 && L.etapa === 'novo', 'Lead criado no CRM com valor e quartos');
  chk(await p.evaluate(() => lista('tarefas').some(t => t.auto === 'jogue-aqui' && t.tipo === 'visita')), 'Visita na agenda');
  chk(await p.evaluate(() => lista('entradas').length === 1), 'Entrada guardada no histórico');
  // Com IA simulada
  const ctxDB = await p.evaluate(() => { const l = lista('leads').find(x => x.telefone && x.nome !== 'Mariana Teste'); const k = lista('corretores')[0]; const im = lista('imoveis')[0]; return { tel: l.telefone, ln: l.nome, lid: l.id, k: k.nome, kid: k.id, im: im.id }; });
  await p.evaluate(c => { amostra = { limits: async () => ({ images: true }), json: async (pr, o) => { window.__pr = pr; window.__img = (o.images || []).length; return { resumo: 'Cliente antigo, vazamento, captação e cobrança.', acoes: [
    { tipo: 'lead_novo', dados: { nome: 'Fulano', telefone: c.tel, quer: 'apto 2 quartos' }, confianca: .9, motivo: 'x' },
    { tipo: 'tarefa', dados: { titulo: 'Ligar para o proprietário', tipo: 'ligacao', data: '2026-12-14', hora: '09:30', corretor: c.k, lead: '' }, confianca: .8 },
    { tipo: 'manutencao', dados: { titulo: 'Pia vazando', detalhe: 'cozinha', imovel: c.im, urg: 'alta' }, confianca: .9 },
    { tipo: 'captacao', dados: { descricao: 'Casa 3 quartos', negocio: 'venda', bairro: 'Centro', proprietario: 'Sr. José', telefone: '12 99999-0000', preco: 'R$ 650.000' }, confianca: .7 },
    { tipo: 'ticket', dados: { titulo: 'Inquilino pediu 2ª via do boleto', assunto: '0', sev: 'atencao' }, confianca: .8 },
    { tipo: 'mensagem', dados: { lead: c.ln, texto: 'Olá! Recebemos seu pedido.' }, confianca: .8 },
    { tipo: 'tarefa', dados: { titulo: 'Data ruim', data: '14/12', tipo: 'outro' }, confianca: .3 },
    { tipo: 'inventado', dados: {} }] }; } }; ir('entrada'); }, ctxDB); await p.waitForTimeout(200);
  await p.click('[data-act="ent-limpar"]'); await p.fill('#ent-txt', 'texto qualquer');
  await p.setInputFiles('#ent-foto', { name: 'print.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a', 'hex') }); await p.waitForTimeout(200);
  chk(await p.locator('.ent-fotos img').count() === 1, 'Print anexado aparece');
  await p.click('#frm-ent button[type=submit]'); await p.waitForTimeout(400);
  chk(await p.evaluate(() => window.__img === 1 && /Corretores da equipe/.test(window.__pr)), 'IA recebe a imagem e a equipe');
  const tipos = await p.evaluate(() => ENT.analise.acoes.map(a => a.tipo));
  chk(tipos.length === 7 && tipos[0] === 'lead_nota', 'Tipo inventado descartado; telefone existente vira anotação');
  await p.click('[data-act="ent-tudo"]'); await p.waitForTimeout(900);
  const r = await p.evaluate(c => ({ nota: (DB.leads[c.lid].hist || [])[0], tar: lista('tarefas').find(t => t.titulo === 'Ligar para o proprietário'), ch: lista('chamados').find(x => x.titulo === 'Pia vazando'), pr: lista('prospects').find(x => x.descricao === 'Casa 3 quartos'), tk: lista('tickets').find(x => x.titulo.startsWith('Inquilino pediu')), ap: lista('aprovacoes').find(x => x.origem === 'Central Jogue aqui'), ruim: ENT.analise.acoes[6].feito }), ctxDB);
  chk(r.nota && r.nota.t === 'nota', 'Anotação no lead existente');
  chk(r.tar && r.tar.corretorId === ctxDB.kid && r.tar.hora === '09:30', 'Tarefa com o corretor certo');
  chk(r.ch && r.ch.imovelId === ctxDB.im && r.ch.urg === 'alta' && r.ch.resp === 'a_apurar', 'Chamado no imóvel certo');
  chk(r.pr && r.pr.preco === 650000 && r.pr.etapa === 'mapeado', 'Captação com preço');
  chk(r.tk && r.tk.depto === 'Financeiro' && r.tk.status === 'a_fazer', 'Ticket no Financeiro');
  chk(r.ap && r.ap.status === 'pendente' && r.ap.ref.id === ctxDB.lid, 'Mensagem vai para Aprovações, não é enviada');
  chk(!r.ruim && /AAAA-MM-DD/.test(await p.locator('#ent-f-6').innerText()), 'Data inválida segura a ação');
  await p.selectOption('[data-ent-tipo="6"]', 'ticket'); await p.waitForTimeout(200);
  chk(await p.evaluate(() => ENT.analise.acoes[6].tipo === 'ticket' && ENT.analise.acoes[6].dados.titulo === 'Data ruim'), 'Trocar o tipo aproveita o título');
  await p.click('#ent-a-6 [data-act="ent-fazer"]'); await p.waitForTimeout(300);
  chk(await p.evaluate(() => !!ENT.analise.acoes[6].feito), 'Depois de ajustar, confirma');
  chk(await p.evaluate(() => lista('entradas').length === 2 && lista('entradas').some(e => e.acoes.length === 7)), 'Histórico com as 7 ações');
  await p.screenshot({ path: SP + 'ent.png', fullPage: true });
  await p.click('[data-act="ent-ver"][data-view="tickets"]'); await p.waitForTimeout(300);
  chk(await p.evaluate(() => estado.view === 'tickets'), 'Botão Ver leva ao departamento');
  await p.evaluate(() => ir('entrada')); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
  chk(await p.evaluate('document.documentElement.scrollWidth') <= 390, 'Celular sem rolagem lateral');
  await p.screenshot({ path: SP + 'ent-cel.png' });
  chk(!errs.length, 'Sem erros ' + errs.join(' | '));
  console.log(`${ok} ok, ${fal.length} falhas`); await b.close(); })();
