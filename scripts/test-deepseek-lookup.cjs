const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),ts=require('typescript');
let calls=0;const providerInputs=[],modules={};
const example={term:'one-off',senses:[{pos:'adj.',meaning:'一次性的',explanation:'只发生一次。',contextual:true},{pos:'n.',meaning:'一次性事物',explanation:'只制作或发生一次的事情。',contextual:false}],contextMeaning:'本文指一次性冲击。'};
const articles={
  test:{id:'test',language:'en',chapters:[{passages:[{id:'p1',original:'As one-off shocks drop out, inflation falls.',translation:'一次性冲击逐渐消退。GDP 是缩写。'}]}]},
  zh:{id:'zh',language:'zh',chapters:[{passages:[{id:'p1',original:'GDP 衡量产出，original-only 仅在中文原文出现。',translation:'GDP measures total output. One-off shocks can distort growth.'},{id:'untranslated',original:'这段没有英文译写。'},{id:'terms',original:'观察利率、汇率与通胀。',translation:'Watch interest rates, exchange rates and inflation.'}]}]},
};
function load(file){
  if(modules[file])return modules[file];const module={exports:{}};
  const imports=name=>name==='cloudflare:workers'?{env:{DEEPSEEK_API_KEY:'isolated-test-key',DEEPSEEK_LOOKUP_MODEL:'deepseek-flash'}}:name==='@/lib/learning-store'?{getArticle:async id=>articles[id]}:name==='./deepseek'?load('lib/deepseek.ts'):name.startsWith('@/')?load(name.slice(2)+'.ts'):require(name);
  const fetch=async(url,options)=>{
    calls++;assert.equal(url,'https://api.deepseek.com/chat/completions');assert.equal(options.headers.Authorization,'Bearer isolated-test-key');
    const body=JSON.parse(options.body);assert.equal(body.model,'deepseek-flash');providerInputs.push(JSON.parse(body.messages[1].content));
    const {term,pairedEnglish}=providerInputs.at(-1);
    let result=example;
    if(pairedEnglish!==undefined)result=term==='利率、汇率与通胀'
      ?{translation:'interest rates, exchange rates and inflation',phrases:[{zh:'利率',en:'interest rates'},{zh:'汇率',en:'exchange rates'},{zh:'与通胀',en:'and inflation'}]}
      :{translation:'in context',phrases:[]};
    return Response.json({model:'deepseek-flash',choices:[{finish_reason:'stop',message:{content:JSON.stringify(result)}}]});
  };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module,exports:module.exports,require:imports,fetch,URL,Date,JSON,Map,Response,Request,AbortSignal});
  modules[file]=module.exports;return module.exports;
}
async function request(term,user=true,origin='https://study.test',extra={}){
  const route=load('app/api/lookup/route.ts');
  const r=await route.POST(new Request('https://study.test/api/lookup',{method:'POST',headers:{'Content-Type':'application/json',...(user?{'oai-authenticated-user-id':'isolated'}:{}),Origin:origin},body:JSON.stringify({articleId:'test',passageId:'p1',term,...extra})}));
  return{status:r.status,headers:r.headers,data:await r.json()};
}
(async()=>{
  assert.equal((await request('one-off',false)).status,401);
  assert.equal((await request('one-off',true,'https://other.test')).status,403);
  assert.equal((await request('fabricated word')).status,400);
  for(const lane of ['analysis','',null,0,false,[],{}])assert.equal((await request('one-off',true,'https://study.test',{lane})).status,400);
  // An acronym in Chinese does not make that lane eligible for the English dictionary.
  assert.equal((await request('GDP',true,'https://study.test',{articleId:'zh'})).status,400);
  assert.equal((await request('GDP',true,'https://study.test',{articleId:'zh',lane:'original'})).status,400);
  assert.equal((await request('GDP',true,'https://study.test',{lane:'translation'})).status,400);
  assert.equal((await request('original-only',true,'https://study.test',{articleId:'zh',lane:'translation'})).status,400);
  assert.equal((await request('fabricated word',true,'https://study.test',{articleId:'zh',lane:'translation',context:'fabricated word'})).status,400);
  assert.equal((await request('GDP',true,'https://study.test',{articleId:'zh',passageId:'untranslated',lane:'translation'})).status,400);
  assert.equal((await request('one-off',true,'https://study.test',{passageId:'missing'})).status,400);
  assert.equal((await request('one-off',true,'https://study.test',{articleId:'missing'})).status,400);
  assert.equal(calls,0);
  // Omitted lane preserves the existing English-source request, and uses server-owned context.
  const result=await request('one-off');assert.equal(result.status,200);assert.equal(result.headers.get('cache-control'),'no-store');assert.deepEqual(result.data,example);
  assert.deepEqual(providerInputs[0],{term:'one-off',context:articles.test.chapters[0].passages[0].original});
  assert.equal(calls,1);assert.equal((await request('one-off')).status,200);assert.equal(calls,1);
  const rewritten=await request('  one-off  ',true,'https://study.test',{articleId:'zh',lane:'translation',context:'client-injected context'});
  assert.equal(rewritten.status,200);assert.equal(rewritten.headers.get('cache-control'),'no-store');assert.equal(calls,2);
  assert.deepEqual(providerInputs[1],{term:'one-off',context:articles.zh.chapters[0].passages[0].translation});
  assert.equal((await request('one-off',true,'https://study.test',{articleId:'zh',lane:'translation'})).status,200);assert.equal(calls,2);
  const chinese=(term,extra)=>request(term,true,'https://study.test',{articleId:'zh',passageId:'terms',...extra});
  for(const start of [0,52,-1,'2'])assert.equal((await chinese('利率',{start})).status,400);
  const zh=await chinese('利率、汇率与通胀',{start:2,context:'fake',pairedEnglish:'fake'});
  assert.equal(zh.status,200);assert.equal(zh.data.phrases.length,3);assert(!zh.data.senses);
  assert.equal(providerInputs.at(-1).pairedEnglish,articles.zh.chapters[0].passages[2].translation);
  assert.equal((await chinese('没有英文译写',{passageId:'untranslated'})).status,200);
  assert.equal(providerInputs.at(-1).pairedEnglish,'');
  assert.equal((await request('一次性冲击',true,'https://study.test',{lane:'translation'})).status,200);
  assert.equal(providerInputs.at(-1).pairedEnglish,articles.test.chapters[0].passages[0].original);
  console.log(JSON.stringify({contextualChineseTranslation:'pass',multiplePhrases:'pass',authenticatedLookup:'pass',originCheck:'pass',englishSourceLegacyDefault:'pass',englishRewriteLookup:'pass',invalidLaneRejected:'pass',latinOnlyInChineseLaneRejected:'pass',crossLaneTermRejected:'pass',clientContextIgnored:'pass',serverOwnedContext:'pass',actualProviderRequestShape:'pass',temporaryDictionaryCache:'pass',personalRecordsWritten:0}));
})().catch(e=>{console.error(e);process.exitCode=1;});
