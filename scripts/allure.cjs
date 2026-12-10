const fs=require('node:fs');const path=require('node:path');const {spawnSync}=require('node:child_process');
const {root,managed,copyIfExists}=require('../lib/reporting.cjs');
const crypto=require('node:crypto');
function cli(args){const result=spawnSync(process.execPath,[require.resolve('allure-commandline/bin/allure'),...args],{cwd:root,stdio:'inherit',windowsHide:true});if(result.error)throw result.error;return result.status??1;}
function generate(){
 const input=managed('allure-results'),output=managed('allure-report');
 if(!fs.existsSync(input)||!fs.readdirSync(input).some(n=>n.endsWith('-result.json'))){console.error('Nenhum resultado Allure. Execute testes ou importe os registros existentes com npm run allure:importar-atual.');return 1;}
 const files=fs.readdirSync(input).filter(f=>f.endsWith('-result.json')).sort();
 const signature=crypto.createHash('sha256').update(files.map(f=>f+fs.readFileSync(path.join(input,f),'utf8')).join('')).digest('hex');
 const state=managed('report-history/generated-state.json');
 if(fs.existsSync(state)&&fs.existsSync(path.join(output,'index.html'))&&JSON.parse(fs.readFileSync(state,'utf8')).signature===signature){console.log('Relatório já atualizado; histórico não duplicado.');return 0;}
 copyIfExists(managed('report-history/allure-history'),path.join(input,'history')); 
 // Both paths resolve under this suite; preserve the old report before --clean.
 const archive=managed('report-history/generated/'+new Date().toISOString().replace(/[:.]/g,'-'));
 copyIfExists(output,archive);
 const code=cli(['generate',input,'--clean','-o',output]);
 if(code===0){copyIfExists(path.join(output,'history'),managed('report-history/allure-history'));fs.mkdirSync(path.dirname(state),{recursive:true});fs.writeFileSync(state,JSON.stringify({signature,generatedAt:new Date().toISOString()},null,2));}
 return code;
}
if(require.main===module){const action=process.argv[2]||'generate';process.exitCode=action==='open'?cli(['open',managed('allure-report'),'--host','127.0.0.1','--port','9173']):generate();}
module.exports={generate};
