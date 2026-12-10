const crypto=require('node:crypto');
const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'..');
function managed(name){const p=path.resolve(root,name);if(!p.startsWith(root+path.sep))throw new Error('Destino de relatório fora da suíte: '+name);return p;}
function clean(text=''){
 let s=String(text).replace(/\u001b\[[0-9;]*m/g,'');
 for(const key of ['PGPASSWORD','B2B_PASSWORD']){const v=process.env[key];if(v)s=s.split(v).join('[SIGILOSO]');}
 return s.replace(/((?:password|dsSenha2?|sessionId|authorization|access_token)\s*[=:]\s*)[^\s,;}]+/gi,'$1[SIGILOSO]');
}
function safeURL(value){try{const u=new URL(value);if(!/^https?:$/.test(u.protocol))return u.protocol+u.pathname;return u.origin+u.pathname.replace(/\/(user|login-auto|email-confirmation)\/[^/]+/gi,'/$1/[TOKEN]');}catch{return '[URL indisponível]';}}
function historyIdFor(id){return crypto.createHash('md5').update('novoupteste|wmw|'+id).digest('hex');}
function explain(message=''){
 const m=clean(message);
 if(/PRECONDICAO:/.test(m))return {type:'BLOQUEADO',category:'Pré-condição ou dados pendentes',action:'Resolver a pré-condição indicada antes de atribuir a falha ao B2B.'};
 if(/ECONN|ENOTFOUND|ERR_CONNECTION|net::|certificate|SSL|conexão|connection.*(refused|timeout)/i.test(m))return {type:'FALHOU',category:'Comunicação ou ambiente',action:'Conferir serviço, URL, rede e certificado; consultar o anexo diagnóstico.'};
 if(/column.*does not exist|relation.*does not exist|operator does not exist|SQLSTATE/i.test(m))return {type:'FALHOU',category:'Consulta ou estrutura do banco',action:'Revisar a consulta e sua compatibilidade com o schema; isso não prova defeito da aplicação.'};
 if(/toHaveCount|toBeVisible|element\(s\) not found|locator.*resolved/i.test(m))return {type:'FALHOU',category:'Elemento, seleção ou fluxo não encontrado',action:'Comparar captura de tela, último passo e erros de rede. Confirmar seletor, contexto e retorno da busca.'};
 if(/Timeout|timed out|exceeded/i.test(m))return {type:'FALHOU',category:'Tempo limite',action:'Verificar a etapa que não concluiu e suas dependências; não aumentar o timeout sem identificar a causa.'};
 return {type:'FALHOU',category:'Divergência ou erro a investigar',action:'Comparar esperado/obtido e evidências; diferenciar defeito do B2B, massa e erro da própria automação.'};
}
const categories=[
 {name:'Pré-condição ou dados pendentes',messageRegex:'.*PRECONDICAO:.*',matchedStatuses:['failed','broken']},
 {name:'Comunicação ou ambiente',messageRegex:'.*(ECONN|ENOTFOUND|net::|certificate|SSL|conexão).*',matchedStatuses:['failed','broken']},
 {name:'Consulta ou estrutura do banco',messageRegex:'.*(does not exist|SQLSTATE).*',matchedStatuses:['failed','broken']},
 {name:'Elemento, seleção ou fluxo não encontrado',messageRegex:'.*(toHaveCount|toBeVisible|element\\(s\\) not found).*',matchedStatuses:['failed','broken']},
 {name:'Tempo limite',messageRegex:'.*(Timeout|timed out|exceeded).*',matchedStatuses:['failed','broken']},
];
function copyIfExists(from,to){if(fs.existsSync(from)){fs.mkdirSync(path.dirname(to),{recursive:true});fs.cpSync(from,to,{recursive:true});}}
function prepareRun(){
 const id=new Date().toISOString().replace(/[:.]/g,'-')+'-'+process.pid;
 const prior=managed('report-history/runs/'+id+'/anterior');fs.mkdirSync(prior,{recursive:true});
 for(const name of ['resultados.json','falhas-atuais.md','playwright-report'])copyIfExists(managed(name),path.join(prior,name));
 const results=managed('allure-results');
 // Both source and destination were resolved and checked under this exact suite.
 if(fs.existsSync(results))fs.renameSync(results,path.join(prior,'allure-results'));
 fs.mkdirSync(results,{recursive:true});
 const history=managed('allure-report/history');
 copyIfExists(fs.existsSync(history)?history:managed('report-history/allure-history'),path.join(results,'history'));
 fs.writeFileSync(path.join(results,'executor.json'),JSON.stringify({name:'Execução local',buildName:new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'medium'}).format(new Date()),buildOrder:Date.now(),reportName:'WMW B2B - novoupteste'},null,2));
 return {id,start:Date.now(),dir:managed('report-history/runs/'+id)};
}
module.exports={root,managed,clean,safeURL,historyIdFor,explain,categories,prepareRun,copyIfExists};
