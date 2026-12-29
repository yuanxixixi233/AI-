import {getArticle} from '@/lib/learning-store';
import {translateSelection} from '@/lib/chinese-lookup';
import {lookupWord} from '@/lib/deepseek';
export const dynamic='force-dynamic';

export async function POST(request:Request){
  if(!request.headers.get('oai-authenticated-user-id'))return Response.json({error:'请登录后查词'},{status:401});
  const origin=request.headers.get('origin');
  if(origin&&origin!==new URL(request.url).origin)return Response.json({error:'请求来源不匹配'},{status:403});
  try{
    const b=await request.json() as Record<string,unknown>|null;
    if(!b||typeof b!=='object'||Array.isArray(b))throw Error('查词请求格式不正确');
    // Existing English-source clients omit lane; other values must be explicit and valid.
    const lane=b.lane===undefined?'original':b.lane;
    if(lane!=='original'&&lane!=='translation')throw Error('查词位置不正确');
    const a=typeof b.articleId==='string'?await getArticle(b.articleId):undefined;
    const p=a?.chapters.flatMap(c=>c.passages).find(p=>p.id===b.passageId);
    const isEnglishLane=(a?.language==='en'&&lane==='original')||(a?.language==='zh'&&lane==='translation');
    const context=lane==='original'?p?.original:p?.translation;
    const term=typeof b.term==='string'?b.term.trim().replace(/\s+/g,' '):'';
    if(a&&p&&context&&!isEnglishLane){
      const selected=typeof b.term==='string'?b.term.trim():'';
      const start=b.start===undefined?context.indexOf(selected):b.start;
      if(!selected||selected.length>600||!/[\u3400-\u9fff]/.test(selected)||
        typeof start!=='number'||!Number.isInteger(start)||start<0||context.slice(start,start+selected.length)!==selected)
        throw Error('请在同一段中选取不超过 600 字的中文。');
      const counterpart=lane==='original'?p.translation:p.original;
      const result=await translateSelection(selected,context,counterpart||'',start);
      return Response.json(result,{headers:{'Cache-Control':'no-store'}});
    }
    if(!a||!p||!isEnglishLane||!context||term.length<1||term.length>600||!/[a-zA-Z]/.test(term)||!context.toLowerCase().replace(/\s+/g,' ').includes(term.toLowerCase()))throw Error('请选择英文原文或英文译写中的一个词或短语');
    return Response.json(await lookupWord(a.id,p.id,term,context),{headers:{'Cache-Control':'no-store'}});
  }catch(e){
    return Response.json({error:(e as Error).message},{status:400,headers:{'Cache-Control':'no-store'}});
  }
}
