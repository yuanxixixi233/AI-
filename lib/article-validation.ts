import type {Article} from './learning-types';
function text(value:unknown,path:string){if(typeof value!=='string'||!value.trim())throw new Error('需要非空文字：'+path);}
function optionalText(value:unknown,path:string){if(value!==undefined&&typeof value!=='string')throw new Error('需要文字：'+path);}
function strings(value:unknown,path:string,min=0,allowEmpty=false){if(!Array.isArray(value)||value.length<min||value.some(v=>typeof v!=='string'||!allowEmpty&&!v.trim()))throw new Error('需要文字数组：'+path);}
function object(value:unknown,path:string){if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('需要对象：'+path);}
function optionalArray(value:unknown,path:string,check:(item:any,path:string)=>void){if(value===undefined)return;if(!Array.isArray(value))throw new Error('需要数组：'+path);value.forEach((v,i)=>{object(v,path+'['+i+']');check(v,path+'['+i+']');});}
export function validateArticle(input:unknown):Article {
 const a=input as Article;if(!a||typeof a!=='object')throw new Error('文章必须是JSON对象');
 for(const k of ['id','title','learningDate','sourceDate','source','sourceUrl','subtitle','author','overview','sourceNote'])if(typeof(a as any)[k]!=='string'||!(a as any)[k].trim())throw new Error('缺少字段：'+k);
 if(!/^[a-z0-9-]{3,100}$/.test(a.id)||!/^\d{4}-\d{2}-\d{2}$/.test(a.learningDate)||!/^\d{4}-\d{2}-\d{2}$/.test(a.sourceDate))throw new Error('ID或日期格式不正确');
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());if(a.learningDate>today)throw new Error('不能发布未来学习日期');
 if(!['https:','http:'].includes(new URL(a.sourceUrl).protocol))throw new Error('需要来源链接');
 const entire=a.format==='full'&&a.contentMode==='source'&&a.sourceUrl.startsWith('https://mp.weixin.qq.com/s');
 const short=entire||a.format==='short';
 if(a.format!==undefined&&!['short','full'].includes(a.format))throw new Error('学习稿篇幅类型无效');
 if(a.contentMode!==undefined&&!['source','learning-brief'].includes(a.contentMode))throw new Error('学习稿来源类型无效');
 if(a.difficulty!==undefined&&!['foundation','intermediate','advanced'].includes(a.difficulty))throw new Error('学习难度无效');
 if(a.bilingual!==undefined&&typeof a.bilingual!=='boolean')throw new Error('bilingual必须为布尔值');
 if(a.contentMode==='learning-brief'&&a.language!=='zh')throw new Error('原创学习短稿须以中文学习正文为基础');
 if(!['en','zh'].includes(a.language)||!Array.isArray(a.chapters)||a.chapters.length<(short?1:2)||!Array.isArray(a.questions)||a.questions.length<(short?3:4))throw new Error(short?'短文至少需要一章和三道理解题':'至少需要两章和四题');
 if(short&&(a.chapters.length>3||a.questions.length>5))throw new Error('短文限1至3章、3至5道理解题');
 const cs=new Set<string>(),ps=new Set<string>(),qs=new Set<string>();
 for(const key of ['englishTitle','category','cover','region','selectionReason'] as const)optionalText(a[key],key);
 if(a.takeaways!==undefined)strings(a.takeaways,'takeaways');if(a.topics!==undefined)strings(a.topics,'topics');
 optionalArray(a.background,'background',(b,path)=>{for(const key of ['title','what','why','practice','example'])text(b[key],path+'.'+key);for(const key of ['whatTitle','whyTitle','practiceTitle','exampleTitle','whatExample','whyExample','practiceExample'])optionalText(b[key],path+'.'+key);});
 if(a.practicalSpeech!==undefined){object(a.practicalSpeech,'practicalSpeech');text(a.practicalSpeech.question,'practicalSpeech.question');text(a.practicalSpeech.text,'practicalSpeech.text');for(const key of ['breakdown','angles'] as const){const items=a.practicalSpeech[key];if(items!==undefined){if(!Array.isArray(items)||items.length<2||items.length>3)throw Error('practicalSpeech.'+key+'需要2至3项');items.forEach((item,i)=>{const path='practicalSpeech.'+key+'['+i+']';if(typeof item==='string'){text(item,path);return;}object(item,path);text(item.title,path+'.title');text(item.text,path+'.text');});}}}
 for(const c of a.chapters){
  object(c,'chapter');text(c.id,'chapter.id');if(cs.has(c.id))throw new Error('章节ID重复或为空');cs.add(c.id);
  for(const key of ['title','goal','recap'] as const)text(c[key],c.id+'.'+key);
  object(c.theory,c.id+'.theory');text(c.theory.name,c.id+'.theory.name');text(c.theory.explanation,c.id+'.theory.explanation');
  object(c.example,c.id+'.example');text(c.example.title,c.id+'.example.title');text(c.example.text,c.id+'.example.text');
  strings(c.chain,c.id+'.chain',1);
  if(c.reflection!==undefined){object(c.reflection,c.id+'.reflection');strings(c.reflection.points,c.id+'.reflection.points',1);strings(c.reflection.chains,c.id+'.reflection.chains',1);text(c.reflection.application,c.id+'.reflection.application');}
  if(!Array.isArray(c.passages)||!c.passages.length)throw new Error('章节内容不完整');
  for(const key of ['theoryPassageId','examplePassageId'] as const)if(c[key]!==undefined){text(c[key],c.id+'.'+key);if(!c.passages.some(p=>p.id===c[key]))throw Error('关联原文段落不存在：'+c.id+'.'+key);}for(const p of c.passages){
   object(p,c.id+'.passage');text(p.id,'passage.id');text(p.original,p.id+'.original');if(ps.has(p.id))throw new Error('原文不完整或重复');ps.add(p.id);strings(p.analysis,p.id+'.analysis',1);
   if(a.language==='en'||a.bilingual!==false&&(short||a.bilingual===true))text(p.translation,p.id+'.translation');else optionalText(p.translation,p.id+'.translation');
   optionalText(p.label,p.id+'.label');if(p.emphasis!==undefined)strings(p.emphasis,p.id+'.emphasis');
   optionalArray(p.translationHistory,p.id+'.translationHistory',(h,path)=>{text(h.text,path+'.text');text(h.createdAt,path+'.createdAt');});
   if(p.reading!==undefined){object(p.reading,p.id+'.reading');for(const key of ['plain','logic','example'] as const)text(p.reading[key],p.id+'.reading.'+key);if(!Array.isArray(p.reading.terms))throw new Error('需要数组：'+p.id+'.reading.terms');p.reading.terms.forEach((t,i)=>{const path=p.id+'.reading.terms['+i+']';object(t,path);for(const key of ['term','meaning','why','pitfall','example'] as const)text(t[key],path+'.'+key);});}
   optionalArray(p.brief,p.id+'.brief',(b,path)=>{text(b.title,path+'.title');text(b.text,path+'.text');});
   optionalArray(p.depth,p.id+'.depth',(d,path)=>{text(d.title,path+'.title');text(d.text,path+'.text');if(!['theory','mechanism','example'].includes(d.kind))throw new Error('延伸类型无效：'+path+'.kind');});
   optionalArray(p.glossary,p.id+'.glossary',(g,path)=>{text(g.anchor,path+'.anchor');text(g.meaning,path+'.meaning');if(g.kind!==undefined&&!['term','number'].includes(g.kind))throw new Error('旁注类型无效：'+path+'.kind');});
   optionalArray(p.images,p.id+'.images',(img,path)=>{text(img.src,path+'.src');if(!img.src.startsWith('/wx-images/'+a.id+'/')||!/^\/wx-images\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\.webp$/.test(img.src))throw new Error('原文图片路径无效：'+path+'.src');optionalText(img.alt,path+'.alt');});
  }
 }
 for(const q of a.questions){if(!q.id||qs.has(q.id)||!cs.has(q.chapterId)||!q.point||!q.context||!q.ask||!q.explanation)throw new Error('练习字段不完整');qs.add(q.id);if(!['single','multiple','number','word','self'].includes(q.type))throw new Error('题型无效');if(['single','multiple'].includes(q.type)&&(!Array.isArray(q.options)||q.options.length!==4||q.options.some(t=>typeof t!=='string'||!t.trim())))throw new Error('选择题需要四个完整选项');if(q.type==='single'&&(!Number.isInteger(q.answer)||Number(q.answer)<0||Number(q.answer)>=q.options!.length))throw new Error('选择题答案无效');if(q.type==='multiple'&&(!Array.isArray(q.answer)||!q.answer.length||q.answer.some(v=>!Number.isInteger(v)||v<0||v>=q.options!.length)||new Set(q.answer).size!==q.answer.length))throw new Error('多选题答案无效');if(q.type==='number'&&(!Number.isFinite(Number(q.answer))||q.tolerance!==undefined&&(!Number.isFinite(q.tolerance)||q.tolerance<0)))throw new Error('数值题答案无效');if(q.type==='word'&&(!q.accepted?.length||q.accepted.some(t=>typeof t!=='string'||!t.trim())))throw new Error('填空题需要可接受答案');if(q.type==='self'&&(!q.checks?.length||!(q.answer||q.explanation)))throw new Error('简答题需要参考答案与自检要点');}
 for(const q of a.questions){for(const key of ['id','chapterId','point','context','ask','explanation'] as const)text(q[key],'question.'+key);optionalText(q.tag,q.id+'.tag');if(q.referenceCorrection!==undefined){if(q.type!=='self')throw Error('参考答案勘误仅允许用于简答题：'+q.id);text(q.referenceCorrection,q.id+'.referenceCorrection');}if(q.wrong!==undefined&&(!Array.isArray(q.wrong)||q.wrong.some(v=>v!==null&&typeof v!=='string')))throw new Error('需要文字数组：'+q.id+'.wrong');if(q.type==='self'){strings(q.checks,q.id+'.checks',1);if(q.answer!==undefined)text(q.answer,q.id+'.answer');}}
 if(short)for(const q of a.questions){if(/(?:第[一二三四五六七八九十百零\d]+[条款页段章]|哪[一几]?[条款页段章]|条款编号|页码|逐字背诵|原话是什么)/.test(q.ask))throw new Error('短文练习须考理解与应用，不考条号、出处或原话记忆：'+q.id);if(q.context.trim().length<30)throw new Error('短文理解题需要独立可读的情景背景：'+q.id);}
 for(const c of a.chapters)if(!a.questions.some(q=>q.chapterId===c.id))throw new Error('每章都需要练习');
 if(JSON.stringify(a).length>400000)throw new Error('文章过大');return a;
}
