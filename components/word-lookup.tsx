'use client';
import {useState,useEffect,useRef,useCallback} from 'react';import {X,GripHorizontal} from 'lucide-react';import type {ChineseLookup} from '@/lib/chinese-lookup';import type {LookupResult} from '@/lib/deepseek';
export type LookupLane='original'|'translation';
export type SelectedText={quote:string;blockId:string;start:number;end:number;lane:LookupLane};
export type LookupAnchor={term:string;passageId:string;lane:LookupLane;x:number;y:number;chinese?:boolean;pieces?:SelectedText[]};
export function useWordLookup(articleId:string){const[anchor,setAnchor]=useState<LookupAnchor|null>(null);const open=useCallback((term:string,passageId:string,rect:DOMRect,lane:LookupLane='original',chinese=false,pieces?:SelectedText[])=>{
 const clean=chinese?term.trim():term.trim().replace(/\s+/g,' ');
 if(chinese?!/[\u3400-\u9fff]/.test(clean):clean.length>600||!/[a-zA-Z]/.test(clean))return;
 setAnchor({term:clean,passageId,lane,chinese,pieces,x:Math.max(8,Math.min(window.innerWidth-390,rect.left)),y:Math.max(8,Math.min(window.innerHeight-360,rect.bottom+9))});},[]);
 const click=useCallback((event:React.MouseEvent)=>{const target=event.target as Element,block=target.closest<HTMLElement>('[data-annotatable]');if(!block||block.lang!=='en'||(block.dataset.lane!=='original'&&block.dataset.lane!=='translation')||window.getSelection()?.toString().trim())return;const doc=document as Document&{caretPositionFromPoint?:(x:number,y:number)=>{offsetNode:Node;offset:number}|null;caretRangeFromPoint?:(x:number,y:number)=>Range|null};let node:Node|undefined,offset=0;const caret=doc.caretPositionFromPoint?.(event.clientX,event.clientY);if(caret){node=caret.offsetNode;offset=caret.offset;}else{const r=doc.caretRangeFromPoint?.(event.clientX,event.clientY);node=r?.startContainer;offset=r?.startOffset||0;}if(!node||!block.contains(node))return;const before=document.createRange();before.selectNodeContents(block);before.setEnd(node,offset);const index=before.toString().length,text=block.textContent||'';const token=[...text.matchAll(/[A-Za-z]+(?:['’\-‐‑][A-Za-z]+)*/g)].find(m=>m.index!<=index&&m.index!+m[0].length>=index);if(!token)return;event.stopPropagation();open(token[0],block.dataset.block!,new DOMRect(event.clientX,event.clientY,0,0),block.dataset.lane);},[open]);
 useEffect(()=>setAnchor(null),[articleId]);
 return{anchor,open,onClickCapture:click,close:()=>setAnchor(null)};}
export function WordLookup({articleId,anchor,onClose,onMark}:{articleId:string;anchor:LookupAnchor;onClose:()=>void;onMark?:(pieces:SelectedText[])=>void}){const[value,setValue]=useState<LookupResult|ChineseLookup[]|null>(null),[retry,setRetry]=useState(0),[error,setError]=useState('');const [position,setPosition]=useState({x:anchor.x,y:anchor.y});const drag=useRef<{x:number;y:number;left:number;top:number}|null>(null);useEffect(()=>setPosition({x:anchor.x,y:anchor.y}),[anchor]);const root=useRef<HTMLDivElement>(null),close=useRef(onClose);close.current=onClose;
 useEffect(()=>{
   const abort=new AbortController();
   setValue(null); setError('');
   async function lookup(term:string,passageId:string,start?:number){
     const response=await fetch('/api/lookup',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({articleId,passageId,term,lane:anchor.lane,start}),signal:abort.signal});
     const result=await response.json() as any;
     if(!response.ok)throw Error(result.error||'查词失败，请重试。');
     return result;
   }
   async function run(){
     if(anchor.chinese && anchor.pieces){
       if(anchor.pieces.length>4||anchor.term.length>600)throw Error('一次可选 4 段、共 600 字。请缩小选区。');
       const translated=await Promise.all(anchor.pieces.map(p=>lookup(p.quote.trim(),p.blockId,p.start+p.quote.length-p.quote.trimStart().length)));
       if(!abort.signal.aborted)setValue(translated);
     }else{
       const result=await lookup(anchor.term,anchor.passageId);
       if(!abort.signal.aborted)setValue(result);
     }
   }
   run().catch(e=>{if(!abort.signal.aborted)setError(e.message)});
   return()=>abort.abort();
 },[articleId,anchor,retry]);
 useEffect(()=>{const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))close.current();},key=(e:KeyboardEvent)=>{if(e.key==='Escape')close.current();};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};},[]);
 return <div ref={root} className="word-lookup" role="dialog" aria-label={anchor.chinese?'选中文本的英文译文':anchor.term+' 的临时释义'} style={{left:position.x,top:position.y,maxHeight:`calc(100svh - ${position.y+12}px)`}} onMouseUp={e=>e.stopPropagation()}><div className="lookup-drag" onPointerDown={e=>{e.preventDefault();drag.current={x:e.clientX,y:e.clientY,left:position.x,top:position.y};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={e=>{const d=drag.current;if(d)setPosition({x:Math.max(8,Math.min(window.innerWidth-Math.min(380,window.innerWidth-16)-8,d.left+e.clientX-d.x)),y:Math.max(8,Math.min(window.innerHeight-180,d.top+e.clientY-d.y))});}} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}><GripHorizontal size={16}/><span>{anchor.chinese?'本文英译':'拖动释义框'}</span></div><div className="lookup-scroll"><div className="panel-heading"><strong lang={anchor.chinese?'zh-CN':'en'}>{anchor.term}</strong><button className="icon-button" aria-label="关闭临时释义" onClick={onClose}><X size={16}/></button></div>{error?<p role="status">{error}<button type="button" className="text-button" onClick={()=>setRetry(v=>v+1)}>重试</button></p>:!value?<p role="status">{anchor.chinese?'正在按原文语境翻译…':'正在查词…'}</p>:Array.isArray(value)?value.map((part,i)=><div key={i} className="context-english">
  {value.length>1&&<p>{part.term}</p>}
  <p lang="en">{part.translation}</p>
  {part.phrases.length>1&&<dl>{part.phrases.map((pair,j)=><div key={j}><dt>{pair.zh}</dt><dd lang="en">{pair.en}</dd></div>)}</dl>}
 </div>):<><ol>{value.senses.map((s,i)=><li key={i}><span className="word-pos">{s.pos}</span><span className={s.contextual?'word-context-meaning':''}>{s.meaning}</span><span>，{s.explanation}</span></li>)}</ol><p className="word-context"><span>本文含义</span>{value.contextMeaning}</p></>}{anchor.pieces&&onMark&&<button className="small-button lookup-mark" type="button" onClick={()=>onMark(anchor.pieces!)}>标注所选文字</button>}</div></div>;}
