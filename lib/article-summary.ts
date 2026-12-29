import type {Article} from './learning-types';

export function articleSummary(a: Article) {
  const {id, learningDate, sourceDate, title, englishTitle, subtitle, author, source,
    sourceUrl, language, format, contentMode, difficulty, category, region, topics, minutes, cover} = a;
  return {id, learningDate, sourceDate, title, englishTitle, subtitle, author, source,
    sourceUrl, language, format, contentMode, difficulty, category, region, topics, minutes, cover,
    selectionReason: a.selectionReason || a.takeaways[0] || a.overview.slice(0, 180),
    bilingual: a.chapters.some(c => c.passages.some(p => p.translation)),
    chapters: a.chapters.map(({id,title}) => ({id,title})),
    questionCount: a.questions.length};
}
export type ArticleSummary = ReturnType<typeof articleSummary>;
