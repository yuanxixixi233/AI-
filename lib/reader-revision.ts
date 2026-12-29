import {createHash} from 'node:crypto'
import editions from './reader-revision.json'
import type {Article,Passage} from './learning-types'
type Row=[string,string,string,string,string[][]]
type Edition={digest:string;rows:Row[]}
export function reviseReading(a:Article):Article{
 const rev=(editions as unknown as Record<string,Edition>)[a.id]
 if(!rev)return a
 const ps=a.chapters.flatMap(c=>c.passages)
 if(rev.rows.length!==ps.length||rev.digest!==createHash('sha256').update(JSON.stringify(ps.map(p=>[p.id,p.original]))).digest('hex'))return a
 let i=0
 function update(p:Passage):Passage{
   const [plain,logic,name,extra,notes]=rev.rows[i++]
   const brief=[{title:'段落大意',text:plain}]
   if(logic)brief.push({title:'底层逻辑',text:logic})
   const glossary:Passage['glossary']=notes.map(([anchor,meaning])=>({anchor,meaning,kind:/^\d/.test(anchor)?'number':'term'}))
   return {...p,brief,reading:{plain,logic:'',example:'',terms:[]},analysis:brief.map(b=>b.text),
     depth:extra?[{kind:name==='举例'?'example':'theory',title:name,text:extra}]:[],glossary}
 }
 return {...a,chapters:a.chapters.map(c=>({...c,passages:c.passages.map(update)}))}
}
