const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict'), ts = require('typescript');
const { DatabaseSync } = require('node:sqlite'), sqlite = new DatabaseSync(':memory:');
for (const file of ['0000_naive_redwing.sql', '0001_study_tools.sql', '0002_editorial_work.sql']) sqlite.exec(fs.readFileSync('drizzle/' + file, 'utf8'));
const DB = { prepare(sql) { let args = []; return { bind(...v) { args = v; return this; }, all() { return { results: sqlite.prepare(sql).all(...args) }; }, first() { return sqlite.prepare(sql).get(...args) || null; }, run() { return sqlite.prepare(sql).run(...args); } }; }, batch(items) { return items.map(x => x.run()); } };
const modules = {}; let providerCalls = 0;
function load(file) {
  if (modules[file]) return modules[file];
  const module = { exports: {} };
  function imports(name) {
    if (name === 'cloudflare:workers') return { env: { DB } };
    if (name === './seed-data') return { seedArticles: [] };
    if (name === './deepseek') return { deepseekJson: async () => { providerCalls++; throw Error('Provider must not be called for rejected sources'); } };
    if (name.startsWith('@/')) return load(name.slice(2) + '.ts');
    if (name.startsWith('./')) return load('lib/' + name.slice(2) + '.ts');
    return require(name);
  }
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { module, exports: module.exports, require: imports, URL, Intl, Date, Set, Number, JSON, Response, Request, crypto, TextEncoder });
  return modules[file] = module.exports;
}
(async () => {
  const editor = load('lib/deepseek-editor.ts'), store = load('lib/learning-store.ts');
  const policy = load('lib/source-reading-policy.ts');
  const source = { id: 'test-source-policy', learningDate: '2026-12-13', sourceDate: '2026-12-12', englishTitle: 'Verified publisher title', author: 'Publisher', source: 'Publisher', sourceUrl: 'https://example.org/article', sourceNote: 'Isolated policy test', format: 'short', language: 'zh', contentMode: 'learning-brief', chapters: [{ id: 'c1', passages: [{ id: 'p1', original: 'Fact notes are not publisher original text.' }] }] };
  const blocked = /必须使用已核实的来源原文|学习稿.*撤回|不.*学习稿/;
  const historical = { ...source, id: 'test-before-cutoff', learningDate: '2026-12-12' };
  for (const item of [source, historical]) {
    assert.equal(policy.isDailySourceReading(item), false);
    await assert.rejects(() => editor.startDeepseekDraft(item), blocked);
  }
  assert.equal(policy.isDailySourceReading({ contentMode: 'learning-brief' }), false);
  assert.equal(policy.isDailySourceReading({ learningDate: '2026-12-13', contentMode: 'source' }), true);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM editorial_work').get().n, 0);
  // Jobs queued before the rule changed must not generate, preview or publish.
  for (const item of [source, historical]) {
    sqlite.prepare('INSERT INTO editorial_work VALUES(?,?,?,?)').run('job:' + item.id, 'job', JSON.stringify(item), '2026-12-13T00:00:00Z');
    await assert.rejects(() => editor.stepDeepseekDraft(item.id), blocked);
    await assert.rejects(() => editor.previewDeepseekDraft(item.id), blocked);
    await assert.rejects(() => editor.finishDeepseekDraft(item.id), blocked);
  }
  for (const bilingual of [false, true]) {
    const original = { ...source, id: 'test-original-' + bilingual, contentMode: 'source', bilingual,
      format:'full', sourceUrl:'https://mp.weixin.qq.com/s/test-fixture', chapters:[{ id:'c1', passages:[{id:'p1', original:'家庭每个月的利息支出减少了。'}]}] };
    await assert.rejects(()=>editor.startDeepseekDraft({...original,format:'short'}),/整篇真实原文/);
    assert.equal((await editor.startDeepseekDraft(original)).steps, 3);
    const saved = JSON.parse(sqlite.prepare('SELECT payload FROM editorial_work WHERE key=?').get('job:' + original.id).payload);
    assert.deepEqual(saved, original);
  }
  const article = JSON.parse(fs.readFileSync('lib/seed-data.json', 'utf8'))[0];
  article.id = 'test-direct-policy'; article.contentMode = 'learning-brief'; article.language = 'zh';
  for (const day of ['2026-12-13', '2026-12-12']) {
    article.learningDate = day;
    await assert.rejects(() => store.publishArticle(article), blocked);
  }
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM articles').get().n, 0);
  // Simulate an existing database, including the learner's work on an archived reading.
  const raw = JSON.stringify(article);
  sqlite.prepare('INSERT INTO articles(id,learning_date,payload,created_at) VALUES(?,?,?,?)').run(article.id, article.learningDate, raw, '2026-12-12');
  sqlite.prepare('INSERT INTO attempts VALUES(?,?,?,?,?,?,?)').run('att','owner',article.id,article.questions[0].id,'0','correct','2026-12-12');
  sqlite.prepare('INSERT INTO annotations VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run('note','owner',article.id,'p1','original',0,2,'家庭','highlight','green','旧笔记','2026-12-12');
  const published = { ...article, id: 'test-visible-original', contentMode: 'source', language: 'en' };
  assert.equal((await store.publishArticle(published)).status, 'published');
  assert.equal((await store.publishArticle(published)).status, 'already_saved');
  assert.deepEqual(Array.from(await store.allArticles(), a => a.id), [published.id]);
  assert.equal(sqlite.prepare('SELECT payload FROM articles WHERE id=?').get(article.id).payload, raw);
  assert.equal(sqlite.prepare('SELECT answer FROM attempts WHERE id=?').get('att').answer, '0');
  assert.equal(sqlite.prepare('SELECT note FROM annotations WHERE id=?').get('note').note, '旧笔记');
  assert.equal(providerCalls, 0);
  console.log(JSON.stringify({ allDatesBlocked: 'pass', inFlightResumeRejected: 'pass', inFlightPublishRejected: 'pass', directWriteRejected: 'pass', originalPreserved: 'pass', archivedHidden: 'pass', personalDataPreserved: 'pass', providerCalls }));
})().catch(error => { console.error(error); process.exitCode = 1; });
