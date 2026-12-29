import type {Question} from './learning-types';
export function grade(q:Question,value:unknown):'correct'|'wrong'|'self' {
 if(q.type==='self')return 'self';
 if(q.type==='number')return Number.isFinite(Number(value))&&Math.abs(Number(value)-Number(q.answer))<=(q.tolerance??0.01)?'correct':'wrong';
 if(q.type==='word'){const t=String(value).trim().replace(/[\s。，,!！]/g,'');return q.accepted?.includes(t)?'correct':'wrong';}
 if(q.type==='multiple')return Array.isArray(value)&&JSON.stringify([...value].sort())===JSON.stringify([...(q.answer as number[])].sort())?'correct':'wrong';
 return Number(value)===q.answer?'correct':'wrong';
}
