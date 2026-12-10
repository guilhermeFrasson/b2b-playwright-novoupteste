// Explicit setup for novoupteste/wmw. The test runner keeps its SELECT-only access.
require('dotenv').config({quiet:true});
const fs=require('node:fs'),path=require('node:path'),{Client}=require('pg');
const db=require('../lib/db.cjs');
async function main(){
 db.need('PGHOST');if(process.env.PGHOST!=='10.1.1.28'||process.env.PGDATABASE!=='novoupteste'||process.env.PGSCHEMA!=='wmw')throw Error('Ambiente de homologacao incorreto');
 const pg=new Client({host:process.env.PGHOST,port:Number(process.env.PGPORT||5432),database:process.env.PGDATABASE,user:process.env.PGUSER,password:process.env.PGPASSWORD,connectionTimeoutMillis:10000,statement_timeout:15000,application_name:'playwright-fictional-data-setup'});
 const fixturePath=path.resolve('fixtures/cases.local.json'),fixtures=fs.existsSync(fixturePath)?JSON.parse(fs.readFileSync(fixturePath)):{};
 const manifestPath=path.resolve('relatorios/massa-ficticia.json'),old=fs.existsSync(manifestPath)?JSON.parse(fs.readFileSync(manifestPath)): {records:[]};
 const records=[];
 await pg.connect();await pg.query('BEGIN');
 try{
  await pg.query("SELECT pg_advisory_xact_lock(hashtext('playwright-fictional-data-setup'))");
  async function clone(table,source,overrides,key){
   if(!/^tbup[a-z]+$/.test(table))throw Error('Tabela invalida');
   const keys=Object.keys(key),values=Object.values(key),where=keys.map((k,i)=>'"'+k+'"=$'+(i+1)).join(' AND ');
   const existing=(await pg.query('SELECT * FROM wmw.'+table+' WHERE '+where,values)).rows;
   if(existing.length){
    if(existing.length!==1)throw Error('Chave ambigua '+table);
    const owned=[...old.records,...records].some(record=>record.table===table&&JSON.stringify(record.key)===JSON.stringify(key));
    if(!owned)throw Error('Cadastro existente sem registro de propriedade: '+table+' '+JSON.stringify(key));
    return;
   }
   const sourceKeys=Object.keys(source),sourceValues=Object.values(source),sourceWhere=sourceKeys.map((k,i)=>'"'+k+'"=$'+(i+1)).join(' AND ');
   const cols=(await pg.query("SELECT column_name FROM information_schema.columns WHERE table_schema='wmw' AND table_name=$1 ORDER BY ordinal_position",[table])).rows.map(r=>'"'+r.column_name+'"').join(',');
   const payload={...overrides,...key};
   const result=await pg.query('INSERT INTO wmw.'+table+' ('+cols+') SELECT (jsonb_populate_record(NULL::wmw.'+table+',to_jsonb(src)||$'+(sourceValues.length+1)+'::jsonb)).* FROM wmw.'+table+' src WHERE '+sourceWhere,[...sourceValues,JSON.stringify(payload)]);
   if(result.rowCount!==1)throw Error('Origem inexistente/ambigua: '+table);
   records.push({table,key});
  }
  const stamp=new Date().toISOString(),today=stamp.slice(0,10);
  const dates={dtalteracao:today,hralteracao:stamp.slice(11,19),dthralteracao:stamp,fltipoalteracao:'I'};
  await clone('tbuptabelapreco',{cdempresa:'1',cdtabelapreco:'HOMTP1'},{...dates,dstabelapreco:'Tabela exclusiva automacao ficticia'},{cdempresa:'1',cdtabelapreco:'HOMQATP'});
  await clone('tbupgrupocliente',{cdempresa:'1',cdgrupocliente:'HOMGR'},{...dates,dsgrupocliente:'Grupo exclusivo automacao ficticia'},{cdempresa:'1',cdgrupocliente:'HOMQAGR'});
  async function customer(code,privacy,table='HOMTP1'){
   await clone('tbupcliente',{cdcliente:'HOMCLI1'},{...dates,nmrazaosocial:'Cliente ficticio automacao '+code,nmfantasia:'Automacao '+code,dsemail:code.toLowerCase()+'@example.invalid',nufone:null,nufonesms:null,nucnpj:null},{cdcliente:code});
   await clone('tbupclienteempresa',{cdempresa:'1',cdcliente:'HOMCLI1'},{...dates,cdtabelapreco:table,cdgrupocliente:table==='HOMQATP'?'HOMQAGR':'HOMGR',flaceitopoliticaprivacidade:privacy,dtaceitopoliticaprivacidade:privacy==='N'?null:today,hraceitopoliticaprivacidade:privacy==='N'?null:stamp.slice(11,19),dtnegadopoliticaprivacidade:null,hrnegadopoliticaprivacidade:null},{cdempresa:'1',cdcliente:code});
   await clone('tbupclienteusuario',{cdusuario:'EXPERT',cdcliente:'HOMCLI1'},dates,{cdusuario:'EXPERT',cdcliente:code});
  }
  for(const n of [74,75,76]){
   let code=fixtures['B2B-0'+n]?.customer||'HOMQA0'+n;
   const current=(await pg.query("SELECT flaceitopoliticaprivacidade FROM wmw.tbupclienteempresa WHERE cdempresa='1' AND cdcliente=$1",[code])).rows[0];
   if(current&&current.flaceitopoliticaprivacidade!=='N')code='HOMQA0'+n+'_'+Date.now().toString(36);
   await customer(code,'N');fixtures['B2B-0'+n]={customer:code};
  }
  await customer('HOMQAPRICE','S','HOMQATP');
  // Complete the group link for this script's dedicated customer from its first revision.
  await pg.query("UPDATE wmw.tbupclienteempresa SET cdgrupocliente='HOMQAGR' WHERE cdempresa='1' AND cdcliente='HOMQAPRICE' AND cdtabelapreco='HOMQATP' AND cdgrupocliente='HOMGR'");
  const weights=[.35,4.99,5,5.01,9.99,10,10.01,24.99,25,25.01];
  for(let i=0;i<weights.length;i++){
   const code='HOMP'+(901+i);
   await clone('tbupproduto',{cdempresa:'1',cdproduto:'HOMP001'},{...dates,dsproduto:'Produto ficticio exclusivo QA '+(i===0?'preco anterior':weights[i]+' kg'),qtpeso:weights[i],nucdbarras:null,urlfoto:null,urlfotominiatura:null,flfoto:'N',flusastandout:'N',nurelevancia:9999},{cdempresa:'1',cdproduto:code});
   await clone('tbupprodutounidade',{cdempresa:'1',cdproduto:'HOMP001',cdunidade:'HOMUN'},dates,{cdempresa:'1',cdproduto:code,cdunidade:'HOMUN'});
   await clone('tbupprodutocategoria',{cdempresa:'1',cdproduto:'HOMP001',vlchave:'[HOMD1,HOMC1,HOMS1,HOMT1]'},dates,{cdempresa:'1',cdproduto:code,vlchave:'[HOMD1,HOMC1,HOMS1,HOMT1]'});
   await clone('tbupgrupoclienteproduto',{cdempresa:'1',cdgrupocliente:'HOMGR',cdproduto:'HOMP001',cdtabelapreco:'HOMTP1'},{...dates,cdtabelapreco:'HOMQATP'},{cdempresa:'1',cdgrupocliente:'HOMQAGR',cdproduto:code});
   await clone('tbupestoque',{cdempresa:'1',cdproduto:'HOMP001',cdlocalestoque:'1'},{...dates,qtestoque:10000,qtestoquemax:20000},{cdempresa:'1',cdproduto:code,cdlocalestoque:'1'});
   const price=i===0?15:100;
   await clone('tbupitemtabelapreco',{cdempresa:'1',cdtabelapreco:'HOMTP1',cdproduto:'HOMP001',cdunidade:'HOMUN'},{...dates,vlpreco:price,vlprecoantigo:i===0?16.5:null,vlpctatualizacaopreco:i===0?-9.090909:null,dtatualizacaopreco:today,vlpctdescvenda:0,vlpctdescconsig:0,qtmaxvenda:10000},{cdempresa:'1',cdtabelapreco:'HOMQATP',cdproduto:code,cdunidade:'HOMUN'});
   // This installation queries a persisted catalog, not a PostgreSQL view.
   // Populate only the synthetic rows, consistently with their source tables.
   await clone('tbupprodutos',{cdempresa:'1',cdtabelapreco:'HOMTP1',cdproduto:'HOMP001',cdunidade:'HOMUN'},
    {...dates,dsproduto:'Produto ficticio exclusivo QA '+(i===0?'preco anterior':weights[i]+' kg'),qtpeso:weights[i],qtestoque:10000,qtestoquemax:20000,vlpreco:price,vlprecoantigo:i===0?16.5:null,vlpctatualizacaopreco:i===0?-9.090909:null,dtatualizacaopreco:today,vlpctdescvenda:0,vlpctdescconsig:0,qtmaxvenda:10000,cddestaque:null,cdreferencia:null,dsreferencia:null,flfoto:'N',urlfoto:null,urlfotominiatura:null,nurelevancia:9999,nurelevanciaproduto:9999},
    {cdempresa:'1',cdtabelapreco:'HOMQATP',cdproduto:code,cdunidade:'HOMUN'});
  }
  fixtures['B2B-083']={customer:'HOMQAPRICE',product:'HOMP901',table:'HOMQATP',previousPrice:16.5};
  for(const n of [133,134,135])fixtures['B2B-'+n]={quantity:n===133?2:1,addSelector:'button[ng-click*="vm.addProduto()"]:visible'};
  for(const n of [120,123])fixtures['B2B-'+n]={expectedST:2.4,selector:'.my-cart .total:has(> .text:text-is("Tributação ST")) > .value'};
  for(let i=1;i<weights.length;i++)fixtures['B2B-'+(205+i)]={customer:'HOMQAPRICE',items:[{code:'HOMP'+(901+i),quantity:1,unit:'HOMUN'}],baseUnitPrice:100,discountSelector:'.acrescimo-desconto-qtdPeso up-desc-quantidade-peso .value:visible'};
  // Isolate each minimum dimension in its own customer, without changing HOMCLI1.
  for(const [offset,dimension,minimum] of [[218,'B',25],[221,'L',40],[224,'P',20]]){
   const client='HOMQAMIN'+dimension;await customer(client,'S','HOMQATP');
   for(let i=0;i<3;i++){
    const n=offset+i,code='HOMP'+(920+n-218),amount=minimum+(i-1)/100;
    await clone('tbupproduto',{cdempresa:'1',cdproduto:'HOMP001'},{...dates,dsproduto:'Produto ficticio QA minimo '+dimension+' '+amount,qtpeso:0,flfoto:'N',urlfoto:null,urlfotominiatura:null},{cdempresa:'1',cdproduto:code});
    await clone('tbupprodutounidade',{cdempresa:'1',cdproduto:'HOMP001',cdunidade:'HOMUN'},dates,{cdempresa:'1',cdproduto:code,cdunidade:'HOMUN'});
    await clone('tbupprodutocategoria',{cdempresa:'1',cdproduto:'HOMP001',vlchave:'[HOMD1,HOMC1,HOMS1,HOMT1]'},dates,{cdempresa:'1',cdproduto:code,vlchave:'[HOMD1,HOMC1,HOMS1,HOMT1]'});
    await clone('tbupgrupoclienteproduto',{cdempresa:'1',cdgrupocliente:'HOMGR',cdproduto:'HOMP001',cdtabelapreco:'HOMTP1'},{...dates,cdtabelapreco:'HOMQATP'},{cdempresa:'1',cdgrupocliente:'HOMQAGR',cdproduto:code});
    await clone('tbupestoque',{cdempresa:'1',cdproduto:'HOMP001',cdlocalestoque:'1'},{...dates,qtestoque:1000},{cdempresa:'1',cdproduto:code,cdlocalestoque:'1'});
    const price={...dates,vlpreco:amount,vlprecoantigo:null,vlpctatualizacaopreco:null,vlpctdescvenda:0,vlpctdescconsig:0};
    await clone('tbupitemtabelapreco',{cdempresa:'1',cdtabelapreco:'HOMTP1',cdproduto:'HOMP001',cdunidade:'HOMUN'},price,{cdempresa:'1',cdtabelapreco:'HOMQATP',cdproduto:code,cdunidade:'HOMUN'});
    await clone('tbupprodutos',{cdempresa:'1',cdtabelapreco:'HOMTP1',cdproduto:'HOMP001',cdunidade:'HOMUN'},{...price,dsproduto:'Produto ficticio QA minimo '+dimension+' '+amount,qtpeso:0,qtestoque:1000,cddestaque:null,cdreferencia:null,dsreferencia:null,flfoto:'N',urlfoto:null,urlfotominiatura:null},{cdempresa:'1',cdtabelapreco:'HOMQATP',cdproduto:code,cdunidade:'HOMUN'});
    fixtures['B2B-'+n]={customer:client,items:[{code,quantity:1}],baseSelector:'.cart-section up-produto-carrinho .subtotal .value',expectedBase:amount,blocked:i===0,errorPattern:'m[ií]nim|valor.*pedido'};
    if(dimension==='P')await clone('tbupvalorminpedidocliente',{cdempresa:'1',cdcliente:'HOMCLI1',cdgrupocliente:'0',cdmarca:'0',cdlinha:'0',cdproduto:'HOMP008'},dates,{cdempresa:'1',cdcliente:client,cdgrupocliente:'0',cdmarca:'0',cdlinha:'0',cdproduto:code});
   }
   if(dimension!=='P')await clone('tbupvalorminpedidocliente',{cdempresa:'1',cdcliente:'HOMCLI1',cdgrupocliente:'0',cdmarca:dimension==='B'?'HOMM1':'0',cdlinha:dimension==='L'?'HOMF2LIN':'0',cdproduto:'0'},dates,{cdempresa:'1',cdcliente:client,cdgrupocliente:'0',cdmarca:dimension==='B'?'HOMM1':'0',cdlinha:dimension==='L'?'HOMF2LIN':'0',cdproduto:'0'});
  }
  for(const [source,code] of [['HOM5','HOMQA5C4'],['HOM10REAIS','HOMQA10C4']]){
   await clone('tbupcupom',{cdempresa:'1',cdcupom:source},{...dates,dscupom:'Cupom ficticio QA HOMCLI4',dssqlclientes:"SELECT cdcliente FROM tbupcliente WHERE cdcliente IN ('HOMCLI4') AND flativo='S'",dtvigenciainicial:today,dtvigenciafinal:new Date(Date.now()+365*86400000).toISOString().slice(0,10),qtcupom:1000,qtcupomcliente:100},{cdempresa:'1',cdcupom:code});
   fixtures[source==='HOM5'?'B2B-245':'B2B-246']={coupon:code};
  }
  // Renew only temporal metadata of the script's own fixtures for future runs.
  for(const table of ['tbupitemtabelapreco','tbupprodutos'])await pg.query('UPDATE wmw.'+table+" SET dtatualizacaopreco=$1 WHERE cdempresa='1' AND cdtabelapreco='HOMQATP' AND cdproduto='HOMP901' AND cdunidade='HOMUN' AND dtatualizacaopreco::date < $1::date",[today]);
  await pg.query("UPDATE wmw.tbupcupom SET dtvigenciainicial=$1,dtvigenciafinal=$2 WHERE cdempresa='1' AND cdcupom IN ('HOMQA5C4','HOMQA10C4') AND dtvigenciafinal < $2::timestamp",[today,new Date(Date.now()+365*86400000).toISOString().slice(0,10)]);
  await pg.query('COMMIT');
  fs.mkdirSync(path.dirname(manifestPath),{recursive:true});
  fs.writeFileSync(manifestPath,JSON.stringify({...old,updatedAt:stamp,records:[...old.records,...records]},null,2));
  fs.writeFileSync(fixturePath,JSON.stringify(fixtures,null,2));
  console.log(JSON.stringify({inserted:records.length,fixtures:Object.keys(fixtures)},null,2));
 }catch(error){await pg.query('ROLLBACK');throw error;}finally{await pg.end();}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
