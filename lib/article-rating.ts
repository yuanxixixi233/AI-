export const dimensions = [
  {key: 'relevance', label: '选题相关性', hint: '是我现在想弄懂的问题吗？'},
  {key: 'value', label: '实际收获', hint: '学到了能用得上的东西吗？'},
  {key: 'fit', label: '难度合适度', hint: '读起来难度刚好吗？'},
  {key: 'clarity', label: '中栏讲解清晰度', hint: '基础概念和推理步骤讲透了吗？'},
  {key: 'satisfaction', label: '整体满意度', hint: '下次还想读类似的文章吗？'},
] as const;
export type RatingKey = typeof dimensions[number]['key'];
export type Rating = Record<RatingKey, number> & {difficulty?:'too-hard'|'too-easy'};
export const ratingKey = (id:string) => 'article-rating:'+id;
export function parseRating(input:unknown):Rating | null {
  if(!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const data = input as Record<string,unknown>;
  const votes = {} as Rating;
  for(const {key} of dimensions) {
    const n = data[key];
    if(typeof n !== 'number' || !Number.isInteger(n) || n<1 || n>5) return null;
    votes[key] = n;
  }
  if(votes.fit<=3 && (data.difficulty==='too-hard'||data.difficulty==='too-easy')) votes.difficulty=data.difficulty;
  return votes;
}
export function averageRating(r:Rating) {
  return (dimensions.reduce((sum,d)=>sum+r[d.key],0)/dimensions.length).toFixed(1);
}


