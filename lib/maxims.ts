import tide from './tide-maxims.json';

export type HomeMaxim = {text: string; source: string; occasion?: string; lang?: 'zh' | 'en'};

type Quote = {text: string; source: string};

// 二十四节气按常见公历日期近似定位，允许前后一天浮动（天文时刻逐年有细微差异）。
const SOLAR_TERMS: Array<[string, number, number]> = [
  ['小寒', 1, 5], ['大寒', 1, 20], ['立春', 2, 4], ['雨水', 2, 19],
  ['惊蛰', 3, 5], ['春分', 3, 20], ['清明', 4, 4], ['谷雨', 4, 20],
  ['立夏', 5, 5], ['小满', 5, 21], ['芒种', 6, 5], ['夏至', 6, 21],
  ['小暑', 7, 7], ['大暑', 7, 22], ['立秋', 8, 7], ['处暑', 8, 23],
  ['白露', 9, 7], ['秋分', 9, 23], ['寒露', 10, 8], ['霜降', 10, 23],
  ['立冬', 11, 7], ['小雪', 11, 22], ['大雪', 12, 7], ['冬至', 12, 21]
];

const SEASON_BY_MONTH = ['冬', '冬', '春', '春', '春', '夏', '夏', '夏', '秋', '秋', '秋', '冬'] as const;
const TERM_POOLS = tide.solarTerms as Record<string, Quote[]>;
const SEASON_POOLS = tide.seasons as Record<string, Quote[]>;
const DAILY_POOL = tide.daily as Quote[];
const ENGLISH_POOL = tide.english as Quote[];

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

function pick(pool: Quote[], dayIndex: number, salt: string): Quote {
  // 步长与池长互质：只有相隔整库长度的日子才会撞句，稀疏命中的小池也均衡轮转。
  let step = Math.max(1, Math.floor(pool.length * 0.618));
  while (gcd(step, pool.length) !== 1) step++;
  const offset = stableHash(salt) % pool.length;
  return pool[(dayIndex * step + offset) % pool.length];
}

/** 按北京时间返回当天唯一的一句美言；节气当天换对应古典诗句，其余日子有时英文花体、有时应季、有时不应季。 */
export function getDailyMaxim(now: Date = new Date()): HomeMaxim {
  const shanghai = new Date(now.getTime() + 8 * 3600 * 1000);
  const year = shanghai.getUTCFullYear();
  const month = shanghai.getUTCMonth() + 1;
  const day = shanghai.getUTCDate();
  const dayIndex = Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const term = SOLAR_TERMS.find(([, m, d]) => m === month && day === d);
  if (term) {
    const pool = TERM_POOLS[term[0]];
    if (pool?.length) {
      return {...pick(pool, dayIndex, `term:${term[0]}`), occasion: `${term[0]} · 节气`, lang: 'zh'};
    }
  }

  // 约四分之一的日子出英文短句，英文用花体呈现。
  if (ENGLISH_POOL.length && stableHash(`${dateKey}:english-roll-v15`) % 100 < 25) {
    return {...pick(ENGLISH_POOL, dayIndex, 'english'), lang: 'en'};
  }

  const season = SEASON_BY_MONTH[month - 1];
  const seasonal = stableHash(`${dateKey}:season-roll`) % 100 < 30;
  if (seasonal && SEASON_POOLS[season]?.length) {
    return {...pick(SEASON_POOLS[season], dayIndex, `season:${season}`), occasion: `${season} · 时令`, lang: 'zh'};
  }
  return {...pick(DAILY_POOL, dayIndex, 'daily'), lang: 'zh'};
}

/** 兼容旧接口名：每日美言按日期固定，不再按用户随机消耗句库，也不再调用 DeepSeek。 */
export function claimHomeMaxim(_db?: unknown, _userId?: string): Promise<HomeMaxim> {
  return Promise.resolve(getDailyMaxim());
}
