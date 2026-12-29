import {parseRating} from './article-rating';
import type {Article} from './learning-types';
import {articleTopics} from './article-topics';

type Row = {articleId:string; payload:string; updatedAt:string};
type Score = {sum:number; weight:number; count:number; hard:number; easy:number; fit:number};
function ranked(items:Map<string,Score>){
  return [...items.entries()].map(([name,x])=>({
    name, count:x.count,
    // Two neutral observations protect against overreacting to an isolated score.
    affinity:Number(((x.sum+6)/(x.weight+2)).toFixed(2)),
    fit:Number((x.fit/x.weight).toFixed(1)), tooHard:x.hard, tooEasy:x.easy
  })).sort((a,b)=>b.affinity-a.affinity||b.count-a.count);
}
export function summarizeRatings(articles:Article[],rows:Row[],now=Date.now()){
  const index=new Map(articles.map(a=>[a.id,a]));
  const topics=new Map<string,Score>(),categories=new Map<string,Score>(),sources=new Map<string,Score>();
  const seen=new Set<string>();
  for(const row of rows){
    const a=index.get(row.articleId);
    if(!a||seen.has(a.id))continue;
    let r;
    try{r=parseRating(JSON.parse(row.payload))}catch{continue}
    if(!r||!Number.isFinite(Date.parse(row.updatedAt)))continue;
    seen.add(a.id);
    const w=Math.pow(0.5,Math.max(0,now-Date.parse(row.updatedAt))/(60*86400000));
    // A hard article on a favourite topic should suggest a more accessible treatment.
    const score=.4*r.relevance+.35*r.satisfaction+.25*r.value;
    const record=(map:Map<string,Score>,label:string)=>{
      const name=label.trim();
      if(!name)return;
      const x=map.get(name)??{sum:0,weight:0,count:0,hard:0,easy:0,fit:0};
      x.weight+=w;x.count++;x.sum+=score*w;x.fit+=r.fit*w;
      if(r.difficulty==='too-hard')x.hard++;
      if(r.difficulty==='too-easy')x.easy++;
      map.set(name,x);
    };
    record(sources,a.source);
    record(categories,a.category);
    for(const label of new Set(articleTopics(a).topics))record(topics,label);
  }
  const ordered=ranked(topics);
  return {
    ratedArticles:seen.size,
    topics:ordered.length<=32?ordered:[...ordered.slice(0,16),...ordered.slice(-16)],
    categories:ranked(categories),sources:ranked(sources)
  };
}

type Friction={articleId:string;marks:number;questions:number};
export function teachingGuide(articles:Article[],rows:Row[],signals:Friction[]){
  const votes=new Map(rows.map(row=>[row.articleId,row]));
  const activity=new Set(signals.map(row=>row.articleId));
  const targets=new Set<string>(),categories=new Set<string>();
  let flagged=0;
  for(const a of articles){
    const row=votes.get(a.id);
    let r;
    try{r=row && parseRating(JSON.parse(row.payload))}catch{continue}
    // Explicit high clarity takes precedence over questions asked out of curiosity.
    if (!(r ? r.clarity<=2 || (r.clarity===3 && activity.has(a.id)) : activity.has(a.id)))continue;
    flagged++;
    categories.add(a.category);
    for(const topic of articleTopics(a).topics)targets.add(topic);
  }
  return {topics:[...targets].slice(0,32),categories:[...categories].slice(0,16),moreDetailAcrossTopics:flagged>=3&&categories.size>=2};
}

export async function selectionFeedback(db:D1Database,userId:string|null,articles:Article[]){
  if(!userId)return null;
  const rows=await db.prepare("SELECT article_id AS articleId,payload,updated_at AS updatedAt FROM study_items WHERE user_id=? AND kind='article-rating' ORDER BY updated_at DESC LIMIT 400").bind(userId).all<Row>();
  // No quotes, notes or question text. Retries and deleted highlights do not count.
  const since=new Date(Date.now()-60*86400000).toISOString();
  const signals=await db.prepare(`
    SELECT s.article_id AS articleId,COUNT(DISTINCT a.id) AS marks,
      SUM(CASE WHEN s.kind='question' THEN 1+COALESCE(json_array_length(s.payload,'$.aiTurns'),0) ELSE 0 END) AS questions
    FROM study_items s LEFT JOIN annotations a ON s.kind='annotation-meta'
      AND a.user_id=s.user_id AND a.article_id=s.article_id AND a.id=json_extract(s.payload,'$.annotationId')
    WHERE s.user_id=? AND s.updated_at>=? AND
      ((s.kind='question' AND json_extract(s.payload,'$.blockId') IS NOT NULL)
        OR (s.kind='annotation-meta' AND json_extract(s.payload,'$.tag')='没懂' AND a.id IS NOT NULL))
    GROUP BY s.article_id HAVING marks>=2 AND questions>=2
    ORDER BY MAX(s.updated_at) DESC LIMIT 80`).bind(userId,since).all<Friction>();
  return {...summarizeRatings(articles,rows.results),teaching:teachingGuide(articles,rows.results.filter(r=>r.updatedAt>=since),signals.results)};
}
