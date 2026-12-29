export type HomePoem = {
  id: string;
  lines: readonly [string, string];
  author: string;
  title: string;
  sourceUrl: string;
};

const edbCollection = 'https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/chi-edu/resources/primary/lang/pdp/20250606_PDF.pdf';
const readingRoom = 'https://libnew.dzu.edu.cn/whhdyydtg/info/1093/1025.htm';
const edbSayings = 'https://www.edb.gov.hk/sc/curriculum-development/kla/chi-edu/chinese-culture/chi-culture-calligraphy2021.html';
const readingReflection = 'https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/chi-edu/resources/primary/lang/jilei_shi_pdf/jilei_shi_087.pdf';

// Public-domain verses checked against the linked educational sources.
// Simplified characters match the rest of the interface; wording is unchanged.
export const homePoems: readonly HomePoem[] = [
  {id:'pond-and-clouds',lines:['半亩方塘一鉴开','天光云影共徘徊'],author:'朱熹',title:'观书有感',sourceUrl:readingReflection},
  {id:'living-water',lines:['问渠那得清如许','为有源头活水来'],author:'朱熹',title:'观书有感',sourceUrl:readingReflection},
  {id:'books-as-friends',lines:['书卷多情似故人','晨昏忧乐每相亲'],author:'于谦',title:'观书',sourceUrl:readingRoom},
  {id:'water-and-new-flowers',lines:['活水源流随处满','东风花柳逐时新'],author:'于谦',title:'观书',sourceUrl:readingRoom},
  {id:'reading-in-spring',lines:['读书不觉已春深','一寸光阴一寸金'],author:'王贞白',title:'白鹿洞二首·其一',sourceUrl:readingRoom},
  {id:'reading-at-ease',lines:['读书切戒在慌忙','涵泳工夫兴味长'],author:'陆九渊',title:'读书',sourceUrl:readingRoom},
  {id:'reread-and-reflect',lines:['旧书不厌百回读','熟读深思子自知'],author:'苏轼',title:'送安惇秀才失解西归',sourceUrl:readingRoom},
  {id:'birds-and-flowers',lines:['好鸟枝头亦朋友','落花水面皆文章'],author:'翁森',title:'四时读书乐·春',sourceUrl:readingRoom},
  {id:'green-by-the-window',lines:['读书之乐乐何如','绿满窗前草不除'],author:'翁森',title:'四时读书乐·春',sourceUrl:readingRoom},
  {id:'learning-and-doing',lines:['纸上得来终觉浅','绝知此事要躬行'],author:'陆游',title:'冬夜读书示子聿',sourceUrl:'https://www.edb.gov.hk/attachment/tc/edu-system/preprimary-kindergarten/preprimary-voucher/2018-19_Kindergartens%20and%20Child%20Care%20Centres%20in%20Korea.pdf#page=30'},
  {id:'spring-in-the-garden',lines:['春色满园关不住','一枝红杏出墙来'],author:'叶绍翁',title:'游园不值',sourceUrl:'https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/chi-edu/resources/primary/lang/jilei_shi_pdf/jilei_shi_092.pdf'},
  {id:'young-lotus',lines:['小荷才露尖尖角','早有蜻蜓立上头'],author:'杨万里',title:'小池',sourceUrl:'https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/chi-edu/recommended-passages/KS1_18.pdf'},
  {id:'quiet-spring',lines:['泉眼无声惜细流','树阴照水爱晴柔'],author:'杨万里',title:'小池',sourceUrl:'https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/chi-edu/recommended-passages/KS1_18.pdf'},
  {id:'orioles-and-egrets',lines:['两个黄鹂鸣翠柳','一行白鹭上青天'],author:'杜甫',title:'绝句',sourceUrl:edbCollection+'#page=18'},
  {id:'mountain-in-the-window',lines:['窗含西岭千秋雪','门泊东吴万里船'],author:'杜甫',title:'绝句',sourceUrl:edbCollection+'#page=18'},
  {id:'chrysanthemums',lines:['采菊东篱下','悠然见南山'],author:'陶渊明',title:'饮酒·其五',sourceUrl:edbSayings},
  {id:'moon-and-clear-spring',lines:['明月松间照','清泉石上流'],author:'王维',title:'山居秋暝',sourceUrl:edbSayings},
  {id:'lotus-in-sunlight',lines:['接天莲叶无穷碧','映日荷花别样红'],author:'杨万里',title:'晓出净慈寺送林子方',sourceUrl:edbCollection+'#page=18'},
];

export const POEM_STORAGE_KEY = 'zhixu:home-poem:last-id:v1';

export function chooseNextPoem(previousId: string | null | undefined, random: () => number = Math.random): HomePoem {
  const candidates = homePoems.filter(poem => poem.id !== previousId);
  const value = random();
  const normalized = Number.isFinite(value) ? Math.max(0, Math.min(value, 1 - Number.EPSILON)) : 0;
  return candidates[Math.floor(normalized * candidates.length)];
}

type PoemStorage = Pick<Storage, 'getItem' | 'setItem'>;
let lastPoemInPage: string | null = null;

export function nextHomePoem(storage?: PoemStorage, random: () => number = Math.random): HomePoem {
  let previousId = lastPoemInPage;
  try { previousId = storage?.getItem(POEM_STORAGE_KEY) || previousId; } catch { /* Storage can be disabled. */ }
  const poem = chooseNextPoem(previousId, random);
  lastPoemInPage = poem.id;
  try { storage?.setItem(POEM_STORAGE_KEY, poem.id); } catch { /* Page memory still prevents repetition. */ }
  return poem;
}
