const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),ts=require('typescript');
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const root=path.resolve(__dirname,'..'),modules=new Map();
let footerProps,historyBacks=0;const navigations=[];
const browser={history:{length:2,back(){historyBacks++;}}};
function load(file){
  file=path.resolve(root,file);if(modules.has(file))return modules.get(file).exports;
  const module={exports:{}};modules.set(file,module);
  const imports=name=>{
    if(name==='react/jsx-runtime'){
      const runtime=require(name),record=fn=>(type,props,key)=>{if(type==='footer'&&props?.className==='reader-finish')footerProps=props;return fn(type,props,key);};
      return{...runtime,jsx:record(runtime.jsx),jsxs:record(runtime.jsxs)};
    }
    if(name.startsWith('@/')||name.startsWith('.')){
      let target=name.startsWith('@/')?path.join(root,name.slice(2)):path.resolve(path.dirname(file),name);
      if(!path.extname(target))target=['.ts','.tsx','.json'].map(ext=>target+ext).find(fs.existsSync)||target;
      return target.endsWith('.json')?JSON.parse(fs.readFileSync(target,'utf8')):load(target);
    }
    return require(name);
  };
  const compiled=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  vm.runInNewContext(compiled,{module,exports:module.exports,require:imports,URL,Intl,Date,Set,Number,JSON,window:browser},{filename:file});
  return module.exports;
}
const {readingLabel}=load('components/structured-reading.tsx');
assert.equal(readingLabel('利率如何影响支出'),'利率如何影响支出？');
assert.equal(readingLabel('利率如何影响支出？'),'利率如何影响支出？');
assert.equal(readingLabel(' 利率如何影响支出： '),'利率如何影响支出？');
assert.equal(readingLabel('概念含义'),'概念含义：','existing inline labels keep their colon');
assert.equal(readingLabel('债券价格与收益率的关系',''),'债券价格与收益率的关系','declarative headings keep their wording');
const {Context}=load('components/learning-context.tsx'),Reader=load('components/full-reader.tsx').default;
const source=JSON.parse(fs.readFileSync(path.join(root,'lib/seed-data.json'),'utf8'))[0],chapter=source.chapters[0];
const background=title=>({title,what:'基础概念。',why:'作用机制。',practice:'实务应用。',example:'假设案例。'});
const article={...source,background:[background('银行理财是什么'),background('净值与规模的区别')],chapters:[{...chapter,id:'question-chapter',title:'旧债券为什么会跌价',passages:chapter.passages.slice(0,1)},{...chapter,id:'statement-chapter',title:'收益率与价格的关系',passages:chapter.passages.slice(0,1).map(p=>({...p,id:p.id+'-statement'}))}],practicalSpeech:{question:'实习中如何解释净值回撤',text:'从资产价格变化解释净值。'},questions:[]};
let writes=0;
function render(){
  const noop=()=>{},value={articles:[article],article,route:{view:'reader',id:article.id},records:{attempts:[],bookmarks:[],annotations:[],progress:[],items:[]},latest:()=>undefined,saved:()=>false,bookmark:noop,read:noop,navigate:view=>navigations.push(view),setRecords:noop,api:()=>{writes++;throw Error('Rendering must not write records');},notify:noop};
  return renderToStaticMarkup(React.createElement(Context.Provider,{value},React.createElement(Reader)));
}
const before=JSON.stringify(article),html=render();
assert(html.includes('相关性与满意度评分') && html.includes('中栏讲解清晰度'));
assert.equal((html.match(/role="radiogroup"/g)||[]).length,5);
assert.equal((html.match(/type="radio"/g)||[]).length,25);
assert(html.includes('<summary>银行理财是什么？</summary>'),'background question headings receive a question mark');
assert(html.includes('<summary>净值与规模的区别</summary>'),'background declarative headings are unchanged');
assert(html.includes('<h2>旧债券为什么会跌价？</h2>'),'chapter question headings receive a question mark');
assert(html.includes('<h2>收益率与价格的关系</h2>'),'chapter declarative headings are unchanged');
assert(html.includes('<h2>实习中如何解释净值回撤？</h2>'),'practical speech questions receive a question mark');
assert.equal(JSON.stringify(article),before,'display punctuation does not rewrite stored article content');
article.practicalSpeech.question='实习讨论参考表达';
assert(render().includes('<h2>实习讨论参考表达</h2>'),'practical declarative headings remain unchanged');
assert(!html.includes('teaching-inline-example'),'legacy background without new example fields remains compatible');
assert(!html.includes('详细拆解'),'legacy practical speech remains question plus reference text');

