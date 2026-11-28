const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const S = f => '/home/claude/testes/shots/' + f; let ok = 0, falhas = [];
const chk = (c, m) => { if (c) ok++; else falhas.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
const REAIS = '5;6;9;12\n4;6;8;11\n6;7;10;14\n5;7;9;13\n3;5;8;10\n6;8;11;15\n5;6;8;12\n4;5;7;9';
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8');
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '[hidden]{display:none!important}'; document.head.appendChild(st); }); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000);
  // IA de mentira: conselho e painel respondem JSON; contamos as chamadas
  await p.evaluate(() => { window.CHAMADAS = 0; amostra = Object.assign(async () => ({ text: 'ok' }), { json: async pr => { CHAMADAS++; await new Promise(r => setTimeout(r, 20));
    if (pr.includes('membro do conselho')) { const k = pr.includes('Lente Oferta') ? 'financiar_se' : pr.includes('Lente Monopólio') ? 'passar' : 'financiar'; return { nota: 7, resumo: 'Resumo da lente.', forcas: ['Demanda real'], riscos_fatais: ['Sem prova social'], voto: k, condicoes: ['10 proprietários pagando'], pergunta: 'Quem paga primeiro?' }; }
    const inv = pr.includes('Investidor'), m = pr.match(/renda familiar de R\$ ([\d.]+)/), renda = m ? +m[1].replace(/\./g, '') : 5000;
    return { compra: inv || renda > 9000, motivo_codigo: inv ? 'conveniencia' : 'preco', motivo: inv ? 'Quero alguém cuidando de tudo.' : 'Oito por cento pesa no meu bolso.', objecao: 'taxa', mudaria: 'Primeiro mês sem taxa', preco_barato_demais: 4, preco_barato: 6, preco_caro: inv ? 10 : 8, preco_caro_demais: inv ? 13 : 10 }; } }); souDono = true; ir('laboratorio'); });
  await p.waitForTimeout(800);
  chk(await p.evaluate('estado.view') === 'laboratorio', 'Dono abre o Laboratório de negócios');
  chk(await p.locator('.subnav button', { hasText: 'Laboratório de negócios' }).count() === 1, 'Aba em Análises');
  const preco = await p.inputValue('#lb-preco'); console.log('preço sugerido', preco, '| variáveis:', (await p.inputValue('#lb-variaveis')).replace(/\n/g, ' | '), '| fixos:', (await p.inputValue('#lb-fixos')).replace(/\n/g, ' | '));
  chk(+preco > 0, 'Preço por contrato vem dos dados do sistema (aluguel médio × taxa)');
  const k0 = await p.locator('#lb-res .kpis div').first().innerText();
  await p.fill('#lb-preco', '300'); await p.fill('#lb-variaveis', 'Corretor = 60\nBoleto = 3,50'); await p.fill('#lb-fixos', 'Escritório = 2.500\nSistema = 500'); await p.fill('#lb-inicial', 'Abertura = 6000'); await p.fill('#lb-atual', '10'); await p.fill('#lb-meta', '40'); await p.waitForTimeout(500);
  const k1 = await p.locator('#lb-res .kpis div').first().innerText(); console.log('kpi sobra:', k1.replace(/\n/g, ' '));
  chk(/236,50/.test(k1) && k1 !== k0, 'Recalcula na hora: sobra 300 − 63,50 = R$ 236,50');
  const eq = await p.locator('#lb-res .kpis div').nth(1).innerText(); chk(/12,7/.test(eq), 'Equilíbrio 3.000 ÷ 236,50 = 12,7 contratos (' + eq.replace(/\n/g, ' ') + ')');
  // confere o ano 1 com a ferramenta Python original
  const meu = await p.evaluate(() => { const r = lbCalc(lbO()); return { ano: r.ano, caixa: r.caixa, payback: r.payback, ramp: lbRampa(lbO()) }; });
  const spec = { price: 300, variable: [{ cost: 60 }, { cost: 3.5 }], fixed_monthly: [{ cost: 2500 }, { cost: 500 }], startup: [{ cost: 6000 }], days_per_month: 1, plan_per_day: 40, ramp_per_day: meu.ramp };
  fs.writeFileSync('/tmp/claude-0/-home-claude/9d1e72e3-4704-580a-856c-bb9fb706fb1b/scratchpad/ue.json', JSON.stringify(spec));
  const py = JSON.parse(execFileSync('python3', ['-c', `import sys,json;sys.path.insert(0,'/tmp/claude-0/-home-claude/9d1e72e3-4704-580a-856c-bb9fb706fb1b/scratchpad/ext/founder-skill/skills/founder-cfo');import unit_economics as u;a=u.analyse(json.load(open('/tmp/claude-0/-home-claude/9d1e72e3-4704-580a-856c-bb9fb706fb1b/scratchpad/ue.json')));print(json.dumps({'ano':a['year1_profit'],'caixa':a['cash_needed'],'payback':a['payback_month']}))`]).toString());
  console.log('JS', meu.ano, meu.caixa, meu.payback, '| Python', py);
  chk(Math.abs(meu.ano - py.ano) < 0.01 && Math.abs(meu.caixa - py.caixa) < 0.01 && meu.payback === py.payback, 'Ano 1, caixa e retorno iguais ao unit_economics.py');
  await p.fill('#lb-capacidade', '8'); await p.waitForTimeout(500); chk(/equilíbrio pede 13/.test(await p.locator('#lb-alertas').innerText()), 'Alerta: equilíbrio acima da capacidade');
  await p.fill('#lb-capacidade', ''); await p.click('[data-act="lb-salvar"]'); await p.waitForTimeout(300); chk(await p.evaluate('+DB.config.laboratorio.cfo.preco') === 300, 'Premissas salvas na configuração');
  chk(await p.locator('#lb-ese tbody tr').count() === 4, 'Quadro "E se" com 4 cenários');
  await p.screenshot({ path: S('lb1.png'), fullPage: true });
  // Conselho
  await p.click('[data-act="lb-aba"][data-tab="conselho"]'); await p.waitForTimeout(200);
  await p.fill('#lb-ideia', 'Pacote Elora Casa+ para quem se muda pela parceria de relocação, vendido ao RH por R$ 990.');
  const c0 = await p.evaluate('CHAMADAS'); await p.click('[data-act="lb-conselho"]'); await p.waitForTimeout(1200);
  chk(await p.evaluate('CHAMADAS') - c0 === 3, 'Três lentes, uma chamada cada');
  chk(await p.locator('#lb-votos .item').count() === 3, 'Três votos na tela');
  const h = await p.locator('h2', { hasText: 'Votação' }).innerText(); console.log(h); chk(/2 de 3 aprovam \(com condições\)/i.test(h), 'Placar 2 de 3 com condições');
  chk((await p.locator('#lb-votos').innerText()).includes('Sem prova social'), 'Riscos fatais aparecem');
  await p.screenshot({ path: S('lb2.png'), fullPage: true });
  // Painel
  await p.click('[data-act="lb-aba"][data-tab="painel"]'); await p.waitForTimeout(200);
  const c1 = await p.evaluate('CHAMADAS'); await p.click('[data-act="lb-painel"]'); await p.waitForTimeout(3500);
  chk(await p.evaluate('CHAMADAS') - c1 === 20, '20 pessoas, uma chamada por pessoa');
  const hp = await p.locator('h2', { hasText: 'compram' }).innerText(); console.log(hp.replace(/\n/g, ' ')); chk(/\d+ compram · \d+ passam · \d+%/i.test(hp), 'Resultado do painel');
  chk(await p.locator('.lb-bar').count() >= 4, 'Barras por perfil e hábito');
  chk(await p.locator('#lb-motivos .item').count() >= 1, 'Motivos de quem passa');
  const cartas = await p.evaluate(() => JSON.stringify(lbCartas('proprietarios', 20, 'x')) === JSON.stringify(lbCartas('proprietarios', 20, 'x'))); chk(cartas, 'Mesma semente, mesmas pessoas');
  await p.screenshot({ path: S('lb3.png'), fullPage: true });
  // Preço
  await p.click('[data-act="lb-aba"][data-tab="preco"]'); await p.waitForTimeout(200);
  chk(await p.locator('h2', { hasText: 'Painel simulado' }).count() === 1, 'Faixa de preço do painel');
  await p.fill('#lb-reais', REAIS); await p.click('[data-act="lb-reais"]'); await p.waitForTimeout(300);
  const js = await p.evaluate(t => lbVW(t.split('\n').map(l => l.split(';').map(Number))), REAIS);
  fs.writeFileSync('/tmp/claude-0/-home-claude/9d1e72e3-4704-580a-856c-bb9fb706fb1b/scratchpad/vw.csv', 'too_cheap,cheap,expensive,too_expensive\n' + REAIS.replace(/;/g, ','));
  const pv = JSON.parse(execFileSync('python3', ['-c', `import sys,json;sys.path.insert(0,'/tmp/claude-0/-home-claude/9d1e72e3-4704-580a-856c-bb9fb706fb1b/scratchpad/ext/founder-skill/skills/founder-pricing');import van_westendorp as v;r,d=v.read('/tmp/claude-0/-home-claude/9d1e72e3-4704-580a-856c-bb9fb706fb1b/scratchpad/vw.csv');print(json.dumps(v.analyse(r)['points']))`]).toString());
  console.log('JS', js.PMC, js.OPP, js.IPP, js.PME, '| Python', pv);
  chk(['PMC', 'OPP', 'IPP', 'PME'].every(k => Math.abs(js[k] - pv[k]) < 0.02), 'Van Westendorp igual ao van_westendorp.py');
  chk(await p.locator('h2', { hasText: 'Respostas reais' }).count() === 2 && await p.locator('.lb-faixa').count() === 2, 'Faixa com respostas reais e simuladas');
  await p.screenshot({ path: S('lb4.png'), fullPage: true });
  // Veredito
  await p.click('[data-act="lb-aba"][data-tab="plano"]'); await p.waitForTimeout(200);
  const v = await p.locator('h2', { hasText: 'Veredito' }).innerText(); console.log(v); chk(/Lucrativo|Ainda não|Incompleto/i.test(v), 'Veredito calculado');
  const md = await p.evaluate('lbPlanoMd()'); chk(md.includes('## Conselho') && md.includes('## Painel simulado') && md.includes('## Números'), 'Plano em Markdown com números, conselho e painel');
  await p.screenshot({ path: S('lb5.png'), fullPage: true });
  await p.setViewportSize({ width: 390, height: 844 }); for (const t of ['cfo', 'painel', 'preco']) { await p.evaluate(x => { estado.lbAba = x; render(); }, t); await p.waitForTimeout(300); chk(await p.evaluate('document.documentElement.scrollWidth') <= 390, 'Celular sem rolagem lateral: ' + t); }
  await p.screenshot({ path: S('lb6-mobile.png'), fullPage: true }); await p.setViewportSize({ width: 1440, height: 1000 });
  await p.evaluate(`souDono = false; prefGravar && prefGravar('gestor', 'pedro'); ir('laboratorio')`); await p.waitForTimeout(400);
  chk(await p.locator('#lb-res').count() === 0, 'Gestor não abre o laboratório');
  chk(!errs.length, 'Sem erros: ' + errs.join(' / '));
  console.log(`\n${ok} ok, ${falhas.length} falha(s)`); await b.close(); })();
