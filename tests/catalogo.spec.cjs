const {test:base}=require('@playwright/test');
const {publicCases:publicOnly,withPublicAccess}=require('../lib/public-access.cjs');
const test=base.extend({
 temporaryPublicAccess:[async({},use,info)=>{
  const id=Number(info.title.match(/B2B-(\d+)/)?.[1]);
  if(!publicOnly.has(id)){await use();return;}
  if(info.config.workers!==1)throw Error('PRECONDICAO: testes com PRM118 temporario exigem --workers=1.');
  await withPublicAccess(async()=>{
   info.annotations.push({type:'PRM118',description:'Ativado temporariamente; valor original restaurado no teardown.'});
   await use();
  });
 },{auto:true,timeout:30000}]
});
const catalog=require('../fixtures/cenarios.json').cases;
const {Portal}=require('../lib/portal.cjs');
const db=require('../lib/db.cjs');
const allure=require('allure-js-commons');
const {historyIdFor}=require('../lib/reporting.cjs');
const {observe,attachFailure}=require('../lib/evidence.cjs');
const {flows}=require('../lib/flows.cjs');
const smoke=new Set([1,2,3,9,10,12,14,19,66,67,79,136,187]);
for(const c of catalog){
 const n=Number(c.id.slice(-3));const flow=flows.get(n);
 if(!flow)throw new Error('Cenário sem implementação: '+c.id);
 const tags=[smoke.has(n)?'@smoke':null,c.side_effect==='Consulta'?'@consulta':null,c.readiness==='Condicional'?'@condicional':null,publicOnly.has(n)?'@publico':null].filter(Boolean).join(' ');
 test(`${c.id} ${c.title} ${tags}`,async({page},info)=>{
  info.annotations.push({type:'cenário',description:c.id},{type:'módulo',description:c.module});
  await info.attach('especificacao',{body:JSON.stringify(c,null,2),contentType:'application/json'});
  await allure.historyId(historyIdFor(c.id));
  await allure.testCaseId(c.id);
  await allure.parentSuite('WMW B2B - novoupteste');
  await allure.suite(c.module);
  await allure.subSuite(c.id);
  await allure.severity(c.priority==='P0'?'critical':c.priority==='P2'?'minor':'normal');
  await allure.description('Massa: '+c.data+'\n\nEsperado: '+c.expected);
  await allure.tags(...tags.split(' ').filter(Boolean));
  const diagnostic=observe(page);const portal=new Portal(page);
  try{
   if(publicOnly.has(n)){
    await test.step('Conferir pré-condição de acesso público',async()=>{
     const config=await db.config(118);
     if(config.usa!=='S')throw new Error('PRECONDICAO: '+c.id+' exige PRM118 usa=S; o ambiente atual usa=N. O fixture de acesso publico deve preparar o parametro antes da navegacao.');
    });
   }
   await test.step('Executar '+c.id+' - '+c.title,async()=>await flow(portal,c));
  }catch(error){await attachFailure(page,info,error,diagnostic);throw error;}
  finally{if(portal.created.length)await info.attach('pedidos-criados',{body:JSON.stringify(portal.created),contentType:'application/json'});}

 });
}
