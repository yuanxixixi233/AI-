import {articleSummary} from '@/lib/article-summary';
import {getDailyMaxim} from '@/lib/maxims';
import LearningApp from '@/components/learning-app';
import {allArticles} from '@/lib/learning-store';

export const dynamic='force-dynamic';

export default async function Page(){
  return <LearningApp initialMaxim={getDailyMaxim()} initialArticles={(await allArticles()).map(articleSummary)}/>;
}