Object.assign(article.background[0],{what:'WHAT_EXPLANATION',whatExample:'WHAT_CASE 强调**资产价格**。',why:'WHY_EXPLANATION',whyExample:'WHY_CASE',practice:'PRACTICE_EXPLANATION',practiceExample:'PRACTICE_CASE',example:'FINAL_CASE'});
Object.assign(article.chapters[0].passages[0],{reading:{plain:'PLAIN_SUMMARY',terms:[],logic:'MECHANISM',example:'CASE'},brief:[{title:'先看需求方',text:'BRIEF_FIRST_BODY'},{title:'再看传导过程',text:'BRIEF_SECOND_BODY'}],depth:[{title:'定价依据',text:'DEPTH_THEORY_BODY',kind:'theory'},{title:'家庭借款的案例',text:'DEPTH_EXAMPLE_BODY',kind:'example'}]});
article.chapters[0].reflection={points:['先核对**融资成本**再判断支出。'],chains:['**融资成本**上升 → 部分支出推迟。'],application:'关注**贷款条件**和实际支出。'};
article.practicalSpeech={question:'实习中如何解释需求变化',breakdown:[{title:'先说发生的变化',text:'BREAKDOWN_FIRST_BODY'},{title:'再解释传导',text:'BREAKDOWN_SECOND_BODY'}],angles:[{title:'家庭的选择',text:'ANGLE_FIRST_BODY'},{title:'企业的安排',text:'ANGLE_SECOND_BODY'}],text:'REFERENCE_SPEECH_BODY'};
const detailedBefore=JSON.stringify(article),detailed=render();
assert.equal((detailed.match(/class="teaching-inline-example case-example"/g)||[]).length,3,'each new background example renders as an independent example paragraph');
const backgroundOrder=['WHAT_EXPLANATION','WHAT_CASE','WHY_EXPLANATION','WHY_CASE','PRACTICE_EXPLANATION','PRACTICE_CASE','FINAL_CASE'].map(text=>detailed.indexOf(text));
assert(backgroundOrder.every((position,i)=>position>=0&&(i===0||position>backgroundOrder[i-1])),'each example follows its own explanation, and the final legacy example remains last');
assert(detailed.includes('WHAT_CASE 强调<strong>资产价格</strong>。'),'example emphasis is rendered as Rich text');
assert(detailed.includes('<h4 class="brief-label">先看需求方</h4><p>BRIEF_FIRST_BODY</p>'),'brief headings and explanations are independent blocks without forced questions');
assert(detailed.indexOf('BRIEF_FIRST_BODY')<detailed.indexOf('BRIEF_SECOND_BODY'),'briefs keep source order');
assert(detailed.includes('<h4>定价依据</h4><p>DEPTH_THEORY_BODY</p>'),'depth headings remain separate from explanations');
assert(detailed.includes('先核对<strong>融资成本</strong>再判断支出。'),'reflection points support partial emphasis without bolding the entire point');
const speechOrder=['<h2>实习中如何解释需求变化？</h2>','<h3>详细拆解</h3>','BREAKDOWN_FIRST_BODY','BREAKDOWN_SECOND_BODY','<h3>讨论角度</h3>','ANGLE_FIRST_BODY','ANGLE_SECOND_BODY','<h3>简短参考答案</h3>','REFERENCE_SPEECH_BODY'].map(text=>detailed.indexOf(text));
assert(speechOrder.every((position,i)=>position>=0&&(i===0||position>speechOrder[i-1])),'new practical speech renders question, breakdown, discussion angles and short reference in order');
const footer=detailed.slice(detailed.indexOf('<footer class="reader-finish"'));
assert(footer.includes('读完后的导航')&&footer.includes('查看来源全文'),'reading ends with navigation and the full source link');
assert(footer.includes('href="'+article.sourceUrl.replace(/&/g,'&amp;')+'"'),'the end-of-reading source link points to the original source');
const nav=footerProps.children.find(child=>child?.type==='nav'),buttons=nav.props.children;
assert.equal(buttons.length,6,'footer provides previous page and all five main destinations');
buttons[0].props.onClick();assert.equal(historyBacks,1,'back uses browser history when available');assert.equal(navigations.length,0);
browser.history.length=1;buttons[0].props.onClick();assert.deepEqual(navigations,['library'],'a direct first visit falls back to the library');
navigations.length=0;buttons.slice(1).forEach(button=>button.props.onClick());assert.deepEqual(navigations,['home','library','favorites','mistakes','desk'],'footer destinations match the main navigation');
assert.equal(JSON.stringify(article),detailedBefore,'enhanced teaching and navigation render without changing stored content');

