import {editorial} from './editorial';
import {allArticles,database} from './learning-store';
import {selectionFeedback} from './selection-feedback';

export async function readerStatus(request:Request){
  const articles=await allArticles();
  // Service-only calls have no visitor identity. Never substitute another user's profile.
  const feedback=await selectionFeedback(database(),request.headers.get('oai-authenticated-user-id'),articles);
  return {instructions:editorial,selectionFeedback:feedback,
    articles:articles.map(a=>({id:a.id,title:a.title,learningDate:a.learningDate,sourceDate:a.sourceDate,
      sourceUrl:a.sourceUrl,source:a.source,category:a.category,format:a.format,difficulty:a.difficulty,contentMode:a.contentMode}))};
}
