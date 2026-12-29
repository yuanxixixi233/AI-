'use client';
export {ReadingSettings,useReaderPreferences,defaultPreferences} from './reading-preferences';
import {ReflectionExample} from './reflection-example';
import {QuestionAnswer,useQuestionAnswer} from './question-answer';
import {mergeQuestionSaveResponse} from '@/lib/question-item-merge';
import {copy} from '@/lib/copy-text';
import {useEffect,useState,useRef,useCallback} from 'react';
import {Bookmark,Check,ChevronDown,ExternalLink,Headphones,Pause,Play,Settings2,Square,X} from 'lucide-react';
import {useLearning,Rich} from './learning-context';
import type {Article,Chapter,Passage,StudyItem} from '@/lib/learning-types';

export function useItems(){const {records,setRecords,api}=useLearning();
 const put=useCallback(async(kind:StudyItem['kind'],key:string,articleId:string,payload:Record<string,any>)=>{const d=await api({op:'item',kind,key,articleId,payload});setRecords(s=>({...s,items:[mergeQuestionSaveResponse((s.items||[]).find(i=>i.key===key),d.item),...(s.items||[]).filter(i=>i.key!==key)]}));return d.item as StudyItem;},[api,setRecords]);
 const remove=useCallback(async(item:StudyItem)=>{await api({op:'item',kind:item.kind,key:item.key,remove:true});setRecords(s=>({...s,items:(s.items||[]).filter(i=>i.key!==item.key)}));},[api,setRecords]);
 return {items:records.items||[],put,remove};}

function useDraft(kind:StudyItem['kind'],key:string,articleId:string,initial:Record<string,any>){const {items,put}=useItems();const stored=items.find(i=>i.key===key);const [value,setValue]=useState(stored?.payload||initial),[state,setState]=useState(stored?'已同步':'');const dirty=useRef(false),version=useRef(0),lastSaved=useRef(JSON.stringify(stored?.payload||initial)),queue=useRef<Promise<any>>(Promise.resolve());
 useEffect(()=>{if(!dirty.current&&stored)setValue(stored.payload);},[stored?.updatedAt]);
 const save=useCallback(async(v:Record<string,any>)=>{const serial=JSON.stringify(v);if(serial===lastSaved.current){setState('已同步');return;}const revision=++version.current;setState('正在保存');try{queue.current=queue.current.catch(()=>{}).then(()=>put(kind,key,articleId,v));await queue.current;lastSaved.current=serial;if(revision===version.current)setState('已同步');}catch{setState('未同步，请重试');}},[put,kind,key,articleId]);
 const latest=useRef({value,save});latest.current={value,save};useEffect(()=>()=>{if(dirty.current)void latest.current.save(latest.current.value);},[]);
 useEffect(()=>{if(!dirty.current)return;setState('草稿待保存');const t=setTimeout(()=>void save(value),1000);return()=>clearTimeout(t);},[value,save]);
 return {value,change:(v:Record<string,any>)=>{dirty.current=true;setValue(v);},state,save:(next=value)=>save(next)};}

export function InlineNotebook({a,p,c}:{a:Article;p:Passage;c:Chapter}){const draft=useDraft('note','note:'+a.id+':'+p.id,a.id,{blockId:p.id,chapterId:c.id,text:'',status:'draft'});
 return <details className="inline-notebook"><summary>{copy("8137e823e739d94d","本段笔记与疑问")}{draft.value.text&&<Check size={13}/>}</summary><label className="field-label">我的笔记<textarea rows={3} maxLength={3000} value={draft.value.text||''} onChange={e=>draft.change({...draft.value,text:e.target.value,status:'draft'})}/></label><div className="entry-actions"><button className="small-button" onClick={()=>void draft.save()}>保存笔记</button><span className="text-meta" role="status">{draft.state} {copy("466e490bd09560bf","· 自动保存草稿")}</span></div>
 <QuestionBox a={a} c={c} blockId={p.id} label={copy("4f334b947f4d753f","想继续弄懂的问题")}/></details>;
}

