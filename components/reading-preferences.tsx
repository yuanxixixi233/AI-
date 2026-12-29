'use client';
import {useCallback, useEffect, useId, useRef, useState} from 'react';
import {ChevronDown, Settings2, X} from 'lucide-react';
import {useLearning} from './learning-context';
import type {LearningState, StudyItem} from '@/lib/learning-types';
import {defaultPreferences, normalizeReaderPreferences, readingFonts, type ReaderPreferences, type ReadingFont} from '@/lib/reader-preferences';
export {defaultPreferences} from '@/lib/reader-preferences';

const preferenceKey = 'reader-preferences';
type Learning = ReturnType<typeof useLearning>;
type Coordinator = {
  current: ReaderPreferences;
  version: number;
  savedVersion: number;
  users: number;
  timer?: ReturnType<typeof setTimeout>;
  running?: Promise<void>;
  stopListening?: () => void;
  setRecords: Learning['setRecords'];
  api: Learning['api'];
};
const coordinators = new WeakMap<Learning['setRecords'], Coordinator>();

function updateRecord(state: LearningState, item: StudyItem): LearningState {
  return {...state, items: [item, ...(state.items || []).filter(i => i.key !== preferenceKey)]};
}
function optimisticItem(prefs: ReaderPreferences): StudyItem {
  return {key: preferenceKey, kind: 'preferences', articleId: '', payload: {...prefs}, updatedAt: new Date().toISOString()};
}
function schedule(c: Coordinator) {
  if (c.timer) clearTimeout(c.timer);
  c.timer = setTimeout(() => {c.timer = undefined; void flush(c);}, 450);
}
function flush(c: Coordinator): Promise<void> {
  if (c.timer) {clearTimeout(c.timer); c.timer = undefined;}
  if (c.running) return c.running.then(() => c.savedVersion < c.version ? flush(c) : undefined);
  if (c.savedVersion >= c.version) return Promise.resolve();
  const version = c.version;
  const payload = {...c.current};
  c.running = (async () => {
    try {
      const d = await c.api({op: 'item', kind: 'preferences', key: preferenceKey, articleId: '', payload});
      c.savedVersion = version;
      // An older response must not overwrite a more recent slider change.
      if (version === c.version && d.item) c.setRecords(s => updateRecord(s, d.item));
    } catch {
      // api already exposes the failure. Keep the applied choice so the next
      // change, focus loss or explicit panel close can retry the same revision.
    } finally {c.running = undefined;}
  })();
  return c.running;
}

export function useReaderPreferences() {
  const {records, setRecords, api} = useLearning();
  const saved = records.items?.find(i => i.key === preferenceKey)?.payload;
  let coordinator = coordinators.get(setRecords);
  if (!coordinator) {
    coordinator = {current: normalizeReaderPreferences(saved), version: 0, savedVersion: 0, users: 0, setRecords, api};
    coordinators.set(setRecords, coordinator);
  }
  const c = coordinator;
  c.api = api;
  // Cloud hydration can update untouched settings. While there is an edit in
  // flight, the shared optimistic snapshot remains authoritative for all panels.
  if (c.savedVersion === c.version && !c.running) {
    const next = normalizeReaderPreferences(saved);
    if (JSON.stringify(next) !== JSON.stringify(c.current)) c.current = next;
  }
  const setPrefs = useCallback((patch: Partial<ReaderPreferences>) => {
    const legacy = patch.font !== undefined && patch.englishFont === undefined ? {englishFont: patch.font} : {};
    const next = normalizeReaderPreferences({...c.current, ...patch, ...legacy});
    if (JSON.stringify(next) === JSON.stringify(c.current)) return;
    c.current = next;
    c.version++;
    c.setRecords(s => updateRecord(s, optimisticItem(next)));
    schedule(c);
  }, [c]);
  const flushPrefs = useCallback(() => flush(c), [c]);
  useEffect(() => {
    c.users++;
    if (c.users === 1) {
      function saveOnExit() {void flush(c);}
      function saveWhenHidden() {if (document.visibilityState === 'hidden') saveOnExit();}
      window.addEventListener('pagehide', saveOnExit);
      document.addEventListener('visibilitychange', saveWhenHidden);
      c.stopListening = () => {window.removeEventListener('pagehide', saveOnExit); document.removeEventListener('visibilitychange', saveWhenHidden);};
    }
    return () => {
      c.users--;
      if (!c.users) {c.stopListening?.(); c.stopListening = undefined; void flush(c);}
    };
  }, [c]);
  return {prefs: c.current, setPrefs, flushPrefs};
}

