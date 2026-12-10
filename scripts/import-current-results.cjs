const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
require('dotenv').config({path:path.join(__dirname,'..','.env'),quiet:true});
const {managed,clean,historyIdFor,categories,prepareRun}=require('../lib/reporting.cjs');
const source=managed('resultados.json');
if(!fs.existsSync(source))throw new Error('resultados.json não encontrado; não há execução anterior para importar.');
const raw=fs.readFileSync(source,'utf8');const rows=JSON.parse(raw);
if(!Array.isArray(rows)||!rows.length)throw new Error('Nenhum resultado registrado para importar.');
const hash=crypto.createHash('sha256').update(raw).digest('hex');const marker=managed('report-history/imports/'+hash+'.json');
const currentDir=managed('allure-results');
const native=fs.existsSync(currentDir)&&fs.readdirSync(currentDir).filter(f=>f.endsWith('-result.json')).some(f=>!JSON.parse(fs.readFileSync(path.join(currentDir,f),'utf8')).labels?.some(l=>l.name==='tag'&&l.value==='importado'));
if(native){console.log('Já existem resultados Allure nativos com evidências; eles foram preservados.');process.exitCode=require('./allure.cjs').generate();}
else if(fs.existsSync(marker)){console.log('Este arquivo já foi importado. Nenhum resultado duplicado.');process.exitCode=require('./allure.cjs').generate();}
else{
 const catalog=require('../fixtures/cenarios.json').cases;const end=fs.statSync(source).mtimeMs;
 const total=rows.reduce((n,r)=>n+Math.max(0,Number(r.duracaoMs)||0),0);let cursor=end-total;
 prepareRun();const dir=managed('allure-results');
 fs.writeFileSync(path.join(dir,'categories.json'),JSON.stringify(categories,null,2));
 fs.writeFileSync(path.join(dir,'environment.properties'),'Banco=novoupteste\nSchema=wmw\nOrigem=Importação de resultados reais anteriores\n');
 for(const row of rows){
  const c=catalog.find(c=>c.id===row.id);const uuid=crypto.randomUUID();const error=clean(row.erro||'');
  const status=row.resultado==='APROVADO'?'passed':row.resultado==='BLOQUEADO'?'broken':/EXECUTADO/.test(row.resultado)?'skipped':'failed';
  const detail=uuid+'-attachment.txt';
  fs.writeFileSync(path.join(dir,detail),'Registro importado de resultados.json, sem executar o teste novamente.\nHorários aproximados pela data do arquivo e durações registradas.\nNão foram vinculadas imagens soltas de outras execuções.\n\n'+error);
  const stop=cursor+Math.max(0,Number(row.duracaoMs)||0);
  const result={uuid,name:row.id+' - '+(c?.title||row.title),fullName:row.id,historyId:historyIdFor(row.id),testCaseId:row.id,status,stage:'finished',start:Math.round(cursor),stop:Math.round(stop),statusDetails:error?{message:error,trace:error}:{},
   labels:[{name:'parentSuite',value:'WMW B2B - novoupteste'},{name:'suite',value:c?.module||'Registro anterior'},{name:'subSuite',value:row.id},{name:'tag',value:'importado'}],
   attachments:[{name:'Registro anterior e limites da importação',source:detail,type:'text/plain'}],steps:[],parameters:[{name:'Origem',value:'Importado de execução anterior; evidências novas só nas próximas execuções',excluded:true}],
  };
  fs.writeFileSync(path.join(dir,uuid+'-result.json'),JSON.stringify(result,null,2));cursor=stop;
 }
 fs.mkdirSync(path.dirname(marker),{recursive:true});fs.writeFileSync(marker,JSON.stringify({hash,count:rows.length,sourceDate:new Date(end).toISOString()},null,2));
 console.log('Importados '+rows.length+' resultados reais existentes. Nenhum teste executado.');
 process.exitCode=require('./allure.cjs').generate();
}