const parts=[['points','要点'],['chains','因果链'],['application','日常应用']] as const;
function QuestionBox({a,c,blockId,part,label}:{a:Article;c:Chapter;blockId?:string;part?:typeof parts[number][0];label:string}){
 const {items,put}=useItems(),{notify,navigate,route}=useLearning();
 const [question,setQuestion]=useState(''),[busy,setBusy]=useState(false),[saveError,setSaveError]=useState(''),[savedKey,setSavedKey]=useState('');
 const ai=useQuestionAnswer(),anchor=useRef<HTMLDivElement>(null);
 const matches=items.filter(i=>i.kind==='question'&&i.articleId===a.id&&(part?i.payload.chapterId===c.id&&i.payload.reflectionPart===part:i.payload.blockId===blockId));
 const target=matches.find(i=>route.q==='ask-'+i.key);
 const savedQuestion=matches.find(i=>i.key===savedKey)||target||matches[0];
 const targetKey=target?.key;
 useEffect(()=>{
  if(!targetKey||!anchor.current)return;
  const node=anchor.current,details=node.closest('details');
  if(details)details.open=true;
  const origin=window.history.state?.zhixuQuestion;
  const top=origin?.key===targetKey&&Number.isFinite(origin.top)?Math.min(origin.top,window.innerHeight-80):112;
  let stopped=false;
  function stop(){stopped=true;}
  function place(){
   if(stopped||!node.isConnected)return;
   window.scrollBy({top:node.getBoundingClientRect().top-top,behavior:'instant' as ScrollBehavior});
  }
  window.addEventListener('wheel',stop,{passive:true});
  window.addEventListener('touchstart',stop,{passive:true});
  window.addEventListener('keydown',stop);
  const frame=requestAnimationFrame(place),timer=setTimeout(place,220);
  void document.fonts?.ready.then(place);
  return()=>{stop();cancelAnimationFrame(frame);clearTimeout(timer);window.removeEventListener('wheel',stop);window.removeEventListener('touchstart',stop);window.removeEventListener('keydown',stop);};
 },[targetKey]);
 function openNotebook(){
  if(!anchor.current||!savedQuestion)return;
  const key=savedQuestion.key,top=anchor.current.getBoundingClientRect().top;
  const params=new URLSearchParams({id:a.id,chapter:c.id,q:'ask-'+key});
  window.history.replaceState({...window.history.state,zhixuQuestion:{key,top}},'','#reader?'+params);
  navigate('desk',a.id,key,'questions');
  window.history.replaceState({...window.history.state,zhixuReturnKey:key},'');
 }
 async function saveQuestion(){if(!question.trim()||busy)return;setBusy(true);setSaveError('');try{const saved=await put('question','question:'+crypto.randomUUID(),a.id,{blockId,reflectionPart:part,chapterId:c.id,text:question.trim(),status:'待解决',answer:''});setSavedKey(saved.key);setQuestion('');notify('已加入疑问本');void ai.answer(saved.key);}catch(e){setSaveError(e instanceof Error?e.message:'保存失败，请重试');}finally{setBusy(false);}}

 return <div className="reader-question">
  <label className="field-label">{label}<textarea rows={2} maxLength={1500} value={question} onChange={e=>setQuestion(e.target.value)} placeholder={copy("afa2ebf74feb0f19","记下具体卡住的一步")}/></label>
  <button className="small-button" disabled={!question.trim()||busy||ai.busy} onClick={()=>void saveQuestion()}>{busy?'正在保存…':'存入疑问本并解答'}</button>
  {saveError&&<p className="text-meta" role="status">{saveError}</p>}
  {savedQuestion&&<div className="saved-question" ref={anchor}>
   <div className="entry-actions"><span className="text-meta" role="status"><Check size={13}/>已加入疑问本</span>
    <button className="small-button" onClick={openNotebook}><ExternalLink size={14}/>打开疑问本</button></div>
   <p className="saved-question-text">{savedQuestion.payload.text}</p>
   <QuestionAnswer key={savedQuestion.key} item={savedQuestion} busy={ai.busy} error={ai.error} onAnswer={()=>void ai.answer(savedQuestion.key,true)}/>
  </div>}
 </div>;
}

