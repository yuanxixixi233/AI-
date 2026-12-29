const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');

// Exercise two independently mounted settings consumers against one context,
// including an old server response arriving after a newer slider change.
const modules = {};
const timers = new Map();
const effects = [];
const requests = [];
let nextTimer = 0;
const context = {records: {items: []}};
context.setRecords = fn => {context.records = fn(context.records);};
context.api = body => new Promise(resolve => requests.push({body, resolve}));
function load(file) {
  if (modules[file]) return modules[file];
  const module = {exports: {}};
  const imports = name => name === 'react' ? {
    useCallback: fn => fn, useEffect: fn => effects.push(fn),
    useId: () => ':test:', useRef: value => ({current: value}), useState: value => [value, () => {}],
  } : name === 'react/jsx-runtime' || name === 'lucide-react' ? {}
    : name === './learning-context' ? {useLearning: () => context}
    : name === '@/lib/reader-preferences' ? load('lib/reader-preferences.ts') : require(name);
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInNewContext(compiled, {
    module, exports: module.exports, require: imports, Date, JSON, Object, Number, Promise, WeakMap,
    window: {addEventListener() {}, removeEventListener() {}},
    document: {addEventListener() {}, removeEventListener() {}, visibilityState: 'visible'},
    setTimeout(fn) {const id = ++nextTimer; timers.set(id, fn); return id;}, clearTimeout(id) {timers.delete(id);},
  });
  modules[file] = module.exports;
  return module.exports;
}
function advanceTimers() {
  for (const [id, fn] of [...timers]) {timers.delete(id); fn();}
}
const nextTurn = () => new Promise(resolve => setImmediate(resolve));

(async () => {
  const pure = load('lib/reader-preferences.ts');
  const {useReaderPreferences} = load('components/reading-preferences.tsx');
  const migrated = pure.normalizeReaderPreferences({font: 24, night: true, bodyTextFont: 'Arial'});
  assert.equal(migrated.englishFont, 24);
  assert.equal(migrated.chineseFont, 18);
  assert.equal(migrated.annotationFont, 15);
  assert.equal(migrated.bodyTextFont, 'zhong');
  assert.equal(migrated.night, true);
  assert.equal(pure.normalizeReaderPreferences({annotationFont: 99}).annotationFont, 22);
  assert.equal(pure.normalizeReaderPreferences({englishFont: 'not-a-number'}).englishFont, 21);
  assert.equal(pure.readerPreferenceStyles(migrated)['--reader-en-size'], '24px');

  const first = useReaderPreferences();
  first.setPrefs({englishFont: 25});
  const second = useReaderPreferences();
  assert.equal(second.prefs.englishFont, 25, 'all settings instances see the optimistic value');
  second.setPrefs({chineseFont: 16});
  assert.equal(timers.size, 1, 'slider changes share one debounce timer');
  advanceTimers();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.payload.englishFont, 25);
  assert.equal(requests[0].body.payload.chineseFont, 16);

  first.setPrefs({annotationFont: 20});
  requests[0].resolve({item: {key: 'reader-preferences', kind: 'preferences', articleId: '', payload: requests[0].body.payload, updatedAt: 'saved'}});
  await nextTurn();
  assert.equal(context.records.items[0].payload.annotationFont, 20, 'an older response cannot overwrite a newer choice');
  advanceTimers();
  assert.equal(requests.length, 2);
  assert.equal(requests[1].body.payload.englishFont, 25);
  assert.equal(requests[1].body.payload.chineseFont, 16);
  assert.equal(requests[1].body.payload.annotationFont, 20);
  requests[1].resolve({item: {key: 'reader-preferences', kind: 'preferences', articleId: '', payload: requests[1].body.payload, updatedAt: 'saved2'}});
  await nextTurn();
  assert.equal(useReaderPreferences().prefs.annotationFont, 20);
  assert.equal(timers.size, 0);

  const legacy = useReaderPreferences();
  legacy.setPrefs({font: 23});
  assert.equal(useReaderPreferences().prefs.englishFont, 23, 'legacy font setters still change only English');
  assert.equal(useReaderPreferences().prefs.chineseFont, 16);
  assert.equal(useReaderPreferences().prefs.annotationFont, 20);
  console.log('PASS: legacy migration, independent sizes, role validation, coherent settings, shared debounce, stale-response protection');
})().catch(error => {console.error(error); process.exitCode = 1;});
