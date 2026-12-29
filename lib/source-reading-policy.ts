// Withdraw derived briefs from every catalog without deleting their stored records.
type ReadingSource = { learningDate?: string; contentMode?: string; sourceUrl?: string };
export function isDailySourceReading(source: ReadingSource) {
  return source?.contentMode !== "learning-brief";
}
export function isWechatReading(source: ReadingSource) {
  return isDailySourceReading(source) && /^https:\/\/mp\.weixin\.qq\.com\/s(?:\/|\?)/i.test(source.sourceUrl || "");
}
export function assertOriginalReadingSource(source: ReadingSource) {
  if (!isDailySourceReading(source))
    throw Error("学习稿已撤回。必须使用已核实的来源原文，不能以学习稿代替原文。请用 source 模式提交逐字核对的正文，译写单独存放。");
}