article.practicalSpeech={question:'旧版字符串列表',breakdown:['LEGACY_BREAKDOWN **规模口径**。','LEGACY_BREAKDOWN_SECOND'],angles:['LEGACY_ANGLE **估值变动**。','LEGACY_ANGLE_SECOND'],text:'LEGACY_REFERENCE'};
const legacyListBefore=JSON.stringify(article),legacyList=render();
assert(legacyList.includes('<p>LEGACY_BREAKDOWN <strong>规模口径</strong>。</p>'),'published string breakdown items render directly as Rich paragraphs');
assert(legacyList.includes('<p>LEGACY_ANGLE <strong>估值变动</strong>。</p>'),'published string discussion angles keep Rich emphasis');
assert.equal(JSON.stringify(article),legacyListBefore,'legacy list rendering preserves stored data');
article.practicalSpeech={question:'混合列表兼容',breakdown:['MIXED_STRING_BREAKDOWN',{title:'结构化拆解',text:'MIXED_OBJECT_BREAKDOWN'}],angles:[{title:'结构化讨论',text:'MIXED_OBJECT_ANGLE'},'MIXED_STRING_ANGLE'],text:'MIXED_REFERENCE'};
const mixedBefore=JSON.stringify(article),mixed=render();
assert(mixed.includes('<p>MIXED_STRING_BREAKDOWN</p>'),'mixed breakdown lists accept existing strings');
assert(mixed.includes('<h4>结构化拆解</h4><p>MIXED_OBJECT_BREAKDOWN</p>'),'new breakdown objects keep a distinct title and body');
assert(mixed.includes('<h4>结构化讨论</h4><p>MIXED_OBJECT_ANGLE</p>'),'new angle objects keep a distinct title and body');
assert(mixed.includes('<p>MIXED_STRING_ANGLE</p>'),'mixed angle lists accept existing strings');
assert(mixed.indexOf('MIXED_STRING_BREAKDOWN')<mixed.indexOf('MIXED_OBJECT_BREAKDOWN'),'mixed breakdown order is unchanged');
assert(mixed.indexOf('MIXED_OBJECT_ANGLE')<mixed.indexOf('MIXED_STRING_ANGLE'),'mixed angle order is unchanged');
assert.equal(JSON.stringify(article),mixedBefore,'mixed list rendering never converts published article data');
assert.equal(writes,0);
console.log(JSON.stringify({questionMarksInBackgroundChapterAndSpeech:'pass',declarativeHeadingsUnchanged:'pass',existingInlineColonsPreserved:'pass',legacyDataCompatibility:'pass',examplesFollowEachExplanation:'pass',briefAndDepthBlockHeadings:'pass',partialReflectionEmphasis:'pass',practicalSpeechBreakdownAndAngles:'pass',publishedStringAndMixedSpeechLists:'pass',footerNavigationAndSource:'pass',storedContentUnchanged:'pass',personalRecordsWritten:0}));
