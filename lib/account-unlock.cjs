const {Client}=require('pg');
const db=require('./db.cjs');

// Escrita restrita a conta descartavel dos cenarios B2B-005/006.
async function setAccountBlocked(email,blocked,{clientFactory}={}){
 if(!['S','N'].includes(blocked))throw Error('Flag de bloqueio invalida.');
 if(db.need('PGHOST')!=='10.1.1.28'||db.need('PGDATABASE')!=='novoupteste'||db.need('PGSCHEMA')!=='wmw')throw Error('PRECONDICAO: desbloqueio permitido somente em novoupteste/wmw.');
 if(!email||email.toLowerCase()===db.need('B2B_EMAIL').toLowerCase())throw Error('PRECONDICAO: informar conta descartavel diferente de EXPERT.');
 const client=clientFactory?clientFactory():new Client({host:db.need('PGHOST'),port:Number(process.env.PGPORT||5432),database:'novoupteste',user:db.need('PGUSER'),password:db.need('PGPASSWORD'),connectionTimeoutMillis:10000,statement_timeout:10000,application_name:'playwright-b2b-account-state'});
 try{
  await client.connect();
  await client.query('BEGIN');
  const result=await client.query("UPDATE wmw.tbwmwusuario SET flbloqueado=$2 WHERE lower(dslogin)=lower($1) AND upper(cdusuario)<>'EXPERT' AND flativo='S' RETURNING cdusuario",[email,blocked]);
  if(result.rowCount!==1)throw Error('PRECONDICAO: desbloqueio exige exatamente uma conta descartavel ativa diferente de EXPERT.');
  await client.query('COMMIT');
 }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
 finally{await client.end();}
}
const unlockAccount=(email,options)=>setAccountBlocked(email,'N',options);
const lockAccount=(email,options)=>setAccountBlocked(email,'S',options);
module.exports={unlockAccount,lockAccount};
