'use client';
import {MessageCircleQuestion,Compass} from 'lucide-react';
function ConceptName({name,index}:{name:string;index:number}){
 const split=name.search(/（[A-Za-z]/);
 return <><span className="concept-ink"><small>{String(index+1).padStart(2,'0')}</small>{split<0?name:name.slice(0,split)}</span>{split>=0&&<span className="concept-en">{name.slice(split)}</span>}</>
}
import {speechBlocks} from '@/lib/speech-format';
import {Rich} from './learning-context';import type {Article,PassageReading} from '@/lib/learning-types';
export function readingLabel(value:string,statementSuffix:'：'|''='：'){const title=value.trim().replace(/[：:]\s*$/,'');return /[？?][”」’）)]*$/.test(title)?title:/(为何|为什么|如何|怎样|怎么|多少|是否|什么|吗$)/.test(title)?title+'？':title+statementSuffix;}
function TeachingExample({text}:{text?:string}){return text?<p className="teaching-inline-example case-example"><span>例如：</span><Rich text={text}/></p>:null;}
export function BackgroundReading({article}:{article:Article}){
  const lesson=article.lesson;
  if(!lesson&&!article.background?.length)return null;
  return <div key={article.id} className="lesson-opening">
    <details className="lesson-fold">
      <summary><span>第一部分</span><strong>文章主线</strong><small/></summary>
      <div className="lesson-body">
        {lesson?<><h2 className="lesson-lead"><Compass aria-hidden="true"/>{lesson.heading}</h2>
        {lesson.sections.map((item,i)=><section key={i} className="lesson-qa"><h3><MessageCircleQuestion aria-hidden="true"/>{item.q}</h3>{item.a.split(/\n+/).map((line,j)=><p key={j}><Rich text={line}/></p>)}</section>)}
        <p className="lesson-conclusion"><strong>一句话概括　</strong><Rich text={lesson.conclusion}/></p></>:<section className="lesson-qa"><h3><MessageCircleQuestion aria-hidden="true"/>这篇文章主要讲什么？</h3><p><Rich text={article.overview}/></p></section>}
      </div>
    </details>
    <details className="lesson-fold">
      <summary><span>第二部分</span><strong>核心概念</strong><small/></summary>
      {lesson?<div className="lesson-body">{lesson.concepts.map((c,i)=><section key={i}><h3 className="concept-heading"><ConceptName name={c.name} index={i}/></h3><p><Rich text={c.text}/></p></section>)}</div>:<LegacyConcepts article={article}/>}
    </details>
    <h2 className="lesson-start"><span>第三部分</span>逐段拆解</h2>
  </div>;
}
function LegacyConcepts({article}:{article:Article}){
  return <section className="background-reading">{article.background?.map((b,i)=><details key={i} open={i===0}><summary><ConceptName name={readingLabel(b.title,'')} index={i}/></summary><div className="teaching-block">
    <h3>{readingLabel(b.whatTitle||'概念含义')}</h3><p><Rich text={b.what}/></p><TeachingExample text={b.whatExample}/>
    <h3>{readingLabel(b.whyTitle||'作用机制')}</h3><p><Rich text={b.why}/></p><TeachingExample text={b.whyExample}/>
    <h3>{readingLabel(b.practiceTitle||'实务应用')}</h3><p><Rich text={b.practice}/></p><TeachingExample text={b.practiceExample}/>
    <div className="case-example"><h3>{readingLabel(b.exampleTitle||'举个例子')}</h3><p><Rich text={b.example}/></p></div>
  </div></details>)}</section>;
}
export function ShortParagraphs({text}:{text:string}){
 return <>{text.split(/\n+/).filter(Boolean).map((line,i)=><p key={i}><Rich text={line}/></p>)}</>
}
export function StructuredReading({reading:r,brief,depth}:{reading:PassageReading;brief?:{title:string;text:string}[];depth?:{title:string;text:string;kind:'theory'|'mechanism'|'example'}[]}){
  return <div className="structured-reading compact-reading"><div className="brief-reading">{brief?.length?brief.map((b,i)=><div className="brief-item" key={i}><h4 className="brief-label"><Rich text={readingLabel(b.title,'')}/></h4><ShortParagraphs text={b.text}/></div>):<p className="reading-main-idea"><Rich text={r.plain}/></p>}</div>
    {!brief?.some(b=>b.title==="底层逻辑") && r.logic?.trim() && <div className="brief-item reading-step"><h4 className="brief-label">底层逻辑</h4><p><Rich text={r.logic}/></p></div>}
    {r.example?.trim() && !depth?.length && !brief?.some(b=>b.title==="段落大意") && <details className="reading-depth"><summary>举例</summary><p><Rich text={r.example}/></p></details>}
    {depth?.length?<details className="reading-depth"><summary>{depth[0].kind==="example"?"拓展 · 举例":"拓展 · "+depth[0].title}</summary>{depth.slice(0,1).map((d,i)=><section key={i} className={'depth-section '+(d.kind==='example'?'term-example case-example':'')}><ShortParagraphs text={d.text}/></section>)}</details>:null}</div>;
}
function SpeechCopy({articleId,index,text}:{articleId:string;index:number;text:string}){
  const blocks=speechBlocks(text,articleId,index);
  if(blocks.length===1&&blocks[0].kind==='text')return <p><Rich text={blocks[0].text}/></p>;
  return <div className="speech-copy">{blocks.map((block,i)=>block.kind==='list'?
    <ul key={i} className="speech-actions">{block.items.map((item,n)=><li key={n}><Rich text={item}/></li>)}</ul>:
    <p key={i} className={block.kind==='example'?'speech-example':undefined}><Rich text={block.text}/></p>)}</div>;
}

export function PracticalSpeech({article}:{article:Article}){
  const speech=article.practicalSpeech;if(!speech)return null;
  const {breakdown=[],angles=[]}=speech;
  function entry(part:string|{title:string;text:string},index:number){
    return <>
      {typeof part!=='string'&&<h4><Rich text={readingLabel(part.title,'')}/></h4>}
      <SpeechCopy articleId={article.id} index={index} text={typeof part==='string'?part:part.text}/>
    </>;
  }
  return <section className="practical-speech">
    <div className="eyebrow">第四部分 · 实习话术</div>
    <h2><Rich text={readingLabel(speech.question,'')}/></h2>
    {!!breakdown.length&&<div className="speech-breakdown">
      <h3>详细拆解</h3>
      {breakdown.map((part,i)=><section className="speech-part" key={i}>{entry(part,i)}</section>)}
    </div>}
    {!!angles.length&&<div className="speech-angles">
      <h3>讨论角度</h3>
      <ol>{angles.map((angle,i)=><li className="speech-part" key={i}>{entry(angle,breakdown.length+i)}</li>)}</ol>
    </div>}
    <div className="speech-reference">
      {!!(breakdown.length||angles.length)&&<h3>实习话术 · 用自己的话讲一遍</h3>}
      <blockquote><SpeechCopy articleId={article.id} index={breakdown.length+angles.length} text={speech.text}/></blockquote>
    </div>
  </section>;
}
