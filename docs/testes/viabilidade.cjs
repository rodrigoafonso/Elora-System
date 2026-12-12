const { chromium } = require('playwright'); const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const html = `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"></head><body><script>
window.__dbm={}; const subs=[];
function coll(path){return {doc:id=>({set:async d=>{__dbm[path+'/'+id]=d;fire()},delete:async()=>{delete __dbm[path+'/'+id];fire()}}),onSnapshot:(fn)=>{const f=()=>fn({docs:Object.entries(__dbm).filter(([k])=>k.startsWith(path+'/')&&!k.slice(path.length+1).includes('/')).map(([k,v])=>({id:k.slice(path.length+1),data:()=>v}))});subs.push(f);f();return()=>{}}}}
function fire(){subs.forEach(f=>f())}
__dbm['regras/jac-zap1']={cidade:'Jacareí',zona:'ZAP 1',nome_zona:'Zona de Adensamento Preferencial 1',lei:'Lei 6.848/2026 (LUOS Jacareí)',link:'https://www.jacarei.sp.gov.br/x.pdf',data_consulta:'2026-12-12',parametros:{ca_basico:{v:1.4,trecho:'art. 48 I'},to:{v:0.7,trecho:'art. 55'},tp:{v:0.10,trecho:'10% acima de 150 m²'},recuo_frontal:{v:2,trecho:'art. 50'},lote_min:{v:150}}};
__dbm['regras/fed-app']={geral:true,zona:'APP',lei:'Lei 12.651/2012',link:'https://x',data_consulta:'2026-12-11',texto:'30 m'};
window.claude={use:async n=>({db:{collection:coll},user:{id:async()=>'u1'},assets:{upload:async f=>({id:'a1',url:'/_blob/a1',sizeBytes:f.size}),delete:async()=>{}},sample:{limits:async()=>({images:true}),json:async()=>({tipo_documento:'Matrícula',campos:{area:{valor:300,confianca:0.92,trecho:'área de 300,00 m²'},testada:{valor:10,confianca:0.8,trecho:'10,00 m de frente'},profundidade:{valor:30,confianca:0.8,trecho:'30,00 m'}},observacoes:''})},downloads:{save:async o=>{window.__dl=o}}})[n]||null};
</script>${src}</body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('**/pdf.min.js',r=>r.fulfill({body:'window.pdfjsLib=null'}));
await p.setContent(html);await p.waitForTimeout(400);const ok=[],fail=[];const t=(n,c)=>(c?ok:fail).push(n);
// cálculos puros
const c=await p.evaluate(()=>__calcular({terreno:{area:{v:360},testada:{v:12},profundidade:{v:30}},regras:{ca_basico:{v:1},ca_max:{v:2},to:{v:.6},tp:{v:.15},recuo_frontal:{v:4},recuo_lateral:{v:1.5},recuo_fundos:{v:2},altura_max:{v:9}},empreendimento:{area:142,pavimentos:1}}));
t('projTO 216',Math.abs(c.projTO-216)<1e-9);t('env 216',Math.abs(c.env-(9*24))<1e-9);t('perm 54',Math.abs(c.perm-54)<1e-9);t('comp 360',c.comp===360);t('compMax 720',c.compMax===720);
const ped=c.cenarios.find(x=>x.id==='pedido');t('pedido viável',ped&&ped.viavel);const bas=c.cenarios.find(x=>x.id==='basico');t('basico 2 pav 360',bas&&bas.pav===2&&Math.abs(bas.area-360)<1e-9);
const mx=c.cenarios.find(x=>x.id==='max');t('max 3 pav com outorga',mx&&mx.pav===3&&Math.abs(mx.area-648)<1e-9&&mx.viavel&&mx.outorga);
const c2=await p.evaluate(()=>__calcular({terreno:{area:{v:100}},regras:{},empreendimento:{}}));t('sem regras -> pendências',c2.falta.length>=3&&c2.cenarios.length===0);
const c3=await p.evaluate(()=>__calcular({terreno:{area:{v:200},testada:{v:10},profundidade:{v:20}},regras:{ca_basico:{v:1},to:{v:.9},tp:{v:.2},recuo_frontal:{v:0},recuo_lateral:{v:0},recuo_fundos:{v:0}},empreendimento:{area:190,pavimentos:1}}));
t('permeável limita projeção',Math.abs(c3.proj-160)<1e-9&&!c3.cenarios.find(x=>x.id==='pedido').viavel);
// demo
await p.click('#b-demo');await p.waitForTimeout(200);const txt=await p.textContent('main');t('demo fictícia rotulada',txt.includes('Demonstração fictícia')&&txt.includes('142'));t('demo cabe',txt.includes('cabe nas regras usadas'));
t('svg desenhado',await p.locator('#fig-impl svg rect').count()>=3);
await p.click('[data-acao=baixar]');const dl=await p.evaluate(()=>window.__dl);t('download md',dl&&dl.data.includes('DEMONSTRAÇÃO FICTÍCIA'));
// novo projeto
await p.click('#b-novo');await p.fill('#l-nome','');await p.click('#frm-local button[type=submit]');t('valida nome',(await p.textContent('#l-err')).includes('nome'));
await p.fill('#l-nome','Lote teste');await p.fill('#l-cid','Jacarei');await p.fill('#l-coord','abc');await p.click('#frm-local button[type=submit]');t('valida coord',(await p.textContent('#l-err')).includes('Coordenadas'));
await p.fill('#l-coord','');await p.click('#frm-local button[type=submit]');await p.waitForTimeout(100);
// upload imagem
await p.setInputFiles('#t-arq',{name:'matricula.png',mimeType:'image/png',buffer:Buffer.from('89504e47','hex')});await p.waitForTimeout(500);
t('documento salvo no db',await p.evaluate(()=>Object.keys(__dbm).some(k=>k.startsWith('data/users/u1/'))));
t('campos extraídos',await p.locator('[data-conf]').count()===3);
await p.fill('[data-ext$="|area"]','301,5');await p.click('[data-conf$="|area"]');await p.waitForTimeout(100);
t('confirmado com valor editado',await p.evaluate(()=>__S.atual.terreno.area.v===301.5&&__S.atual.terreno.area.origem==='confirmado'));
await p.setInputFiles('#t-arq',{name:'x.txt',mimeType:'text/plain',buffer:Buffer.from('a')});await p.waitForTimeout(100);t('rejeita txt',(await p.textContent('#toast')).includes('PDF'));
// edição manual
await p.fill('[data-ter=testada]','-3');await p.dispatchEvent('[data-ter=testada]','change');t('rejeita negativo',(await p.textContent('#toast')).includes('inválido'));
await p.fill('[data-ter=testada]','10');await p.dispatchEvent('[data-ter=testada]','change');t('usuario',await p.evaluate(()=>__S.atual.terreno.testada.origem==='usuario'));
// regras
await p.click('[data-aba=regras]');await p.waitForTimeout(100);t('zona da cidade sem acento',await p.locator('[data-regra]').count()===1);
await p.click('[data-regra]');t('aplicada oficial',await p.evaluate(()=>__S.atual.regras.to.origem==='oficial'&&__S.atual.regras.to.link.startsWith('https')));
t('recuo lateral pendente',(await p.textContent('main')).includes('Sem dado oficial'));
await p.fill('[data-par=to]','150');await p.dispatchEvent('[data-par=to]','change');t('rejeita TO>100',(await p.textContent('#toast')).includes('100'));
// empreendimento
await p.click('[data-aba=emp]');await p.fill('#e-area','142');await p.fill('#e-pav','1,5');await p.click('#frm-emp button[type=submit]');t('valida pav',(await p.textContent('#e-err')).length>0);
await p.fill('#e-pav','1');await p.click('#frm-emp button[type=submit]');await p.waitForTimeout(100);
const rel=await p.textContent('main');t('relatório pendências',rel.includes('Perguntas e pendências')&&rel.includes('Recuo lateral'));t('fonte listada',rel.includes('Lei 6.848/2026'));
await p.click('[data-acao=salvar]');await p.waitForTimeout(100);
// segundo projeto e comparar
await p.click('#b-novo');await p.fill('#l-nome','Outro');await p.fill('#l-cid','X');await p.click('#frm-local button[type=submit]');await p.click('[data-acao=salvar]');await p.waitForTimeout(150);
const n=await p.locator('[data-cmp]').count();t('2 projetos salvos',n===2);
for(const cb of await p.locator('[data-cmp]').all())await cb.check();await p.click('#b-comparar');t('comparar',(await p.textContent('main')).includes('Comparar projetos'));
// reabrir
await p.locator('[data-abrir]').last().click();await p.waitForTimeout(100);t('reabrir',(await p.textContent('main')).includes('Implantação'));
await p.setViewportSize({width:380,height:800});await p.waitForTimeout(150);t('sem scroll horizontal',await p.evaluate(()=>document.documentElement.scrollWidth<=381));
await p.screenshot({path:process.argv[3]||'/tmp/v.png',fullPage:false});
await p.setViewportSize({width:1280,height:900});await p.click('#b-demo');await p.waitForTimeout(200);await p.screenshot({path:(process.argv[3]||'/tmp/v.png').replace('.png','-d.png'),fullPage:true});
console.log('ok',ok.length,'falhas',fail,'errs',errs);await b.close();})();
