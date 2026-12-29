const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync('drizzle/0001_study_tools.sql','utf8'));
let questionExpected='为什么加息会影响需求？',lastInput;
let calls=0,providerMode='success',onProvider,collision;
const DB={prepare(sql){let args=[];return{bind(...values){args=values;return this;},all(){return{results:sqlite.prepare(sql).all(...args)};},first(){return sqlite.prepare(sql).get(...args)||null;},run(){if(collision&&sql.startsWith('UPDATE study_items SET payload')){const action=collision;collision=null;action();}const result=sqlite.prepare(sql).run(...args);return{meta:{changes:Number(result.changes)}};}};}};
const article={id:'isolated-article',title:'隔离测试文章',source:'Test source',sourceDate:'2026-12-09',sourceUrl:'https://source.test',chapters:[{id:'c1',title:'利率与需求',goal:'解释传导',theory:{name:'货币政策',explanation:'利率影响融资成本。'},passages:[{id:'p1',original:'A higher policy rate can cool demand.',translation:'政策利率上升可以给需求降温。',brief:[{title:'利率传导',text:'融资成本影响支出。'}],glossary:[]}]}]};
const store={database:()=>DB,getArticle:async id=>id===article.id?article:undefined};
const modules={};function load(file){if(modules[file])return modules[file];const module={exports:{}};const imports=name=>name==='cloudflare:workers'?{env:{DB,DEEPSEEK_API_KEY:'isolated-test-key',DEEPSEEK_MODEL:'deepseek-v4-pro'}}:name==='@/lib/learning-store'||name==='./learning-store'?store:name==='@/lib/grading'?{}:name.startsWith('@/')?load(name.slice(2)+'.ts'):name.startsWith('./')?load('lib/'+name.slice(2)+'.ts'):require(name);
 const fetch=async(url,options)=>{calls++;assert.equal(url,'https://api.deepseek.com/chat/completions');assert.equal(options.headers.Authorization,'Bearer isolated-test-key');const body=JSON.parse(options.body);assert.equal(body.model,'deepseek-v4-pro');assert.equal(body.max_tokens,1200);assert.equal(body.response_format.type,'json_object');const input=JSON.parse(body.messages[1].content);lastInput=input;assert.equal(input.question,questionExpected);assert.equal(input.passages[0].original,article.chapters[0].passages[0].original);assert(!JSON.stringify(input).includes('自己的答案'));if(onProvider){const action=onProvider;onProvider=null;await action();}if(providerMode==='failure')return Response.json({error:'isolated failure'},{status:503});return Response.json({model:'deepseek-v4-pro',choices:[{finish_reason:'stop',message:{content:JSON.stringify({answer:'利率传导：**融资成本提高**，部分借款和支出会推迟。\n这条链路来自所给原文。'})}}]});};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module,exports:module.exports,require:imports,fetch,URL,Date,JSON,Map,Response,Request,AbortSignal,crypto,Object});modules[file]=module.exports;return module.exports;}
