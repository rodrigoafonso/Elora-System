const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
const S = f => '/home/claude/testes/shots/' + f; let ok = 0, falhas = [];
const chk = (c, m) => { if (c) ok++; else falhas.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8');
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  await p.evaluate(() => { souDono = true; ir('financeiro'); }); await p.waitForTimeout(400);
  await p.click('[data-act="fin-tab"][data-tab="tributos"]'); await p.waitForTimeout(500);
  chk(await p.locator('#rtc').count() === 1 && await p.locator('#rtc-kpis').count() === 1, 'Aba Reforma tributária abre no Financeiro');
  // conferência com a calculadora oficial: aluguel residencial 2033, 3000, redutor 600, 70% → base 2400 × 27% × 30% = 194,40
  const c = await p.evaluate(() => [rtcCalc('alugRes', 3000, 2033), rtcCalc('adm', 1000, 2033), rtcCalc('adm', 1000, 2026), rtcCalc('alugCom', 1000, 2027)]);
  console.log(JSON.stringify(c.map(x => [x.base, x.cbs, x.uf, x.mun, x.total, x.efet])));
  chk(c[0].base === 2400 && c[0].total === 194.4 && c[0].efet === 8.1, 'Aluguel residencial 2033: redutor de R$ 600 e redução de 70% (efetiva 8,1%)');
  chk(c[1].total === 135 && c[1].cbs === 42.5 && c[1].uf === 80 && c[1].mun === 12.5, 'Taxa de administração 2033: 50% de redução, CBS e IBS separados');
  chk(c[2].total === 5 && c[3].total === 25.5, 'Anos de transição: 2026 (1% teste) e 2027 (CBS 8,4% + IBS 0,1%)');
  const k = await p.evaluate(() => rtcCarteira()); console.log('carteira', k.admAno, k.intermAno, k.vendaAno, k.donos.length, k.donos.map(x => x.sit).join(','));
  chk(k.donos.length > 0 && k.admAno > 0, 'Lê a carteira: receita de administração e proprietários');
  // proprietário grande vira "Pode ser contribuinte"
  const sit = await p.evaluate(() => { const x = { id: 'x', nome: 'Teste Grande', imoveis: new Set([1, 2, 3, 4]), n: 4, anual: 300000, resid: 300000, com: 0 }; x.sit = 4 > 3 && 300000 > 240000 ? 'contrib' : ''; return { s: rtcImpostoDono(x, 2033), m: rtcMsgDono(x) }; });
  chk(sit.s.total > 0 && sit.s.transicao === 10950 && /contador/.test(sit.m), 'Dono com 4 imóveis e R$ 300 mil: estimativa, opção de 3,65% e mensagem orientando o contador');
  await p.click('[data-act="rtc-ano"][data-ano="2033"]'); await p.waitForTimeout(300);
  chk(/2033/.test(await p.locator('#rtc-kpis').innerText()), 'Troca de ano atualiza os números');
  await p.selectOption('#rtc-op', 'alugRes'); await p.fill('#rtc-val', '3.000'); await p.selectOption('#rtc-a', '2033'); await p.click('#frm-rtc button[type=submit]'); await p.waitForTimeout(400);
  const res = await p.locator('#rtc-res').innerText(); chk(/194,40/.test(res), 'Calculadora da tela: R$ 3.000 de aluguel residencial em 2033 = R$ 194,40');
  chk(/redutor social/.test(await p.locator('#rtc-mem').innerText()), 'Explica o cálculo em palavras');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), p.click('[data-act="rtc-json"]')]);
  let js = null; if (dl) { js = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); }
  else js = await p.evaluate(() => rtcPedidoOficial(rtcCalc('alugRes', 3000, 2033)));
  console.log(JSON.stringify(js)); chk(js && js.itens[0].cClassTrib === '200027' && js.itens[0].nbs === '110021000' && js.itens[0].baseCalculo === 2400 && js.municipio === 3549904, 'Pedido no formato da calculadora oficial (cClassTrib 200027, NBS, base, município)');
  await p.click('[data-act="rtc-regime"][data-v="simples"]'); await p.waitForTimeout(400);
  chk(await p.evaluate(() => DB.config.rtcRegime === 'simples') && await p.locator('.banner', { hasText: 'entram dentro do DAS' }).count() === 1, 'Regime Simples: salva e explica que entra no DAS');
  chk(await p.locator('#rtc-donos .item').count() > 0, 'Lista de proprietários com situação');
  await p.screenshot({ path: S('rtc.png'), fullPage: false });
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400); chk(await p.evaluate('document.documentElement.scrollWidth') <= 390, 'Celular sem rolagem lateral');
  await p.screenshot({ path: S('rtc-cel.png') });
  chk(!errs.length, 'Sem erros: ' + errs.join(' / '));
  console.log(`${ok} ok, ${falhas.length} falhas`); await b.close(); })();
