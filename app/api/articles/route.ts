import {allArticles, getArticle} from '@/lib/learning-store';
import {withOriginalTitle} from '@/lib/article-normalization';
import {isDailySourceReading} from '@/lib/source-reading-policy';

export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('id');
  const headers = {'Cache-Control':'no-store'};
  if (!id) return Response.json(await allArticles(), {headers});
  const item = await getArticle(id);
  return item && isDailySourceReading(item)
    ? Response.json([withOriginalTitle(item)], {headers})
    : Response.json([], {headers, status:404});
}