const route=load('app/api/question/route.ts'),learning=load('app/api/learning/route.ts');
async function request(key,user='isolated-owner',retry=false,origin='https://study.test',followUp){const result=await route.POST(new Request('https://study.test/api/question',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...(user?{'oai-authenticated-user-id':user}:{})},body:JSON.stringify({key,retry,followUp})}));return{status:result.status,headers:result.headers,data:await result.json()};}
async function save(key,payload,user='isolated-owner'){const result=await learning.POST(new Request('https://study.test/api/learning',{method:'POST',headers:{'Content-Type':'application/json','oai-authenticated-user-id':user},body:JSON.stringify({op:'item',kind:'question',key,articleId:article.id,payload})}));return{status:result.status,data:await result.json()};}
function read(key,user='isolated-owner'){const row=sqlite.prepare('SELECT payload FROM study_items WHERE user_id=? AND key=?').get(user,key);return row?JSON.parse(row.payload):null;}
const initial={text:'为什么加息会影响需求？',blockId:'p1',chapterId:'c1',answer:'自己的答案：还在想',status:'待解决',custom:'原有字段'};
(async()=>{
 assert.equal((await request('q1','')).status,401);assert.equal((await request('q1','isolated-owner',false,'https://other.test')).status,403);
 assert.equal((await save('invalid-shape',{...initial,text:{unexpected:'object'}})).status,400);assert.equal(read('invalid-shape'),null);
 assert.equal((await save('q1',{...initial,aiAnswer:'伪造AI答案',aiStatus:'answered'})).status,200);assert.equal(read('q1').aiAnswer,undefined);
 assert.equal((await request('q1','isolated-other')).status,404);assert.equal(calls,0);
 await save('q1',{...initial,answer:'另一个用户的私人思路'},'isolated-other');
 onProvider=async()=>{const saved=await save('q1',{...initial,answer:'自己的答案：融资变贵',status:'已有思路',custom:'并发更新'});assert.equal(saved.status,200);};
 const result=await request('q1');assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.headers.get('cache-control'),'no-store');let stored=read('q1');assert(stored.aiAnswer.includes('**融资成本提高**'));assert.equal(stored.aiStatus,'answered');assert.equal(stored.answer,'自己的答案：融资变贵');assert.equal(stored.status,'已有思路');assert.equal(stored.custom,'并发更新');assert.equal(stored.aiModel,'deepseek-v4-pro');assert(stored.aiAnsweredAt);assert.equal(read('q1','isolated-other').aiAnswer,undefined);assert.equal(calls,1);
 // A refresh reads the durable item, and an ordinary later progress save cannot erase its answer.
 assert.equal((await request('q1')).data.item.payload.aiAnswer,stored.aiAnswer);assert.equal(calls,1);
 await save('q1',{...initial,answer:'自己的答案：进一步理解',aiAnswer:'旧客户端不可信数据'});assert.equal(read('q1').aiAnswer,stored.aiAnswer);assert.equal(read('q1').answer,'自己的答案：进一步理解');
 providerMode='failure';const failed=await request('q1','isolated-owner',true);assert.equal(failed.status,502);assert.equal(read('q1').aiStatus,'error');assert.equal(read('q1').answer,'自己的答案：进一步理解');assert.equal(read('q1').aiAnswer,stored.aiAnswer);
 providerMode='success';assert.equal((await request('q1','isolated-owner',true)).status,200);assert.equal(read('q1').aiStatus,'answered');
 // The update must retry if an edit lands between its read and SQL compare-and-swap.
 collision=()=>{const next={...read('q1'),answer:'自己的答案：CAS保留'};sqlite.prepare('UPDATE study_items SET payload=? WHERE user_id=? AND key=?').run(JSON.stringify(next),'isolated-owner','q1');};assert.equal((await request('q1','isolated-owner',true)).status,200);assert.equal(read('q1').answer,'自己的答案：CAS保留');
 await save('invalid',initial);sqlite.prepare('UPDATE study_items SET payload=? WHERE user_id=? AND key=?').run(JSON.stringify({...initial,blockId:'missing'}),'isolated-owner','invalid');const before=calls;assert.equal((await request('invalid')).status,400);assert.equal(calls,before);
 await save('deleted',initial);onProvider=()=>sqlite.prepare('DELETE FROM study_items WHERE user_id=? AND key=?').run('isolated-owner','deleted');assert.equal((await request('deleted')).status,404);assert.equal(read('deleted'),null);
 await save('changed',initial);onProvider=()=>save('changed',{...initial,text:'后来修改了问题'});assert.equal((await request('changed')).status,409);assert.equal(read('changed').aiAnswer,undefined);
 const follow=(id,text)=>request('q1','isolated-owner',false,undefined,{id,text});
 assert.equal((await follow('bad',' ')).status,400);
 const original=read('q1').aiAnswer;
 questionExpected='可以再举个例子吗？';
 const first=await follow('a',questionExpected);
 assert.equal(first.status,200,JSON.stringify(first.data));
 assert.equal(lastInput.history.length,1);
 assert.equal(lastInput.history[0].answer,original);
 assert.equal(read('q1').aiTurns[0].question,questionExpected);
 const count=calls;
 assert.equal((await follow('a',questionExpected)).status,200);
 assert.equal(calls,count);
 assert.equal((await follow('a','同一编号的其他问题')).status,409);
 questionExpected='刚才那个例子的第二步呢？';
 providerMode='failure';
 assert.equal((await follow('b',questionExpected)).status,502);
 assert.equal(read('q1').aiTurns.length,1);
 assert.equal(read('q1').aiPendingFollowUp.text,questionExpected);
 providerMode='success';
 onProvider=async()=>{
  assert.equal((await follow('c','并发问题')).status,409);
  assert.equal((await save('q1',{...initial,answer:'自己的答案：追问时更新',aiTurns:[]})).status,200);
 };
 assert.equal((await follow('b',questionExpected)).status,200);
 assert.equal(lastInput.history.length,2);
 assert.equal(lastInput.history[1].question,'可以再举个例子吗？');
 assert.equal(read('q1').aiPendingFollowUp,undefined);
 assert.equal(read('q1').aiTurns.length,2);
 assert.equal(read('q1').aiAnswer,original);
 assert.equal(read('q1').answer,'自己的答案：追问时更新');
 for(let j=0;j<14;j++){
  questionExpected=String(j).repeat(1150).slice(0,1150);
  assert.equal((await follow('long-'+j,questionExpected)).status,200);
 }
 assert.equal(lastInput.history.length,9);
 assert.equal((await save('q1',{text:initial.text,answer:'自己的答案：长对话后保存'})).status,200);
 assert.equal(read('q1').aiTurns.length,16);
 article.chapters[0].reflection={points:['一','二','三'],chains:['甲','乙'],application:'丙'};
 questionExpected=initial.text;
 for(const reflectionPart of ['points','chains','application']){
  const {blockId,...other}=initial;
  assert.equal((await save(reflectionPart,{...other,reflectionPart})).status,200);
  assert.equal((await request(reflectionPart)).status,200);
  assert.deepEqual(lastInput.reflection,{part:reflectionPart,content:article.chapters[0].reflection[reflectionPart]});
  assert.equal(lastInput.history,undefined);
 }
 console.log('PASS follow-up context, retries, idempotence, concurrent saves, long conversations and all three recap scopes');
 console.log(JSON.stringify({anonymousRejected:'pass',originCheck:'pass',userIsolation:'pass',serverSourceContext:'pass',providerModelAndLimit:'pass',persistedAnswer:'pass',ownAnswerAndStatusPreserved:'pass',staleClientProtection:'pass',compareAndSwap:'pass',failureAndRetry:'pass',deletedQuestionNotRecreated:'pass',changedQuestionNotAnswered:'pass',personalRecordsWrittenToLive:0}));
})().catch(error=>{console.error(error);process.exitCode=1;});
