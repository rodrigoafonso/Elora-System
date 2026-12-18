const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
let ok = 0, fal = []; const chk = (c, m) => { c ? ok++ : fal.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
const SP = '/tmp/claude-0/-home-claude/9d1e72e3-4704-580a-856c-bb9fb706fb1b/scratchpad/';
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8'); const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html#meudia'); await p.waitForTimeout(2500);
  await p.evaluate(() => { souDono = true; ir('meudia'); });
  // CPF/CNPJ
  chk(await p.evaluate(() => docValido('529.982.247-25') && !docValido('529.982.247-24') && docValido('11.222.333/0001-81') && !docValido('111.111.111-11')), 'Confere CPF e CNPJ pelos dígitos');
  chk(await p.evaluate(() => validarPessoa({ nome: 'X', cpfCnpj: '123' }, 'P-X').length === 1 && validarPessoa({ nome: 'Y', cpfCnpj: '52998224725' }, 'P-Y').length === 0), 'Validação da pessoa recusa CPF errado');
  chk(await p.evaluate(() => { const o = { nome: 'Z', tipo: 'PF', cpfCnpj: '11222333000181' }; validarPessoa(o, 'P-Z'); return o.tipo === 'PJ' && o.cpfCnpj === '11.222.333/0001-81'; }), 'CNPJ vira PJ e é formatado');
  // Importação de contratos
  const imp = await p.evaluate(() => { const im = lista('imoveis').find(i => !contratoAtivoDo(i.id));
    const linhasCsv = [[im.id, '', '', 'Carlos Teste', '529.982.247-25', '(12) 99111-2222', '', 'Dona Maria Teste', '', '', '01/03/2025', '28/02/2028', '2.300,00', '10', '10', 'IPCA', '01/03/2026', 'seguro fiança', '', '', '', ''],
                       ['', 'Rua Nova, 45', 'Centro, Jacareí', 'Beatriz Nova', '', '', '', 'Joaquim Novo', '11.222.333/0001-81', '', '05/06/2024', '04/06/2027', '1800', '', '5', 'IGP-M', '', 'fiador', '', '', '', ''],
                       [im.id, '', '', 'Duplicado', '', '', '', '', '', '', '01/01/2026', '31/12/2028', '1000', '', '', '', '', '', '', '', '', ''],
                       ['EL-9999', '', '', 'Sem imóvel', '', '', '', '', '', '', '01/01/2026', '01/01/2025', '0', '', '', '', '', '', '', '', '', '']];
    const mapa = Object.fromEntries(IMP_CAMPOS.contratos.map((c, i) => [c[0], i]));
    const pr = prepararImportacao('contratos', linhasCsv, mapa);
    estado.imp = { tipo: 'contratos', linhas: linhasCsv, mapa, nome: 'carteira.csv', pular: true }; const antes = lista('contratos').length; executarImportacao();
    const novos = lista('contratos').filter(c => c.importacao); return { pr: pr.map(r => ({ e: r.erros, a: r.avisos, dup: r.dup })), antes, depois: lista('contratos').length, novos, imId: im.id }; });
  console.log(JSON.stringify(imp.pr)); chk(imp.pr[0].e.length === 0 && imp.pr[1].e.length === 0, 'Linhas válidas sem erro');
  chk(imp.pr[2].dup === 'arquivo' || imp.pr[2].e.length > 0, 'Imóvel repetido na planilha é barrado');
  chk(imp.pr[3].e.some(x => /imóvel não encontrado/.test(x)) && imp.pr[3].e.some(x => /fim antes/.test(x)), 'Imóvel inexistente e datas erradas são barrados');
  chk(imp.depois - imp.antes === 2, `Importou 2 contratos (${imp.depois - imp.antes})`);
  const c1 = imp.novos.find(c => c.imovelId === imp.imId);
  chk(c1 && c1.aluguel === 2300 && c1.inicio === '2025-03-01' && c1.indice === 'IPCA' && c1.garantia === 'seguro_fianca' && c1.status === 'ativo' && /^\d{4}-\d{2}$/.test(c1.inicioGestao), 'Contrato 1 com valores, datas, índice e garantia');
  chk(await p.evaluate(id => { const c = DB.contratos[id], l = DB.pessoas[c.locatarioId]; return l && l.cpfCnpj === '529.982.247-25' && l.papel === 'locatario'; }, c1.id), 'Locatário criado com CPF formatado');
  chk(await p.evaluate(() => { const c = lista('contratos').find(c => c.importacao && c.locatarioId && DB.pessoas[c.locatarioId].nome === 'Beatriz Nova'); const im = DB.imoveis[c.imovelId]; return im && /Rua Nova/.test(im.endereco) && DB.pessoas[im.proprietarioId] && DB.pessoas[im.proprietarioId].tipo === 'PJ' && c.garantia === 'fianca'; }), 'Imóvel e proprietário PJ criados para o contrato 2');
  chk(await p.evaluate(id => !linhas().some(l => l.id === id && l.comp < mesRef() && l.status === 'atraso'), c1.id), 'Contrato migrado não gera atraso antigo');
  // OFX
  const ofx = await p.evaluate(() => { const ls = linhas(meses(14)).filter(l => l.status === 'atraso' && !l.recebidoEm), a = ls[0], b2 = ls.find(l => l.id !== a.id && totalBoletoC(DB.contratos[l.id], l.comp) !== totalBoletoC(DB.contratos[a.id], a.comp));
    const tot = l => totalBoletoC(DB.contratos[l.id], l.comp), dt = REF.replace(/-/g, '');
    const txt = `OFXHEADER:100\n<OFX><BANKTRANLIST><STMTTRN><TRNTYPE>CREDIT<DTPOSTED>${dt}120000<TRNAMT>${(tot(a) / 100).toFixed(2)}<FITID>F1<MEMO>PIX RECEBIDO ${nomeP(a.locatario)}</STMTTRN><STMTTRN><TRNTYPE>CREDIT<DTPOSTED>${dt}<TRNAMT>${(b2.aluguelC / 100).toFixed(2)}<FITID>F2<MEMO>TED</STMTTRN><STMTTRN><TRNTYPE>CREDIT<DTPOSTED>${dt}<TRNAMT>123.45<FITID>F3<MEMO>DEPOSITO DESCONHECIDO</STMTTRN><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>${dt}<TRNAMT>-50.00<FITID>F4<MEMO>TARIFA</STMTTRN></BANKTRANLIST></OFX>`;
    conciliarOFX(txt, 'extrato.ofx'); return { a: [a.id, a.comp], b: [b2.id, b2.comp], conc: estado.conc, txt }; });
  chk(ofx.conc.feitos.length === 2 && ofx.conc.sem.length === 1, `OFX: 2 baixas automáticas e 1 sem boleto (${ofx.conc.feitos.length}/${ofx.conc.sem.length})`);
  chk(ofx.conc.feitos.some(f => f.id === ofx.a[0]) && ofx.conc.feitos.some(f => f.id === ofx.b[0]), 'Baixa vai para o contrato certo (mês mais antigo em aberto)');
  chk(await p.evaluate(o => { conciliarOFX(o.txt, 'de novo.ofx'); return estado.conc.feitos.length === 0 && estado.conc.repetidos >= 2; }, ofx), 'Mesmo extrato duas vezes não baixa de novo');
  await p.evaluate(() => { estado.finTab = 'cobranca'; ir('financeiro'); }); await p.waitForTimeout(200);
  chk(/conciliação automática/i.test(await p.locator('main').innerText()) && /DEPOSITO DESCONHECIDO/.test(await p.locator('main').innerHTML()), 'Painel mostra créditos sem boleto');
  const lote = await p.evaluate(() => lista('contratos').flatMap(c => Object.values(c.pag || {})).find(x => x.conc).conc);
  chk(await p.evaluate(([l, o]) => { desfazerConciliacao(l); return !lista('contratos').some(c => Object.values(c.pag || {}).some(x => x.conc === l)); }, [lote, ofx]), 'Desfazer conciliação remove as baixas');
  // Régua
  const rg = await p.evaluate(async () => { await reguaVarredura(); const ap = lista('aprovacoes').filter(a => /Régua/.test(a.origem || '')), tk = lista('tickets').filter(t => t.origem === 'regua'), tf = lista('tarefas').filter(t => t.auto === 'regua');
    const n1 = ap.length + tk.length + tf.length; await reguaVarredura(); const n2 = lista('aprovacoes').filter(a => /Régua/.test(a.origem || '')).length + lista('tickets').filter(t => t.origem === 'regua').length + lista('tarefas').filter(t => t.auto === 'regua').length;
    return { ap: ap.length, tk: tk.length, tf: tf.length, n1, n2, pend: ap.every(a => a.status === 'pendente' && a.ref.col === 'pessoas'), jur: tk.some(t => t.depto === 'Jurídico') }; });
  chk(rg.n1 > 0 && rg.pend, `Régua cria ações e mensagens ficam pendentes de aprovação (${rg.ap} msg, ${rg.tk} tickets, ${rg.tf} ligações)`);
  chk(rg.n1 === rg.n2, 'Régua não repete o mesmo passo');
  chk(rg.jur, 'Atraso de 30+ dias abre ticket no Jurídico');
  chk(await p.evaluate(async () => { salvarConfig({ reguaOff: true }); const n = lista('tickets').length; const l = linhas().find(x => x.status === 'atraso'); const c = DB.contratos[l.id]; await store.salvar('contratos', c.id, { ...c, regua: {} }); await reguaVarredura(); return lista('tickets').length === n; }), 'Régua pausada não faz nada');
  // Formulário pessoa
  await p.evaluate(() => { salvarConfig({ reguaOff: false }); ACOES.novo({ col: 'pessoas' }); }); await p.waitForTimeout(200);
  chk(/CPF ou CNPJ/.test(await p.locator('#dlg').innerText()) && /Fiador/.test(await p.locator('#dlg').innerHTML()), 'Cadastro de pessoa tem CPF/CNPJ e papel Fiador');
  await p.evaluate(() => fecharDlg());
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => ir('financeiro')); await p.waitForTimeout(200);
  chk(await p.evaluate('document.documentElement.scrollWidth') <= 391, 'Financeiro no celular sem rolagem lateral');
  await p.setViewportSize({ width: 1440, height: 1000 }); await p.screenshot({ path: SP + 'v99-fin.png' });
  chk(!errs.length, 'Sem erros ' + errs.join(' | '));
  console.log(`${ok} ok, ${fal.length} falhas`); await b.close(); })();
