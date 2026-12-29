import type {Article} from './learning-types';
const catalogue:Record<string,{region:string;topics:string[]}>= {
 'study-2026-12-09':{region:'美国',topics:['经济增长','货币政策','通胀','债券与利率','财政政策','产业与生产率']},
 'cook-full-2026-12-08':{region:'美国',topics:['全球贸易','经济增长','货币政策','通胀','就业','产业与生产率']},
 'nbs-full-2026-12-08':{region:'中国',topics:['经济数据','消费与投资','产业与生产率']},
 'oecd-full-2026-12-07':{region:'全球',topics:['经济增长','全球贸易','通胀','财政政策','产业与生产率']},
};
export function articleTopics(a:Article){return {region:a.region||catalogue[a.id]?.region||'全球',topics:a.topics?.length?a.topics:catalogue[a.id]?.topics||['宏观分析']};}
export function originalTitle(a:Article){return a.contentMode==='learning-brief'?a.title:a.englishTitle||a.title;}
