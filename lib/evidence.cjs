const {clean,safeURL,explain}=require('./reporting.cjs');
function observe(page){
 const log={pageErrors:[],consoleErrors:[],httpErrors:[],requestFailures:[]};
 const push=(key,row)=>{log[key].push(row);if(log[key].length>80)log[key].shift();};
 page.on('pageerror',e=>push('pageErrors',clean(e.message).slice(0,2000)));
 page.on('console',m=>{if(m.type()==='error')push('consoleErrors',clean(m.text()).slice(0,2000));});
 page.on('response',r=>{if(r.status()>=400)push('httpErrors',{method:r.request().method(),status:r.status(),url:safeURL(r.url())});});
 page.on('requestfailed',r=>push('requestFailures',{method:r.method(),url:safeURL(r.url()),error:clean(r.failure()?.errorText)}));
 return log;
}
async function attachFailure(page,info,error,log){
 const classification=explain(error.message);
 const diagnostic={scenario:info.title.match(/B2B-\d+/)?.[0],url:safeURL(page.url()),classification,error:clean(error.message),...log};
 await info.attach('diagnostico-da-falha',{body:JSON.stringify(diagnostic,null,2),contentType:'application/json'});
 await info.attach('como-investigar',{body:classification.category+'\n\n'+classification.action+'\n\n'+clean(error.message),contentType:'text/plain'});
 if(!page.isClosed()){try{await info.attach('tela-no-erro',{body:await page.screenshot({fullPage:true}),contentType:'image/png'});}catch(e){info.annotations.push({type:'evidencia-indisponivel',description:clean(e.message)});}}
 info.annotations.push({type:'classificacao',description:classification.category});
 // Protect text diagnostics without changing the test's failure status.
 if(error.message)error.message=clean(error.message);if(error.stack)error.stack=clean(error.stack);
}
module.exports={observe,attachFailure};
