const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),ts=require('typescript');const{DatabaseSync}=require('node:sqlite');const sqlite=new DatabaseSync(':memory:');for(const p of ['0000_naive_redwing.sql','0001_study_tools.sql','0002_editorial_work.sql'])sqlite.exec(fs.readFileSync('drizzle/'+p,'utf8'));let calls=0,responder=()=>{throw Error("No provider access in isolated tests");};const DB={prepare(sql){let args=[];return{bind(...v){args=v;return this;},all(){return{results:sqlite.prepare(sql).all(...args)};},first(){return sqlite.prepare(sql).get(...args)||null;},run(){return sqlite.prepare(sql).run(...args);}};},batch(statements){sqlite.exec('BEGIN');try{const r=statements.map(s=>s.run());sqlite.exec('COMMIT');return r;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
const modules={};function load(file){if(modules[file])return modules[file];const module={exports:{}};const imports=name=>name==='cloudflare:workers'?{env:{DB}}:name==='./seed-data'?{seedArticles:JSON.parse(fs.readFileSync('lib/seed-data.json','utf8'))}:name==='./deepseek'?{deepseekJson:async(system,input)=>{calls++;return {model:'deepseek-v4-pro',value:responder(system,input)};}}:name.startsWith('@/')?load(name.slice(2)+'.ts'):name.startsWith('./')?load('lib/'+name.slice(2)+'.ts'):require(name);vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,{module,exports:module.exports,require:imports,URL,Intl,Date,Set,Number,JSON,Response,Request,crypto,TextEncoder});modules[file]=module.exports;return module.exports;}

(async()=>{
 const route=load('app/api/learning/route.ts');
 const {readerStatus}=load('lib/reader-status.ts');
 const {parseRating,averageRating}=load('lib/article-rating.ts');
 const store=load('lib/learning-store.ts');
 const {withOriginalTitle}=load('lib/article-normalization.ts');
 const a=(await store.allArticles())[0],id=a.id;
 const req=(user,body)=>new Request('https://unit.test/api/learning',{method:'POST',headers:user?{'oai-authenticated-user-id':user}:{},body:JSON.stringify(body)});
 const rate=(payload,user='u',key='article-rating:'+id)=>route.POST(req(user,{kind:'article-rating',op:'item',key,articleId:id,payload}));
 const status=async user=>(await readerStatus(req(user,{}))).selectionFeedback;
 const rating={relevance:5,value:5,fit:2,difficulty:'too-hard',clarity:2,satisfaction:4};
 assert.equal(averageRating(rating),'3.6');
 assert.equal(parseRating({...rating,fit:4}).difficulty,undefined);
 assert.equal((await rate(rating,null)).status,401);
 for(const clarity of [null,undefined,'2',-1,0,1.5,6])assert.equal((await rate({...rating,clarity})).status,400);
 assert.equal((await rate(rating,'u','article-rating:other')).status,400);
 assert.equal((await rate({...rating,ignored:'private'})).status,200);
 const profile=await status('u');
 assert.equal(profile.ratedArticles,1);
 assert(profile.topics[0].affinity>3 && profile.sources[0].tooHard===1);
 assert(profile.teaching.categories.includes(a.category));
 assert(!JSON.stringify(profile).includes('private'));
 assert.equal(await status(null),null);
 assert.equal((await status('another')).ratedArticles,0);
 assert.equal((await rate({...rating,relevance:1,value:1,satisfaction:1,clarity:5})).status,200);
 const updated=await status('u');
 assert.equal(updated.ratedArticles,1);assert(updated.topics[0].affinity<3);
 assert.equal(updated.teaching.categories.length,0);
 const after=await store.learningState('u');
 assert.equal(after.items.filter(i=>i.kind==='article-rating').length,1);
 assert.equal(after.items[0].payload.clarity,5);
 const now=new Date().toISOString();
 function item(key,kind,data){sqlite.prepare('INSERT INTO study_items VALUES (?,?,?,?,?,?)').run('reader',key,kind,id,JSON.stringify(data),now)}
 for(const n of [1,2]){
   item('q'+n,'question',{blockId:'p',text:'private'});
   item('mark:'+n,'annotation-meta',{tag:'没懂',annotationId:String(n)});
   sqlite.prepare('INSERT INTO annotations VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(String(n),'reader',id,'p','original',0,1,'private','highlight','green','',now);
   const p=await status('reader');
   assert.equal(p.teaching.categories.length,n-1);
   assert.equal(p.ratedArticles,0);
   assert(!JSON.stringify(p).includes('private'));
 }
 sqlite.prepare("DELETE FROM study_items WHERE user_id='reader' AND key='q2'").run();
 assert.equal((await status('reader')).teaching.categories.length,0);
 item('chapter-question','question',{chapterId:'c',reflectionPart:'chains',text:'private'});
 assert.equal((await status('reader')).teaching.categories.length,0);
 sqlite.prepare("UPDATE study_items SET payload=? WHERE user_id='reader' AND key='q1'").run(JSON.stringify({blockId:'p',text:'private',aiTurns:[{id:'one',question:'private',answer:'private'}]}));
 const fromTurns=await status('reader');
 assert.equal(fromTurns.teaching.categories.length,1);
 assert(!JSON.stringify(fromTurns).includes('private'));
 const editor=load('lib/deepseek-editor.ts');
 const blueprint={id:'sample-learning',category:a.category,sourceDate:a.sourceDate,learningDate:a.learningDate,sourceUrl:'https://mp.weixin.qq.com/s/abc',englishTitle:'原题｜试验',source:'test',author:'example',sourceNote:'test',language:'zh',contentMode:'source',format:'full',chapters:[{id:'c1',passages:[{id:'p1',original:'示例'}]}]};
 await editor.startDeepseekDraft(blueprint,'reader');
 assert.equal(JSON.parse(sqlite.prepare('SELECT payload FROM editorial_work WHERE key=?').get('depth:sample-learning').payload).detail,true);
 sqlite.prepare("DELETE FROM annotations WHERE id='1'").run();
 assert.equal((await status('reader')).teaching.categories.length,0);
 assert.equal(withOriginalTitle({...a,englishTitle:'Test | 原题…',title:'改写'}).title,'Test | 原题…');
 const post=withOriginalTitle({...a,id:'study-2026-12-13-xiangshuai-rate-path',title:'改写'});
 assert.equal(post.title,a.chapters[0].passages[0].original.trim());
 console.log('PASS save, rescore, isolation, data minimization, teaching signals, original titles, personalized draft');
})().catch(e=>{console.error(e);process.exitCode=1});
