const {Client}=require('pg');
const db=require('./db.cjs');
const publicCases=new Set([68,69,70,71,72,73,94]);
const target="cdsistema=50 AND cdconfiguracao=118 AND nmentidade='TBWMWSISTEMA' AND vlchave='[50]' AND flativo='S'";

// One narrowly scoped write path; lib/db.cjs remains SELECT-only.
async function withPublicAccess(run,{clientFactory}={}){
 if(db.need('PGHOST')!=='10.1.1.28'||db.need('PGDATABASE')!=='novoupteste'||db.need('PGSCHEMA')!=='wmw')throw Error('PRECONDICAO: PRM118 temporario permitido somente em novoupteste/wmw.');
 const client=clientFactory?clientFactory():new Client({host:db.need('PGHOST'),port:Number(process.env.PGPORT||5432),database:'novoupteste',user:db.need('PGUSER'),password:db.need('PGPASSWORD'),connectionTimeoutMillis:10000,statement_timeout:10000,application_name:'playwright-temporary-prm118'});
 let original,enabled,changed=false,failure;
 try{
  await client.connect();
  const lock=await client.query("SELECT pg_try_advisory_lock(hashtext('playwright-temporary-prm118')) AS acquired");
  if(!lock.rows[0]?.acquired)throw Error('PRECONDICAO: outra execucao esta usando PRM118; executar em sequencia.');
  const rows=await client.query('SELECT vlconfiguracao FROM wmw.tbwmwvalorconfiguracao WHERE '+target);
  if(rows.rows.length!==1)throw Error('PRECONDICAO: PRM118 ausente ou ambiguo.');
  original=rows.rows[0].vlconfiguracao;
  const config=JSON.parse(original);
  if(!['S','N'].includes(config.usa))throw Error('PRECONDICAO: PRM118 usa deve ser S ou N.');
  enabled=JSON.stringify({...config,usa:'S'});
  if(config.usa!=='S'){
   const result=await client.query('UPDATE wmw.tbwmwvalorconfiguracao SET vlconfiguracao=$1 WHERE '+target+' AND vlconfiguracao=$2',[enabled,original]);
   if(result.rowCount!==1)throw Error('PRM118 mudou durante a preparacao; nenhuma configuracao foi sobrescrita.');
   changed=true;
  }
  await run();
 }catch(error){failure=error;}
 finally{
  try{
   if(changed){
    const result=await client.query('UPDATE wmw.tbwmwvalorconfiguracao SET vlconfiguracao=$1 WHERE '+target+' AND vlconfiguracao=$2',[original,enabled]);
    if(result.rowCount!==1)throw Error('Falha ao restaurar PRM118: valor alterado externamente; verificar o ambiente.');
   }
  }catch(error){failure=failure?new AggregateError([failure,error],'Falha no teste e na restauracao do PRM118'):error;}
  try{await client.end();}catch(error){failure=failure||error;}
 }
 if(failure)throw failure;
}
module.exports={publicCases,withPublicAccess};
