const {test}=require('node:test'),assert=require('node:assert/strict');
const {withPublicAccess}=require('../lib/public-access.cjs');
function fake(original){
 const state={value:original,updates:0,ended:false};
 const client={connect:async()=>{},end:async()=>{state.ended=true;},query:async(sql,values)=>{
  if(sql.includes('pg_try_advisory_lock'))return {rows:[{acquired:true}]};
  if(sql.startsWith('SELECT vlconfiguracao'))return {rows:[{vlconfiguracao:state.value}]};
  assert.ok(sql.startsWith('UPDATE wmw.tbwmwvalorconfiguracao'));
  if(state.value!==values[1])return {rowCount:0};
  state.value=values[0];state.updates++;return {rowCount:1};
 }};
 return {state,clientFactory:()=>client};
}
test('temporary PRM118 preserves all settings and restores after success or failure',async()=>{
 Object.assign(process.env,{PGHOST:'10.1.1.28',PGDATABASE:'novoupteste',PGSCHEMA:'wmw'});
 const original='{"usa":"N", "usuario":"HOMPUB", "mostraPrecoProduto":"N"}';
 for(const fail of [false,true]){
  const f=fake(original);
  const run=()=>withPublicAccess(async()=>{
   assert.deepEqual(JSON.parse(f.state.value),{usa:'S',usuario:'HOMPUB',mostraPrecoProduto:'N'});
   if(fail)throw Error('simulated test failure');
  },f);
  if(fail)await assert.rejects(run,/simulated test failure/);else await run();
  assert.equal(f.state.value,original);assert.equal(f.state.updates,2);assert.equal(f.state.ended,true);
 }
});
test('temporary PRM118 keeps an initially enabled parameter enabled',async()=>{
 const f=fake('{"usa":"S","cliente":"HOMCLIPUB"}');
 await withPublicAccess(async()=>{},f);assert.equal(f.state.updates,0);assert.equal(f.state.ended,true);
});
test('restoration reports external edits without overwriting them',async()=>{
 const f=fake('{"usa":"N"}');
 await assert.rejects(()=>withPublicAccess(async()=>{f.state.value='{"usa":"S","cliente":"external"}';},f),/alterado externamente/);
 assert.equal(JSON.parse(f.state.value).cliente,'external');assert.equal(f.state.ended,true);
});
test('a competing public run cannot change the parameter',async()=>{
 const f=fake('{"usa":"N"}'),client=f.clientFactory(),query=client.query;
 client.query=async(sql,values)=>sql.includes('pg_try_advisory_lock')?{rows:[{acquired:false}]}:query(sql,values);
 await assert.rejects(()=>withPublicAccess(async()=>assert.fail('must not run'),f),/outra execucao/);
 assert.equal(f.state.updates,0);assert.equal(f.state.ended,true);
});
