const fs=require('fs');
let source=fs.readFileSync('components/reader.tsx','utf8');
let prefix=source.slice(0,source.indexOf('return <main className="reading-page">'));
prefix=prefix.replace('function Reader()','function FullReader()').replace("chapter.passages.find(p=>p.id===blockId)","article.chapters.flatMap(c=>c.passages).find(p=>p.id===blockId)");
prefix=prefix.replace('return <span key={start}', 'return <span key={start}');
const jump="function jump(cid:string){document.getElementById('chapter-'+cid)?.scrollIntoView({behavior:'smooth',block:'start'});api({op:'progress',articleId:article.id,chapterId:cid}).then(d=>setRecords(s=>({...s,progress:[d.progress,...s.progress.filter(p=>p.articleId!==article.id)]}))).catch(()=>{});}\n";
fs.writeFileSync('components/full-reader.tsx',prefix+jump+fs.readFileSync('components/full-reader-layout.txt','utf8'));
let app=fs.readFileSync('components/learning-app.tsx','utf8').replace("import Reader from './reader'","import Reader from './full-reader'");
fs.writeFileSync('components/learning-app.tsx',app);
