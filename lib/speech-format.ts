import {speechHighlights} from './speech-highlights';

export type SpeechBlock = {kind:'text'|'example';text:string}|{kind:'list';items:string[]};
const example=/^(?:例如|比如|举个例子|举例|假设|以.{1,18}为例|一个项目如果|这有点像)/;
const pivot=/^(?:解决办法|共识缺失|相比之下|真正的差异|因此|可见|所以|结论是|有效的方法|更好的办法|改善措施|更重要的是|原文把|数据和共识互相强化|管理者如果|这说明|这意味着|如果只有|这种冲突)/;
const bare=(s:string)=>s.replace(/\*\*/g,'').trim();

function emphasize(text:string,anchors:string[]){
  // Protect the author's Markdown. Only wrap characters already in the source.
  const ranges:Array<[number,number]>=[];
  for(const m of text.matchAll(/\*\*[^*]+\*\*/g))ranges.push([m.index!,m.index!+m[0].length]);
  const selected:Array<[number,number]>=[];
  for(const phrase of anchors){
    const start=text.indexOf(phrase),end=start+phrase.length;
    if(start<0||ranges.some(([a,b])=>start<b&&end>a))continue;
    selected.push([start,end]);
    ranges.push([start,end]);
  }
  if(!ranges.length&&bare(text).length>22){
    // A legacy entry can arrive without any inline markup.
    const focus=text.match(/(?:关键在于|关键是|核心是|取决于|意味着|说明)([^，。；：！？“”\n*]{4,18})(?=[，。；：！？])/);
    const first=text.match(/^(?:我判断，|我认为|原文强调|原文指出)?([^，。：；？！\n*]{4,20})(?=[，。：；？！])/);
    if(focus){
      const end=focus.index!+focus[0].length;
      selected.push([end-focus[1].length,end]);
    }else if(first){
      const end=first[0].length;
      selected.push([end-first[1].length,end]);
    }
  }
  for(const [start,end] of selected.sort((a,b)=>b[0]-a[0]))
    text=text.slice(0,start)+'**'+text.slice(start,end)+'**'+text.slice(end);
  return text;
}

// Break only at top-level Chinese punctuation. Keep decimal points, percentages,
// quotes, parentheses and authored emphasis intact.
function sentences(source:string){
  const pairs:Record<string,string>={'“':'”','‘':'’','（':'）','(':')','《':'》','「':'」','【':'】','"':'"'};
  const stack:string[]=[],result:string[]=[];
  let start=0,bold=false;
  for(let i=0;i<source.length;i++){
    const ch=source[i];
    if(ch==='*'&&source[i+1]==='*'){bold=!bold;i++;continue;}
    if(stack.length&&stack[stack.length-1]===ch)stack.pop();
    else if(pairs[ch])stack.push(pairs[ch]);
    if(!bold&&!stack.length&&/[。！？\n]/.test(ch)){
      while(/[。！？]/.test(source[i+1]||''))i++;
      result.push(source.slice(start,i+1));
      start=i+1;
    }
  }
  if(start<source.length)result.push(source.slice(start));
  return result;
}

function enumerated(sentence:string){
  const colon=sentence.indexOf('：');
  if(colon<1||colon>54||!/(?:三|四|几|如下|以下|办法|措施|步骤)/.test(sentence.slice(0,colon)))return;
  const head=sentence.slice(0,colon+1),items=sentence.slice(colon+1).match(/[^；]+；?/g)||[];
  if(items.length<3||[head,...items].some(s=>bare(s).length<4||s.split('**').length%2===0||/[“‘（「(][^”’）」)]*$/.test(s)))return;
  return {head,items};
}

export function speechBlocks(source:string,articleId:string,index:number):SpeechBlock[]{
  const text=emphasize(source,speechHighlights[articleId]?.[index]||[]);
  const blocks:SpeechBlock[]=[];
  let paragraph='',isExample=false,count=0;
  function flush(){
    if(paragraph.trim())blocks.push({kind:isExample?'example':'text',text:paragraph});
    paragraph='';isExample=false;count=0;
  }
  for(const sentence of sentences(text)){
    const plain=bare(sentence);
    if(!plain){flush();continue;}
    const list=enumerated(sentence);
    if(list){
      flush();blocks.push({kind:'text',text:list.head},{kind:'list',items:list.items});continue;
    }
    // Split a long comparison at a clause boundary, never in a decimal or quotation.
    if(plain.length>90){
      const cut=sentence.search(/；|，(?=但系统|但如果|而另一)/);
      if(cut>25&&sentence.length-cut>24&&sentence.slice(0,cut).split('**').length%2===1&&
        !/[“‘（「(][^”’）」)]*$/.test(sentence.slice(0,cut))){
        flush();
        const kind=example.test(plain)?'example':'text';
        blocks.push({kind,text:sentence.slice(0,cut+1)},{kind,text:sentence.slice(cut+1)});
        continue;
      }
    }
    const startsExample=example.test(plain);
    if(startsExample||pivot.test(plain)||count>=2||bare(paragraph).length+plain.length>82)flush();
    if(!paragraph)isExample=startsExample;
    paragraph+=sentence;count++;
    if(sentence.endsWith('\n'))flush();
  }
  flush();
  return blocks;
}
