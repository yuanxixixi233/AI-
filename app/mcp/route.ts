import {readerStatus} from '@/lib/reader-status';
import {publishArticle} from '@/lib/learning-store';
import {hasEditorOwnerAccess,hasEditorServiceAccess} from '@/lib/editor-auth';
import {startDeepseekDraft,stepDeepseekDraft,finishDeepseekDraft,deepseekDraftStatus} from '@/lib/deepseek-editor';
export const dynamic='force-dynamic';
const tools=[{name:'reader_status',description:'查看知序已发布文章、日期和每日带读的编辑要求，按当前用户的文章评分汇总选题偏好，结合没懂标记与提问次数调整讲解，不读取笔记或问答正文。',inputSchema:{type:'object',properties:{},additionalProperties:false}},{name:'article_publish',description:'把逐字核验的原文带读保存到知序文章库，保留历史，不需要重新部署网站。稿件字段与要求先用reader_status读取。',inputSchema:{type:'object',properties:{article:{type:'object',description:'符合editorial.shape的完整文章，包含逐句双语解析、课程理论、生活案例和全部练习'}},required:['article'],additionalProperties:false}}];
tools.push(...[{name:'deepseek_start',description:'提交核实过的微信公众号原链及逐字一致的原文，使用source模式。按reader_status规则由DeepSeek生成独立译文与教学内容。',inputSchema:{type:'object',properties:{source:{type:'object'}},required:['source'],additionalProperties:false}},{name:'deepseek_step',description:'用服务器保密配置的DeepSeek完成下一个带读步骤，自动保存，可在失败后继续。',inputSchema:{type:'object',properties:{jobId:{type:'string'}},required:['jobId'],additionalProperties:false}},{name:'deepseek_status',description:'查看DeepSeek带读草稿的已完成步骤与下一步。',inputSchema:{type:'object',properties:{jobId:{type:'string'}},required:['jobId'],additionalProperties:false}},{name:'deepseek_finish',description:'检查DeepSeek各步骤均完成后发布原文带读，保留原文与历史文章。',inputSchema:{type:'object',properties:{jobId:{type:'string'}},required:['jobId'],additionalProperties:false}}] as any);
export async function POST(r:Request){let id:unknown=null;try{const b=await r.json() as Record<string,any>;id=b.id??null;let result:unknown;
 if(b.method==='tools/call'&&!hasEditorServiceAccess(r)&&!hasEditorOwnerAccess(r))return Response.json({jsonrpc:'2.0',id,error:{code:-32001,message:'需要编辑授权'}},{status:401,headers:{'Cache-Control':'no-store'}});
 if(b.method==='server/discover')result={supportedVersions:['2026-07-28'],capabilities:{tools:{}}};
 else if(b.method==='initialize')result={protocolVersion:'2025-03-26',capabilities:{tools:{}},serverInfo:{name:'知序金融研习',version:'1.0.0'}};
 else if(b.method==='notifications/initialized')return new Response(null,{status:202});
 else if(b.method==='ping')result={};
 else if(b.method==='tools/list')result={tools};
 else if(b.method==='tools/call'){try{let data:unknown;if(b.params?.name==='reader_status')data={...await readerStatus(r)};else if(b.params?.name==='article_publish')data=await publishArticle(b.params.arguments.article);else if(b.params?.name==='deepseek_start')data=await startDeepseekDraft(b.params.arguments.source,r.headers.get('oai-authenticated-user-id'));else if(b.params?.name==='deepseek_step')data=await stepDeepseekDraft(b.params.arguments.jobId);else if(b.params?.name==='deepseek_status')data=await deepseekDraftStatus(b.params.arguments.jobId);else if(b.params?.name==='deepseek_finish')data=await finishDeepseekDraft(b.params.arguments.jobId);else throw new Error('工具不存在');result={content:[{type:'text',text:JSON.stringify(data)}]};}catch(e){result={isError:true,content:[{type:'text',text:(e as Error).message}]};}}
 else return Response.json({jsonrpc:'2.0',id,error:{code:-32601,message:'Method not found'}});
 return Response.json({jsonrpc:'2.0',id,result});
 }catch(e){return Response.json({jsonrpc:'2.0',id,error:{code:-32603,message:(e as Error).message}});}}