export function ChapterOutput({a,c}:{a:Article;c:Chapter}){const draft=useDraft('output','output:'+a.id+':'+c.id,a.id,{chapterId:c.id,text:'',history:[],revealed:false});const [submitted,setSubmitted]=useState(!!draft.value.revealed);const refHistory=Array.isArray(draft.value.history)?draft.value.history:[];
 async function submit(){const text=String(draft.value.text||'').trim();if(!text)return;const next={...draft.value,revealed:true,history:[{text,time:new Date().toISOString()},...refHistory].slice(0,4)};draft.change(next);setSubmitted(true);await draft.save(next);}
 return <section className="chapter-output"><details><summary>{copy("e4a08ec49fd286fd","用自己的话解释这一章")}</summary><p>{c.example.title}</p><p className="case-example"><Rich text={c.example.text}/></p><label className="field-label">{copy("ebbd6e5bd0902992","把变化、传导过程和结果说清楚")}<textarea rows={4} maxLength={2000} value={draft.value.text||''} onChange={e=>draft.change({...draft.value,text:e.target.value})}/></label><div className="entry-actions"><button className="dark-button" disabled={!String(draft.value.text||'').trim()} onClick={()=>void submit()}>提交并对照</button><span className="text-meta">{draft.state}</span></div>{submitted&&<div className="self-reference"><strong>参考推理</strong><p><Rich text={c.recap}/></p><ol>{c.chain.map((s,i)=><li key={i}>{s}</li>)}</ol>{['我说清了谁发生了什么变化','我解释了中间的传导过程','我给出了一个相关生活案例'].map((s,i)=><label className="self-check-row" key={s}><input type="checkbox" checked={!!draft.value.checks?.[i]} onChange={e=>draft.change({...draft.value,checks:{...draft.value.checks,[i]:e.target.checked}})}/>{s}</label>)}</div>}{refHistory.length>0&&<details><summary>{copy("eac730b15142e811","我的修改记录 ·")}{refHistory.length} 版</summary>{refHistory.map((h:any,i:number)=><blockquote key={i}><small>{new Date(h.time).toLocaleString('zh-CN')}</small><p>{h.text}</p></blockquote>)}</details>}</details><ReflectionExample chapter={c}/><details className="reflection-questions"><summary>向 DeepSeek 提问 · 本章复盘</summary>
  {parts.map(([part,label])=><QuestionBox key={part} a={a} c={c} part={part} label={'关于'+label}/>)}
 </details></section>;
}

export function ArgumentDetails({c,p}:{c:Chapter;p:Passage}){return <details className="argument-details"><summary>{copy("61f19828e55e4c26","展开这段的推理")}</summary><div><span className="eyebrow">{copy("d59a75a97232ca61","原文中的判断")}</span><p>{p.translation||p.original}</p><span className="eyebrow">{copy("8ddc8e8efeff8eb0","为什么会这样")}</span>{p.analysis.map((s,i)=><p key={i}><Rich text={s}/></p>)}<span className="eyebrow">{copy("d272fb96303fc1f7","本章传导过程")}</span><ol>{c.chain.map((s,i)=><li key={i}>{s}</li>)}</ol><span className="eyebrow">{copy("7ce7573afdc7d7ac","对应课程与案例")}</span><p><strong>{c.theory.name}</strong> · {c.theory.explanation}</p><p className="case-example"><Rich text={c.example.text}/></p></div></details>;}

export function ConceptPanel({a,c,p,onClose}:{a:Article;c:Chapter;p:Passage;onClose:()=>void}){const{put}=useItems(),{notify}=useLearning();const q=a.questions.find(q=>q.chapterId===c.id&&q.type!=='number');const [busy,setBusy]=useState(false);
 async function save(){if(busy)return;setBusy(true);try{await put('review','review:'+a.id+':'+p.id,a.id,{chapterId:c.id,blockId:p.id,prompt:q?.ask||c.goal,answer:q?.explanation||c.recap,point:q?.point||c.theory.name,checks:q?.checks||c.chain,due:new Date().toISOString(),interval:0});notify('已加入概念复习');}finally{setBusy(false);}}
 return <aside className="concept-panel" aria-label={copy("6c3fec98b3590a7a","本段概念解释")}><div className="panel-heading"><strong>{c.theory.name}</strong><button className="icon-button" onClick={onClose} aria-label={copy("cdfcc0dee7b919d1","关闭概念解释")}><X size={18}/></button></div><p>{c.theory.explanation}</p><strong>{copy("d14eb04cb404af18","本文中的作用")}</strong>{p.analysis.map((s,i)=><p key={i}><Rich text={s}/></p>)}<strong>{c.example.title}</strong><p className="case-example"><Rich text={c.example.text}/></p><button className="small-button" disabled={busy} onClick={()=>void save()}><Bookmark size={15}/>{copy("807d7768c47c3cae","加入概念复习")}</button></aside>;
}

