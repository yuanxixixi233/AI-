'use client';
import {createContext,useContext} from 'react';
import type {Article,LearningState,Bookmark as SavedBookmark,Attempt} from '@/lib/learning-types';
export type Route={view:string;id?:string;chapter?:string;q?:string};
type LearningContext={articles:Article[];records:LearningState;route:Route;article:Article;navigate:(v:string,id?:string,c?:string,q?:string)=>void;read:(a:Article,c?:string)=>void;api:(b:Record<string,unknown>)=>Promise<any>;setRecords:React.Dispatch<React.SetStateAction<LearningState>>;saved:(kind:string,aid:string,tid:string)=>boolean;bookmark:(kind:SavedBookmark['kind'],a:Article,target:string,note?:string)=>Promise<void>;latest:(aid:string,qid:string)=>Attempt|undefined;notify:(s:string)=>void};
export const Context=createContext<LearningContext>(null!);export const useLearning=()=>useContext(Context);
export const dateLabel=(date:string)=>new Date(date+'T12:00:00+08:00').toLocaleDateString('zh-CN',{month:'long',day:'numeric'});
export function Rich({text}:{text:string}){return <>{text.split(/(\*\*.*?\*\*)/g).map((t,i)=>t.startsWith('**')?<strong key={i}>{t.slice(2,-2)}</strong>:t)}</>;}
export function Empty({title,text}:{title:string;text:string}){return <div className="empty-state"><span className="empty-flower">✳</span><h3>{title}</h3><p>{text}</p></div>;}
export function TopicArt({theme='growth'}:{theme?:string}){return <svg className={'topic-art '+theme} viewBox="0 0 240 160" aria-hidden="true"><circle cx="160" cy="57" r="34" className="art-sun"/><path d="M0 140Q65 50 135 130T260 120V180H0Z" className="art-hill"/><path d="M70 154Q110 67 180 93T260 32" className="art-line"/><path d="M38 150V71Q60 45 82 71V150M90 150V105Q112 77 134 105V150" className="art-arch"/><circle cx="180" cy="93" r="6" className="art-point"/><path d="M179 90Q154 32 135 50Q134 71 179 90M181 90Q210 54 220 70Q218 89 181 90" className="art-leaf"/></svg>;}
