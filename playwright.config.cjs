require('dotenv').config({path:require('node:path').join(__dirname,'.env'),quiet:true});
const {defineConfig}=require('@playwright/test');
const {categories}=require('./lib/reporting.cjs');
module.exports=defineConfig({
 globalSetup:require.resolve('./global-setup.cjs'),
 testDir:'./tests',testMatch:'**/*.spec.cjs',fullyParallel:false,workers:1,retries:0,
 timeout:180000,expect:{timeout:15000},
 reporter:[['list'],['./reporters/portugues.cjs'],['html',{open:'never'}],
 ['allure-playwright',{resultsDir:'allure-results',detail:false,suiteTitle:false,categories,environmentInfo:{Ambiente:'B2B homologação',Banco:'novoupteste',Schema:'wmw',PRM118:'N',Node:process.version}}]],
 use:{baseURL:process.env.B2B_BASE_URL||'https://10.1.1.28:444/up-client/',
 channel:process.env.B2B_BROWSER||'chrome',ignoreHTTPSErrors:process.env.B2B_IGNORE_TLS==='1',
 screenshot:'only-on-failure',trace:process.env.B2B_TRACE==='1'?'retain-on-failure':'off',video:'retain-on-failure'},
});
