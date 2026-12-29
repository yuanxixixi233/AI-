'use client';

import {useEffect, useRef, useState, type CSSProperties} from 'react';
import type {HomeMaxim} from '@/lib/maxims';

async function nextMaxim(): Promise<HomeMaxim> {
  const response = await fetch('/api/learning', {
    method:'POST', cache:'no-store', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({op:'next-maxim'}),
  });
  if (!response.ok) throw Error('暂时无法载入美言');
  const item = await response.json() as HomeMaxim;
  if (!item?.text || !item.source) throw Error('美言内容不完整');
  return item;
}

export default function HomePoem({initial}:{initial:HomeMaxim}) {
  const [item, setItem] = useState<HomeMaxim | null>(initial);
  const [failed, setFailed] = useState(false);
  const [visit, setVisit] = useState(0);
  const active = useRef<{visit:number; request:Promise<HomeMaxim>} | null>(null);
  useEffect(() => {
    let mounted = true;
    setFailed(false);
    // StrictMode replays this effect. Share only that visit's pending request.
    if (active.current?.visit !== visit) active.current = {visit, request:nextMaxim()};
    active.current.request.then(
      value => {if (mounted) setItem(value);},
      () => {if (mounted && !initial) setFailed(true);}
    );
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) setVisit(n => n + 1);
    };
    window.addEventListener('pageshow', restore);
    return () => {mounted = false; window.removeEventListener('pageshow', restore);};
  }, [visit, initial]);

  const width = Math.max(item?.text.length || 8, 8);
  const langClass = item?.lang === 'en' ? 'tide-maxim-en' : 'tide-maxim-zh';
  return <>
    <h1 className={`home-poem tide-maxim ${langClass}`} data-poem-id={item?.text} data-lang={item?.lang || 'zh'}
        aria-live="polite" aria-busy={!item && !failed}
        style={{'--verse-width':width} as CSSProperties}>
      {item?.text || (failed ? '知序' : '')}
    </h1>
    <p className="poem-attribution">
      {item ? <>每日美言 · {item.source}{item.occasion ? ` · ${item.occasion}` : ''}</> : '每日美言'}
      {failed && <> · <button type="button" onClick={() => setVisit(n => n + 1)}>重新载入</button></>}
    </p>
  </>;
}
