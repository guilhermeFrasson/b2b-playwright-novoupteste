const {expect,test}=require('@playwright/test');
const db=require('./db.cjs');
const money=v=>Number(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const re=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
class Portal{
 constructor(page){this.page=page;this.customer='HOMCLI1';this.local='1';this.type='VN';this.table='HOMTP1';this.created=[];this.changedCart=false;this.changedCustomers=new Set();}
 clickAction(action,root=this.page){return root.locator(`[ng-click="${action}"]:visible`);}
 detail(){return this.page.locator('up-detail-produto .detail-produto:visible');}
 email(){return this.page.locator('input[type="email"]:visible, input[placeholder="digite seu e-mail"]:visible');}
 password(){return this.page.locator('input[type="password"]:visible');}
 async goto(path){
  if(path==='login')return this.openLogin();
  if(this.changedCart){
   // Keep the in-memory cart alive when navigating within the Angular application.
   await this.page.evaluate(path=>{
    const injector=window.angular.element(document.body).injector();
    injector.get('$rootScope').$apply(()=>injector.get('$location').path('/'+path));
   },path);
   await expect(this.page).toHaveURL(path==='checkout'?/\/(checkout|empty-cart)(?:[/?#]|$)/:new RegExp('/'+re(path)+'(?:[/?#]|$)'));
  }else await this.page.goto(path);
  await this.ready();
 }
 async openLogin(){
  const config=await db.config(118);
  if(config.usa==='S'){
   await this.openPublic();
   const access=this.page.locator('header [ng-click="$root.openCloseMenuUser();"]:visible');
   await expect(access).toBeVisible();
   const cookie=this.page.locator('footer .lightbox[ng-show="vm.popupPrivacidadeOpen"]');
   await expect(cookie).toBeAttached();
   if(await cookie.isVisible()){
    if(process.env.B2B_ACCEPT_PRIVACY!=='1')throw new Error('PRECONDICAO: configurar B2B_ACCEPT_PRIVACY=1 para aceitar o aviso publico de cookies.');
    await cookie.getByRole('button',{name:/^eu aceito$/i}).click();
    await expect(cookie).toBeHidden();
   }
   // Open the real menu after handling cookies; login=true schedules a delayed opening.
   await access.click();
   await expect(this.password()).toBeVisible();
   return;
  }
  expect(config.usa,'PRM118 usa deve ser S ou N').toBe('N');
  // /login is an automatic-token route. Interactive private login is at the root.
  await this.page.goto('./');
  await this.assertPrivateLogin();
 }
 async openPublic(){
  expect((await db.config(118)).usa,'PRM118 deve estar ativo no cenário público').toBe('S');
  const [response]=await Promise.all([
   this.page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith('/auth/loginAcessoPublico'),{timeout:15000}),
   this.page.goto('./')
  ]);
  await expect.poll(async()=>this.page.evaluate(()=>window.angular?.element(document.body).injector()?.get('$rootScope').configAcessoPublico?.usaAcessoPublico)).toBe(true);
  if(!response.ok()||!(await response.text()).trim())throw new Error('Falha na inicializacao publica: PRM118 ativo, mas auth/loginAcessoPublico retornou HTTP '+response.status()+' sem uma sessao valida.');
  await expect.poll(async()=>this.state(),{message:'Confirmar sessao publica antes de validar acesso'}).toMatchObject({user:'HOMPUB',customer:'HOMCLIPUB',anonymous:true});
  await expect.poll(async()=>this.page.evaluate(()=>window.angular.element(document.body).injector().get('upConfiguracaoService').isConfiguracoesCarregadas()),{message:'Aguardar as configuracoes do contexto publico'}).toBe(true);
  await expect(this.page.locator('header [ng-click="$root.openCloseMenuUser();"]:visible')).toBeVisible();
 }
 async assertPrivateLogin(){
  await expect.poll(async()=>await this.page.evaluate(()=>{
   const injector=window.angular?.element(document.body).injector();
   const config=injector?.get('$rootScope').configAcessoPublico;
   return config?config.usaAcessoPublico:null;
  }),{message:'O cliente deve carregar PRM118 desativado, sem sessão anônima'}).toBe(false);
  const login=this.page.locator('.up-header-public wmw-login:visible');
  await expect(login).toHaveCount(1);
  await expect(this.email()).toBeVisible();
  await expect(this.password()).toBeVisible();
  await expect(this.page.getByRole('button',{name:/^entrar$/i})).toBeVisible();
  await expect(this.page.locator('up-produto:visible')).toHaveCount(0);
  const state=await this.state();
  expect(state.anonymous,'Não deve existir sessão anônima').toBe(false);
  expect(state.user).not.toBe('HOMPUB');
  expect(state.user).not.toBe('EXPERT');
 }
 async ready(){
  // No global spinner assertion: each flow waits for its URL, context or target element.
 }
 async text(expected,root=this.page.locator('body')){await expect(root).toContainText(expected);}
 async state(){return this.page.evaluate(()=>{
  const s=window.angular?.element(document.body).injector()?.get('authService').session;
  if(!s)throw new Error('Sessão Angular não disponível');
  return {user:s.usuario?.cdUsuario,customer:s.cliente?.cdCliente,company:s.empresa?.cdEmpresa,local:s.cliente?.cdLocalEstoque,table:s.cliente?.cdTabelaPreco,anonymous:!!s.usuario?.isLoginAnonimo};
 });}
 async vm(selector,paths){return this.page.locator(selector).first().evaluate((el,paths)=>{
  const a=window.angular.element(el);let scope=a.isolateScope?.()||a.scope();let vm;
  while(scope&&!vm){vm=scope.vm;scope=scope.$parent;}
  if(!vm)throw new Error('ViewModel ausente: '+el.tagName);
  const out={};for(const path of paths){let v=vm;for(const k of path.split('.'))v=v?.[k];out[path]=v===undefined?null:JSON.parse(JSON.stringify(v));}return out;
 },paths);}
 async login(customer='HOMCLI1',{accept=true}={}){
  await this.goto('login');await expect(this.password()).toBeVisible();
  const publicCookie=this.page.locator('footer .lightbox[ng-show="vm.popupPrivacidadeOpen"]:visible');
  if(await publicCookie.isVisible()){
   if(process.env.B2B_ACCEPT_PRIVACY!=='1')throw new Error('PRECONDICAO: configurar B2B_ACCEPT_PRIVACY=1 para aceitar o aviso publico de cookies.');
   await publicCookie.getByRole('button',{name:/^eu aceito$/i}).click();
   await expect(publicCookie).toBeHidden();
   // Clicking outside the access menu closes it; reopen it through the real header control.
   if(!await this.password().isVisible())await this.page.locator('header [ng-click="$root.openCloseMenuUser();"]:visible').click();
  }
  await this.email().fill(db.need('B2B_EMAIL'));await this.password().fill(db.need('B2B_PASSWORD'));
  await this.page.getByRole('button',{name:/^entrar$/i}).click();
  await expect(this.page).toHaveURL(/\/(home|select-client|select-company)(?:[/?#]|$)/);
  if(/select-company/.test(this.page.url())){
   const company=await db.query("SELECT nmempresa FROM $S.tbupempresa WHERE cdempresa='1' AND flativo='S'");
   expect(company).toHaveLength(1);const row=this.page.locator('wmw-list#listEmpresa a.list-group-item:visible').filter({hasText:company[0].nmempresa});await expect(row).toHaveCount(1);await row.click();await this.clickAction('vm.changeSession()').click();
  }
  await this.selectClient(customer,accept);
 }
 async privacy(accept=true){
  // Scope the action to the actual cookie/privacy lightbox, never another modal.
  const popup=this.page.locator('wmw-lightbox.lightbox-cookie');
  const button=popup.locator(accept?'#modalBtn:visible':'#modalBtn-reject:visible');
  const policy=await db.config(138);const client=await db.client(this.customer);
  const needsDecision=policy.usaControlePoliticaPrivacidade==='S'&&client.empresa.flaceitopoliticaprivacidade!=='S';
  if(needsDecision)await expect(button,'Aguardar o aviso de cookies/privacidade após carregar o cliente').toBeVisible();
  if(needsDecision||await button.isVisible()){
   if(accept&&process.env.B2B_ACCEPT_PRIVACY!=='1')throw new Error('PRECONDICAO: configurar B2B_ACCEPT_PRIVACY=1 para aceitar o aviso no fluxo comum.');
   await button.click();
   // After the decision, continue with page readiness and server acceptance only.
   // Do not revisit controls inside the already-dismissed dialog.
   await this.ready();
   if(accept&&policy.usaControlePoliticaPrivacidade==='S'){
    await expect.poll(async()=>(await db.client(this.customer)).empresa.flaceitopoliticaprivacidade,{message:'O B2B deve persistir o aceite no cliente selecionado'}).toBe('S');
   }
  }
 }
 async selectClient(customer,accept=true){
  if(this.changedCart&&this.customer!==customer){
   await this.page.locator('header .user:visible').hover();
   const change=this.page.locator('header [ng-click*="openPopUpMensagemSaidaCliente"][ng-click*="false"]:visible');
   await expect(change).toHaveCount(1);await change.click();
   const dialog=this.page.locator('.lightbox[ng-show="vm.openModalSaidaCliente"]:visible');
   await expect.poll(async()=>await dialog.isVisible()||/\/select-client(?:[/?#]|$)/.test(this.page.url())).toBe(true);
   if(await dialog.isVisible()){
    const hasItems=await dialog.locator('button[ng-if="vm.possuiItemCarrinho"]').isVisible();
    await dialog.locator('button[ng-click^="vm.possuiItemCarrinho ?"]').click();
    if(hasItems){const close=dialog.getByRole('button',{name:/^fechar$/i});await expect(close).toBeVisible();await close.click();}
   }
   await expect(this.page).toHaveURL(/\/select-client(?:[/?#]|$)/);
  }
  this.customer=customer;const c=await db.client(customer);this.local=c.empresa.cdlocalestoque;this.table=c.empresa.cdtabelapreco;
  const homeSelected=async()=>{
   if(!/\/home(?:[/?#]|$)/.test(this.page.url()))return false;
   const state=await this.state();return state.user==='EXPERT'&&state.customer===customer&&state.company==='1';
  };
  if(!await homeSelected()){
   if(!/select-client/.test(this.page.url()))await this.goto('select-client');
   const input=this.page.locator('wmw-input#buscaCliente input');
   await expect(input).toBeVisible();await input.fill(c.cliente.nmrazaosocial);
   await this.clickAction('vm.filtraCliente()').click();
   const row=this.page.locator('wmw-list#listClient a.list-group-item:visible');
   await expect.poll(async()=>{
    if(await homeSelected())return 'home';
    // Angular may destroy a list row between checking the URL and reading it.
    // Missing scopes are transient; the final home/session checks remain mandatory.
    const codes=await row.evaluateAll(elements=>elements.map(el=>window.angular?.element(el).scope()?.clienteEmpresa?.cdCliente));
    if(await homeSelected())return 'home';
    return codes.length===1&&codes[0]===customer?'lista':'aguardando';
   },{message:'Aguardar o cliente correto na lista ou a seleção automática confirmada na página inicial'}).not.toBe('aguardando');
   if(!await homeSelected()){
    try{await expect(row).toContainText(c.cliente.nmrazaosocial);await row.click({timeout:3000});}
    catch(error){if(!await homeSelected())throw error;}
    if(!await homeSelected()){
     const confirm=this.clickAction('vm.changeSession()');
     await expect.poll(async()=>await homeSelected()||await confirm.isVisible(),{message:'Aguardar confirmação manual ou navegação automática do cliente'}).toBe(true);
     if(!await homeSelected()){
      try{await confirm.click({timeout:3000});}
      catch(error){if(!await homeSelected())throw error;}
     }
    }
   }
  }
  await expect(this.page).toHaveURL(/\/home(?:[/?#]|$)/);
  await expect.poll(async()=>await this.state(),{message:'Confirmar identidade antes de tratar o aviso e validar a página'}).toMatchObject({user:'EXPERT',customer,company:'1'});
  await this.ready();
  // Privacy-specific cases pass accept=false and retain control over the dialog.
  if(accept)await this.privacy(true);
 }
 async logout(confirm=true){
  const item=this.page.locator('header [ng-click*="logout()"]:visible');
  if(!await item.count())await this.page.locator('header .user:visible').hover();
  await item.click();
  const farewell=this.page.locator('.lightbox[ng-show="vm.openModalSaidaCliente"]:visible');
  await expect.poll(async()=>await farewell.isVisible()||(await this.state()).user!=='EXPERT',{
   message:'Aguardar aviso de saída ou encerramento da sessão'
  }).toBe(true);
  if(await farewell.isVisible()){
   if(!confirm){
    // Cancel is offered only when the cart contains items.
    const cancel=farewell.locator('button[ng-if="vm.possuiItemCarrinho"]');
    await expect(cancel,'Cancelar saída exige o aviso de carrinho com itens').toBeVisible();
    await cancel.click();
    await expect(farewell).toBeHidden();
    expect((await this.state()).user).toBe('EXPERT');
    return;
   }
   // With cart items the first click confirms; the second closes the farewell
   // and calls logout. With an empty cart only FECHAR is displayed.
   const proceed=farewell.locator('button[ng-click^="vm.possuiItemCarrinho ?"]');
   const hasItems=await farewell.locator('button[ng-if="vm.possuiItemCarrinho"]').isVisible();
   await proceed.click();
   if(hasItems){
    const finish=farewell.getByRole('button',{name:/^fechar$/i});
    await expect(finish).toBeVisible();
    await finish.click();
   }
  }else if(!confirm){
   throw new Error('PRECONDICAO: o B2B não ofereceu confirmação cancelável de saída.');
  }
  await expect.poll(async()=>(await this.state()).user,{
   message:'Confirmar que a sessão EXPERT foi encerrada após fechar o aviso de saída'
  }).not.toBe('EXPERT');
  if((await db.config(118)).usa==='S')await expect.poll(async()=>this.state()).toMatchObject({user:'HOMPUB',customer:'HOMCLIPUB',anonymous:true});
  else await expect(this.email()).toBeVisible();
 }
 async search(term){const input=this.page.locator('header input[placeholder="Procure produtos, marcas..."]:visible');await input.fill(term);await this.page.locator('header button[ng-click="vm.buscaProduto();"]:visible').click();await this.ready();}
 card(code){return this.page.locator('up-produto:visible').filter({has:this.page.locator('.up-produto-sku').filter({hasText:new RegExp(`SKU:\\s*${re(code)}$`)})});}
 async open(code='HOMP001'){
  await this.goto('product/'+encodeURIComponent(code));await expect(this.detail()).toBeVisible();await this.text(code,this.detail());
 }
 quantity(){return this.detail().locator('wmw-input[model="vm.produto.quantidade"] input:visible');}
 async quantityTo(q){await this.quantity().fill(String(q));await this.quantity().press('Tab');await this.ready();}
 async effectiveProductOption(path){
  const byModel=await this.vm('up-detail-produto',[path]);
  if(byModel[path]!==null&&byModel[path]!==undefined)return byModel[path];
  const mode=await this.page.evaluate(()=>{
   const injector=window.angular?.element(document.body).injector();
   const config=injector?.get('upConfiguracaoService');
   if(!config)throw new Error('Configuração do portal indisponível');
   const enabled=config.usaVendaLocalEstoqueTipoPedido();
   if(enabled)return {enabled:true};
   const session=injector.get('authService')?.session;
   return {enabled:false,local:session?.cliente?.cdLocalEstoque,type:config.getConfigTipoPedido()?.normal};
  });
  // Match carrinhoService: PRM119 disabled uses the client location and PRM14 normal type.
  if(!mode.enabled)return path==='produto.estoqueSelecionado.cdLocalEstoque'?mode.local:mode.type;
  return byModel[path];
 }
 async chooseProductOption(prefix,path,value,label){
  const expected=String(value);
  const options=this.detail().locator('input[name^="'+prefix+'"]');
  const effective=async()=>String(await this.effectiveProductOption(path));
  const available=async()=>options.evaluateAll((elements,code)=>elements.filter(el=>el.id.includes('_'+code+'_')&&!!(el.offsetWidth||el.offsetHeight||el.getClientRects().length)).map(el=>el.id),expected);
  await expect.poll(async()=>{
   if((await available()).length)return true;
   return (await effective())===expected;
  },{message:label+': aguardar opção ou seleção automática correta ('+expected+')'}).toBe(true);
  const ids=await available();
  if(ids.length){
   expect(ids,label+': opção única para '+expected).toHaveLength(1);
   const input=options.and(this.page.locator('[id='+JSON.stringify(ids[0])+']'));
   await input.check({force:true});
   await expect(input).toBeChecked();
  }
  // A missing control is valid only if the product uses the requested code.
  await expect.poll(effective,{message:label+': confirmar código efetivo '+expected}).toBe(expected);
 }
 async chooseLocal(local=this.local){
  await this.chooseProductOption('radio_estoque_','produto.estoqueSelecionado.cdLocalEstoque',local,'Local de estoque');
  this.local=local;
 }
 async chooseType(type=this.type){
  const controls=this.page.locator('input[name^="tipoPedido_"]:visible');
  const enabled=await controls.evaluateAll(nodes=>nodes.filter(el=>!el.disabled).length);
  if(!enabled){
   this.type=type;
   return;
  }
  await this.chooseProductOption('tipoPedido_','produto.tipoPedidoSelecionado.cdTipoPedido',type,'Tipo de pedido');
  this.type=type;
 }
 async unit(unit='HOMUN'){
  const d=this.detail().locator('wmw-dropdown[id^="drop_"]:visible');await d.locator('.dropdown-toggle').click();const r=await db.query("SELECT dsunidade FROM $S.tbupunidade WHERE cdempresa='1' AND cdunidade=$1",[unit]);
  expect(r).toHaveLength(1);const option=d.locator('.dropdown-menu .w-menu-text').filter({hasText:r[0].dsunidade});await expect(option).toHaveCount(1);await option.click();
  await expect.poll(async()=>await this.vm('up-detail-produto',['produto.produtoUnidade.cdUnidade'])).toMatchObject({'produto.produtoUnidade.cdUnidade':unit});
 }
 async isolated(action){
  const before=await this.cartRows();if(before.length)throw new Error('PRECONDICAO: carrinho de '+this.customer+' deve estar vazio; a suíte não apaga carrinho preexistente.');
  let failure;
  try{return await action();}catch(e){failure=e;try{await test.info().attach('antes-da-limpeza',{body:await this.page.screenshot({fullPage:true}),contentType:'image/png'});}catch{}throw e;}
  finally{try{for(const customer of [...this.changedCustomers]){if(this.customer!==customer)await this.selectClient(customer);await this.cleanOwnCart();}}catch(e){if(failure)test.info().annotations.push({type:'restauracao-falhou',description:e.message});else throw e;}}
 }
 async cartPersistenceEnabled(){
  const cfg=await db.config(88);
  if(!cfg||typeof cfg!=='object'||!Object.hasOwn(cfg,'usa'))throw new Error('PRECONDICAO: PRM88 deve informar o campo usa.');
  return [true,'S','Y','1','true'].includes(cfg.usa);
 }
 async sessionCartRows(){
  return this.page.evaluate(()=>{
   const injector=window.angular.element(document.body).injector();
   const session=injector.get('authService').session;
   const config=injector.get('upConfiguracaoService');
   const localMode=config.usaVendaLocalEstoqueTipoPedido();
   return Object.values(injector.get('carrinhoService').loadCarrinho()).map(item=>({
    cdproduto:item.cdProduto,cdunidade:item.produtoUnidade?.cdUnidade,qtitem:Number(item.quantidade),
    cdtabelapreco:item.itemTabelaPreco?.cdTabelaPreco,
    cdlocalestoque:localMode?item.estoqueSelecionado?.cdLocalEstoque:session.cliente.cdLocalEstoque,
    cdtipopedido:localMode?item.tipoPedidoSelecionado?.cdTipoPedido:config.getConfigTipoPedido()?.normal
   })).filter(item=>item.qtitem>0).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  });
 }
 async cartRows(){
  if(await this.cartPersistenceEnabled())return db.cart(this.customer);
  return this.sessionCartRows();
 }
 async expectCartQuantity(code,quantity){
  await expect.poll(async()=>Number((await this.sessionCartRows()).find(r=>r.cdproduto===code)?.qtitem),{message:'Quantidade de '+code+' no carrinho da sessao'}).toBe(quantity);
  if(await this.cartPersistenceEnabled())await expect.poll(async()=>Number((await db.cart(this.customer)).find(r=>r.cdproduto===code)?.qtitem),{message:'Quantidade de '+code+' persistida (PRM88)'}).toBe(quantity);
 }
 async add(code='HOMP001',q=4,{local=this.local,type=this.type,unit='HOMUN'}={}){
  if(!this.changedCustomers.has(this.customer)){
   if((await this.cartRows()).length)throw new Error('PRECONDICAO: carrinho inicial deve estar vazio; não apagamos massa preexistente.');
   this.changedCustomers.add(this.customer);
  }
  await this.open(code);await this.chooseLocal(local);if(type)await this.chooseType(type);if(unit!=='HOMUN')await this.unit(unit);await this.quantityTo(q);
  const add=this.detail().locator([
   '[ng-click="vm.addProdutoVendaLocal()"]:visible',
   '[ng-click="vm.addProdutoVendaLocalEncomenda()"]:visible',
   '[ng-click="vm.addProduto()"]:visible'
  ].join(', ')).filter({hasText:/adicionar|incluir|comprar/i});
  const count=await add.count();
  if(!count)throw new Error('Botão de adicionar ao carrinho não encontrado no detalhe do produto');
  const target=add.first();
  await expect(target).toBeVisible();
  await target.click();this.changedCart=true;
  // The application always keeps the cart in sessionService; PRM88 only enables SQL persistence.
  await expect.poll(async()=>await this.page.evaluate(({code,unit})=>{
   const cart=window.angular.element(document.body).injector().get('carrinhoService').loadCarrinho();
   return Object.values(cart).some(item=>item.cdProduto===code&&item.produtoUnidade?.cdUnidade===unit&&Number(item.quantidade)>0);
  },{code,unit}),{message:'Confirmar '+code+' no carrinho da sessao ('+unit+')'}).toBe(true);
  if(!(await this.cartPersistenceEnabled()))return;
  await expect.poll(async()=>{const rows=await db.cart(this.customer);return rows.some(r=>r.cdproduto===code&&r.cdunidade===unit&&Number(r.qtitem)>0);}).toBe(true);
 }
 async cart(){
  if(this.changedCart&&/\/checkout(?:[/?#]|$)/.test(this.page.url())&&!await this.page.locator('.cart-section:visible').count())await this.goto('home');
  await this.goto('checkout');await expect(this.page).toHaveURL(/\/(checkout|empty-cart)(?:[/?#]|$)/);
  const discount=this.page.locator('[ng-click="vm.confirmaDescontoFaixaPeso()"]:visible');
  await expect.poll(async()=>/\/empty-cart(?:[/?#]|$)/.test(this.page.url())||await discount.isVisible()||await this.next().isEnabled()).toBe(true);
  if(await discount.isVisible()){await discount.click();await expect(discount).toBeHidden();}
 }

 row(code){return this.page.locator('.cart-section up-produto-carrinho:visible').filter({hasText:code});}
 async dismissCouponNotices(){
  const notices=this.page.locator('.lightbox[ng-show="vm.cupomValidOpen"]:visible, .lightbox[ng-show="vm.cupomInvalidOpen"]:visible, .lightbox[ng-show="vm.cupomInfoOpen"]:visible');
  while(await notices.count()){
   const count=await notices.count();await notices.last().locator('[ng-click="lightboxClose()"]:visible').click();
   await expect.poll(()=>notices.count()).toBeLessThan(count);
  }
 }
 async removeOwnCoupon(){
  if(!await this.page.locator('.my-cart').count())return;
  const coupon=(await this.vm('.my-cart',['pedido.cdCupom']))['pedido.cdCupom'];
  if(!coupon)return;
  await this.dismissCouponNotices();await this.page.locator('[ng-click="vm.removeCupom(true, false)"]:visible').click();
  await expect.poll(async()=>(await this.vm('.my-cart',['pedido.cdCupom']))['pedido.cdCupom'],{message:'Remover cupom do teste antes de limpar o carrinho'}).toBeFalsy();
  await expect(this.page.locator('.cupom-value:visible')).toHaveCount(0);
 }
 async cleanOwnCart(){
  if(!this.changedCustomers.has(this.customer))return;
  // Clear the coupon in the current controller before rebuilding the checkout.
  if(await this.page.locator('.cart-section:visible').count()){
   await this.dismissCouponNotices();await this.removeOwnCoupon();
  }
  if(this.changedCart)await this.goto('home');
  await this.cart();await this.dismissCouponNotices();await this.removeOwnCoupon();
  if(!(await this.cartPersistenceEnabled())){
   const items=this.page.locator('.cart-section up-produto-carrinho:visible');
   if(await items.count()>1){
    // PRM88=N leaves per-item removal disabled after the first deletion (application bug).
    // The supported bulk action is safe here: isolated() required an empty initial cart.
    await this.page.locator('[ng-click="vm.confirmEsvaziarCarrinho()"]:visible').click();
    await this.page.locator('[ng-click="processEsvaziarCarrinho()"]:visible').click();
    await expect(items).toHaveCount(0);
   }
   while(await items.count()){
    const count=await items.count();
    await items.first().locator('.ctrl-remove[ng-click="vm.removeItem(produto);"]').click();
    await expect(items).toHaveCount(count-1);
   }
   await expect.poll(async()=>await this.page.evaluate(()=>Object.keys(window.angular.element(document.body).injector().get('carrinhoService').loadCarrinho()).length),{message:'Confirmar limpeza do carrinho da sessao'}).toBe(0);
   this.changedCart=false;this.changedCustomers.delete(this.customer);return;
  }
  const rows=await db.cart(this.customer);for(const r of rows){const row=this.row(r.cdproduto);await expect(row).toHaveCount(1);await row.locator('.ctrl-remove[ng-click="vm.removeItem(produto);"]').click();await expect.poll(async()=>(await db.cart(this.customer)).length).toBeLessThan(rows.length);}
  await expect.poll(async()=>(await db.cart(this.customer)).length).toBe(0);this.changedCart=false;this.changedCustomers.delete(this.customer);
 }
 async edit(code,q){await this.cart();const row=this.row(code);await row.locator('input[ng-model="produto.quantidade"]:visible').fill(String(q));await row.locator('input[ng-model="produto.quantidade"]:visible').press('Tab');await this.expectCartQuantity(code,q);}
 async seedCart(){await this.add('HOMP001',5);await this.add('HOMP002',5);await this.cart();}
 next(){return this.page.locator('button.nextStepButton:visible, .brinde-section button.next:visible').first();}
 async stepUntil(selector){
  for(let i=0;i<9;i++){
   if(await this.page.locator(selector).count())return;
   const n=this.next();await expect(n).toBeVisible();if(/finalizar|confirmar pedido/i.test(await n.innerText()))throw new Error('PRECONDICAO: etapa desejada não disponível antes de finalizar: '+selector);
   const discount=this.page.locator('[ng-click="vm.confirmaDescontoFaixaPeso()"]:visible');
   await expect.poll(async()=>await discount.isVisible()||await n.isEnabled()).toBe(true);
   if(await discount.isVisible()){
    await discount.click();await expect(discount).toBeHidden();
   }
   const previous=await n.innerText();
   await n.click({timeout:15000});
   await expect.poll(async()=>await discount.isVisible()||await this.page.locator(selector).count()>0||await n.innerText()!==previous).toBe(true);
   if(await discount.isVisible()){
    await discount.click();
    await expect(discount).toBeHidden();
   }
   await this.ready();
   const errors=this.page.locator('.message-error:visible');if(await errors.count()&&await errors.innerText())throw new Error('Validação impediu avançar: '+await errors.innerText());
  }throw new Error('Etapa não alcançada: '+selector);
 }
 async delivery(code='HOMENT'){
  await this.stepUntil('wmw-tipo-entrega-card:visible');
  const available=await this.page.locator('wmw-tipo-entrega-card:visible').evaluateAll(elements=>elements.map(el=>String(window.angular.element(el).isolateScope()?.tipoEntrega?.cdTipoEntrega)));
  if(!available.includes(String(code)))throw new Error('PRECONDICAO: tipo de entrega '+code+' nao retornado para '+this.customer+'. Preparar/revisar a massa de entrega. Opcoes atuais: '+available.join(', '));
  const r=await db.query("SELECT dstipoentrega FROM $S.tbuptipoentrega WHERE cdempresa='1' AND cdtipoentrega=$1",[code]);expect(r).toHaveLength(1);
  const title=this.page.locator('wmw-tipo-entrega-card:visible .tipo-entrega-titulo').filter({hasText:r[0].dstipoentrega});await expect(title).toHaveCount(1);await title.click();
  const card=title.locator('xpath=ancestor::wmw-tipo-entrega-card');const date=card.locator('wmw-data-disponivel input:visible');
  if(await date.count()){await date.click();await this.page.locator('.ui-datepicker td:not(.ui-datepicker-unselectable) a').first().click();}
  return card;
 }
 async payment(condition='HOMAV'){
  await this.stepUntil('.pagamento-button:visible');const p=await db.query("SELECT dstipopagamento FROM $S.tbuptipopagamento WHERE cdempresa='1' AND cdtipopagamento='HOMMANUAL'");expect(p).toHaveLength(1);
  await this.page.locator('.pagamento-button:visible').filter({hasText:p[0].dstipopagamento}).click();
  const rows=this.page.locator('.radio-delivery:visible');const r=await db.query("SELECT dscondicaopagamento FROM $S.tbupcondicaopagamento WHERE cdempresa='1' AND cdcondicaopagamento=$1",[condition]);expect(r).toHaveLength(1);const row=rows.filter({hasText:r[0].dscondicaopagamento});await expect(row).toHaveCount(1);await row.locator('label').click();await expect(row.locator('input')).toBeChecked();
 }
 async coupon(code){
  await this.cart();const input=this.page.locator('wmw-input[model="vm.cdCupom"] input:visible, input[ng-model="vm.cdCupom"]:visible');
  await expect(input).toHaveCount(1);await input.fill(code);await this.clickAction('vm.validaCupom(vm.cdCupom);').click();
  const notices=this.page.locator('.lightbox[ng-show="vm.cupomValidOpen"]:visible, .lightbox[ng-show="vm.cupomInvalidOpen"]:visible, .lightbox[ng-show="vm.cupomInfoOpen"]:visible');
  await expect(notices).not.toHaveCount(0);
  const valid=this.page.locator('.lightbox[ng-show="vm.cupomValidOpen"]:visible');
  if(await valid.isVisible()){
   await expect.poll(async()=>(await this.vm('.my-cart',['pedido.cdCupom']))['pedido.cdCupom']).toBe(code);
   await valid.locator('[ng-click="lightboxClose()"]:visible').click();await expect(valid).toBeHidden();
  }
 }

 async finish(double=false){
  if(process.env.B2B_ORDER_TESTS!=='1')throw new Error('PRECONDICAO: B2B_ORDER_TESTS=1 é necessário para gerar pedidos de teste.');
  const before=await db.orders(this.customer);const ids=new Set(before.map(r=>r.nupedido));const button=this.next();await expect(button).toHaveText(/finalizar|confirmar/i);await button.click({clickCount:double?2:1});
  await expect(this.page).toHaveURL(/\/order-success\//);await expect.poll(async()=>(await db.orders(this.customer)).filter(r=>!ids.has(r.nupedido)).length).toBe(1);
  const row=(await db.orders(this.customer)).find(r=>!ids.has(r.nupedido));this.created.push(row.nupedido);test.info().annotations.push({type:'pedido-criado',description:String(row.nupedido)});return row;
 }
}

// Named steps keep both reporters readable without logging credential values.
const reportSteps={openLogin:'Abrir tela de login',assertPrivateLogin:'Verificar login sem acesso anônimo',login:'Autenticar e selecionar contexto',selectClient:'Selecionar cliente',privacy:'Tratar aviso de cookies e privacidade após selecionar cliente',goto:'Abrir página',search:'Buscar produto',open:'Abrir detalhe do produto',chooseLocal:'Selecionar local de estoque',chooseType:'Selecionar tipo de pedido',unit:'Selecionar unidade',quantityTo:'Informar quantidade',add:'Adicionar produto ao carrinho',cart:'Abrir carrinho',edit:'Editar quantidade no carrinho',delivery:'Selecionar entrega',payment:'Selecionar pagamento',coupon:'Aplicar cupom',finish:'Confirmar pedido de teste',cleanOwnCart:'Remover itens inseridos pelo teste',logout:'Encerrar sessão'};
for(const[method,title]of Object.entries(reportSteps)){
 const original=Portal.prototype[method];
 Portal.prototype[method]=async function(...args){return test.step(title,async()=>await original.apply(this,args));};
}
module.exports={Portal,money,re};
