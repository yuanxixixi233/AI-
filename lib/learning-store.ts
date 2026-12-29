import {reviseReading} from './reader-revision';
import {lessonEdition} from './lesson-edition';
import { env } from 'cloudflare:workers';
import { seedArticles } from './seed-data';
import type {Article,LearningState,Question} from './learning-types';
import {validateArticle} from './article-validation';
import {normalizeLegacyArticle,withOriginalTitle} from './article-normalization';
import {assertOriginalReadingSource,isDailySourceReading} from './source-reading-policy';
export function database(){if(!env.DB)throw new Error('学习数据库尚未连接');return env.DB;}
export async function allArticles():Promise<Article[]>{const rows=await database().prepare('SELECT payload FROM articles ORDER BY learning_date DESC, created_at DESC').all<{payload:string}>();const stored=rows.results.map(r=>JSON.parse(r.payload) as Article);const ids=new Set(stored.map(a=>a.id));return [...stored,...seedArticles.filter(a=>!ids.has(a.id))].filter(isDailySourceReading).map(normalizeLegacyArticle).map(withOriginalTitle).map(lessonEdition).map(reviseReading).sort((a,b)=>b.learningDate.localeCompare(a.learningDate));}
export async function getArticle(id:string){
 const row=await database().prepare('SELECT payload FROM articles WHERE id = ?').bind(id).first<{payload:string}>();
 const article:Article|undefined=row?JSON.parse(row.payload):seedArticles.find(a=>a.id===id);
 return article?reviseReading(lessonEdition(normalizeLegacyArticle(article))):undefined;
}
export async function publishArticle(input:unknown){const a=withOriginalTitle(validateArticle(input));const old=await database().prepare('SELECT payload FROM articles WHERE id = ?').bind(a.id).first<{payload:string}>();if(old){if(old.payload===JSON.stringify(a)||old.payload===JSON.stringify(input))return{articleId:a.id,status:'already_saved'};throw new Error('文章已发布；为保留原文标注，不能覆盖。请使用新的文章ID。');}assertOriginalReadingSource(a);await database().prepare('INSERT INTO articles(id,learning_date,payload,created_at) VALUES(?,?,?,?)').bind(a.id,a.learningDate,JSON.stringify(a),new Date().toISOString()).run();return{articleId:a.id,status:'published',title:a.title,learningDate:a.learningDate};}
export async function learningState(userId:string):Promise<LearningState>{const db=database();const [attempts,bookmarks,annotations,progress]=await Promise.all([
db.prepare('SELECT id,article_id AS articleId,question_id AS questionId,answer,status,created_at AS createdAt FROM attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 10000').bind(userId).all(),
db.prepare('SELECT key,kind,article_id AS articleId,target_id AS targetId,note,created_at AS createdAt FROM bookmarks WHERE user_id = ? ORDER BY created_at DESC').bind(userId).all(),
db.prepare('SELECT id,article_id AS articleId,block_id AS blockId,lane,start,end,quote,style,color,note,created_at AS createdAt FROM annotations WHERE user_id = ? ORDER BY created_at DESC').bind(userId).all(),
db.prepare('SELECT article_id AS articleId,chapter_id AS chapterId,updated_at AS updatedAt FROM progress WHERE user_id = ?').bind(userId).all()
]);const items=await db.prepare('SELECT key,kind,article_id AS articleId,payload,updated_at AS updatedAt FROM study_items WHERE user_id = ? AND kind <> \'home-maxim\' ORDER BY updated_at DESC').bind(userId).all<{key:string;kind:string;articleId:string;payload:string;updatedAt:string}>();const readingDays=await db.prepare('SELECT day,SUM(seconds) AS seconds FROM reading_ticks WHERE user_id = ? GROUP BY day ORDER BY day DESC LIMIT 366').bind(userId).all();return{attempts:attempts.results,bookmarks:bookmarks.results,annotations:annotations.results,progress:progress.results,items:items.results.map(r=>({...r,payload:JSON.parse(r.payload)})),readingDays:readingDays.results} as LearningState;}
export async function findQuestion(articleId:string,questionId:string):Promise<{article:Article;question:Question}>{const article=await getArticle(articleId);const question=article?.questions.find(q=>q.id===questionId);if(!article||!question)throw new Error('未找到这道题');return{article,question};}
