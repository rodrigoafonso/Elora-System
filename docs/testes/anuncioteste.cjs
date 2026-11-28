const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
const S = f => '/home/claude/testes/shots/' + f; let ok = 0, falhas = [];
const chk = (c, m) => { if (c) ok++; else falhas.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8');
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '[hidden]{display:none!important}'; document.head.appendChild(st); }); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000);
  await p.evaluate(() => { window.CH = 0; window.PUBS = []; amostra = Object.assign(async () => ({ text: 'ok' }), { json: async pr => { CH++; PUBS.push((pr.match(/do público "([^"]+)"/) || [])[1]); await new Promise(r => setTimeout(r, 10)); const m = pr.match(/renda familiar de R\$ ([\d.]+)/), renda = m ? +m[1].replace(/\./g, '') : 5000;
    return { compra: renda > 9000, motivo_codigo: renda > 9000 ? 'conveniencia' : 'preco', motivo: renda > 9000 ? 'Resolve meu problema.' : 'Caro para o meu bolso.', objecao: 'preço', mudaria: 'Desconto no primeiro mês', preco_barato_demais: 1, preco_barato: 2, preco_caro: 3, preco_caro_demais: 4 }; } }); souDono = true; ir('im-locacao'); });
  await p.waitForTimeout(500);
  // 1) imóvel: botão no cadastro
  const id = await p.evaluate(() => lista('imoveis').find(i => (i.finalidade || 'locacao') !== 'venda').id); console.log('imóvel', id);
  await p.evaluate(i => abrirForm('imoveis', i), id); await p.waitForTimeout(500);
  chk(await p.locator('[data-act="an-teste"]').count() === 1, 'Botão "Testar com 20 clientes" no anúncio do imóvel');
  await p.fill('#f-tituloAnuncio', 'Apartamento com varanda gourmet perto do Vale Sul'); await p.fill('#f-detalhes', 'Dois dormitórios, uma vaga, condomínio com piscina e portaria 24 horas. Aceita pet.');
  let c0 = await p.evaluate('CH'); await p.click('[data-act="an-teste"]'); await p.waitForTimeout(2000);
  const out = await p.locator('#an-rev-out').innerText(); console.log(out.replace(/\n/g, ' | '));
  chk(await p.evaluate('CH') - c0 === 20 && /comprariam/.test(out), '20 clientes ouvidos, resultado no cadastro');
  chk(await p.evaluate(() => PUBS[PUBS.length - 1]).then(x => /alugar/.test(x)), 'Imóvel para locação usa o público de inquilinos');
  await p.evaluate(() => fecharDlg());
  // 2) automático ao salvar o anúncio alterado
  c0 = await p.evaluate('CH'); await p.evaluate(i => store.salvar('imoveis', i, { ...DB.imoveis[i], tituloAnuncio: 'Casa térrea com quintal e churrasqueira', detalhes: 'Três dormitórios, duas vagas, quintal amplo, rua tranquila perto de escola.' }), id); await p.waitForTimeout(2500);
  const t1 = await p.evaluate(i => DB.imoveis[i].anuncioTeste, id); chk(!!t1 && await p.evaluate('CH') - c0 === 20, 'Anúncio alterado é testado sozinho ao salvar');
  c0 = await p.evaluate('CH'); await p.evaluate(i => store.salvar('imoveis', i, { ...DB.imoveis[i], obs: 'x' }), id); await p.waitForTimeout(1500); chk(await p.evaluate('CH') === c0, 'Salvar sem mudar o texto não testa de novo');
  await p.evaluate(i => abrirForm('imoveis', i), id); await p.waitForTimeout(400); chk(/comprariam/.test(await p.locator('#an-rev-out').innerText()), 'Último teste aparece no cadastro'); await p.evaluate(() => fecharDlg());
  // 3) publicação: teste junto com o pedido de aprovação
  const pid = await p.evaluate(async () => { const id = 'PO-T1'; await store.salvar('posts', id, { id, data: REF, status: 'ideia', canal: 'Instagram', formato: 'Post', publico: 'Proprietários', tema: 'Administração sem dor de cabeça', texto: 'Seu imóvel alugado com seguro-fiança, repasse em dia e tudo pelo app. Taxa de 8% do aluguel.' }); return id; });
  c0 = await p.evaluate('CH'); await p.evaluate(i => aqPedirPost(i), pid); await p.waitForTimeout(2500);
  const ap = await p.evaluate(() => lista('aprovacoes').find(a => a.ref && a.ref.id === 'PO-T1'));
  chk(ap && ap.teste && ap.teste.pub === 'proprietarios' && await p.evaluate('CH') - c0 === 20, 'Pedido de aprovação do post leva o teste (público proprietários)');
  await p.evaluate(() => ir('aprovacoes')); await p.waitForTimeout(400);
  chk(/comprariam/.test(await p.locator('#aq-fila .item', { hasText: 'Administração sem dor de cabeça' }).innerText()), 'Central de aprovações mostra o resultado do painel');
  await p.screenshot({ path: S('ta1.png'), fullPage: false });
  // 4) editor de post
  await p.evaluate(i => abrirPost(i), pid); await p.waitForTimeout(300); chk(/comprariam/.test(await p.locator('#mk-teste-out').innerText()), 'Editor do post mostra o último teste');
  await p.selectOption('#mp-pub', 'Empresas e RHs'); c0 = await p.evaluate('CH'); await p.click('[data-act="mk-teste"]'); await p.waitForTimeout(2000);
  chk(await p.evaluate('CH') - c0 === 20 && /RHs de empresas/.test(await p.locator('#mk-teste-out').innerText()), 'Post para RHs usa o público de empresas');
  await p.screenshot({ path: S('ta2.png') });
  chk(!errs.length, 'Sem erros: ' + errs.join(' / '));
  console.log(`\n${ok} ok, ${falhas.length} falha(s)`); await b.close(); })();
