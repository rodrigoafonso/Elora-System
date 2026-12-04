const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
const S = f => '/home/claude/testes/shots/' + f; let ok = 0, falhas = [];
const chk = (c, m) => { if (c) ok++; else falhas.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8');
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '[hidden]{display:none!important}'; document.head.appendChild(st); }); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  await p.evaluate(() => { souDono = true; ir('im-anuncios'); }); await p.waitForTimeout(500);
  chk((await p.locator('.subnav button').allInnerTexts()).includes('Anúncios públicos'), 'Aba Anúncios públicos em Imóveis');
  const id = await p.evaluate(() => lista('imoveis').find(im => emOferta(im) && paraLocacao(im) && !contratoAtivoDo(im.id) && im.autorizacaoEm && situacaoAceite(im) === 'aceito' && +im.pedido > 0 && +im.area > 0).id); console.log('imóvel', id);
  // 1. campos consistentes, sem invenção
  const f = await p.evaluate(id => { const im = DB.imoveis[id]; const f = anFicha(im); return { keys: Object.keys(f), fonte: f.fonte, banh: f.banheiros, im }; }, id);
  chk(['tipo', 'bairro', 'cidade', 'aluguel', 'venda', 'area', 'quartos', 'condominio', 'iptuAno', 'disponibilidade', 'condicoes', 'fonte', 'atualizadoEm'].every(k => f.keys.includes(k)), 'Ficha com os campos padronizados (tipo, local, preço, área, quartos, custos, disponibilidade, condições, fonte, data)');
  chk(f.fonte === null && (f.im.banheiros ? true : f.banh === null), 'Campo ausente fica vazio (nada inventado)');
  // 4. não publica sem fonte e sem conferência
  let pe = await p.evaluate(id => anPendencias(DB.imoveis[id]), id); console.log(pe);
  chk(pe.some(x => /fonte/.test(x)), 'Sem fonte não publica');
  await p.evaluate(async id => { await store.salvar('imoveis', id, { ...DB.imoveis[id], fonteAnuncio: 'captacao', confirmadoEm: '2026-01-01' }); }, id);
  pe = await p.evaluate(id => anPendencias(DB.imoveis[id]), id); chk(pe.some(x => /conferir disponibilidade/.test(x)), 'Dados conferidos há mais de 30 dias: não publica');
  await p.evaluate(() => render()); await p.waitForTimeout(200);
  await p.locator(`#an-lista .item:has-text("${id} ·") [data-act="an-conferir"]`).click(); await p.waitForTimeout(400);
  chk(await p.evaluate(id => anPendencias(DB.imoveis[id]).length, id) === 0, 'Confirmado hoje: pronto para publicar');
  await p.locator(`#an-lista .item:has-text("${id} ·") [data-act="an-publicar"]`).click(); await p.waitForTimeout(400);
  const pb = await p.evaluate(id => DB.imoveis[id].pub, id); chk(pb.status === 'publicado' && pb.hist.length >= 2 && pb.hist.some(h => /confirmados/.test(h.txt)), 'Publicado, com histórico de quem fez e quando');
  // 2. página pública
  await p.evaluate(() => { DB.config.site = 'https://elora.exemplo.com.br'; });
  const html = await p.evaluate(id => anPaginaHTML(DB.imoveis[id]), id); fs.writeFileSync(S('pagina-anuncio.html'), html);
  const im = await p.evaluate(id => DB.imoveis[id], id);
  chk(/<title>[^<]+para alugar em [^<]+\| Elora/.test(html) && /<meta name="description"/.test(html) && /rel="canonical" href="https:\/\/elora\.exemplo\.com\.br\/imovel\//.test(html) && /index,follow/.test(html), 'Página com título, descrição, endereço próprio (canônico) e indexável');
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]); console.log(JSON.stringify(ld).slice(0, 300));
  chk(ld['@type'] === 'RealEstateListing' && ld.offers && ld.offers.price === +im.pedido && html.includes(String(im.pedido).replace(/\B(?=(\d{3})+(?!\d))/g, '.')), 'Dados estruturados com o mesmo preço visível na página');
  const pv = await p.evaluate(id => { const im = DB.imoveis[id], ps = DB.pessoas[im.proprietarioId] || {}; return [ps.nome, ps.telefone, ps.cpf, im.chave, im.codLuz, im.matricula].filter(Boolean); }, id);
  chk(pv.every(x => !html.includes(String(x))), 'Página sem dados pessoais do proprietário, chave, códigos e matrícula');
  chk(/Fonte dos dados: Captação própria/.test(html) && /Dados conferidos em/.test(html), 'Página mostra a fonte e a data da conferência');
  // despublicar
  await p.locator(`#an-lista .item:has-text("${id} ·") [data-act="an-despub"]`).click(); await p.waitForTimeout(200); await p.selectOption('#an-mot', 'proprietario'); await p.click('#frm-an-despub button[type=submit]'); await p.waitForTimeout(400);
  const h2 = await p.evaluate(id => anPaginaHTML(DB.imoveis[id]), id); chk(await p.evaluate(id => DB.imoveis[id].pub.status, id) === 'despublicado' && /noindex/.test(h2), 'Despublicar pede motivo e a página sai da busca (noindex)');
  // imóvel alugado: página avisa e sem dados estruturados
  const h3 = await p.evaluate(() => { const c = lista('contratos').find(c => c.status === 'ativo'); return anPaginaHTML(DB.imoveis[c.imovelId]); }); chk(/não está mais disponível/.test(h3) && !/ld\+json/.test(h3) && /noindex/.test(h3), 'Imóvel alugado: página avisa, sem dados estruturados e fora da busca');
  // 5. consórcio
  const cs = await p.evaluate(() => { const im = lista('imoveis').find(im => aVenda(im) && im.vendaStatus !== 'vendido'); return [anFicha(im).consorcio, anPaginaHTML({ ...im, consorcioSit: 'aceita', consorcioEm: REF })]; });
  chk(cs[0].sit === 'nao_verificado' && /não verificada/.test(cs[0].texto) && /não garante contemplação/.test(cs[0].aviso), 'Consórcio: "não verificada" por padrão, com aviso');
  chk(/aceita carta de consórcio contemplada \(conferido em/.test(cs[1]) && /lance vencedor/.test(cs[1]) && !/garantid[oa] (a |de )?(contempla|renda|valoriza)/i.test(cs[1]), 'Aceita carta só com data de conferência e sem promessa');
  // 6. simulador com premissas
  await p.evaluate(() => abrirSimulador()); await p.fill('#fin-valor', '400000'); await p.fill('#fin-taxa', '11.5'); await p.waitForTimeout(200);
  const so = await p.locator('#fin-out').innerText(); chk(/Premissas usadas em/.test(so) && /ilustrativa/.test(so) && /Não é proposta/.test(so), 'Simulador: premissas, data e aviso de projeção ilustrativa'); await p.keyboard.press('Escape');
  // atendimento: consórcio com cautela
  const r = await p.evaluate(() => atResponder({ passo: 2, dados: { obj: 'comprar', cidade: 'São José dos Campos' }, corretorId: lista('corretores')[0].id }, 'quero usar meu consórcio, até 400 mil, já').resp); chk(/depende da administradora/.test(r) && /Não garantimos contemplação/.test(r), 'Atendimento Elora AI: consórcio com cautela');
  // integrações
  await p.evaluate(() => ir('integracoes')); await p.waitForTimeout(300); chk(/Assistentes de IA/.test(await p.locator('#ig-lista').innerText()) && /Não conectado/.test(await p.locator('#ig-lista').innerText()), 'Integrações: assistentes de IA explicados, não conectados');
  await p.evaluate(() => ir('im-anuncios')); await p.waitForTimeout(300); await p.screenshot({ path: S('anuncios.png'), fullPage: false });
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400); chk(await p.evaluate('document.documentElement.scrollWidth') <= 390, 'Celular sem rolagem lateral');
  chk(!errs.length, 'Sem erros: ' + errs.join(' / '));
  console.log(`\n${ok} ok, ${falhas.length} falha(s)`); await b.close(); })();
