import type {Article} from './learning-types';

// englishTitle stores the verified source headline in its original language.
// Keep the stored legacy payload intact for revision comparisons and annotation anchors.
export function withOriginalTitle(a:Article):Article {
  if(a.contentMode==='learning-brief')return a;
  const untitled=a.id==='study-2026-12-13-xiangshuai-rate-path';
  const title=untitled?a.chapters[0].passages[0].original.trim():a.englishTitle?.trim();
  if(!title)return a;
  return {...a,title,englishTitle:title,
    chapters:a.chapters.map(c=>a.chapters.length===1 && c.title===a.title?{...c,title}:c),
    sourceNote:untitled?a.sourceNote.replace('标题取自第 4 点','原帖无独立标题，取首句展示'):a.sourceNote};
}

const nonemptyStrings=(value:unknown):value is string[]=>Array.isArray(value)&&value.length>0&&value.every(v=>typeof v==='string'&&v.trim().length>0);

// Older provider drafts sometimes stored paragraph objects in the causal chain.
// Reuse their existing, complete provider-written reflection instead of inventing text.
// This read adapter is deliberately narrow; new writes must pass strict validation.
export function normalizeLegacyArticle(article:Article):Article {
 if(!article||!Array.isArray(article.chapters))return article;
 let changed=false;
 const chapters=article.chapters.map(chapter=>{
  if(chapter&&Array.isArray(chapter.chain)&&chapter.chain.some(v=>typeof v!=='string')&&nonemptyStrings(chapter.reflection?.chains)){
   changed=true;
   return {...chapter,chain:[...chapter.reflection.chains]};
  }
  return chapter;
 });
 return changed?{...article,chapters}:article;
}
