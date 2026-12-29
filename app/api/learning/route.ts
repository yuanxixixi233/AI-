import {articleSummary} from '@/lib/article-summary';
import {allArticles,database,findQuestion,getArticle,learningState} from '@/lib/learning-store';
import {ratingKey,parseRating} from '@/lib/article-rating';
import {grade} from '@/lib/grading';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
function user(request:Request){return request.headers.get('oai-authenticated-user-id');}
async function savePersonalQuestion(userId:string,key:string,articleId:string,incoming:Record<string,any>){const db=database();if(typeof incoming.text!=='string'||!incoming.text.trim()||incoming.text.length>1500)throw Error('请填写不超过 1500 字的具体问题');if(incoming.answer!==undefined&&(typeof incoming.answer!=='string'||incoming.answer.length>3000))throw Error('个人思路不能超过 3000 字');if(incoming.status!==undefined&&!['待解决','已有思路','已解决'].includes(incoming.status))throw Error('疑问状态无效');const ownPayload=Object.fromEntries(Object.entries(incoming).filter(([key])=>!/^ai[A-Z]/.test(key)));
 if(JSON.stringify(ownPayload).length>18000)throw Error('记录过长，请分段保存');
 for(let retry=0;retry<6;retry++){const old=await db.prepare('SELECT kind,article_id AS articleId,payload FROM study_items WHERE user_id = ? AND key = ?').bind(userId,key).first<{kind:string;articleId:string;payload:string}>();if(old&&old.kind!=='question')throw Error('记录类型不匹配');if(old&&old.articleId!==articleId)throw Error('疑问对应的文章不能更改');const previous=old?JSON.parse(old.payload):{},payload={...previous,...ownPayload};if(previous.text!==undefined&&previous.text!==payload.text){for(const name of Object.keys(payload))if(/^ai[A-Z]/.test(name))delete payload[name];}const now=new Date().toISOString(),encoded=JSON.stringify(payload);if(encoded.length>200000)throw Error('记录过长，请分段保存');const result=await db.prepare("INSERT INTO study_items(user_id,key,kind,article_id,payload,updated_at) VALUES(?,?,'question',?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at WHERE study_items.kind='question' AND study_items.payload = ?").bind(userId,key,articleId,encoded,now,old?.payload||'').run();if(Number(result.meta?.changes??0)>0)return{key,kind:'question',articleId,payload,updatedAt:now};}
 throw Error('记录刚有更新，请重试保存');}
