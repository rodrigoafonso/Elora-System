const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
const S = f => '/home/claude/testes/shots/' + f; let ok = 0, falhas = [];
const chk = (c, m) => { if (c) ok++; else falhas.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8');
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '[hidden]{display:none!important}'; document.head.appendChild(st); }); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  await p.evaluate(() => { souDono = true; ir('terminal'); }); await p.waitForTimeout(1500);
  const d = await p.evaluate(() => { const D = tcDados(); return { fios: D.rs.length, con: D.ar.length, cont: D.cont, deps: [...new Set(D.rs.map(r => r.dep))].length }; }); console.log(d);
  chk(d.fios > 50 && d.deps >= 6, 'A empresa inteira vira fios, agrupados por departamento (' + d.deps + ' departamentos)');
  chk(d.con > 20, 'Conexões entre registros (' + d.con + ')');
  const fps = await p.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < 2000) requestAnimationFrame(f); else r(n / 2); }; requestAnimationFrame(f); })); console.log('quadros/s', fps);
  chk(fps >= 20, 'Animação fluida (' + fps + ' quadros/s no navegador de teste)');
  const a1 = await p.evaluate('TM_ANG'); await p.waitForTimeout(500); chk(await p.evaluate('TM_ANG') > a1, 'Gira sozinha');
  let box = null; for (let t = 0; t < 10 && !box; t++) { box = await p.locator('#tm-esfera').boundingBox(); if (!box) await p.waitForTimeout(300); }
  await p.mouse.move(box.x + box.width * .5, box.y + box.height * .5); await p.mouse.down(); await p.mouse.move(box.x + box.width * .7, box.y + box.height * .4, { steps: 8 }); await p.mouse.up();
  chk(await p.evaluate('Math.abs(TC.rotX + 1.12) > 0.05'), 'Arrastar gira em 3D');
  await p.mouse.move(box.x + box.width * .5, box.y + box.height * .5); await p.mouse.wheel(0, -400); await p.waitForTimeout(200); chk(await p.evaluate('TC.zoom') > 1, 'Roda do mouse aproxima');
  await p.evaluate(() => { TC.zoom = 1; TC.rotX = -1.12; }); await p.waitForTimeout(300);
  // hover em algum fio: procura um ponto externo projetado
  let achou = false; for (const [fx, fy] of [[.2, .5], [.8, .5], [.5, .15], [.5, .85], [.3, .25], [.7, .75], [.25, .7], [.75, .3]]) { await p.mouse.move(box.x + box.width * fx, box.y + box.height * fy); await p.waitForTimeout(120); const t = await p.evaluate(() => { const e = document.getElementById('tm-tip'); return !e.hidden && /^\[/.test(e.textContent) && !/ÚLTIMO/.test(e.textContent) ? e.textContent : ''; }); if (t) { console.log('tooltip:', t); achou = true; break; } }
  chk(achou, 'Passar o mouse mostra o que é o fio (departamento e registro)');
  await p.click('.tc-dep[data-i="0"]'); chk(await p.evaluate('TC.dep') === 0 && await p.locator('.tc-dep.on').count() === 1, 'Clique no departamento isola os fios dele');
  await p.mouse.move(5, 5); await p.waitForTimeout(400); await p.locator('.tm-gc').screenshot({ path: S('casca-comercial.png') });
  await p.click('.tc-dep[data-i="0"]'); await p.waitForTimeout(400); await p.locator('.tm-gc').screenshot({ path: S('casca.png') });
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(500); chk(await p.evaluate('document.documentElement.scrollWidth') <= 390, 'Celular sem rolagem lateral');
  chk(!errs.length, 'Sem erros: ' + errs.join(' / '));
  console.log(`\n${ok} ok, ${falhas.length} falha(s)`); await b.close(); })();
