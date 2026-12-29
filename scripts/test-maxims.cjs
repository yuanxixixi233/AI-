const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const tide = JSON.parse(fs.readFileSync('lib/tide-maxims.json','utf8'));
const all = [...tide.daily, ...Object.values(tide.solarTerms).flat(), ...Object.values(tide.seasons).flat()];
const english = tide.english;
let deepseekCalls = 0;

function load(file) {
  const obj = {exports:{}};
  const code = ts.transpileModule(fs.readFileSync(file,'utf8'), {
    compilerOptions:{module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2020, esModuleInterop:true}
  }).outputText;
  function imports(name) {
    if (name === './tide-maxims.json') return tide;
    if (name === './deepseek') return {deepseekJson: async () => {deepseekCalls++; return {value:{lines:[]}};}};
    throw Error(name);
  }
  vm.runInNewContext(code,{module:obj, exports:obj.exports, require:imports, Math, Date});
  return obj.exports;
}

(async () => {
  const {getDailyMaxim, claimHomeMaxim} = load('lib/maxims.ts');
  assert(all.length >= 150);
  assert.equal(new Set(all.map(q => q.text)).size, all.length);
  assert(all.every(q => q.text && q.source && q.text.length <= 35));
  assert.equal(Object.keys(tide.solarTerms).length, 24);
  assert.equal(new Set(english.map(q => q.text)).size, english.length);
  assert(english.length >= 30);
  assert(english.every(q => q.text && q.source && q.text.length <= 90 && !/[\u4e00-\u9fff]/.test(q.text)));
  assert.equal(new Set([...all, ...english].map(q => q.text)).size, all.length + english.length);

  // 同一天、不同时间、不同用户都拿到同一句。
  const morning = new Date('2026-12-25T01:00:00Z');
  const evening = new Date('2026-12-25T15:00:00Z');
  const a = getDailyMaxim(morning);
  const b = getDailyMaxim(evening);
  assert.deepEqual(a, b);
  assert.deepEqual(await claimHomeMaxim({}, 'reader-a'), a);
  assert.deepEqual(await claimHomeMaxim({}, 'reader-b'), a);

  // 节气当天固定换成对应古典诗句，仍用中文书法字。
  const whiteDew = getDailyMaxim(new Date('2026-09-07T04:00:00Z'));
  assert.match(whiteDew.occasion || '', /白露/);
  assert.equal(whiteDew.lang, 'zh');
  assert(tide.solarTerms['白露'].some(q => q.text === whiteDew.text));
  const heavySnow = getDailyMaxim(new Date('2026-12-07T04:00:00Z'));
  assert.match(heavySnow.occasion || '', /大雪/);
  assert.equal(heavySnow.lang, 'zh');
  assert(tide.solarTerms['大雪'].some(q => q.text === heavySnow.text));

  // 连续 120 天内英文花体、应季、日常三类都出现，中文重复率低。
  const texts = [];
  let seasonal = 0, en = 0;
  for (let d = 0; d < 120; d++) {
    const item = getDailyMaxim(new Date(Date.UTC(2026, 0, 1 + d, 4)));
    texts.push(item.text);
    if (item.occasion) seasonal++;
    if (item.lang === 'en') {
      en++;
      assert(english.some(q => q.text === item.text));
    } else {
      assert.equal(item.lang, 'zh');
    }
  }
  assert(en >= 15 && en <= 50, '英文句占比应约四分之一，实际 ' + en);
  assert(seasonal > 20 && seasonal < 100);
  // 季节小池（6–7 句）在 120 天中必然有少量复现，整体保持九成以上不重复。
  assert(new Set(texts).size >= 90);
  assert.equal(deepseekCalls, 0);
  console.log(`Home maxims OK: ${all.length + english.length} unique lines (zh ${all.length} / en ${english.length}), deterministic by date, solar-term switch, ~${(en/120*100).toFixed(0)}% English, no DeepSeek dependency.`);
})();