export async function GET(request:Request){const id=user(request);if(!id)return json({error:'请登录后查看个人学习记录'},401);try{return json({articles:new URL(request.url).searchParams.has('summary')?(await allArticles()).map(articleSummary):await allArticles(),state:await learningState(id),user:{name:decodeName(request),email:request.headers.get('oai-authenticated-user-email')}});}catch(e){return json({error:(e as Error).message},500);}}
function decodeName(r:Request){const v=r.headers.get('oai-authenticated-user-full-name');if(v){try{return decodeURIComponent(v);}catch{return v;}}return '我的研习室';}
export async function POST(request:Request){const userId=user(request);try{
 const body=await request.json().catch(()=>null) as Record<string,any> | null;
 if(body?.op==='next-maxim'){const {claimHomeMaxim}=await import('@/lib/maxims');return json(await claimHomeMaxim());}
 if(!userId)return json({error:'请登录后保存学习记录'},401);
 if(!body)return json({error:'Invalid request'},400);
 const db=database();const now=new Date().toISOString();
 if(body.op==='attempt'){
 const {question}=await findQuestion(body.articleId,body.questionId);let answer=body.answer;const unknown=body.unknown===true;
 if(!unknown){if(answer===undefined||answer===null||answer===''||Array.isArray(answer)&&!answer.length)throw new Error('请作答或选择“暂时不会”');if(question.options){const values=Array.isArray(answer)?answer:[answer];if(values.some(v=>!Number.isInteger(v)||v<0||v>=question.options!.length))throw new Error('选项无效');}if(String(answer).length>3000)throw new Error('答案过长');}
 const status=unknown?'unknown':grade(question,answer);const id=crypto.randomUUID();const attempt={id,articleId:body.articleId,questionId:body.questionId,answer:JSON.stringify(unknown?null:answer),status,createdAt:now};
 await db.prepare('INSERT INTO attempts(id,user_id,article_id,question_id,answer,status,created_at) VALUES(?,?,?,?,?,?,?)').bind(id,userId,attempt.articleId,attempt.questionId,attempt.answer,status,now).run();return json({attempt,question});}
 if(body.op==='bookmark'){
 const article=await getArticle(body.articleId);if(!article)throw new Error('文章不存在');const kind=body.kind;if(!['article','passage','question'].includes(kind))throw new Error('收藏类型无效');const targetId=String(body.targetId||article.id);
 if(kind==='passage'&&!article.chapters.some(c=>c.passages.some(p=>p.id===targetId)))throw new Error('原文片段不存在');if(kind==='question'&&!article.questions.some(q=>q.id===targetId))throw new Error('题目不存在');const key=[article.id,kind,targetId].join(':');
 if(body.remove){await db.prepare('DELETE FROM bookmarks WHERE user_id = ? AND key = ?').bind(userId,key).run();return json({removed:key});}
 const bookmark={key,kind,articleId:article.id,targetId,note:String(body.note||'').slice(0,3000),createdAt:now};await db.prepare('INSERT INTO bookmarks(user_id,key,kind,article_id,target_id,note,created_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET note=excluded.note').bind(userId,key,kind,article.id,targetId,bookmark.note,now).run();return json({bookmark});}
 if(body.op==='annotation'){
 if(body.remove){await db.prepare('DELETE FROM annotations WHERE id = ? AND user_id = ?').bind(String(body.id),userId).run();return json({removed:body.id});}
 if(body.edit){await db.prepare('UPDATE annotations SET note = ? WHERE id = ? AND user_id = ?').bind(String(body.note||'').slice(0,3000),String(body.id),userId).run();return json({updated:body.id});}
 const article=await getArticle(body.articleId);const p=article?.chapters.flatMap(c=>c.passages).find(p=>p.id===body.blockId);if(!p)throw new Error('原文位置不存在');const lane=body.lane;if(!['original','translation'].includes(lane))throw new Error('标注位置无效');const text=lane==='original'?p.original:p.translation||'';const start=body.start,end=body.end;
 if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>text.length||text.slice(start,end)!==body.quote)throw new Error('所选文字与原文不一致，请重新选择');
 if(!['highlight','underline'].includes(body.style)||!(['yellow','green','rose'].includes(body.color)||/^#[0-9a-f]{6}$/i.test(body.color)))throw new Error('标记样式无效');const annotation={id:crypto.randomUUID(),articleId:article!.id,blockId:p.id,lane,start,end,quote:body.quote,style:body.style,color:body.color,note:String(body.note||'').slice(0,3000),createdAt:now};
 await db.prepare('INSERT INTO annotations(id,user_id,article_id,block_id,lane,start,end,quote,style,color,note,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').bind(annotation.id,userId,annotation.articleId,p.id,lane,start,end,body.quote,body.style,body.color,annotation.note,now).run();return json({annotation});}
 if(body.op==='progress'){const a=await getArticle(body.articleId);if(!a?.chapters.some(c=>c.id===body.chapterId))throw new Error('章节不存在');const progress={articleId:a.id,chapterId:body.chapterId,updatedAt:now};await db.prepare('INSERT INTO progress(user_id,article_id,chapter_id,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id,article_id) DO UPDATE SET chapter_id=excluded.chapter_id,updated_at=excluded.updated_at').bind(userId,a.id,body.chapterId,now).run();return json({progress});}
 if(body.op==='item'){
 const kinds=['article-rating','note','question','review','output','reflection','preferences','annotation-meta','bookmark-meta','reading-position'];
 if(!kinds.includes(body.kind))throw Error('记录类型无效');const key=String(body.key||'');if(!key||key.length>250)throw Error('记录位置无效');
 if(body.kind==='article-rating'){
   if(typeof body.articleId!=='string'||!body.articleId||key!==ratingKey(body.articleId))throw Error('文章评分位置无效');
   if(!body.remove){
     body.payload=parseRating(body.payload);
     if(!body.payload)throw Error('请给五个维度分别打 1 到 5 星');
   }
 }else if(key.startsWith('article-rating:'))throw Error('记录位置无效');
 const old=await db.prepare('SELECT kind FROM study_items WHERE user_id = ? AND key = ?').bind(userId,key).first<{kind:string}>();if(old&&old.kind!==body.kind)throw Error('记录类型不匹配');
 if(body.remove){await db.prepare('DELETE FROM study_items WHERE user_id = ? AND key = ?').bind(userId,key).run();return json({removed:key});}
 const articleId=String(body.articleId||'');const a=articleId?await getArticle(articleId):undefined;if(articleId&&!a)throw Error('文章不存在');
 if(!body.payload||typeof body.payload!=='object'||Array.isArray(body.payload))throw Error('记录内容无效');const encoded=JSON.stringify(body.payload);if(encoded.length>(body.kind==='question'?200000:18000))throw Error('记录过长，请分段保存');
 if(body.payload.blockId&&!a?.chapters.some(c=>c.passages.some(p=>p.id===body.payload.blockId)))throw Error('原文段落不存在');
 if(body.kind==='question')return json({item:await savePersonalQuestion(userId,key,articleId,body.payload)});
 const item={key,kind:body.kind,articleId,payload:body.payload,updatedAt:now};await db.prepare('INSERT INTO study_items(user_id,key,kind,article_id,payload,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at').bind(userId,key,body.kind,articleId,encoded,now).run();return json({item});}
 if(body.op==='reading-tick'){
 const bucket=Number(body.bucket),seconds=Number(body.seconds),current=Math.floor(Date.now()/15000);if(!Number.isInteger(bucket)||bucket<current-2||bucket>current||!Number.isFinite(seconds)||seconds<0||seconds>15)throw Error('计时区间无效');
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(bucket*15000));
 await db.prepare('INSERT INTO reading_ticks(user_id,bucket,day,seconds) VALUES(?,?,?,?) ON CONFLICT(user_id,bucket) DO UPDATE SET seconds=MAX(reading_ticks.seconds,excluded.seconds)').bind(userId,bucket,day,seconds).run();const total=await db.prepare('SELECT SUM(seconds) AS seconds FROM reading_ticks WHERE user_id = ? AND day = ?').bind(userId,day).first<{seconds:number}>();return json({day,seconds:total?.seconds||0});}
 throw new Error('操作不存在');
 }catch(e){return json({error:(e as Error).message},400);}}
