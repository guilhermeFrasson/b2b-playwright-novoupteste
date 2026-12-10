const {Client}=require('pg');
function need(k){if(!process.env[k])throw new Error('PRECONDICAO: configurar '+k+' no .env');return process.env[k];}
function guard(){
 if(need('PGDATABASE')!=='novoupteste'||need('PGSCHEMA')!=='wmw')throw new Error('PRECONDICAO: esta suíte exige novoupteste/wmw.');
 if(need('PGHOST')!=='10.1.1.28')throw new Error('PRECONDICAO: host diferente da massa preparada.');
}
async function query(sql,values=[]){
 guard();
 if(!/^\s*SELECT\b/i.test(sql)||sql.includes(';'))throw new Error('Acesso SQL de teste permite um SELECT por chamada.');
 const client=new Client({host:need('PGHOST'),port:Number(process.env.PGPORT||5432),database:'novoupteste',user:need('PGUSER'),password:need('PGPASSWORD'),options:'-c default_transaction_read_only=on',statement_timeout:15000,connectionTimeoutMillis:10000,application_name:'novoupteste-playwright-readonly'});
 try{await client.connect();return(await client.query(sql.replaceAll('$S','wmw'),values)).rows;}finally{await client.end();}
}
async function config(id){const r=await query("SELECT vlconfiguracao FROM $S.tbwmwvalorconfiguracao WHERE cdsistema=50 AND cdconfiguracao=$1 AND nmentidade='TBWMWSISTEMA' AND vlchave='[50]' AND flativo='S'",[id]);if(r.length!==1)throw new Error('PRECONDICAO: parâmetro ausente/ambíguo '+id);try{return JSON.parse(r[0].vlconfiguracao);}catch{return r[0].vlconfiguracao;}}
async function client(code){const r=await query('SELECT row_to_json(c) AS cliente,row_to_json(e) AS empresa FROM $S.tbupcliente c JOIN $S.tbupclienteempresa e USING(cdcliente) WHERE c.cdcliente=$1 AND e.cdempresa=$2',[code,'1']);if(r.length!==1)throw new Error('PRECONDICAO: cliente inexistente '+code);return r[0];}
const cart=(customer)=>query("SELECT * FROM $S.tbupcarrinho WHERE cdusuario='EXPERT' AND cdempresa='1' AND cdcliente=$1 AND flativo='S' AND qtitem>0 ORDER BY cdproduto,cdunidade,cdlocalestoque,cdtipopedido",[customer]);
const orders=(customer)=>query("SELECT * FROM $S.tbuppedido WHERE cdempresa='1' AND cdcliente=$1 AND cdusuario='EXPERT' AND flativo='S' ORDER BY nupedido",[customer]);
const product=(code,table='HOMTP1')=>query("SELECT row_to_json(p) AS produto,row_to_json(i) AS preco FROM $S.tbupproduto p JOIN $S.tbupitemtabelapreco i USING(cdempresa,cdproduto) WHERE p.cdempresa='1' AND p.cdproduto=$1 AND i.cdtabelapreco=$2 AND i.flativo='S'",[code,table]);
const stock=(code,local)=>query("SELECT * FROM $S.tbupestoque WHERE cdempresa='1' AND cdproduto=$1 AND cdlocalestoque=$2 AND flativo='S'",[code,local]);
module.exports={query,config,client,cart,orders,product,stock,need};
