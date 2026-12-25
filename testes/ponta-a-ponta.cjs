const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const W=path.join(__dirname,'../www'), S=fs.mkdtempSync(path.join(require('os').tmpdir(),'estoque-'))+'/';
const srv=http.createServer((q,r)=>{const f=path.join(W,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'}[path.extname(f)]||'text/plain'});r.end(fs.readFileSync(f))}).listen(8123);
(async()=>{
 const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const c=await b.newContext({viewport:{width:390,height:844},locale:'pt-BR',acceptDownloads:true}); const p=await c.newPage(); p.setDefaultTimeout(5000);
 const erros=[]; p.on('pageerror',e=>erros.push(e.message)); p.on('console',m=>m.type()==='error'&&!/favicon|404/.test(m.text())&&erros.push(m.text()));
 // finge o Android
 const android=()=>{const L={};window.__cod='7891000000012';window.Capacitor={Plugins:{Leitor:{escanear:async()=>({codigo:window.__cod})},
  DitadoVoz:{addListener:(e,f)=>{L[e]=f;return Promise.resolve({remove(){}})},iniciar:async()=>{setTimeout(()=>{L.estado({pronto:true});L.resultado({texto:window.__fala})},50)},parar:async()=>{},encerrar:async()=>{}}}}};
 await p.addInitScript(android);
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
 // ---------- kits, em um celular limpo ----------
 {
 const k=await b.newContext({viewport:{width:390,height:844},locale:'pt-BR',acceptDownloads:true}); const p=await k.newPage(); p.setDefaultTimeout(5000);
 p.on('pageerror',e=>erros.push(e.message)); p.on('console',m=>m.type()==='error'&&!/favicon|404/.test(m.text())&&erros.push(m.text()));
 await p.addInitScript(android);
 const U='http://localhost:8123/#/'; const ir=r=>p.goto(U+r); const btn=n=>p.getByRole('button',{name:n,exact:true}).first(); const folha=p.locator('#folha');
 const ve=s=>p.waitForSelector('text='+s); const foto=n=>p.screenshot({path:S+n+'.png'}); const cod=c=>p.evaluate(c=>window.__cod=c,c);
 const loja=n=>p.evaluate(n=>new Promise(o=>{const r=indexedDB.open('meu-estoque');r.onsuccess=()=>{r.result.transaction(n).objectStore(n).getAll().onsuccess=e=>o(e.target.result)}}),n);
 const estoques=async()=>Object.fromEntries((await loja('produtos')).map(x=>[x.id,x.lotes.reduce((a,l)=>a+l.qtd,0)]));
 const confere=async(c,b,f=3)=>assert.deepEqual(await estoques(),{c,b,f});
 const ultima=async()=>(await loja('operacoes')).sort((a,b)=>b.data.localeCompare(a.data))[0];
 const soma=o=>o.itens.reduce((a,i)=>a+i.valor*i.qtd,0);
 const salva=async()=>{await btn('Confirmar venda').click(); await p.waitForSelector('.principal')};
 const porNome=async nome=>{await btn('Por nome').click(); await folha.locator('.linha',{hasText:nome}).first().click()};
 const item=nome=>p.locator('.item',{has:p.locator('b',{hasText:nome})});
 const nomes=()=>p.locator('.item b').allTextContents();
 await ir('inicio'); await p.waitForSelector('.principal');
 await p.evaluate(()=>new Promise(o=>{const r=indexedDB.open('meu-estoque');r.onsuccess=()=>{const t=r.result.transaction('produtos','readwrite');
  for(const [id,nome,categoria,preco,custo,q,codigos] of [['c','Creme para mãos','Cremes',2590,1300,10,['100']],['b','Batom vermelho','Maquiagem',1990,800,10,[]],['f','Perfume floral','Kits',5000,2000,3,[]]])
   t.objectStore('produtos').put({id,nome,marca:'Avon',categoria,preco,custo,minimo:0,codigos,apelidos:[],lotes:[{validade:null,qtd:q}]});t.oncomplete=o}}));
 await p.reload(); await p.waitForSelector('.principal');
 // montar: valida, por nome, por escaneamento, texto vivo
 await ir('produtos'); await btn('+ Kit').click(); await p.waitForSelector('h1:text-is("Novo kit")');
 await btn('Salvar kit').click(); await ve('Escreva o nome do kit.'); await p.fill('[name=nome]','Dia das Mães');
 await btn('Salvar kit').click(); await ve('Adicione pelo menos um produto.');
 await porNome('mãos'); await cod('100'); await btn('Escanear').click(); await p.waitForFunction(()=>document.querySelector('.kq').value==='2'); await btn('Diminuir').click();
 await porNome('Batom'); await item('Batom').getByRole('button',{name:'Aumentar'}).click();
 assert.equal(await p.textContent('#contaKit'),'Vazio, o kit sai pela soma dos produtos: R$ 65,70. Seu lucro: R$ 36,70.');
 await p.fill('[name=preco]','80'); assert.equal(await p.textContent('#contaKit'),'Separados: R$ 65,70. Seu lucro: R$ 51,00.');
 await p.fill('[name=preco]','50,01'); assert.equal(await p.textContent('#contaKit'),'Separados: R$ 65,70. Seu lucro: R$ 21,01.');
 // codigo nao cadastrado no meio do kit: cadastra e volta com tudo
 await cod('999'); await btn('Escanear').click(); await btn('Cadastrar este produto').click(); await p.waitForSelector('#fp');
 assert.equal(await p.inputValue('[name=codigos]'),'999'); await p.fill('[name=nome]','Sabonete'); await btn('Salvar').click(); await p.waitForSelector('#fk');
 assert.equal(await p.inputValue('[name=nome]'),'Dia das Mães'); assert.equal(await p.inputValue('[name=preco]'),'50,01');
 assert.deepEqual(await nomes(),['Creme para mãos','Batom vermelho','Sabonete']); await btn('Remover Sabonete').click();
 // no cadastro, tocar em um produto que ja existe poe ele no kit
 await cod('888'); await btn('Escanear').click(); await btn('Cadastrar este produto').click(); await p.waitForSelector('#fp');
 await cod('100'); await p.locator('#lerCod').click(); await folha.locator('.linha',{hasText:'mãos'}).click(); await p.waitForSelector('#fk');
 assert.equal(await item('Creme').locator('.kq').inputValue(),'2'); assert.equal(await p.inputValue('[name=nome]'),'Dia das Mães'); await item('Creme').getByRole('button',{name:'Diminuir'}).click();
 await foto('20-kit-montando'); await btn('Salvar kit').click(); await p.waitForSelector('h1:text-is("Dia das Mães")');
 let tx=await p.textContent('#tela'); for(const v of ['R$ 50,01','R$ 29,00','R$ 21,01','Os produtos continuam soltos no estoque.']) assert(tx.includes(v),v);
 assert.equal(await p.locator('.numeros b').nth(1).textContent(),'5'); await foto('21-kit');
 await p.evaluate(()=>window.voltarApp()); await p.waitForSelector('h1:text-is("Produtos")');
 // o sabonete cadastrado fica no estoque; sai daqui para a conta ficar simples
 await p.evaluate(()=>new Promise(o=>{const r=indexedDB.open('meu-estoque');r.onsuccess=()=>{const t=r.result.transaction('produtos','readwrite'),l=t.objectStore('produtos');l.getAll().onsuccess=e=>e.target.result.filter(x=>x.nome==='Sabonete').forEach(x=>l.delete(x.id));t.oncomplete=o}})); await p.reload(); await p.waitForSelector('#res .linha');
 // rascunho do kit descartado ao sair
 await ir('kitEditar/novo'); await p.fill('[name=nome]','Rascunho'); await p.locator('#barra').getByRole('button',{name:'Início'}).click(); await p.waitForSelector('.principal'); await ir('kitEditar/novo'); await p.waitForSelector('#fk'); assert.equal(await p.inputValue('[name=nome]'),'');
 // ficha Kits (nao colide com o tipo "Kits") e busca pelo produto de dentro
 await ir('produtos'); await p.locator('[data-a=catKits]').click(); assert.equal(await p.locator('#res .linha').count(),1);
 await p.locator('[data-a=cat][data-c="Kits"]').click(); assert.deepEqual(await p.locator('#res .nome').allTextContents(),['Perfume floral']);
 await btn('Todos').click(); assert.equal(await p.locator('#res .linha').count(),4); await p.fill('#busca','batom'); assert.deepEqual(await p.locator('#res .nome').allTextContents(),['Dia das Mães','Batom vermelho']); await p.fill('#busca','');
 // vender pela tela do kit
 await p.locator('.linha',{hasText:'Dia das'}).click(); await btn('Vender este kit').click(); await p.waitForSelector('text=Confirmar venda');
 assert.equal(await p.textContent('#total'),'R$ 50,01'); await ve('1 Creme para mãos, 2 Batom vermelho'); await ve('dá para montar 5'); await salva(); await confere(9,8); assert.equal(soma(await ultima()),5001);
 // botao Kit: soma o mesmo kit; preco mudado na venda nao altera o kit salvo
 await ir('movimento'); await btn('Kit').click(); await folha.locator('.linha',{hasText:'Dia das'}).click(); await btn('Kit').click(); await folha.locator('.linha',{hasText:'Dia das'}).click();
 assert.equal(await p.locator('.item').count(),1); assert.equal(await p.textContent('#total'),'R$ 100,02'); await btn('Diminuir').click(); await p.fill('.iv','45'); assert.equal(await p.textContent('#total'),'R$ 45,00');
 await salva(); await confere(8,6); assert.equal(soma(await ultima()),4500); assert.equal((await loja('kits'))[0].preco,5001);
 // busca do Inicio
 await btn('Buscar por nome').click(); await folha.locator('input').fill('mães'); await folha.locator('.linha',{hasText:'Dia das'}).click(); await btn('Ver kit').click(); await p.waitForSelector('h1:text-is("Dia das Mães")');
 await ir('inicio'); await btn('Buscar por nome').click(); await folha.locator('.linha',{hasText:'Dia das'}).click(); await btn('Vender este kit').click(); await p.waitForSelector('text=Confirmar venda'); await salva(); await confere(7,4);
 // ditado
 await ir('ditar'); await p.fill('#frase','vendi 1 kit dia das mães'); await btn('Continuar').click(); await ve('Preço do kit'); assert.equal(await p.textContent('#total'),'R$ 50,01'); await salva(); await confere(6,2); assert.equal(soma(await ultima()),5001);
 // historico e desfazer
 await ir('historico'); const linha=p.locator('.linha',{hasText:'1 Kit Dia das Mães'}).first(); await linha.click(); await ve('Dentro: 1 Creme para mãos, 2 Batom vermelho'); assert((await folha.textContent()).includes('1 × R$ 50,01')); await foto('22-historico-kit');
 await btn('Desfazer esta movimentação').click(); await folha.locator('.btn.perigo').click(); await ve('Movimentação desfeita'); await confere(7,4);
 // kit novo montado dentro da venda
 await ir('movimento'); await btn('Kit').click(); await folha.getByRole('button',{name:'Montar novo kit'}).click(); await p.waitForSelector('#fk'); await p.fill('[name=nome]','Kit Presente'); await porNome('Perfume'); await btn('Salvar kit').click();
 await p.waitForSelector('text=Confirmar venda'); assert.equal(await p.textContent('#total'),'R$ 50,00'); assert.deepEqual(await nomes(),['Kit Presente']);
 // mudar produtos: separa, tira um, o kit salvo continua igual
 await btn('Kit').click(); await folha.locator('.linha',{hasText:'Dia das'}).click(); await item('Dia das').getByRole('button',{name:'Mudar produtos'}).click(); await ve('Produtos do kit separados. O preço voltou ao normal de cada um.');
 assert.deepEqual(await nomes(),['Kit Presente','Creme para mãos','Batom vermelho']); assert.equal(await p.textContent('#total'),'R$ 115,70'); await btn('Remover Batom vermelho').click(); await salva(); await confere(6,4,2);
 assert.deepEqual((await loja('kits')).find(x=>x.nome==='Dia das Mães').itens,[{produtoId:'c',qtd:1},{produtoId:'b',qtd:2}]);
 await ir('historico'); tx=await p.textContent('#tela'); assert(tx.includes('1 Kit Presente')&&!tx.includes('Kit Kit'),tx);
 // falta de estoque
 await ir('movimento'); await btn('Kit').click(); await folha.locator('.linha',{hasText:'Dia das'}).click(); await p.fill('.iq','3'); await p.locator('.iq').blur(); await btn('Aumentar').click();
 assert(await p.locator('.item .zero.forte',{hasText:'dá para montar 2'}).count()); await btn('Confirmar venda').click(); await ve('O estoque não bate'); assert((await folha.textContent()).includes('Batom vermelho')); await folha.getByRole('button',{name:'Voltar'}).click(); await confere(6,4,2);
 // trocar para compra abre os produtos, com o custo de cada
 await p.selectOption('#motivo','uso'); assert.deepEqual(await nomes(),['Dia das Mães']); await btn('Entrada').click(); await p.waitForSelector('text=Custo de cada');
 assert.deepEqual(await nomes(),['Creme para mãos','Batom vermelho']); assert.deepEqual(await p.locator('.iv').evaluateAll(l=>l.map(x=>x.value)),['13,00','8,00']); assert.deepEqual(await p.locator('.iq').evaluateAll(l=>l.map(x=>x.value)),['4','8']); assert.equal(await p.locator('[data-a=itemKit]').count(),0);
 await btn('Descartar').click(); await folha.getByRole('button',{name:'Descartar'}).click();
 await ir('ditar'); await p.fill('#frase','chegaram 2 kit dia das mães'); await btn('Continuar').click(); await p.waitForSelector('text=Custo de cada'); assert.deepEqual(await p.locator('.iq').evaluateAll(l=>l.map(x=>x.value)),['2','4']);
 await btn('Descartar').click(); await folha.getByRole('button',{name:'Descartar'}).click();
 // vendas
 await ir('vendas'); await p.waitForSelector('h2:text-is("Kits mais vendidos")'); await foto('23-vendas-kits'); await p.locator('h2:text-is("Kits mais vendidos") + .lista .linha',{hasText:'Dia das'}).click(); await p.waitForSelector('h1:text-is("Dia das Mães")');
 // 320px e letra 30px
 await ir('movimento'); await btn('Kit').click(); await folha.locator('.linha',{hasText:'Dia das'}).click(); const ids=Object.fromEntries((await loja('kits')).map(x=>[x.nome,x.id]));
 await p.setViewportSize({width:320,height:640});
 const cabe=async onde=>{const r=await p.evaluate(()=>({sobra:document.documentElement.scrollWidth-innerWidth,folha:[...document.querySelectorAll('#folha>div')].map(e=>e.scrollWidth-e.clientWidth)[0]||0,fora:[...document.querySelectorAll('#tela button,#folha button')].filter(e=>e.offsetParent&&!e.closest('.barras')).filter(e=>{const x=e.getBoundingClientRect();return x.left<-.5||x.right>innerWidth+.5||x.height<47.5||e.scrollWidth>e.clientWidth+1}).map(e=>e.textContent.trim()||e.getAttribute('aria-label'))}));assert.deepEqual(r,{sobra:0,folha:0,fora:[]},onde)};
 for(const f of ['','30px']){await p.evaluate(f=>document.documentElement.style.fontSize=f,f);
  for(const [n,r] of [['produtos','produtos'],['kit','kit/'+ids['Dia das Mães']],['editar','kitEditar/'+ids['Dia das Mães']],['novo','kitEditar/novo'],['venda','movimento'],['vendas','vendas']]){await ir(r);await p.waitForTimeout(80);await cabe(n+' '+f);await foto('24-'+n+'-320'+f)}
  await ir('movimento'); await btn('Kit').click(); await cabe('folha '+f); await foto('24-folha-320'+f); await p.keyboard.press('Escape');}
 await p.evaluate(()=>document.documentElement.style.fontSize=''); await p.setViewportSize({width:390,height:844});
 // backup leva os kits; apagar produto que esta em kit
 await ir('mais'); const [d]=await Promise.all([p.waitForEvent('download'),btn('Fazer backup agora').click()]); await d.saveAs(S+'k.json'); await p.waitForTimeout(200); const antes=await loja('kits');
 const apagar=async(id,texto)=>{await ir('editar/'+id); await btn('Apagar produto').click(); const t=await folha.textContent(); assert(t.includes(texto),t); await folha.locator('.btn.perigo').click(); await ve('Produto apagado')};
 await apagar('b','Ele sai também do kit “Dia das Mães”.'); assert.deepEqual((await loja('kits')).find(x=>x.nome==='Dia das Mães').itens,[{produtoId:'c',qtd:1}]);
 await ir('movimento'); await btn('Kit').click(); await folha.locator('.linha',{hasText:'Presente'}).click(); assert.equal(await p.locator('.item').count(),2);
 await apagar('f','O kit “Kit Presente” fica vazio e será apagado.'); assert.deepEqual((await loja('kits')).map(x=>x.nome),['Dia das Mães']);
 await ir('movimento'); await p.waitForSelector('text=Confirmar venda'); assert.deepEqual(await nomes(),['Dia das Mães']);
 await ir('kit/'+ids['Kit Presente']); await ve('Este registro foi apagado.');
 await ir('mais'); await p.setInputFiles('#arqB',S+'k.json'); await folha.locator('.btn').first().click(); await ve('Backup recuperado'); assert.deepEqual(await loja('kits'),antes);
 // apagar kit
 await ir('kitEditar/'+ids['Kit Presente']); await btn('Apagar kit').click(); assert((await folha.textContent()).includes('Os produtos continuam no estoque')); await folha.locator('.btn.perigo').click(); await ve('Kit apagado'); assert.equal((await loja('kits')).length,1); assert.equal((await loja('produtos')).length,3);
 await k.close();
 }
 assert.deepEqual(erros,[]); console.log('E2E OK, capturas em '+S); await b.close(); srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
