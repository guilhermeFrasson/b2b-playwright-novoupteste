const {spawnSync}=require('node:child_process');const fs=require('node:fs');const path=require('node:path');
const {root,managed}=require('../lib/reporting.cjs');
const start=Date.now();
const result=spawnSync(process.execPath,[path.join(path.dirname(require.resolve('playwright/package.json')),'cli.js'), 'test',...process.argv.slice(2)],{cwd:root,stdio:'inherit',windowsHide:true});
if(result.error)console.error(result.error.message);
const dir=managed('allure-results');const current=fs.existsSync(dir)&&fs.readdirSync(dir).some(f=>f.endsWith('-result.json')&&fs.statSync(path.join(dir,f)).mtimeMs>=start);
let reportCode=0;
if(current){reportCode=require('./allure.cjs').generate();console.log('\nPlaywright HTML: npm run report\nAllure: npm run allure:abrir');}
else console.log('Sem novos resultados de testes para gerar Allure. Verifique o erro de configuração/início acima.');
process.exitCode=result.status||reportCode||(result.error?1:0);
