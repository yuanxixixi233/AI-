import type {StudyItem} from './learning-types';

const isAiField=(key:string)=>/^ai[A-Z]/.test(key);
const time=(value:unknown)=>typeof value==='string'&&Number.isFinite(Date.parse(value))?Date.parse(value):0;
const aiTime=(item:StudyItem)=>Math.max(time(item.payload.aiStartedAt),time(item.payload.aiAnsweredAt));

// A progress-save response owns personal fields, but it may have been sent before
// a newer AI response arrived. Merge the two independently instead of losing either.
export function mergeQuestionSaveResponse(current:StudyItem|undefined,response:StudyItem):StudyItem{
 if(!current||response.kind!=='question'||current.kind!=='question'||current.key!==response.key||current.articleId!==response.articleId||typeof response.payload.text!=='string'||current.payload.text!==response.payload.text)return response;
 if(typeof current.payload.aiQuestionText==='string'&&current.payload.aiQuestionText!==response.payload.text.trim())return response;
 const currentAi=Object.fromEntries(Object.entries(current.payload).filter(([key])=>isAiField(key)));
 if(!Object.keys(currentAi).length)return response;
 const currentRevision=aiTime(current),responseRevision=aiTime(response);
 const newer=currentRevision>responseRevision||currentRevision===responseRevision&&time(current.updatedAt)>time(response.updatedAt);
 if(!newer)return response;
 const personal=Object.fromEntries(Object.entries(response.payload).filter(([key])=>!isAiField(key)));
 return{...response,payload:{...personal,...currentAi},updatedAt:time(current.updatedAt)>time(response.updatedAt)?current.updatedAt:response.updatedAt};
}

export function mergeQuestionAiResponse(current:StudyItem,response:StudyItem):StudyItem{
 if(current.kind!=='question'||response.kind!=='question'||current.key!==response.key||current.articleId!==response.articleId||typeof current.payload.text!=='string'||current.payload.text!==response.payload.text)return current;
 if(typeof response.payload.aiQuestionText==='string'&&response.payload.aiQuestionText!==current.payload.text.trim())return current;
 const personal=Object.fromEntries(Object.entries(current.payload).filter(([key])=>!isAiField(key)));
 const ai=Object.fromEntries(Object.entries(response.payload).filter(([key])=>isAiField(key)));
 const merged=mergeQuestionSaveResponse(current,{...response,payload:{...personal,...ai}});
 return{...merged,updatedAt:time(current.updatedAt)>time(merged.updatedAt)?current.updatedAt:merged.updatedAt};
}
