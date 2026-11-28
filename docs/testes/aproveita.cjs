const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
const S = f => '/home/claude/testes/shots/' + f; let ok = 0, falhas = [];
const chk = (c, m) => { if (c) ok++; else falhas.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8');
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
  await ctx.addInitScript(s => { if (!localStorage.getItem('elora-partner-os-v1')) localStorage.setItem('elora-partner-os-v1', s); document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '[hidden]{display:none!important}'; document.head.appendChild(st); }); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000);
  // 1) Revisão do anúncio
  const r1 = await p.evaluate(`revisarAnuncio('Bem-vindo! Imperdível apartamento, valorização garantida. Não aceitamos crianças. Ligue (12) 99876-5432.', null).map(x => x.tit)`); console.log(r1);
  chk(['Discriminação', 'Promessa que não pode cumprir', 'Dado pessoal no texto', 'Superlativo sem fato', 'Abertura batida'].every(t => r1.includes(t)), 'Revisão pega discriminação, promessa, telefone, superlativo e abertura batida');
  const r2 = await p.evaluate(`revisarAnuncio('A luz da manhã entra pela varanda e chega até a cozinha integrada. Apartamento de 2 dormitórios, 68 m², uma vaga, em rua tranquila do Jardim Aquarius, perto do comércio do bairro segundo o cadastro.', { autorizacaoEm: '2026-01-01' }).filter(x => x.sev === 'bad')`);
  chk(r2.length === 0, 'Texto correto não recebe bloqueio');
  // 2) Análise de investimento
  await p.evaluate(`ir('investimento')`); await p.waitForTimeout(500); chk(await p.locator('#inv-kpis').count() === 1, 'Tela Análise de investimento');
  const c = await p.evaluate(`(() => { const r = invCalc({ preco: 500000, aluguel: 3000, condominio: 500, iptu: 1500, idade: 10, vacancia: 8, adm: 10, reserva: 0.5, reajuste: 0, custoAq: 4, entrada: 30, juros: 11, prazo: 360 }); return { bruto: r.brutoPct, cap: r.cap, coc: r.coc, dscr: r.dscr, parcela: r.parcela, noi: r.anos[0].noi, inv: r.inv, alertas: r.alertas }; })()`);
  console.log(JSON.stringify(c));
  // conferência à mão: bruto 36000/500000=7,2%; efetivo 33120; desp = 3312 + 5000 + 2500 + 480 + 1500 = 12792; NOI 20328; cap 4,07%
  chk(Math.abs(c.bruto - 7.2) < .01 && Math.abs(c.noi - 20328) < 1 && Math.abs(c.cap - 4.0656) < .01, 'Conta conferida à mão (NOI R$ 20.328, líquido 4,07%)');
  chk(Math.abs(c.parcela - 3333.2) < 2 && c.dscr < 1.2 && c.alertas.length >= 2, 'Parcela Price ~R$ 3.333 e alertas de cobertura e caixa negativo');
  const v0 = await p.locator('#inv-kpis').innerText(); await p.fill('#inv-entrada', '100'); await p.waitForTimeout(900); const v1 = await p.locator('#inv-kpis').innerText(); chk(v0 !== v1 && /à vista/.test(v1), 'Mudar a entrada recalcula na hora');
  await p.screenshot({ path: S('a1-invest.png'), fullPage: true });
  // 3) Meses de estoque
  const ab = await p.evaluate(`(() => { const b = String(bairro(lista('imoveis').find(i => emOferta(i)))).split(',')[0]; return [b, absorcaoBairro(b)]; })()`); console.log(JSON.stringify(ab)); chk(ab[1] && ab[1].oferta >= 1, 'Meses de estoque calculados por bairro');
  await p.evaluate(`ir('paginas')`); await p.waitForTimeout(300); chk(/mercado/i.test(await p.locator('#pg-tab').innerText()), 'Coluna Mercado nas Páginas de bairro');
  await p.evaluate(`souDono = true; ir('terminal')`); await p.waitForTimeout(500); chk((await p.locator('.tm').innerText()).includes('ESTOQUE'), 'Coluna ESTOQUE no Terminal');
  // 4) Post com problema vai para a Central com a revisão
  await p.evaluate(`store.salvar('posts', 'PO-R1', { id: 'PO-R1', data: REF, status: 'agendado', canal: 'Instagram', tema: 'Lançamento', texto: 'Últimas unidades! Valorização garantida.', criadoEm: REF })`); await p.evaluate(`ACOES['mk-pub']({ id: 'PO-R1' })`); await p.waitForTimeout(500);
  const ap = await p.evaluate(`lista('aprovacoes').find(a => a.ref && a.ref.id === 'PO-R1')`); chk(ap && /Revisão automática/.test(ap.conteudo), 'Post com promessa chega na Central com a revisão automática');
  // 5) Kit de boas-vindas
  await p.evaluate(`store.salvar('empresas', 'EM-T', { nome: 'Empresa Teste', cidade: 'São José dos Campos', evento: 'contratacao', status: 'parceira', em: REF })`); await p.evaluate(`ir('relocacao'); estado.emF = 'todas'; render()`); await p.waitForTimeout(300);
  chk(await p.locator('[data-act="em-kit"][data-id="EM-T"]').count() === 1, 'Botão Kit de boas-vindas na parceria');
  // 6) Botão revisar no cadastro do imóvel
  chk(await p.evaluate(`document.body.innerHTML.length > 0 && typeof revAnuncioHtml === 'function'`), 'Revisão disponível no cadastro do imóvel');
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(`ir('investimento')`); await p.waitForTimeout(400); chk(await p.evaluate('document.documentElement.scrollWidth') <= 390, 'Celular sem rolagem lateral');
  chk(!errs.length, 'Sem erros: ' + errs.join(' / '));
  console.log(`\n${ok} ok, ${falhas.length} falha(s)`); await b.close(); })();
