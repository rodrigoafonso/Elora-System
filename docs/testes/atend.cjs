const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
const S = f => '/home/claude/testes/shots/' + f; let ok = 0, falhas = [];
const chk = (c, m) => { if (c) ok++; else falhas.push(m); console.log(c ? 'OK ' : 'FALHA ', m); };
(async () => { const seed = fs.readFileSync('/home/claude/elora/seed2.json', 'utf8');
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('elora-partner-os-v1', s); document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '[hidden]{display:none!important}'; document.head.appendChild(st); }); }, seed);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/elora/elora-partner-os.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  await p.evaluate(() => { souDono = true; for (const k of lista('corretores')) DB.corretores[k.id] = { ...k, creciSit: 'ativo', sindicato: true, folga: false, whatsapp: '(12) 99999-0000' }; ir('atendia'); }); await p.waitForTimeout(500);
  chk((await p.locator('.subnav button').allInnerTexts()).includes('Atendimento Elora AI'), 'Aba Atendimento Elora AI no CRM');
  await p.click('[data-act="at-novo"]'); await p.waitForTimeout(400);
  const m1 = await p.locator('#at-conv .at-b.ia').first().innerText(); chk(/assistente virtual/.test(m1) && /CPF/.test(m1) && /CORRETOR/.test(m1) && /CRECI|corretor/.test(m1), '1ª mensagem: quem fala, corretor, nunca CPF, palavra CORRETOR');
  // descobre uma cidade com imóvel para alugar e um valor que cabe
  const alvo = await p.evaluate(() => { const ims = lista('imoveis').filter(im => emOferta(im) && paraLocacao(im) && custoMes(im) > 0); const im = ims[0]; const c = AT_CIDADES.find(c => semAcento(im.local).includes(semAcento(c))); return { c, v: Math.ceil((custoMes(im) + (+im.iptuAno || 0) / 12) * 1.02), id: im.id }; }); console.log(alvo);
  const fala = async t => { await p.fill('#at-txt', t); await p.click('#frm-at button[type=submit]'); await p.waitForTimeout(400); return (await p.locator('#at-conv .at-b.ia').last().innerText()); };
  let r = await fala(`quero alugar em ${alvo.c}`); chk(/Até quanto/.test(r) && /pet/.test(r), 'Pergunta valor total, prazo, pet e escada');
  r = await fala(`até ${alvo.v} reais, preciso mudar este mês`); console.log(r.slice(0, 160)); chk(/cabem/.test(r) && /com condomínio e IPTU/.test(r), 'Mostra só o que cabe, com o total do mês');
  r = await fala('1'); chk(/sem fiador/.test(r) && /autônomo/.test(r) && /dia e período/.test(r), 'Garantia em uma frase e pede dia e período');
  r = await fala('sábado de manhã'); console.log(r.slice(0, 160)); chk(/tem livre/.test(r) && /sábado/.test(r), 'Acha horários livres do corretor no período pedido');
  r = await fala('1'); chk(/Visita marcada/.test(r) && /não paga nada/.test(r), 'Marca a visita');
  const res = await p.evaluate(() => { const c = lista('atend')[0]; const t = lista('tarefas').find(t => t.id === 'ATV-' + c.id); const l = DB.leads[c.leadId]; return { nota: c.nota, st: c.status, tarefa: !!t && t.tipo === 'visita' && !!t.hora, lead: !!l && l.canal === 'WhatsApp (Elora AI)' && l.etapa === 'visita' }; });
  console.log(res); chk(res.nota >= 70 && res.st === 'agendada', 'Nota 0–100 quente e conversa com visita marcada'); chk(res.tarefa && res.lead, 'Visita na Agenda do corretor e lead criado no funil');
  // nada cabe → honestidade e aviso
  await p.click('[data-act="at-novo"]'); await p.waitForTimeout(300); await fala(`alugar em ${alvo.c}`); r = await fala('até 300 reais, já'); chk(/sincera/.test(r) && /aviso/.test(r), 'Nada cabe: diz a verdade e liga o aviso');
  // investidor e CORRETOR
  await p.click('[data-act="at-novo"]'); await p.waitForTimeout(300); r = await fala('quero investir em Taubaté'); chk(/investimento/.test(r) && /responde até/.test(r), 'Investidor vai direto ao corretor');
  await p.click('[data-act="at-novo"]'); await p.waitForTimeout(300); r = await fala('quero falar com o corretor'); chk(/Já chamei/.test(r) && await p.evaluate(() => lista('tarefas').some(t => t.auto === 'atendimento' && t.tipo === 'mensagem')), 'CORRETOR cria tarefa com prazo de 15 min');
  await p.check('#at-aud'); r = await fala('oi'); chk(/Responder em áudio/.test(r), 'Áudio recebe roteiro de resposta em áudio');
  // acompanhamento 48 h
  const ac = await p.evaluate(async () => { const c = await atNova('Teste acompanhamento', '12991112222'); await store.salvar('atend', c.id, { ...c, ultimaCli: new Date(AGORA() - 3 * 864e5).toISOString() }); render(); return atAcompanhar().length; }); await p.waitForTimeout(300);
  chk(ac >= 1 && await p.locator('[data-act="at-acomp"]').count() >= 1, 'Depois de 2 dias sem resposta: uma mensagem de acompanhamento no Faça agora');
  await p.locator('[data-act="at-acomp"]').first().click(); await p.waitForTimeout(300); chk(await p.evaluate(() => atAcompanhar().length) === ac - 1, 'Depois de mandada, não aparece de novo');
  await p.screenshot({ path: S('atend.png'), fullPage: true });
  // vídeo
  const vid = await p.evaluate(() => { const im = lista('imoveis').find(im => emOferta(im) && paraLocacao(im)); const r = vdRoteiro(im); return { id: im.id, sem: /SEM o número/.test(r.cenas[0][1]), dura: r.cenas.length, publico: r.publico, selos: r.selos }; }); console.log(vid);
  chk(vid.sem && vid.dura === 5 && /renda familiar a partir de/.test(vid.publico) && vid.selos.includes('Aceita autônomo'), 'Roteiro do vídeo: 5 cenas, sem número da casa, público com renda mínima, selos');
  const oc = await p.evaluate(() => { const c = lista('contratos').find(c => c.status === 'ativo'); const im = DB.imoveis[c.imovelId]; return /NÃO gravar o interior/.test(vdRoteiro(im).cenas[1][1]); }); chk(oc, 'Imóvel ocupado: não grava o interior');
  const alto = await p.evaluate(() => vdRoteiro({ descricao: 'Casa 4 suítes', local: 'Urbanova, São José dos Campos', finalidade: 'venda', precoVenda: 2800000 }).alto); chk(alto, 'Alto padrão: versão pública restrita');
  await p.evaluate(id => { ir('marketing'); }, vid.id); await p.waitForTimeout(400); chk(await p.locator('#vd-faca [data-act="vd-roteiro"]').count() >= 1, 'Marketing: Faça agora com os vídeos que faltam');
  await p.locator('#vd-faca [data-act="vd-roteiro"]').first().click(); await p.waitForTimeout(300); await p.fill('#vd-link', 'https://exemplo.test/v.mp4'); await p.click('[data-act="vd-salvar"]'); await p.waitForTimeout(300);
  await p.click('#dlg [data-act="vd-aprov"]'); await p.waitForTimeout(300); await p.click('#dlg [data-act="vd-post"]'); await p.waitForTimeout(500);
  chk(await p.evaluate(() => lista('posts').some(x => x.formato === 'Reels' && /Vídeo ·/.test(x.tema)) && lista('aprovacoes').some(a => a.status === 'pendente')), 'Gravado → proprietário aprova → Reels vai para a Central de aprovações');
  await p.evaluate(() => ir('integracoes')); await p.waitForTimeout(300); chk(await p.locator('#n8n .item').count() === 4, 'Integrações: os 4 fluxos do motor 24 h (n8n)');
  await p.evaluate(() => ir('atendia')); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400); chk(await p.evaluate('document.documentElement.scrollWidth') <= 390, 'Celular sem rolagem lateral');
  chk(!errs.length, 'Sem erros: ' + errs.join(' / '));
  console.log(`\n${ok} ok, ${falhas.length} falha(s)`); await b.close(); })();
