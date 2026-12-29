import type {Passage} from './learning-types';
// This is the only source of preset marks and their corresponding margin notes.
export function passageNotes(p:Passage){const used:{start:number;end:number}[]=[];return (p.glossary||[]).flatMap(g=>{const start=p.original.indexOf(g.anchor),end=start+g.anchor.length;if(!g.anchor||!g.meaning||start<0||used.some(r=>start<r.end&&end>r.start))return [];used.push({start,end});return [{...g,start,end,kind:g.kind||'term'}];});}