const sizeControls = [
  {key: 'englishFont', label: '英文', min: 16, max: 30},
  {key: 'chineseFont', label: '中文', min: 14, max: 26},
  {key: 'annotationFont', label: '旁注', min: 12, max: 22},
] as const;
const fontRoles = [
  {key: 'bodyTextFont', label: '正文与解读'},
  {key: 'headingFont', label: '章节与小标题'},
  {key: 'noteFont', label: '词语与数字旁注'},
  {key: 'exampleFont', label: '案例'},
] as const;
const fontSample = '国内生产总值（GDP）是衡量一个国家在一定时期内生产的最终商品和服务的总价值。';

export function ReadingSettings({compact = false}: {compact?: boolean}) {
  const {prefs, setPrefs, flushPrefs} = useReaderPreferences();
  const [open, setOpen] = useState<'all' | typeof sizeControls[number]['key'] | null>(null);
  const id = useId();
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {if (!container.current?.contains(e.target as Node)) {setOpen(null); void flushPrefs();}};
    const escape = (e: KeyboardEvent) => {if (e.key === 'Escape') {setOpen(null); void flushPrefs();}};
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape);};
  }, [open, flushPrefs]);
  function toggle(key: NonNullable<typeof open>) {setOpen(open === key ? null : key); if (open === key) void flushPrefs();}
  return <div ref={container} className={'reading-settings reader-preferences' + (compact ? ' reading-settings-compact' : '')}>
    <div className="reader-setting-buttons">
      {compact && sizeControls.map(control => <button key={control.key} className="reader-setting-pill" aria-expanded={open === control.key} aria-controls={id} onClick={() => toggle(control.key)}>{control.label} · {prefs[control.key]}px<ChevronDown size={12}/></button>)}
      <button className="reader-setting-pill" aria-expanded={open === 'all'} aria-controls={id} onClick={() => toggle('all')}><Settings2 size={15}/>{compact ? '字体与排版' : '阅读设置'}<ChevronDown size={13}/></button>
    </div>
    {open && <section id={id} className={'settings-panel reader-settings-panel' + (open === 'all' ? ' reader-settings-full' : '')} aria-label={open === 'all' ? '阅读设置' : sizeControls.find(s => s.key === open)!.label + '字号设置'}>
      <div className="reader-settings-heading"><strong>{open === 'all' ? '阅读设置' : sizeControls.find(s => s.key === open)!.label + '字号'}</strong><button className="icon-button" aria-label="关闭阅读设置" onClick={() => {setOpen(null); void flushPrefs();}}><X size={17}/></button></div>
      <div className="reader-size-controls">{sizeControls.filter(control => open === 'all' || open === control.key).map(control => <label className="reader-size-row" key={control.key} htmlFor={id + control.key}><span>{control.label}字号</span><output>{prefs[control.key]}px</output><input id={id + control.key} aria-label={control.label + '字号'} type="range" min={control.min} max={control.max} value={prefs[control.key]} onChange={e => setPrefs({[control.key]: Number(e.target.value)})} onPointerUp={() => void flushPrefs()} onKeyUp={() => void flushPrefs()} onBlur={() => void flushPrefs()}/></label>)}</div>
      {open === 'all' && <>
        <fieldset className="reader-font-roles"><legend>按模块选择字体</legend>{fontRoles.map(role => <label key={role.key}><span>{role.label}</span><select value={prefs[role.key]} onChange={e => setPrefs({[role.key]: e.target.value as ReadingFont})}>{Object.entries(readingFonts).map(([key, font]) => <option value={key} key={key}>{font.label}</option>)}</select></label>)}</fieldset>
        <fieldset className="reader-font-specimens"><legend>正文试读 · 点选应用</legend>{Object.entries(readingFonts).map(([key, font]) => <button key={key} className="reader-font-specimen" aria-pressed={prefs.bodyTextFont === key} onClick={() => setPrefs({bodyTextFont: key as ReadingFont})}><span className="reader-font-name">{font.label}{prefs.bodyTextFont === key ? ' · 已选' : ''}</span><span className="reader-font-sample" style={{fontFamily: font.family}}>{fontSample}</span></button>)}<small>本机未安装的字体会使用宋体类备用字体。</small></fieldset>
        <div className="reader-general-settings"><label>阅读宽度<select value={prefs.width} onChange={e => setPrefs({width: e.target.value as ReaderPreferences['width']})}><option value="comfortable">舒适</option><option value="wide">宽屏</option></select></label>{([['night', '深色阅读'], ['focus', '专注阅读'], ['motion', '首页背景动效'], ['translation', '默认显示译文']] as const).map(([key, label]) => <label key={key}><input type="checkbox" checked={prefs[key]} onChange={e => setPrefs({[key]: e.target.checked})}/>{label}</label>)}</div>
      </>}
    </section>}
  </div>;
}
