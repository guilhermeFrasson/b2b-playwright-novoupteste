const fs=require('node:fs');const path=require('node:path');
const {root,clean,explain,prepareRun,managed,copyIfExists}=require('../lib/reporting.cjs');
class Reporter{
 constructor(){this.rows=[];}
 onBegin(){this.rows=[];this.setupError=undefined;this.run=prepareRun();}
 onTestEnd(test,result){
  const message=clean((result.errors||[]).map(e=>e.message||'').join('\n'));const diagnosis=explain(message);
  const outcome=message.includes('PRECONDICAO:')?'BLOQUEADO':result.status==='passed'?'APROVADO':result.status==='skipped'?'NAO EXECUTADO':'FALHOU';
  this.rows.push({id:test.title.match(/B2B-\d+/)?.[0],title:test.title,resultado:outcome,categoria:message?diagnosis.category:null,proximaAcao:message?diagnosis.action:null,duracaoMs:result.duration,erro:message,annotations:test.annotations,
   attachments:(result.attachments||[]).map(a=>({name:a.name,contentType:a.contentType,path:a.path?path.relative(root,a.path):null})),
  });
 }
 onError(error){if(!this.run)this.run=prepareRun();this.setupError=clean(error.message||String(error));}
 onEnd(result){
  if(!this.run)this.run=prepareRun();
  fs.mkdirSync(this.run.dir,{recursive:true});
  fs.writeFileSync(managed('resultados.json'),JSON.stringify(this.rows,null,2));
  fs.writeFileSync(path.join(this.run.dir,'execucao.json'),JSON.stringify({id:this.run.id,start:this.run.start,stop:Date.now(),status:result.status,setupError:this.setupError,results:this.rows},null,2));
  const lines=['# Falhas e bloqueios da última execução','',`Execução: ${this.run.id}`,''];
  if(this.setupError)lines.push('## Configuração / início da execução','',this.setupError,'');
  const failures=this.rows.filter(r=>['FALHOU','BLOQUEADO'].includes(r.resultado));
  if(!failures.length&&!this.setupError)lines.push('Nenhuma falha ou pré-condição bloqueada registrada nesta execução.');
  for(const r of failures)lines.push(`## ${r.id} - ${r.resultado}`,'',`**Classificação:** ${r.categoria}`,'',r.proximaAcao,'','```text',r.erro,'```','');
  fs.writeFileSync(managed('falhas-atuais.md'),lines.join('\n'));
  copyIfExists(managed('resultados.json'),path.join(this.run.dir,'resultados.json'));
  copyIfExists(managed('falhas-atuais.md'),path.join(this.run.dir,'falhas-atuais.md'));
 }
}
module.exports=Reporter;
