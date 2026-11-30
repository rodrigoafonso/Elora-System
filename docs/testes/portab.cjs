const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
const S = f => '/home/claude/testes/shots/' + f; let ok = 0, falhas = [];
const chk = (c, m) => { if (c) ok++; else falhas.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8');
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '[hidden]{display:none!important}'; document.head.appendChild(st); }); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  await p.evaluate(() => { souDono = true; for (const k of lista('corretores')) DB.corretores[k.id] = { ...k, creciSit: 'ativo', sindicato: true, folga: false }; });
  // 1. App: proprietário sem cadastro preenche, marca repasse atrasado e "agora"
  await p.evaluate(() => { estado.perfil = 'proprietario'; estado.quem.proprietario = null; estado.app = true; estado.appAba = 'inicio'; render(); }); await p.waitForTimeout(400);
  await p.evaluate(() => { estado.appAba = 'portab'; render(); }); await p.waitForTimeout(300);
  chk(await p.locator('#frm-ax-pt').count() === 1, 'App: tela Portabilidade abre mesmo sem cadastro');
  const txt = await p.locator('.ax-body').innerText(); chk(/assume a administração no fim do aviso prévio/.test(txt) && !/Traga seu imóvel para a Elora em até 7 dias/.test(txt), 'Promessa ajustada ao aviso prévio (CDC art. 37)');
  await p.fill('#axpt-nome', 'Helena Prado'); await p.fill('#axpt-zap', '12991234567'); await p.fill('#axpt-bai', 'Urbanova'); await p.fill('#axpt-val', '3200'); await p.selectOption('#axpt-qd', 'agora');
  await p.check('input[name="axpt-dor"][value="repasse_atrasado"]'); await p.check('#axpt-ok'); await p.click('#frm-ax-pt button[type=submit]'); await p.waitForTimeout(800);
  const o = await p.evaluate(() => lista('portab').find(x => x.nome === 'Helena Prado'));
  chk(o && o.origem === 'troca_imobiliaria' && o.canal === 'app', '1. Nasce com origem Troca de imobiliária, canal App');
  chk(o && o.prioridade === 'alta' && !!o.prontoEm && !!o.corretorId, '1. Prioridade alta, pronta e entregue a um corretor do rodízio');
  chk(/Recebemos o seu pedido/.test(await p.locator('.ax-body').innerText()), 'App mostra a confirmação com a trilha');
  // inquilino indica
  await p.evaluate(() => { estado.perfil = 'inquilino'; estado.ptEnviado = null; estado.appAba = 'ptind'; render(); }); await p.waitForTimeout(300);
  await p.fill('#axpi-nome', 'Jorge Lima'); await p.fill('#axpi-zap', '12990001111'); await p.click('#frm-ax-ptind button[type=submit]'); await p.waitForTimeout(300);
  chk(!(await p.evaluate(() => lista('portab').some(x => x.nome === 'Jorge Lima'))), 'Indicação do inquilino exige o aceite do proprietário');
  await p.check('#axpi-ok'); await p.click('#frm-ax-ptind button[type=submit]'); await p.waitForTimeout(500);
  chk(await p.evaluate(() => lista('portab').some(x => x.nome === 'Jorge Lima' && x.canal === 'locatario' && !x.prontoEm)), 'Indicação do inquilino entra com canal "indicação de locatário" (falta dado, não está pronta)');
  // espanhol
  await p.evaluate(() => { estado.perfil = 'proprietario'; estado.appAba = 'portab'; estado.ptEnviado = null; estado.lang = 'es'; render(); }); await p.waitForTimeout(500);
  const es = await p.locator('.ax-body').innerText(); console.log('es:', es.slice(0, 120).replace(/\n/g, ' | ')); chk(/Portabilidad Elora|Cuéntanos/.test(es), 'Textos novos do App em espanhol');
  await p.evaluate(() => { estado.lang = 'pt'; estado.perfil = 'equipe'; estado.app = false; ir('portab'); }); await p.waitForTimeout(600);
  // 3. CRM: quadro e WhatsApp
  chk(await p.locator('.pt-card', { hasText: 'Helena Prado' }).count() === 1 && /Portabilidade/.test(await p.locator('.pt-card', { hasText: 'Helena Prado' }).innerText()), 'Cartão no quadro com etiqueta Portabilidade, aluguel e dor');
  await p.locator('.pt-card', { hasText: 'Helena Prado' }).click(); await p.waitForTimeout(300);
  const zapHref = await p.locator('#dlg a.zap').first().getAttribute('href'); console.log(decodeURIComponent(zapHref).slice(0, 170));
  chk(/Urbanova/.test(decodeURIComponent(zapHref)) && /repasse atrasado/.test(decodeURIComponent(zapHref)), '3. Mensagem do WhatsApp com nome, bairro e dor');
  await p.locator('#dlg [data-act="pt-reg"]').first().click(); await p.waitForTimeout(400);
  chk(await p.evaluate(id => DB.portab[id].etapa === 'contato' && DB.portab[id].hist.some(h => h.t === 'Mensagem enviada'), o.id), 'Contato registrado no histórico e etapa Primeiro contato');
  // 4. relógio de 7 dias
  await p.evaluate(async id => { await ptMover(id, 'assinado'); DB.portab[id] = { ...DB.portab[id], assinadoEm: somaDias(REF, -9) }; await ptVarredura(); }, o.id); await p.waitForTimeout(300);
  chk(await p.evaluate(id => ptRelogio(DB.portab[id]).atrasado && !!DB.tickets['TK-PT-' + id] && DB.tickets['TK-PT-' + id].depto === 'Comercial', o.id), '4. Assinou, passou de 7 dias: ticket do Comercial');
  // 5. documentos
  for (const t of ['pt-contrato', 'pt-revogacao', 'pt-inquilino']) { const d = await p.evaluate(([t, id]) => { const x = montarDoc(t, id); return x && x.blocos.map(b => b.r.map(r => typeof r === 'string' ? r : r.x).join('')).join('\n'); }, [t, o.id]); chk(d && /Helena Prado|Urbanova/.test(d), `5. Documento ${t} preenchido`); }
  const rev = await p.evaluate(id => montarDoc('pt-revogacao', id).blocos.map(b => b.r.map(r => typeof r === 'string' ? r : r.x).join('')).join(' '), o.id); chk(/30 dias/.test(rev) && /682/.test(rev), 'Notificação usa o aviso prévio e cita o Código Civil');
  // 8. nada de concorrente no App
  await p.evaluate(async id => { await ptSalvar(id, { ...DB.portab[id], imobiliariaAtual: 'Imobiliária Concorrente X' }); estado.perfil = 'proprietario'; estado.app = true; estado.appAba = 'portab'; estado.ptEnviado = id; render(); }, o.id); await p.waitForTimeout(300);
  chk(!/Concorrente X/.test(await p.locator('body').innerText()), '8. Nome do concorrente não aparece no App');
  await p.evaluate(() => { estado.perfil = 'equipe'; estado.app = false; ir('portab'); }); await p.waitForTimeout(400); await p.screenshot({ path: S('pt1.png'), fullPage: true });
  // perda e corretor
  await p.evaluate(id => { DB.portab[id + 'x'] = undefined; }, o.id);
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400); chk(await p.evaluate('document.documentElement.scrollWidth') <= 390, 'Celular sem rolagem lateral (CRM)');
  await p.evaluate(() => { estado.perfil = 'proprietario'; estado.app = true; estado.appAba = 'portab'; estado.ptEnviado = null; render(); }); await p.waitForTimeout(400); await p.screenshot({ path: S('pt2-app.png'), fullPage: true }); chk(await p.evaluate('document.documentElement.scrollWidth') <= 390, 'Celular sem rolagem lateral (App)');
  chk(!errs.length, 'Sem erros: ' + errs.join(' / '));
  console.log(`\n${ok} ok, ${falhas.length} falha(s)`); await b.close(); })();
