'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Minus,Plus,X} from 'lucide-react';

export function ReadingImage({src,alt}:{src:string;alt:string}){
 const [show,setShow]=useState(false);
 const [scale,setScale]=useState(1);
 const dialog=useRef<HTMLDialogElement>(null);
 const frame=useRef<HTMLDivElement>(null);
 const [width,setWidth]=useState(0);
 useEffect(()=>{
   if(!show)return;
   const modal=dialog.current!;
   const prev=document.body.style.overflow;
   document.body.style.overflow='hidden';
   modal.showModal();
   const measure=()=>{
    const box=frame.current, img=box?.querySelector('img');
    if(box&&img?.naturalWidth)setWidth(Math.min(box.clientWidth,box.clientHeight*img.naturalWidth/img.naturalHeight));
   };
   const observer=new ResizeObserver(measure);
   observer.observe(frame.current!);
   const img=frame.current!.querySelector('img')!;
   img.addEventListener('load',measure);
   return ()=>{observer.disconnect();img.removeEventListener('load',measure);document.body.style.overflow=prev;modal.close()};
 },[show]);
 function zoom(next:number){
  const box=frame.current!;
  const factor=next/scale;
  const left=(box.scrollLeft+box.clientWidth/2)*factor-box.clientWidth/2;
  const top=(box.scrollTop+box.clientHeight/2)*factor-box.clientHeight/2;
  setScale(next);
  requestAnimationFrame(()=>box.scrollTo(next===1?0:left,next===1?0:top));
 }
 return <>
  <button className="view-figure" aria-label={'放大查看 '+alt} onClick={()=>{setScale(1);setWidth(0);setShow(true)}}>
   <img src={src} alt={alt} loading="lazy" decoding="async"/>
  </button>
  {show&&createPortal(<dialog ref={dialog} className="figure-modal" aria-label="原文图片预览"
    onCancel={e=>{e.preventDefault();setShow(false)}}
    onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')setShow(false)}}
    onClick={e=>{if(e.target===e.currentTarget)setShow(false)}}>
    <div className="figure-controls">
     <button aria-label="缩小" disabled={scale<=1} onClick={()=>zoom(scale-.5)}><Minus/></button>
     <button aria-label="恢复适合窗口" onClick={()=>zoom(1)}>{scale*100}%</button>
     <button aria-label="放大" disabled={scale>=5} onClick={()=>zoom(scale+.5)}><Plus/></button>
     <button aria-label="关闭预览" onClick={()=>setShow(false)}><X/></button>
    </div>
    <div ref={frame} className="figure-frame" onClick={e=>{if(e.target===e.currentTarget)setShow(false)}}>
     <img src={src} alt={alt} style={{width:width?width*scale:'100%',cursor:scale>1?'zoom-out':'zoom-in'}} onClick={()=>zoom(scale>1?1:2)}/>
    </div>
  </dialog>,document.body)}
 </>;
}
