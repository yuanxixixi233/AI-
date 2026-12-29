'use client';
import {useState,useRef} from 'react';
import {useLearning,Rich} from './learning-context';
import {mergeQuestionAiResponse} from '@/lib/question-item-merge';
import type {StudyItem} from '@/lib/learning-types';

export function useQuestionAnswer(){const {setRecords}=useLearning();const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const sending=useRef(false);
 async function answer(key:string,retry=false,followUp?:{id:string;text:string}){if(sending.current)return;sending.current=true;setBusy(true);setError('');try{
  const response=await fetch('/api/question',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,retry,followUp})}),data=await response.json() as {item:StudyItem;error?:string};
  if(!response.ok)throw Error(data.error||'暂时无法解答，请重试');
  setRecords(state=>({...state,items:(state.items||[]).map(item=>item.key===key?mergeQuestionAiResponse(item,data.item):item)}));return data.item as StudyItem;
 }catch(e){setError(e instanceof Error?e.message:'暂时无法解答，请重试');}finally{sending.current=false;setBusy(false);}}
 return{answer,busy,error};
}

type Turn={id:string;question:string;answer:string;answeredAt:string;model:string};
function Reply({answer,model,time}:{answer:string;model?:string;time?:string}){
 return <><div className="question-ai-text">{answer.split(/\n+/).filter(Boolean).map((line,index)=><p key={index}><Rich text={line}/></p>)}</div>
 {time&&<p className="text-meta">{model||'DeepSeek'} · {new Date(time).toLocaleString('zh-CN')}</p>}</>;
}

export function QuestionAnswer({item,busy,error,onAnswer}:{item:StudyItem;busy:boolean;error:string;onAnswer:()=>void}){
 const {payload}=item,turns:Turn[]=payload.aiTurns||[],follow=useQuestionAnswer();
 const [open,setOpen]=useState(false),[draft,setDraft]=useState<string|undefined>();
 const pending=payload.aiPendingFollowUp;
 const text=draft??pending?.text??'';
 const last=useRef<{id:string;text:string}|undefined>(undefined);
 const sending=busy||follow.busy;
 async function send(){
  const value=text.trim();
  if(!value||sending)return;
  const request=last.current?.text===value?last.current:pending?.text===value?pending:{id:crypto.randomUUID(),text:value};
  last.current=request;
  const result=await follow.answer(item.key,false,request);
  if(result){last.current=undefined;setDraft(undefined);setOpen(false);}
 }
 return <section className="question-ai-answer" aria-label="DeepSeek 解答" aria-busy={sending}>
  <div className="entry-actions"><span className="question-ai-label">DeepSeek 解答</span>{!sending&&!turns.length&&!pending&&<button className="small-button" onClick={onAnswer}>{payload.aiAnswer?'重新解答':payload.aiStatus==='error'||error?'重试解答':'请 DeepSeek 解答'}</button>}</div>
  {busy&&<p role="status" className="text-meta">正在结合原文解答，问题已保存…</p>}
  {payload.aiAnswer&&<Reply answer={payload.aiAnswer} model={payload.aiModel} time={payload.aiFirstAnsweredAt||payload.aiAnsweredAt}/>}
  {turns.map((t,i)=><div className="question-turn" key={t.id}>
   <p className="follow-up-text"><span>追问 {i+1}</span>{t.question}</p>
   <Reply answer={t.answer} model={t.model} time={t.answeredAt}/>
  </div>)}
  {!sending&&(follow.error||error||payload.aiStatus==='error')&&<p role="status" className="text-meta">{follow.error||error||payload.aiError} · 已保存的问答仍在疑问本，可以重试。</p>}
  {!sending&&!error&&payload.aiStatus==='pending'&&<p className="text-meta">解答还在处理中，稍后可刷新查看。</p>}
  {payload.aiAnswer&&<div className="follow-up">
   {open||pending?<><label className="field-label">继续追问<textarea rows={2} autoFocus={open} maxLength={1500} disabled={sending} value={text} onChange={e=>setDraft(e.target.value)} placeholder="刚才的回答里，哪一步还没弄懂？"/></label>
    <div className="entry-actions"><button className="small-button" disabled={sending||!text.trim()} onClick={()=>void send()}>{follow.busy?'正在解答…':pending||follow.error?'重试追问':'发送追问'}</button>
    {!pending&&!sending&&<button className="text-button" onClick={()=>setOpen(false)}>收起</button>}</div></>:
    <button className="small-button" disabled={sending} onClick={()=>setOpen(true)}>继续追问</button>}
  </div>}
 </section>;
}
