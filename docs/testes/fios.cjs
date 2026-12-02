const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
const S = f => '/home/claude/testes/shots/' + f; let ok = 0, falhas = [];
const chk = (c, m) => { if (c) ok++; else falhas.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8');
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  // duas pessoas com o sistema aberto: Rodrigo no Mapa (Gestão) e Caio no Financeiro
  await p.evaluate(() => { souDono = true; OF_PEERS = [{ peer: 'a', kind: 'viewer', sameTab: true, presence: { nome: 'Rodrigo', perfil: 'equipe', view: 'mapa', depto: 'gestao' } }, { peer: 'b', kind: 'viewer', presence: { nome: 'Caio Bittencourt', perfil: 'equipe', view: 'financeiro', depto: 'operacoes' } }]; ir('mapa'); });
  await p.waitForTimeout(900);
  const f = await p.evaluate(() => PR.fios.filter(x => x.vivo).map(x => [x.quem, x.de, x.para]));
  console.log(f); chk(f.some(x => x[0] === 'Caio Bittencourt' && x[1] === 'comercial' && x[2] === 'operacoes'), 'Caio ao vivo: fio da unidade dele (Comercial) até onde está trabalhando (Locação e financeiro)');
  chk(f.some(x => x[0] === 'Rodrigo' && x[1] === 'diretoria' && x[2] === 'gestao'), 'Rodrigo ao vivo: Diretoria → Gestão');
  const lt = await p.locator('.pr-fios').innerText(); console.log(JSON.stringify(lt.slice(0,300))); chk(/Trabalhando agora · 2 ao vivo/i.test(lt) && /Caio Bittencourt Comercial → Locação e financeiro/.test(lt) && /trabalhando em Financeiro/.test(lt), 'Lista "Trabalhando agora" diz quem, de onde para onde e o quê');
  // ação nova: Fabiana registra algo no Marketing
  await p.evaluate(() => { ofPacotes(); DB.log = [{ q: new Date(Date.now() + 1000).toISOString(), setor: 'Marketing', txt: 'Post da semana aprovado.', quem: 'Fabiana', por: 'colaborador' }, ...DB.log]; ofPacotes(); });
  await p.waitForTimeout(200);
  const nv = await p.evaluate(() => (PR.novos || []).map(x => [x.quem, x.de, x.para, x.txt]));
  console.log(nv); chk(nv.some(x => /Fabiana/.test(x[0]) && x[1] === 'comercial' && x[2] === 'marketing'), 'Ação nova acende fio forte de onde a pessoa está para o setor da ação');
  chk(/Post da semana aprovado/.test(await p.locator('.pr-fios').innerText()), 'A ação entra na lista na hora');
  await p.click('.pr-f >> nth=1'); chk(await p.evaluate('PR.fioSel') === 1 && await p.locator('.pr-f.sel').count() === 1, 'Clicar num fio da lista destaca só ele no prédio');
  await p.waitForTimeout(700); for (let k = 0; k < 3; k++) { try { await p.locator('.pr-wrap').screenshot({ path: S('fios-sel.png') }); break; } catch (e) { await p.waitForTimeout(300); } }
  await p.click('.pr-f >> nth=1'); await p.waitForTimeout(900); for (let k = 0; k < 3; k++) { try { await p.locator('.pr-wrap').screenshot({ path: S('fios.png') }); break; } catch (e) { await p.waitForTimeout(300); } }
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400); chk(await p.evaluate('document.documentElement.scrollWidth') <= 390, 'Celular sem rolagem lateral');
  chk(!errs.length, 'Sem erros: ' + errs.join(' / '));
  console.log(`\n${ok} ok, ${falhas.length} falha(s)`); await b.close(); })();
