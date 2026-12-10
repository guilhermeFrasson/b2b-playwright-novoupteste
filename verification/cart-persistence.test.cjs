const {test}=require('node:test');
const assert=require('node:assert/strict');
const db=require('../lib/db.cjs');
const {Portal}=require('../lib/portal.cjs');

test('cart assertions respect PRM88 without silently disabling checks',async t=>{
 const original={config:db.config,cart:db.cart};
 t.after(()=>Object.assign(db,original));
 const portal=new Portal({});
 const session=[{cdproduto:'HOMP001',qtitem:5}];
 let persistedReads=0;
 portal.sessionCartRows=async()=>session;
 db.cart=async()=>{persistedReads++;return [{cdproduto:'HOMP001',qtitem:'5'}];};

 db.config=async()=>({usa:'N'});
 assert.deepEqual(await portal.cartRows(),session);
 await portal.expectCartQuantity('HOMP001',5);
 assert.equal(persistedReads,0,'PRM88=N must not wait for SQL persistence');

 db.config=async()=>({usa:'S'});
 assert.equal((await portal.cartRows())[0].qtitem,'5');
 await portal.expectCartQuantity('HOMP001',5);
 assert.equal(persistedReads,2,'PRM88=S must retain SQL assertions');

 db.config=async()=>({});
 await assert.rejects(()=>portal.cartRows(),/PRECONDICAO: PRM88/);
 db.config=async()=>{throw new Error('database unavailable');};
 await assert.rejects(()=>portal.cartRows(),/database unavailable/);
});
