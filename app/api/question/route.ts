import {answerSavedQuestion,QuestionAnswerError} from '@/lib/deepseek-question';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(request:Request){
 const userId=request.headers.get('oai-authenticated-user-id');if(!userId)return json({error:'请登录后解答个人疑问'},401);
 const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)return json({error:'请求来源不匹配'},403);
 try{const body=await request.json() as Record<string,unknown>;return json({item:await answerSavedQuestion(userId,typeof body.key==='string'?body.key:'',body.retry===true,body.followUp)});}
 catch(error){return json({error:error instanceof Error?error.message:'暂时无法解答，请重试'},error instanceof QuestionAnswerError?error.status:502);}
}
