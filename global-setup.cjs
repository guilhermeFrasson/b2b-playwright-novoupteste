const fs=require('node:fs');
const path=require('node:path');
module.exports=async()=>{
 const required=['B2B_EMAIL','B2B_PASSWORD','PGHOST','PGDATABASE','PGUSER','PGSCHEMA','PGPASSWORD'];
 const missing=required.filter(k=>!process.env[k]?.trim());
 if(missing.length)throw new Error('PRECONDICAO: preencher '+missing.join(', ')+' em '+path.join(__dirname,'.env')+'. O navegador não foi iniciado. Senhas com # devem ficar entre aspas.');
 if(process.env.PGDATABASE!=='novoupteste'||process.env.PGSCHEMA!=='wmw'||process.env.PGHOST!=='10.1.1.28')throw new Error('PRECONDICAO: a suíte exige novoupteste/wmw em10.1.1.28.');
 const file=path.join(__dirname,'.env');
 if(fs.existsSync(file)){
  for(const line of fs.readFileSync(file,'utf8').split(/\r?\n/)){
   const m=line.match(/^\s*(PGPASSWORD|B2B_PASSWORD)\s*=\s*(.*)$/);
   if(m&&m[2].includes('#')&&!/^["']/.test(m[2]))throw new Error('PRECONDICAO: colocar '+m[1]+' entre aspas no .env para preservar o caractere #.');
  }
 }
};
