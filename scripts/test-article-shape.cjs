const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript');
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const root=path.resolve(__dirname,'..'),modules=new Map();
const realFixture=path.resolve(root,'../work/refined/study-2026-12-10.json');
const fixture=fs.existsSync(realFixture)?realFixture:path.join(__dirname,'fixtures/study-2026-12-10.legacy.json');
const raw=JSON.parse(fs.readFileSync(fixture,'utf8')),snapshot=JSON.stringify(raw);
const seed=JSON.parse(fs.readFileSync(path.join(root,'lib/seed-data.json'),'utf8'));
let networkCalls=0;
const DB={prepare(){return {all:async()=>({results:[{payload:snapshot}]})};}};
function load(file){
 file=path.resolve(root,file);if(modules.has(file))return modules.get(file).exports;
 const module={exports:{}};modules.set(file,module);
 const imports=name=>{
  if(name==='cloudflare:workers')return {env:{DB}};
  if(name==='./seed-data')return {seedArticles:seed};
  if(name.startsWith('@/')||name.startsWith('.')){
   let target=name.startsWith('@/')?path.join(root,name.slice(2)):path.resolve(path.dirname(file),name);
   if(!path.extname(target)){target=['.ts','.tsx','.json'].map(ext=>target+ext).find(fs.existsSync)||target;}
   if(target.endsWith('.json'))return JSON.parse(fs.readFileSync(target,'utf8'));
   return load(target);
  }
  return require(name);
 };
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,{module,exports:module.exports,require:imports,URL,Intl,Date,Set,Map,Number,JSON,Response,Request,crypto,console,fetch:()=>{networkCalls++;throw Error('No network in render regression');}}, {filename:file});
 return module.exports;
}
const {validateArticle}=load('lib/article-validation.ts'),{normalizeLegacyArticle}=load('lib/article-normalization.ts');
const {Context}=load('components/learning-context.tsx'),FullReader=load('components/full-reader.tsx').default;
function render(article){
 const noop=()=>{},value={article,articles:[article],route:{view:'reader',id:article.id,chapter:article.chapters[0].id},records:{attempts:[],bookmarks:[],annotations:[],progress:[],items:[]},api:()=>{throw Error('No personal writes in render regression');},setRecords:noop,navigate:noop,read:noop,saved:()=>false,bookmark:noop,latest:()=>undefined,notify:noop};
 return renderToStaticMarkup(React.createElement(Context.Provider,{value},React.createElement(FullReader)));
}
(async()=>{
 assert.equal(raw.id,'study-2026-12-10');
 assert.deepEqual(raw.chapters.filter(c=>c.chain.some(v=>typeof v!=='string')).map(c=>c.id),['c1','c2','c3','c5','c6']);
 assert.throws(()=>validateArticle(raw),/c1\.chain/);
 // Reproduce the historical direct-render defect even though FullReader no longer
 // renders this redundant chapter-level chain block.
 assert.throws(()=>renderToStaticMarkup(React.createElement('p',null,raw.chapters[0].chain[0])),/Objects are not valid as a React child/);
 const rawHtml=render(raw);
 assert.equal((rawHtml.match(/class="passage-row with-margins"/g)||[]).length,33,'current reader can render the legacy course safely');
 const normalized=normalizeLegacyArticle(raw);validateArticle(normalized);
 assert.equal(JSON.stringify(raw),snapshot,'normalization must not mutate stored course');
 for(let i=0;i<raw.chapters.length;i++){
  const before=raw.chapters[i],after=normalized.chapters[i];
  assert.deepEqual(JSON.parse(JSON.stringify(after.chain)),before.chain.some(v=>typeof v!=='string')?before.reflection.chains:before.chain);
  assert.deepEqual(after.passages,before.passages,'source, translations and annotations retain offsets');
 }
 assert.deepEqual(normalized.questions,raw.questions,'question IDs and historical answers are unchanged');
 assert.equal(normalizeLegacyArticle(normalized),normalized,'adapter is idempotent');
 const html=render(normalized),passages=normalized.chapters.flatMap(c=>c.passages);
 assert.equal((html.match(/class="passage-row with-margins"/g)||[]).length,passages.length);
 assert.equal(passages.length,33);
 assert(html.includes('CHAPTER 01 / 6'));
 function readerControls(article,rendered){const allPassages=article.chapters.flatMap(c=>c.passages);
  assert.equal((rendered.match(/class="chapter-reading-controls"/g)||[]).length,article.chapters.length,'each chapter has reading settings');
  assert.equal((rendered.match(/reading-settings-compact/g)||[]).length,article.chapters.length,'chapter settings use the compact controls');
  assert.equal((rendered.match(/class="passage-focus-button"/g)||[]).length,allPassages.length,'each passage can enter focus mode');
  assert.equal((rendered.match(/aria-pressed="false" title="暂时只显示本段原文、解读和旁注，再次点击返回全文"/g)||[]).length,allPassages.length);
  for(const label of ['英文 ·','中文 ·','旁注 ·'])assert.equal(rendered.split(label).length-1,article.chapters.length,'each chapter has separate '+label+' controls');
 }
 function paragraphConnections(article,rendered){
  assert.equal((rendered.match(/class="chapter-module theory-module"/g)||[]).length,article.chapters.length,'each chapter keeps a theory disclosure');
  assert.equal((rendered.match(/class="chapter-module example-module"/g)||[]).length,article.chapters.length,'each chapter keeps a case disclosure');
  assert.equal((rendered.match(/<details open="" class="chapter-module/g)||[]).length,article.chapters.length*2,'chapter modules start expanded');
  for(const label of ['收起理论联系','展开理论联系','收起生活案例','展开生活案例'])assert.equal(rendered.split(label).length-1,article.chapters.length);
  assert(!rendered.includes('chapter-connection'),'theory and cases remain at chapter end per user decision');
  assert(!rendered.includes('class="causal-flow"'),'redundant long causal block remains omitted');
  for(const chapter of article.chapters){const start=rendered.indexOf('id="chapter-'+chapter.id+'"'),last=rendered.indexOf('id="passage-'+chapter.passages.at(-1).id+'"',start),theory=rendered.indexOf('class="chapter-module theory-module"',last),example=rendered.indexOf('class="chapter-module example-module"',theory);assert(start>=0&&last>start&&theory>last&&example>theory,'modules follow chapter passages');}
 }

 readerControls(normalized,html);paragraphConnections(normalized,html);
 const invalidCases=[
  a=>a.chapters[0].chain[0]={step:'not text'},
  a=>a.chapters[0].reflection.points[0]={text:'not text'},
  a=>a.chapters[0].reflection.chains[0]={text:'not text'},
  a=>a.chapters[0].reflection.application={text:'not text'},
  a=>a.chapters[0].theory.explanation={text:'not text'},
  a=>a.chapters[0].example.text={text:'not text'},
  a=>a.chapters[0].passages[0].reading.plain={text:'not text'},
  a=>a.chapters[0].passages[0].brief[0].text={text:'not text'},
  a=>a.background[0].what={text:'not text'},
 ];
 for(const mutate of invalidCases){const a=structuredClone(normalized);mutate(a);assert.throws(()=>validateArticle(a),/文字/);}
 const noFallback=structuredClone(raw);noFallback.chapters[0].reflection.chains=[{text:'incomplete'}];
 assert.equal(normalizeLegacyArticle(noFallback).chapters[0],noFallback.chapters[0],'adapter must not flatten or invent missing provider prose');
 assert.throws(()=>validateArticle(normalizeLegacyArticle(noFallback)),/chain/);
 for(const article of seed){const adapted=normalizeLegacyArticle(article);validateArticle(adapted);assert.equal(normalizeLegacyArticle(adapted),adapted);const rendered=render(adapted);readerControls(adapted,rendered);paragraphConnections(adapted,rendered);}
 const revisedDirectory=path.resolve(root,'../work/comments-dec10');const revisedFiles=fs.existsSync(revisedDirectory)?fs.readdirSync(revisedDirectory).filter(file=>file.endsWith('.fixed.json')):[];
 for(const file of revisedFiles){const article=normalizeLegacyArticle(JSON.parse(fs.readFileSync(path.join(revisedDirectory,file),'utf8')));validateArticle(article);for(const chapter of article.chapters){assert(chapter.theoryPassageId,file+' '+chapter.id+' needs a theory anchor');assert(chapter.examplePassageId,file+' '+chapter.id+' needs a case anchor');}const rendered=render(article);readerControls(article,rendered);paragraphConnections(article,rendered);}
 const stored=(await load('lib/learning-store.ts').allArticles()).find(a=>a.id===raw.id);
 assert.deepEqual(JSON.parse(JSON.stringify(stored.chapters.map(c=>c.chain))),JSON.parse(JSON.stringify(normalized.chapters.map(c=>c.chain))));
 assert.equal(networkCalls,0);
 console.log(JSON.stringify({historicalDirectChainFailure:'reproduced',legacyReaderNoLongerRendersUnsafeChain:'pass',legacyReadNormalization:'pass',strictRenderableShapeValidation:'pass',normalizedFullReaderRender:'pass',chapterCompactControls:'pass',passageFocusControls:'pass',collapsibleChapterTheoryAndCases:'pass',revisedCourses:revisedFiles.length,chapters:normalized.chapters.length,passages:passages.length,existingCourses:seed.length,sourceAndAnswersUnchanged:'pass',noNetworkOrPersonalWrites:'pass'}));
})().catch(e=>{console.error(e);process.exitCode=1;});
