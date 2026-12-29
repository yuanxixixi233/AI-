const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict'), ts = require('typescript');
const React = require('react'), {renderToStaticMarkup} = require('react-dom/server');
const root = path.resolve(__dirname, '..'), modules = new Map();
function load(file) {
  file = path.resolve(root, file);
  if (modules.has(file)) return modules.get(file).exports;
  const module = {exports: {}};
  modules.set(file, module);
  const imports = name => {
    if (name.startsWith('@/') || name.startsWith('.')) {
      let target = name.startsWith('@/') ? path.join(root, name.slice(2)) : path.resolve(path.dirname(file), name);
      if (!path.extname(target)) target = ['.ts', '.tsx', '.json'].map(ext => target + ext).find(fs.existsSync) || target;
      return target.endsWith('.json') ? JSON.parse(fs.readFileSync(target, 'utf8')) : load(target);
    }
    return require(name);
  };
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true}}).outputText;
  vm.runInNewContext(compiled, {module, exports: module.exports, require: imports, URL, Intl, Date, Set, Number, JSON}, {filename: file});
  return module.exports;
}

const {validateArticle} = load('lib/article-validation.ts');
const {grade} = load('lib/grading.ts');
const {Context} = load('components/learning-context.tsx');
const Practice = load('components/practice.tsx').default;
const article = JSON.parse(fs.readFileSync(path.join(root, 'lib/seed-data.json'), 'utf8'))[0];
const q = article.questions.find(q => q.type === 'self');
assert(q, 'fixture needs a self-review question');
q.answer = 'HISTORICAL_REFERENCE_35_TO_60_BP';
const originalAnswer = q.answer;
const attempts = [{id: 'existing-attempt', articleId: article.id, questionId: q.id, answer: JSON.stringify('My historical response'), status: 'self', createdAt: '2026-12-09T00:00:00Z'}];
const attemptSnapshot = JSON.stringify(attempts);
let writes = 0;
function render(a) {
  const noop = () => {};
  const value = {articles: [a], article: a, route: {view: 'practice', id: a.id, chapter: q.chapterId, q: q.id}, records: {attempts, bookmarks: [], annotations: [], progress: [], items: []}, latest: (aid, qid) => attempts.find(attempt => attempt.articleId === aid && attempt.questionId === qid), saved: () => false, bookmark: noop, read: noop, navigate: noop, setRecords: noop, api: () => {writes++; throw Error('No writes during reference rendering');}, notify: noop};
  return renderToStaticMarkup(React.createElement(Context.Provider, {value}, React.createElement(Practice)));
}

validateArticle(article);
assert(render(article).includes(originalAnswer), 'uncorrected historical references still render');
q.referenceCorrection = 'Corrected **policy comparison** reference.';
validateArticle(article);
const corrected = render(article);
assert(corrected.includes('Corrected <strong>policy comparison</strong> reference.'), 'the UI prefers and formats the correction');
assert(!corrected.includes(originalAnswer), 'the outdated reference is replaced only in the displayed reference');
assert.equal(q.answer, originalAnswer, 'the historical answer remains intact');
assert.equal(JSON.stringify(attempts), attemptSnapshot, 'existing attempts remain intact');
assert.equal(grade(q, 'Any self-review response'), 'self', 'correction does not change self-review grading');
assert.equal(writes, 0, 'reference display performs no personal or historical writes');

const invalidShape = structuredClone(article);
invalidShape.questions.find(item => item.id === q.id).referenceCorrection = {text: 'not a string'};
assert.throws(() => validateArticle(invalidShape), /referenceCorrection/);
const invalidType = structuredClone(article);
const choice = invalidType.questions.find(item => item.type !== 'self');
assert(choice, 'fixture needs an objectively graded question');
choice.referenceCorrection = 'A correction cannot replace an objectively graded answer';
assert.throws(() => validateArticle(invalidType), /参考答案勘误仅允许用于简答题/);
console.log(JSON.stringify({legacyReferencePreserved: 'pass',displayPrefersRichCorrection: 'pass',attemptsUnchanged: 'pass',gradingUnchanged: 'pass',nonStringRejected: 'pass',nonSelfRejected: 'pass',noWrites: 'pass'}));
