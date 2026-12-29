const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),ts=require('typescript');
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const root=path.resolve(__dirname,'..'),modules=new Map();
function load(file){
  file=path.resolve(root,file);if(modules.has(file))return modules.get(file).exports;
  const module={exports:{}};modules.set(file,module);
  const imports=name=>{
    if(name.startsWith('@/')||name.startsWith('.')){
      let target=name.startsWith('@/')?path.join(root,name.slice(2)):path.resolve(path.dirname(file),name);
      if(!path.extname(target))target=['.ts','.tsx','.json'].map(ext=>target+ext).find(fs.existsSync)||target;
      return target.endsWith('.json')?JSON.parse(fs.readFileSync(target,'utf8')):load(target);
    }
    return require(name);
  };
  const compiled=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  vm.runInNewContext(compiled,{module,exports:module.exports,require:imports,URL,Intl,Date,Set,Number,JSON},{filename:file});
  return module.exports;
}
const {Context}=load('components/learning-context.tsx'),Practice=load('components/practice.tsx').default;
const source=JSON.parse(fs.readFileSync(path.join(root,'lib/seed-data.json'),'utf8'))[0];
const base={id:'isolated-question',chapterId:source.chapters[0].id,tag:'理解',point:'解释需求变化',context:'利率变化影响借款成本。',ask:'为什么利率会影响支出？',explanation:'融资成本会改变借款和消费决定。'};
let writes=0;
function render(question,attempts=[]){
  const article={...source,questions:[question]},noop=()=>{};
  const value={articles:[article],article,route:{view:'practice',id:article.id,q:question.id},records:{attempts,bookmarks:[],annotations:[],progress:[],items:[]},latest:(aid,qid)=>attempts.find(a=>a.articleId===aid&&a.questionId===qid),saved:()=>false,bookmark:noop,read:noop,navigate:noop,setRecords:noop,api:()=>{writes++;throw Error('Rendering must not submit an answer');},notify:noop};
  return renderToStaticMarkup(React.createElement(Context.Provider,{value},React.createElement(Practice)));
}
for(const options of [undefined,[],['历史遗留选项']]){
  const q={...base,type:'self',options,answer:'REFERENCE_SHOULD_WAIT_FOR_SUBMISSION',checks:['说清融资成本如何影响决定']},snapshot=JSON.stringify(q);
  const html=render(q);
  assert(html.includes('<textarea'),'self-review questions keep a writing field regardless of legacy options');
  assert(!html.includes('class="answer-options"'),'self-review questions do not become choice questions');
  assert(!html.includes('REFERENCE_SHOULD_WAIT_FOR_SUBMISSION'),'the answer stays hidden before submission');
  assert.equal(JSON.stringify(q),snapshot,'rendering does not rewrite a historical question');
}
const self={...base,type:'self',options:[],answer:'参考答案'};
const attempts=[{id:'isolated-attempt',articleId:source.id,questionId:self.id,answer:JSON.stringify('My existing reasoning'),status:'self',createdAt:'2026-12-11T00:00:00Z'}],snapshot=JSON.stringify(attempts);
const history=render(self,attempts);
assert(/<textarea[^>]*disabled=""[^>]*>My existing reasoning<\/textarea>/.test(history),'the saved response remains visible in its disabled writing field');
assert.equal(JSON.stringify(attempts),snapshot,'existing learning records remain unchanged');
assert(render({...base,type:'word',options:[],accepted:['需求']}).includes('type="text"'),'concept questions with legacy empty options still render a text input');
assert(render({...base,type:'number',options:[],answer:2,unit:'百分点'}).includes('type="number"'),'numeric questions with legacy empty options still render a numeric input');
const single=render({...base,type:'single',options:['成本提高','成本降低'],answer:0});
assert.equal((single.match(/type="radio"/g)||[]).length,2,'single-choice questions retain radio options');
assert(!single.includes('<textarea'));
const multiple=render({...base,type:'multiple',options:['借款更贵','部分支出推迟'],answer:[0,1]});
assert.equal((multiple.match(/type="checkbox"/g)||[]).length,2,'multiple-choice questions retain checkbox options');
assert(!multiple.includes('<textarea'));
assert.equal(writes,0);
console.log(JSON.stringify({legacyEmptySelfOptions:'pass',legacyNonemptySelfOptions:'pass',writtenAnswerPreserved:'pass',conceptAndNumberInputs:'pass',singleAndMultipleOptions:'pass',questionDataUnchanged:'pass',personalRecordsWritten:0}));
