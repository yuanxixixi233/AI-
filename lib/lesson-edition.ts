import lessons from './lesson-edition.json'
import type {Article} from './learning-types'
import {createHash} from 'node:crypto'
type Edition={digest:string;intro:NonNullable<Article['lesson']>;rows:[string,string,string,[string,string][]][]}
export function lessonEdition(a:Article):Article{
 const edition=(lessons as unknown as Record<string,Edition>)[a.id]
 if(!edition)return a
 const ps=a.chapters.flatMap(c=>c.passages)
 if(ps.length!==edition.rows.length||createHash('sha256').update(JSON.stringify(ps.map(p=>[p.id,p.original]))).digest('hex')!==edition.digest)return a
 const l=edition.intro
 let n=0
 return {...a,lesson:l,overview:l.conclusion,background:l.concepts.map(c=>({title:c.name,what:c.text,why:'',practice:'',example:''})),practicalSpeech:{question:l.question,text:l.speech},
 chapters:a.chapters.map(c=>({...c,passages:c.passages.map(p=>{
 const [plain,logic,example,terms]=edition.rows[n++]
 return {...p,brief:[{title:'段落大意',text:plain},...(logic?[{title:'底层逻辑',text:logic}]:[])],reading:{plain,logic:'',terms:[],example:''},analysis:[plain,logic].filter(Boolean),depth:example?[{title:'举例',text:example,kind:'example' as const}]:[],glossary:terms.map(([anchor,meaning])=>({anchor,meaning,kind:/^[0-9]/.test(anchor)?'number' as const:'term' as const}))}
 })}))}
}
