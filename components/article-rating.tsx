'use client';
import {useId,useState} from 'react';
import {ChevronDown,Star} from 'lucide-react';
import {dimensions,parseRating,ratingKey,averageRating,type Rating,type RatingKey} from '@/lib/article-rating';
import {useLearning} from './learning-context';
import {useItems} from './study-tools';

export function RatingSummary({articleId}:{articleId:string}){
  const {records}=useLearning();
  const vote=parseRating(records.items?.find(x=>x.key===ratingKey(articleId))?.payload);
  return vote?<span className="rating-summary"><Star size={14} fill="currentColor" aria-hidden/>{averageRating(vote)} 分 · 已评</span>:null;
}

export function ArticleRating(){
  const {article,notify}=useLearning();
  const {put,items}=useItems();
  const id=useId(),key=ratingKey(article.id);
  const saved=parseRating(items.find(i=>i.key===key)?.payload);
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [draft,setDraft]=useState<Partial<Rating>>({});
  const [hover,setHover]=useState<{key:RatingKey;n:number}|null>(null);
  const complete=parseRating(draft);
  const count=dimensions.filter(d=>draft[d.key]).length;
  function toggle(){
    if(busy)return;
    if(!open){
      setDraft(saved??{});
      requestAnimationFrame(()=>document.getElementById(id)?.parentElement?.scrollIntoView({block:'start',behavior:'instant' as ScrollBehavior}));
    }
    setOpen(!open);setError('');setHover(null);
  }
  async function save(){
    if(!complete||busy)return;
    setBusy(true);setError('');
    try{
      await put('article-rating',key,article.id,complete);
      setOpen(false);
      notify('评分已保存，下次选文和讲解会参考你的反馈。');
    }catch{setError('这次评分还没保存，请重试。')}
    finally{setBusy(false)}
  }
  return <section className="article-rating" aria-label="文章评分">
    <button type="button" className="rate-toggle" aria-expanded={open} aria-controls={id} disabled={busy} onClick={toggle}>
      <Star aria-hidden size={21} fill={saved?'currentColor':'none'}/>
      <span>相关性与满意度评分</span>
      <span className="rate-summary">{saved?averageRating(saved)+' / 5 · 修改评分':open?'收起':'给这篇打分'}</span>
      <ChevronDown aria-hidden size={18}/>
    </button>
    <div id={id} hidden={!open}>
      <div className="rate-explain">每项 1 至 5 星，星越多越满意。综合分取五项平均值。</div>
      {dimensions.map(d=>{
        const score=draft[d.key]||0;
        const n=hover?.key===d.key?hover.n:score;
        return <div key={d.key} className="rate-row">
          <div id={id+d.key}><strong>{d.label}</strong><span>{d.hint}</span></div>
          <div className="rate-stars" role="radiogroup" aria-labelledby={id+d.key} onMouseLeave={()=>setHover(null)}>
            {[1,2,3,4,5].map(k=><label key={k} className={n>=k?'is-lit':''}
              onMouseEnter={()=>setHover({key:d.key,n:k})}>
              <input type="radio" name={id+d.key} value={k} checked={k===score} aria-label={k+' 星'} disabled={busy}
                onChange={()=>{setHover(null);setDraft(v=>({...v,[d.key]:k,...(d.key==='fit'&&k>=4?{difficulty:undefined}:{})}))}}/>
              <Star aria-hidden size={25} fill={n>=k?'currentColor':'none'}/>
            </label>)}
            <span aria-hidden>{n||'–'} / 5</span>
          </div>
          {d.key==='fit'&&score>0&&score<=3&&<div className="rate-fit">可选
            {(['too-hard','too-easy'] as const).map(v=><button type="button" key={v} disabled={busy}
              aria-pressed={draft.difficulty===v} onClick={()=>setDraft(x=>({...x,difficulty:x.difficulty===v?undefined:v}))}>
              {v==='too-hard'?'偏难':'偏浅'}</button>)}
          </div>}
        </div>
      })}
      <div className="rate-explain">选题和讲解分开调整。中栏评分和「没懂」标记、提问次数会帮助我判断哪些概念需要讲细。</div>
      <div className="rate-controls">
        <span role="status">{error||(complete?'综合评分 '+averageRating(complete)+' / 5':'已评 '+count+' / '+dimensions.length+' 项')}</span>
        <button type="button" className="text-button" onClick={toggle} disabled={busy}>取消</button>
        <button type="button" className="primary-button" disabled={!complete||busy} onClick={save}>{busy?'正在保存…':saved?'更新评分':'保存评分'}</button>
      </div>
    </div>
  </section>;
}
