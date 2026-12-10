const fs=require('node:fs');const path=require('node:path');
const {expect}=require('@playwright/test');const db=require('./db.cjs');
// Parameterized UI runner for cases whose data/oracle must be supplied separately.
// No eval, arbitrary JS, shell, SQL mutation or automatic acceptance of observed results.
const operations=new Set(['goto','login','open','search','quantity','local','type','unit','add','cart','delivery','payment','click','fill','check','upload','expect','vm','db','finish','reload','keydown','viewport']);
function caseData(id){
 const file=path.resolve(process.env.B2B_CASE_DATA||'fixtures/cases.local.json');
 const data=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
 if(!data[id])throw new Error('PRECONDICAO: preencher fixture/oráculo específico de '+id+' em '+file+'. Consulte fixtures/requisitos.json.');
 return data[id];
}
function locator(p,step){if(!step.selector)throw new Error('PRECONDICAO: selector obrigatório na fixture.');return p.page.locator(step.selector);}
async function check(actual,assertion){
 if(!assertion||!Object.hasOwn(assertion,'value'))throw new Error('PRECONDICAO: oráculo independente precisa de value.');
 switch(assertion.kind||'equal'){
 case'equal':expect(actual).toEqual(assertion.value);break;
 case'match':expect(String(actual)).toMatch(new RegExp(assertion.value,assertion.flags||'i'));break;
 case'close':expect(Number(actual)).toBeCloseTo(Number(assertion.value),assertion.digits??2);break;
 case'length':expect(actual).toHaveLength(assertion.value);break;
 case'contains':expect(actual).toContain(assertion.value);break;
 default:throw new Error('Asserção desconhecida: '+assertion.kind);
 }
}
async function execute(p,steps){
 if(!Array.isArray(steps)||steps.length===0)throw new Error('PRECONDICAO: fixture deve conter steps executáveis.');
 let assertions=0;
 for(const s of steps){
  if(!operations.has(s.op))throw new Error('Operação não permitida: '+s.op);
  switch(s.op){
  case'goto':if(/^https?:/.test(s.path)&&!s.path.startsWith('https://10.1.1.28:444/'))throw new Error('Destino fora do ambiente');await p.goto(s.path);break;
  case'login':await p.login(s.customer||'HOMCLI1');break;
  case'open':await p.open(s.code);break;
  case'search':await p.search(s.term);break;
  case'quantity':await p.quantityTo(s.value);break;
  case'local':await p.chooseLocal(s.value);break;
  case'type':await p.chooseType(s.value);break;
  case'unit':await p.unit(s.value);break;
  case'add':await p.add(s.code,s.quantity,s.options||{});break;
  case'cart':await p.cart();break;
  case'delivery':await p.delivery(s.code);break;
  case'payment':await p.payment(s.code);break;
  case'click':await locator(p,s).click(s.options||{});break;
  case'fill':await locator(p,s).fill(String(s.value));await locator(p,s).press('Tab');break;
  case'check':await locator(p,s).setChecked(s.value);break;
  case'upload':if(!fs.existsSync(s.file))throw new Error('PRECONDICAO: arquivo de importação ausente '+s.file);await locator(p,s).setInputFiles(s.file);break;
  case'reload':await p.page.reload();await p.ready();break;
  case'keydown':await p.page.keyboard.press(s.value);break;
  case'viewport':await p.page.setViewportSize(s.value);break;
  case'finish':await p.finish(!!s.double);break;
  case'vm':await expect.poll(async()=>await p.vm(s.selector,s.paths)).toEqual(s.value);assertions++;break;
  case'db':await check(await db.query(s.sql,s.values||[]),s.assert);assertions++;break;
  case'expect':{
   const l=locator(p,s);assertions++;
   switch(s.kind){
   case'visible':await expect(l).toBeVisible();break;
   case'hidden':await expect(l).toBeHidden();break;
   case'count':await expect(l).toHaveCount(s.value);break;
   case'text':await expect(l).toContainText(s.regex?new RegExp(s.value,s.flags||'i'):s.value);break;
   case'value':await expect(l).toHaveValue(String(s.value));break;
   case'enabled':await expect(l).toBeEnabled();break;
   case'disabled':await expect(l).toBeDisabled();break;
   case'checked':await expect(l).toBeChecked();break;
   case'attribute':await expect(l).toHaveAttribute(s.name,s.regex?new RegExp(s.value):s.value);break;
   default:throw new Error('Expect inválido '+s.kind);
   }break;
  }
  }
 }
 if(!assertions)throw new Error('Fixture sem asserção; execução não pode ser considerada aprovada.');
}
async function conditional(p,c){const d=caseData(c.id);if(d.oracleReviewed!==true)throw new Error('PRECONDICAO: confirmar oracleReviewed=true para '+c.id+' após revisar o resultado esperado independente.');await execute(p,d.steps);}
module.exports={caseData,conditional,execute,check};
