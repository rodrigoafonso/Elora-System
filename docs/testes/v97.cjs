const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
let ok = 0, fal = []; const chk = (c, m) => { c ? ok++ : fal.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
const SP = '/tmp/claude-0/-home-claude/9d1e72e3-4704-580a-856c-bb9fb706fb1b/scratchpad/';
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8'); const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html#meudia'); await p.waitForTimeout(2500);
  await p.evaluate(() => { souDono = true; ir('meudia'); }); await p.waitForTimeout(300);
  // ids
  chk(await p.evaluate(() => lista('contratos').every(c => c.id) && lista('pessoas').every(x => x.id) && lista('prospects').every(x => x.id)), 'Todo registro tem id (da chave)');
  chk(!/undefined/.test(await p.evaluate(() => { ir('central'); return document.querySelector('main').innerText; })), 'Dashboard sem "undefined"');
  // dinheiro
  const d = await p.evaluate(() => { const ls = linhas().filter(l => l.status === 'atraso'); return { a: dinheiroHoje().atrasoC, b: ls.reduce((s, l) => s + l.aluguelC, 0), n: ls.length, meses: new Set(ls.map(l => l.comp)).size }; });
  chk(d.a === d.b && d.meses > 1, `Atraso soma todos os meses (${d.a / 100})`);
  await p.evaluate(() => ir('meudia')); await p.waitForTimeout(200);
  const md = await p.locator('main').innerText();
  chk(/dinheiro hoje/i.test(md) && /repasses vencidos/i.test(md) && /contratos vencendo/i.test(md), 'Meu dia tem Dinheiro hoje');
  chk(/Novo cliente/.test(md) && /Marcar visita/.test(md) && /Abrir chamado/.test(md), 'Meu dia tem atalhos grandes');
  chk(!/Testar antes de gastar/.test(md), 'Testar antes de gastar saiu do Meu dia');
  await p.click('.md-rapido [data-tipo="visita"]'); await p.waitForTimeout(200);
  chk(await p.evaluate(() => { const s = document.querySelector('#dlg select[name="tipo"], #dlg #f-tipo'); return !s || s.value === 'visita'; }), 'Marcar visita abre tarefa do tipo visita');
  await p.evaluate(() => fecharDlg());
  // Contrato abre, recebimento
  await p.evaluate(() => ir('locacao')); await p.waitForTimeout(200);
  chk(await p.evaluate(() => [...document.querySelectorAll('main [data-act][data-id]')].filter(b => /abrir|editar|receber|reajust/i.test(b.dataset.act)).every(b => b.dataset.id)), 'Botões de contrato com id');
  await p.evaluate(() => ir('financeiro')); await p.waitForTimeout(200);
  const rb = p.locator('main [data-act="receber"]').first(); await rb.click(); await p.waitForTimeout(300);
  chk(await p.evaluate(() => document.getElementById('dlg').open && /recebimento/i.test(document.getElementById('dlg').innerText)), 'Registrar recebimento abre');
  await p.evaluate(() => fecharDlg());
  chk(/repasse\(s\) vencido\(s\)|aluguel\(éis\) em atraso/.test(await p.locator('main').innerText()), 'Financeiro avisa pendências de outros meses');
  // Portal proprietário
  const port = await p.evaluate(() => { const c = lista('contratos')[0], im = DB.imoveis[c.imovelId]; estado.perfil = 'proprietario'; estado.quem.proprietario = im.proprietarioId; ir('proprietario'); return document.querySelector('main').innerText; });
  chk(!/Nenhum cadastro/.test(port), 'Portal do proprietário mostra dados');
  await p.evaluate(() => { estado.perfil = 'equipe'; ir('meudia'); });
  // Menu e Mais
  const nav = await p.evaluate(() => { ir('central'); return document.querySelector('.subnav').innerText; });
  chk(/Mais \(4\)/.test(nav) && !/Terminal/.test(nav), 'Análises: telas avançadas atrás de Mais');
  await p.click('.subnav [data-act="sub-mais"]'); await p.waitForTimeout(150);
  chk(/Terminal/.test(await p.locator('.subnav').innerText()), 'Mais mostra as telas');
  chk(await p.evaluate(() => tituloTela('posvenda') === 'Chamados e Casa+' && GRUPOS_TELA.some(g => g[0] === 'Aluguéis')), 'Nomes novos');
  chk(await p.evaluate(() => PASTAS_EQ.operacoes && PASTAS_EQ.operacoes.includes('locacao') && PASTAS_EQ.clientes && PASTAS_EQ.clientes.includes('comercial')), 'Pastas de acesso mantidas (operacoes/clientes)');
  // Busca
  const bx = await p.evaluate(() => resultadosBusca('boleto') + resultadosBusca('inquilino') + resultadosBusca('visita') + resultadosBusca('chuveiro'));
  chk(/Cobrança e baixa/.test(bx) && /Contratos de locação/.test(bx) && /Marcar visita/.test(bx) && /Abrir chamado/.test(bx), 'Ctrl K entende boleto, inquilino, visita, chuveiro');
  // Radar
  chk(await p.evaluate(() => { const l = lista('leads').find(x => !x.corretorId && PROB[x.etapa]); return !l || radarLista(null).some(y => y.l.id === l.id); }), 'Radar mostra lead sem corretor');
  // App Elora perfil
  await p.evaluate(() => { const k = lista('corretores')[0]; estado.perfil = 'corretor'; estado.quem.corretor = k.id; ir('inicio'); ACOES['app-abrir']({}); });
  chk(await p.evaluate(() => estado.perfil === 'corretor'), 'App Elora abre no perfil do corretor');
  const ini = await p.evaluate(() => { estado.app = false; estado.perfil = 'corretor'; ir('inicio'); const t = document.querySelector('main').innerText; const u = t.toLowerCase(); return [u.indexOf('precisa de você'), u.indexOf('previsão de ganhos')]; });
  chk(ini[0] > -1 && ini[0] < ini[1], 'Início do corretor: pendências antes da previsão');
  // Participação paga
  const pp = await p.evaluate(async () => { estado.perfil = 'equipe'; const k = lista('corretores').find(k => linhasDe(k.id).some(l => l.status === 'a_pagar' && l.comp < mesRef())); if (!k) return 'sem'; const l = linhasDe(k.id).find(l => l.status === 'a_pagar' && l.comp < mesRef()); ACOES['part-pagar']({ k: k.id, comp: l.comp }); ACOES['part-pagar']({ k: k.id, comp: l.comp }); await new Promise(r => setTimeout(r, 100)); return linhasDe(k.id).filter(x => x.comp === l.comp && x.valorC > 0).every(x => x.status !== 'a_pagar'); });
  chk(pp === true, 'Participação só fica paga depois de registrar o pagamento');
  // RTC
  chk(await p.evaluate(() => { const r = rtcCarteira(); const pj = r.donos.find(x => /ltda|participa/i.test(x.nome)); return !pj || pj.sit === 'contrib'; }), 'RTC: proprietário PJ como contribuinte');
  // Prospect cancel
  const pr = await p.evaluate(async () => { estado.perfil = 'equipe'; const x = lista('prospects')[0]; ACOES['pr-captar']({ id: x.id }); await new Promise(r => setTimeout(r, 50)); fecharDlg(); return DB.prospects[x.id].etapa !== 'captado' && !estado.prospCapt; });
  chk(pr, 'Cancelar o cadastro não marca o prospect como captado');
  // Jogue aqui sem IA
  await p.evaluate(() => { amostra = null; ir('entrada'); ACOES['ent-limpar'](); });
  await p.fill('#ent-txt', 'Aqui é o João Pereira, (12) 98123-4567, quer alugar casa de 3 quartos no Jardim Paraíba até R$ 2.500. Posso visitar sábado às 10:00?');
  await p.click('#frm-ent button[type=submit]'); await p.waitForTimeout(300);
  const ea = await p.evaluate(() => ENT.analise.acoes.map(a => ({ t: a.tipo, d: a.dados })));
  const ln = ea.find(a => a.t === 'lead_novo'), tf = ea.find(a => a.t === 'tarefa');
  chk(ln && ln.d.nome === 'João Pereira' && !/98123/.test(ln.d.quer), `Sem IA: nome e o que procura (${ln && ln.d.nome} / ${ln && ln.d.quer})`);
  chk(tf && tf.d.data !== await p.evaluate('REF') && new Date(tf.d.data + 'T12:00').getDay() === 6 && tf.d.lead === 'João Pereira', `Sem IA: sábado vira data e tarefa ligada ao lead (${tf && tf.d.data})`);
  await p.evaluate(() => { ENT.texto = 'O chuveiro do EL-0101 queimou'; ACOES['ent-limpar'](); });
  await p.fill('#ent-txt', 'O chuveiro do EL-0101 queimou'); await p.click('#frm-ent button[type=submit]'); await p.waitForTimeout(200);
  chk(await p.evaluate(() => ENT.analise.acoes.some(a => a.tipo === 'manutencao')), 'Sem IA: "chuveiro queimou" vira chamado');
  // LGPD
  const lg = await p.evaluate(async () => { const l = lista('leads').find(x => x.telefone && PROB[x.etapa]); await store.salvar('atend', 'AT-T', { id: 'AT-T', nome: l.nome, tel: l.telefone, msgs: [{ de: 'cli', t: 'oi' }], status: 'aberta', dados: {} }); await excluirDadosLead(l.id); return DB.atend['AT-T'].nome.startsWith('Titular removido') && !DB.atend['AT-T'].tel; });
  chk(lg, 'Excluir dados do lead limpa a conversa do Atendimento');
  // Celular
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => { estado.perfil = 'equipe'; ir('meudia'); }); await p.waitForTimeout(300);
  chk(await p.evaluate('document.documentElement.scrollWidth') <= 391, 'Celular sem rolagem lateral');
  chk(await p.evaluate(() => getComputedStyle(document.querySelector('.md-rapido .btn')).minHeight === '44px'), 'Botão de 44px no celular');
  await p.screenshot({ path: SP + 'v97-cel.png' });
  await p.setViewportSize({ width: 1440, height: 1000 }); await p.evaluate(() => ir('meudia')); await p.waitForTimeout(200); await p.screenshot({ path: SP + 'v97-meudia.png' });
  chk(!errs.length, 'Sem erros ' + errs.join(' | '));
  console.log(`${ok} ok, ${fal.length} falhas`); await b.close(); })();
