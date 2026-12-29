const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');

const moduleObject = {exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/poems.ts', 'utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020},
}).outputText, {module:moduleObject,exports:moduleObject.exports,require});
const {homePoems, chooseNextPoem, nextHomePoem, POEM_STORAGE_KEY} = moduleObject.exports;
assert(homePoems.length >= 12 && homePoems.length <= 20);
assert.equal(new Set(homePoems.map(poem=>poem.id)).size, homePoems.length);
assert.equal(new Set(homePoems.map(poem=>poem.lines.join(''))).size, homePoems.length);
for (const poem of homePoems) {
  assert.equal(poem.lines.length, 2);
  assert(poem.lines.every(line=>/^[\p{Script=Han}]{5,7}$/u.test(line)));
  assert(poem.author && poem.title);
  assert(/^https:\/\/(www\.edb\.gov\.hk|libnew\.dzu\.edu\.cn)\//.test(poem.sourceUrl));
  // Every other verse remains reachable, and the previous one is excluded.
  const reachable = new Set();
  for (let slot=0; slot<homePoems.length-1; slot++) {
    const next = chooseNextPoem(poem.id, ()=>slot/(homePoems.length-1));
    assert.notEqual(next.id, poem.id);
    reachable.add(next.id);
  }
  assert.equal(reachable.size, homePoems.length-1);
  for (const randomValue of [-1,0,0.5,1,NaN,Infinity]) assert.notEqual(chooseNextPoem(poem.id, ()=>randomValue).id, poem.id);
}
const values = new Map([[POEM_STORAGE_KEY,homePoems[0].id]]);
const storage = {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
let previous = homePoems[0].id;
for (let visit=0; visit<100; visit++) {
  const poem = nextHomePoem(storage, ()=>0);
  assert.notEqual(poem.id, previous);
  assert.equal(values.get(POEM_STORAGE_KEY), poem.id);
  previous = poem.id;
}
const disabledStorage = {getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}};
for (let visit=0; visit<20; visit++) {
  const poem = nextHomePoem(disabledStorage, ()=>0);
  assert.notEqual(poem.id, previous);
  previous = poem.id;
}
assert(homePoems.some(poem=>poem.lines[0]==='半亩方塘一鉴开' && poem.author==='朱熹'));
assert(homePoems.some(poem=>poem.lines[0]==='书卷多情似故人' && poem.author==='于谦'));
const componentModule = {exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('components/home-poem.tsx', 'utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX},
}).outputText, {module:componentModule,exports:componentModule.exports,require:name=>name==='@/lib/poems'?moduleObject.exports:require(name)});
const React = require('react');
const {renderToStaticMarkup} = require('react-dom/server');
const renderInitial = ()=>renderToStaticMarkup(React.createElement(componentModule.exports.default));
assert.equal(renderInitial(),renderInitial());
// The per-reader maxim is reserved after hydration. SSR must not flash a repeat.
assert(renderInitial().includes('每日一句美言'));
assert(renderInitial().includes('aria-busy="true"'));
assert(!renderInitial().includes('data-poem-id='));
assert(!renderInitial().includes('半亩方塘一鉴开'));
console.log(JSON.stringify({poems:homePoems.length,uniqueVerifiedCouplets:'pass',noConsecutiveRepeat:'pass',persistedVisits:'pass',disabledStorageFallback:'pass',allOtherVersesReachable:'pass',stableServerMarkup:'pass'}));
