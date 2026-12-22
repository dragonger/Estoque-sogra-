const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const W=path.join(__dirname,'../www'), S=fs.mkdtempSync(path.join(require('os').tmpdir(),'estoque-'))+'/';
const srv=http.createServer((q,r)=>{const f=path.join(W,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'}[path.extname(f)]||'text/plain'});r.end(fs.readFileSync(f))}).listen(8123);
(async()=>{
 const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const c=await b.newContext({viewport:{width:390,height:844},locale:'pt-BR',acceptDownloads:true}); const p=await c.newPage(); p.setDefaultTimeout(5000);
 const erros=[]; p.on('pageerror',e=>erros.push(e.message)); p.on('console',m=>m.type()==='error'&&!/favicon|404/.test(m.text())&&erros.push(m.text()));
 // finge o Android
 await p.addInitScript(()=>{const L={};window.__cod='7891000000012';window.Capacitor={Plugins:{Leitor:{escanear:async()=>({codigo:window.__cod})},
  DitadoVoz:{addListener:(e,f)=>{L[e]=f;return Promise.resolve({remove(){}})},iniciar:async()=>{setTimeout(()=>{L.estado({pronto:true});L.resultado({texto:window.__fala})},50)},parar:async()=>{},encerrar:async()=>{}}}}});
 const foto=n=>p.screenshot({path:S+n+'.png'}); const t=s=>p.getByText(s,{exact:true}).first(); const btn=s=>p.getByRole('button',{name:s}).first();
 const cad=async(nome,marca,cat,preco,q,val)=>{await p.fill('[name=nome]',nome);await p.fill('[name=marca]',marca);await p.fill('[name=categoria]',cat);await p.fill('[name=preco]',preco);await p.evaluate(()=>document.querySelector('details').open=true);await p.fill('[name=custo]','10');if(q!=null)await p.fill('[name=qtd]',q);if(val)await p.fill('[name=validade]',val);await btn('Salvar').click();await p.waitForSelector('text=No estoque')};
 await p.goto('http://localhost:8123/');
 await btn('Escanear produto').click(); await btn('Cadastrar este produto').click();
 assert.equal(await p.inputValue('[name=codigos]'),'7891000000012'); await foto('1-cadastro');
 await cad('Creme para mãos','Avon','Cremes','25,90','5','2027-01');
 for(const a of [['Creme facial noite','Avon','Cremes','49,90','3'],['Batom vermelho','Avon','Maquiagem','19,90','4'],['Colar coração','Bravanel','Semijoias','89,90','2'],['Brinco argola <b>x</b>','Bravanel','Semijoias','59,90','1']]){await p.goto('http://localhost:8123/#/novo');await cad(...a)}
 // voz: ambiguo + cliente novo
 await btn('Início').click(); await btn('Falar ou escrever').click(); await p.evaluate(()=>window.__fala='2 cremes da Avon e um colar para a Joana');
 await p.click('#mic'); await p.waitForFunction(()=>document.querySelector('#frase').value.length>5); await foto('2-voz'); await p.click('#mic');
 await p.waitForSelector('text=Qual produto é?'); await foto('3-pergunta');
 await btn('Confirmar venda').click(); await p.waitForSelector('text=Falta dizer qual'); assert(await p.locator('.item.falta.errado').count());
 await p.locator('[data-a=itemEscolher]',{hasText:'mãos'}).click(); await foto('4-conferencia'); await p.locator('[data-a=qtd][data-d="1"]').first().click(); assert.equal(await p.evaluate(()=>document.activeElement.dataset.d),'1'); await p.locator('[data-a=qtd][data-d="-1"]').first().click(); await btn('Por nome').click(); assert(await p.evaluate(()=>document.querySelector('#tela').inert&&document.querySelector('#folha').contains(document.activeElement))); await p.keyboard.press('Escape'); assert.equal(await p.evaluate(()=>document.activeElement.dataset.a),'itemNome');
 assert.equal(await p.textContent('#total'),'R$ 141,70');
 await btn('Confirmar venda').click(); await p.waitForSelector('.principal'); await foto('5-inicio');
 // estoque insuficiente
 await p.evaluate(()=>window.__fala='vendi 3 brincos para Joana'); await btn('Falar ou escrever').click(); await p.click('#mic'); await p.waitForFunction(()=>document.querySelector('#frase').value.length>5); await p.click('#mic');
 await btn('Confirmar venda').click(); await p.waitForSelector('text=O estoque não bate'); await btn('Acertar e continuar').click(); await p.waitForSelector('.principal');
 // aprende nome
 await p.goto('http://localhost:8123/#/ditar'); await p.fill('#frase','chegaram 4 riniu'); await btn('Continuar').click(); await btn('Procurar').click(); await p.locator('#folha .linha',{hasText:'facial'}).click();
 await btn('Confirmar entrada').click(); await p.waitForSelector('.principal');
 await p.goto('http://localhost:8123/#/ditar'); await p.fill('#frase','chegaram 2 riniu'); await btn('Continuar').click(); await p.waitForSelector('text=tem 7 no estoque'); 
 await p.reload(); await p.waitForSelector('text=tem 7 no estoque'); // rascunho sobrevive
 await p.waitForTimeout(100); await foto('6-entrada'); await btn('Descartar').click(); await p.locator('#folha').getByRole('button',{name:'Descartar'}).click();
 // produto novo no meio da venda
 await p.goto('http://localhost:8123/#/ditar'); await p.fill('#frase','vendi 1 sabonete para Joana'); await btn('Continuar').click(); await btn('Cadastrar').click();
 assert.equal(await p.inputValue('[name=nome]'),'Sabonete'); await p.fill('[name=preco]','8'); await btn('Salvar').click(); await p.waitForSelector('text=Confirmar venda'); assert.equal(await p.textContent('#total'),'R$ 8,00'); await btn('Confirmar venda').click(); await p.waitForSelector('.principal');
 // historico e desfazer
 await btn('Histórico').click(); await foto('7-historico'); await p.locator('.linha',{hasText:'Creme para mãos'}).first().click(); await btn('Desfazer esta').click(); await p.locator('#folha .btn.perigo').click(); await p.waitForSelector('text=Movimentação desfeita');
 await btn('Produtos').click(); await foto('8-produtos'); await p.locator('.linha',{hasText:'mãos'}).click(); await p.waitForSelector('text=5 peças'); 
 assert.equal(await p.evaluate(()=>window.voltarApp()),true);
 // foto
 await p.goto('http://localhost:8123/#/produtos'); await p.locator('.linha',{hasText:'mãos'}).click(); await btn('Editar').click(); await p.setInputFiles('#arqFoto',S+'5-inicio.png'); await p.waitForSelector('#previa:visible'); await btn('Salvar').click(); await p.waitForSelector('img.capa[src]'); await foto('9-produto');
 // vendas: a conta, troca de mes, ordenacao e voltar de um produto
 await p.evaluate(()=>new Promise(o=>{const r=indexedDB.open('meu-estoque');r.onsuccess=()=>{const t=r.result.transaction(['produtos','operacoes'],'readwrite');t.objectStore('produtos').getAll().onsuccess=e=>{const x=e.target.result.find(v=>v.nome==='Batom vermelho'),h=new Date();
  t.objectStore('operacoes').put({id:'antiga',data:new Date(h.getFullYear(),h.getMonth()-1,10,12).toISOString(),tipo:'saida',motivo:'venda',clienteId:null,clienteNome:null,itens:[{produtoId:x.id,nome:x.nome,qtd:5,valor:1100,custo:1000,lotes:[{validade:null,qtd:5}]}]})};t.oncomplete=o}}));
 await p.reload(); await p.waitForSelector('#barra button'); const aba=n=>p.locator('#barra').getByRole('button',{name:n}).click();
 const conta=async()=>(await p.locator('.razao').first().textContent()).replace(/\s+/g,' ');
 const primeiro=()=>p.locator('h2:text-is("Mais vendidos") ~ .lista').first().locator('.linha .nome').first().textContent();
 await aba('Vendas'); let x=await conta(); for(const v of ['R$ 187,70','− R$ 30,00','Lucro líquido','R$ 157,70']) assert(x.includes(v),v+' em '+x);
 await p.waitForSelector('text=2 vendas, em média R$ 93,85 cada.'); await p.waitForSelector('text=Faltou o custo de 1 produto,'); await foto('14-vendas');
 await btn('Ver quais são').click(); await p.locator('#folha .linha',{hasText:'Sabonete'}).waitFor(); await p.keyboard.press('Escape');
 assert(await btn('Próximo mês').isDisabled()); await btn('Mês anterior').click(); x=await conta(); assert(x.includes('R$ 55,00')&&x.includes('R$ 5,00'),x); assert(await btn('Mês anterior').isDisabled()); assert.equal(await primeiro(),'Batom vermelho');
 await btn('Tudo').click(); assert.equal(await primeiro(),'Batom vermelho'); await btn('Lucro').click(); assert.equal(await primeiro(),'Brinco argola <b>x</b>'); assert.equal(await p.evaluate(()=>document.activeElement.dataset.c),'lucro');
 await p.locator('.linha',{hasText:'Brinco'}).first().click(); await p.waitForSelector('text=Preço de venda'); await p.evaluate(()=>window.voltarApp()); await p.waitForSelector('h1:text-is("Vendas")'); assert.equal(await primeiro(),'Brinco argola <b>x</b>');
 await btn('Ano').click(); assert.equal(await p.locator('.barras button').count(),12); await btn('Mês').click(); await p.locator('.barras button.sim').waitFor(); await p.locator('.barras button:not([disabled])').last().click(); assert((await conta()).includes('R$ 187,70'));
 await p.setViewportSize({width:320,height:640});
 for(const f of ['','30px']){await p.evaluate(f=>document.documentElement.style.fontSize=f,f);for(const n of ['Mês','Ano','Tudo']){await btn(n).click();const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(o<=0,'vendas '+n+' '+f+' transborda '+o)}await btn('Mês').click();await foto('15-vendas-320'+f)}
 await p.evaluate(()=>document.documentElement.style.fontSize=''); await p.setViewportSize({width:390,height:844});
 await aba('Início'); await btn('Ver vendas').click(); await p.waitForSelector('h1:text-is("Vendas")');
 // clientes
 await btn('Clientes').click(); await p.locator('.linha',{hasText:'Joana'}).click(); await foto('10-cliente');
 // backup e restauro
 await p.locator('#barra').getByRole('button',{name:'Início'}).click(); await p.getByRole('button',{name:'Backup',exact:true}).click(); const [d]=await Promise.all([p.waitForEvent('download'),btn('Fazer backup agora').click()]); await d.saveAs(S+'b.json'); await p.waitForTimeout(200);
 const dump=()=>p.evaluate(()=>new Promise(o=>{const r=indexedDB.open('meu-estoque');r.onsuccess=()=>{const t=r.result.transaction(['produtos','operacoes','fotos']);const x={};for(const l of ['produtos','operacoes','fotos'])t.objectStore(l).getAll().onsuccess=e=>x[l]=e.target.result;t.oncomplete=()=>o(JSON.stringify(x))}}));
 const antes=await dump(); await p.goto('http://localhost:8123/#/produtos'); await p.locator('.linha',{hasText:'Batom'}).click(); await btn('Editar').click(); await btn('Apagar produto').click(); await p.locator('#folha .btn.perigo').click(); await p.waitForSelector('text=Produto apagado'); assert.notEqual(await dump(),antes);
 await p.locator('#barra').getByRole('button',{name:'Início'}).click(); await p.getByRole('button',{name:'Backup',exact:true}).click(); await p.setInputFiles('#arqB',S+'b.json'); await foto('11-restaurar'); await btn('Recuperar').last?.call; await p.locator('#folha .btn').first().click(); await p.waitForSelector('text=Backup recuperado'); assert.equal(await dump(),antes);
 await p.setInputFiles('#arqB',{name:'x.json',mimeType:'application/json',buffer:Buffer.from('oi')}); await p.waitForSelector('text=não é um backup');
 // codigo de barras no cadastro, foto pela camera e busca por codigo
 await p.setViewportSize({width:390,height:844});
 const cod=c=>p.evaluate(c=>window.__cod=c,c); const campo=()=>p.inputValue('[name=codigos]'); const nomes=()=>p.evaluate(()=>new Promise(o=>{const r=indexedDB.open('meu-estoque');r.onsuccess=()=>{r.result.transaction('produtos').objectStore('produtos').getAll().onsuccess=e=>o(e.target.result.map(x=>x.nome))}}));
 const novo=async nome=>{await p.goto('http://localhost:8123/#/inicio');await p.goto('http://localhost:8123/#/novo');await p.fill('[name=nome]',nome)};
 const folhaCod=()=>p.waitForSelector('#folha >> text=Esse código já está cadastrado'); const naFolha=n=>p.locator('#folha').getByRole('button',{name:n});
 await novo('Pulseira'); assert.equal(await p.evaluate(()=>document.querySelector('#fp input').name),'codigos');
 await cod('111'); await p.locator('#lerCod').click(); await p.waitForFunction(()=>document.querySelector('[name=codigos]').value==='111'); assert.equal(await p.inputValue('[name=nome]'),'Pulseira');
 await p.locator('#lerCod').click(); await p.waitForSelector('text=Esse código já está aqui.'); assert.equal(await campo(),'111');
 await cod('222'); await p.locator('#lerCod').click(); await p.waitForFunction(()=>document.querySelector('[name=codigos]').value==='111, 222');
 // codigo de outro produto: voltar, usar tambem, abrir o outro
 await cod('7891000000012'); await p.locator('#lerCod').click(); await folhaCod(); await naFolha('Voltar').click(); assert.equal(await campo(),'111, 222');
 await p.locator('#lerCod').click(); await folhaCod(); await naFolha('Usar também neste produto').click(); await p.waitForFunction(()=>document.querySelector('[name=codigos]').value==='111, 222, 7891000000012'); assert.equal(await p.inputValue('[name=nome]'),'Pulseira');
 await btn('Salvar').click(); await p.waitForSelector('text=No estoque'); assert.equal(await p.locator('#folha:visible').count(),0); assert((await nomes()).includes('Pulseira'));
 await novo('Tornozeleira'); await p.locator('#lerCod').click(); await folhaCod(); await p.locator('#folha .linha',{hasText:'Pulseira'}).click(); await p.waitForSelector('h1:text-is("Pulseira")'); assert(!(await nomes()).includes('Tornozeleira'));
 // digitado a mao: conferido ao salvar
 await novo('Pingente'); await p.fill('[name=codigos]','111'); await btn('Salvar').click(); await folhaCod(); await naFolha('Voltar').click(); assert.equal(await campo(),'111'); assert(!(await nomes()).includes('Pingente'));
 await btn('Salvar').click(); await folhaCod(); await naFolha('Usar também neste produto').click(); await p.waitForSelector('text=No estoque'); assert((await nomes()).includes('Pingente'));
 await btn('Editar').click(); await btn('Salvar').click(); await p.waitForSelector('text=Alterações salvas.'); assert.equal(await p.locator('#folha:visible').count(),0);
 // cadastro aberto no meio de uma venda: tocar no outro produto poe ele no item
 await p.goto('http://localhost:8123/#/ditar'); await p.fill('#frase','vendi 1 chaveiro'); await btn('Continuar').click(); await btn('Cadastrar').click(); await cod('222'); await p.locator('#lerCod').click(); await folhaCod(); await p.locator('#folha .linha',{hasText:'Pulseira'}).click(); await p.waitForSelector('text=Confirmar venda'); await p.locator('.item b:text-is("Pulseira")').waitFor(); assert(!(await nomes()).includes('Chaveiro'));
 await btn('Descartar').click(); await p.locator('#folha').getByRole('button',{name:'Descartar'}).click();
 // camera e galeria
 await novo('Com foto'); assert.equal(await p.getAttribute('#arqCamera','capture'),'environment'); assert.equal(await p.getAttribute('#arqFoto','capture'),null);
 await p.setInputFiles('#arqCamera',S+'5-inicio.png'); await p.waitForSelector('#previa:visible'); await p.waitForSelector('text=Tirar outra'); assert.equal(await p.inputValue('#arqCamera'),'');
 await btn('Remover foto').click(); await p.waitForSelector('text=Tirar foto'); await p.setInputFiles('#arqFoto',S+'5-inicio.png'); await p.waitForSelector('#previa:visible');
 await p.evaluate(()=>window.Capacitor.Plugins.Leitor.checkPermissions=async()=>({camera:'denied'})); await p.dispatchEvent('#arqCamera','cancel'); await p.waitForSelector('text=A câmera está bloqueada.');
 // busca pelo codigo na tela Produtos
 await p.goto('http://localhost:8123/#/produtos'); await cod('7891000000012'); await btn('Buscar pelo código de barras').click(); await p.locator('#folha .linha',{hasText:'mãos'}).click(); await p.waitForSelector('h1:text-is("Creme para mãos")');
 await p.goto('http://localhost:8123/#/produtos'); await cod('222'); await btn('Buscar pelo código de barras').click(); await p.waitForSelector('h1:text-is("Pulseira")');
 // tela estreita e letra grande
 await p.setViewportSize({width:320,height:640});
 for(const f of ['','30px'])for(const r of ['novo','produtos']){await p.goto('http://localhost:8123/#/'+r);await p.evaluate(f=>document.documentElement.style.fontSize=f,f);const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(o<=0,r+' '+f+' transborda '+o);const fora=await p.evaluate(()=>[...document.querySelectorAll('.comBotao>*,.fotos>*')].filter(e=>{const x=e.getBoundingClientRect();return x.left<0||x.right>innerWidth+.5||x.height<48}).length);assert.equal(fora,0,r+' '+f);await foto('16-'+r+f)}
 await p.evaluate(()=>document.documentElement.style.fontSize='');
 await p.goto('http://localhost:8123/#/novo/789');await p.setViewportSize({width:320,height:640});await p.evaluate(()=>document.documentElement.style.fontSize='30px');await p.waitForTimeout(200);await foto('12-letra-grande');await p.goto('http://localhost:8123/#/inicio');await p.waitForTimeout(200);await foto('13-letra-grande');await p.evaluate(()=>document.documentElement.style.fontSize='');for(const r of ['inicio','vendas','produtos','clientes','historico','movimento','ditar','mais','avisos','novo']){await p.goto('http://localhost:8123/#/'+r);await p.setViewportSize({width:320,height:640});const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(o<=0,r+' transborda '+o)}
 assert.deepEqual(erros,[]); console.log('E2E OK, capturas em '+S); await b.close(); srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