export function DataContext({a,p,open=false}:{a:Article;p:Passage;open?:boolean}){const tokens=[...new Set(p.original.match(/(?:US\$|\$|€|£)?\d+(?:\.\d+)?(?:\s?(?:%|trillion|billion|million|percentage points|亿元|万亿元|万人|个百分点))?/g)||[])];if(!tokens.length)return null;return <details className="data-context" open={open||undefined}><summary>{copy("78777d9cf83e598b","查看本段数字与口径")}</summary><div className="number-chips">{tokens.map(t=><span key={t}>{t}</span>)}</div><p>{p.translation||p.original}</p><dl><dt>原文发布</dt><dd>{a.sourceDate}</dd><dt>来源</dt><dd><a href={a.sourceUrl} target="_blank" rel="noreferrer">{a.source}<ExternalLink size={12}/></a></dd></dl><p className="text-meta">{copy("9f7c58a828d0a421","% 表示比例；“上升 0.4 个百分点”表示两个百分比之差。例如 3.2% 到 3.6%，相差 0.4 个百分点，相对增幅为 12.5%。时间、统计范围和单位以本段原文为准。")}</p></details>;}


export function AudioPlayer({a,passage}:{a:Article;passage?:Passage}){const[open,setOpen]=useState(false),[language,setLanguage]=useState('zh'),[scope,setScope]=useState('passage'),[speed,setSpeed]=useState(1),[status,setStatus]=useState(''),[playing,setPlaying]=useState(false),[paused,setPaused]=useState(false),[current,setCurrent]=useState('');const token=useRef(0);const {notify}=useLearning();
 function stop(){token.current++;if(typeof window!=='undefined'&&'speechSynthesis'in window)window.speechSynthesis.cancel();setPlaying(false);setPaused(false);setCurrent('');}
 useEffect(()=>()=>{token.current++;if('speechSynthesis'in window)window.speechSynthesis.cancel();},[]);
 function start(){if(!('speechSynthesis'in window)){notify('这个浏览器没有提供语音朗读');return;}stop();const passages=scope==='article'?a.chapters.flatMap(c=>c.passages):passage?[passage]:[a.chapters[0].passages[0]];const queue=passages.flatMap(p=>{const text=language==='en'?p.original:(p.translation||p.original);return text.split(/(?<=[。！？.!?])\s*/).filter(Boolean).map(text=>({text,id:p.id}));});const generation=++token.current;setPlaying(true);setStatus('正在准备语音');let i=0;
 const next=()=>{if(generation!==token.current)return;if(i>=queue.length){setPlaying(false);setCurrent('');setStatus('朗读结束');return;}const part=queue[i++],utterance=new SpeechSynthesisUtterance(part.text);utterance.lang=language==='en'?'en-US':'zh-CN';utterance.rate=speed;utterance.onstart=()=>{if(generation!==token.current)return;setStatus('正在朗读 · '+i+' / '+queue.length);setCurrent(part.id);document.querySelectorAll('[data-speaking]').forEach(el=>el.removeAttribute('data-speaking'));document.getElementById('passage-'+part.id)?.setAttribute('data-speaking','true');};utterance.onend=next;utterance.onerror=()=>{setPlaying(false);setStatus('朗读中断，可重试');};window.speechSynthesis.speak(utterance);};next();}
 useEffect(()=>{if(!current)document.querySelectorAll('[data-speaking]').forEach(el=>el.removeAttribute('data-speaking'));},[current]);
 return <div className="reader-audio"><button className="small-button" onClick={()=>setOpen(!open)} aria-expanded={open}><Headphones size={16}/>朗读</button>{open&&<div className="audio-panel"><label>范围<select value={scope} onChange={e=>setScope(e.target.value)}><option value="passage">当前段落</option><option value="article">全文</option></select></label><label>语言<select value={language} onChange={e=>setLanguage(e.target.value)}>{a.language==='en'&&<option value="en">英文原文</option>}<option value="zh">中文译文</option></select></label><label>速度<select value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[.75,1,1.25,1.5].map(s=><option key={s} value={s}>{s} 倍</option>)}</select></label>{!playing?<button className="small-button" onClick={start}><Play size={15}/>开始</button>:<><button className="small-button" onClick={()=>{if(paused)window.speechSynthesis.resume();else window.speechSynthesis.pause();setPaused(!paused);}}>{paused?<Play size={15}/>:<Pause size={15}/ >}{paused?'继续':'暂停'}</button><button className="small-button" onClick={stop}><Square size={14}/>停止</button></>}<span role="status">{status||'使用浏览器提供的语音'}</span></div>}</div>;}
