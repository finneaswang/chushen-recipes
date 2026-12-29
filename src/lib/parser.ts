import type { Category, Difficulty, Heat, Ingredient, IngredientGroup, Recipe, Step } from '../types';
import { deriveStages } from './stages';
import { uid } from './utils';

export type RecipeDraft = Omit<Recipe, 'id' | 'createdAt' | 'builtIn'>;

export interface ParseReport {
  draft: RecipeDraft;
  found: { title: boolean; url: boolean; ingredients: number; steps: number; stages: number; tips: number; timers: number; timestamps: number };
}

export const SAMPLE_TEXT = `【10分钟搞定】老上海葱油拌面，比面馆还香！
https://www.bilibili.com/video/BV1GJ411x7h7
#美食教程 #葱油拌面 #家常菜

用料（1人份）：
主料：细面条 150g
辅料：小葱 8根、干虾米 10g
调料：食用油 4勺、生抽 2勺、老抽 1勺、白糖 1小勺、蚝油 1勺

做法步骤：
1. 小葱洗净擦干切段，葱白葱绿分开；虾米用温水泡软。（00:35）
2. 冷油下葱白，中小火慢慢炸 3 分钟至微黄。▶ 01:20
3. 放入葱绿继续小火熬 5 分钟，炸到焦黄干枯后捞出。▶ 02:10
4. 下虾米炸 30 秒出香，关火，趁热倒入生抽、老抽、白糖、蚝油搅匀，葱油就做好了。▶ 03:45
5. 另起锅烧开水，下面条中火煮 3 分钟，捞出过一遍凉开水。▶ 04:30
6. 面条沥干，淋 2-3 勺葱油，搭配炸好的葱段拌匀即可。▶ 05:15

小贴士：
💡 葱一定要擦干水分再下锅，否则容易溅油。
💡 全程小火，葱段炸到焦黄但不发黑，香味最足。
⚠️ 葱油冷藏可保存一周，下次拌面直接用。`;

/* ---------- 基础工具 ---------- */

const CN_DIGITS: Record<string, number> = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

function cnToNumber(s: string): number | null {
  if (/^\d+(\.\d+)?$/.test(s)) return parseFloat(s);
  if (s === '半') return 0.5;
  if (s === '十') return 10;
  const m = s.match(/^([一二两三四五六七八九])?十([一二三四五六七八九])?$/);
  if (m) return (m[1] ? CN_DIGITS[m[1]] : 1) * 10 + (m[2] ? CN_DIGITS[m[2]] : 0);
  if (s.length === 1 && s in CN_DIGITS) return CN_DIGITS[s];
  return null;
}

const URL_RE = /https?:\/\/[^\s，。、；！？）)】\]"'<>]+/gi;

function stripDecor(line: string): string {
  return line
    .replace(/^[\s>*\-–—•·▪▫◆◇■□●○★☆✅✔️👉➤►▸|▎#]+/u, '')
    .replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\s]+/u, '')
    .trim();
}

/* ---------- 段落标题识别 ---------- */

type Section = { kind: 'ing'; group: IngredientGroup | null } | { kind: 'step' } | { kind: 'tip' };

const HEADERS: [string, Section][] = [
  ['所需食材', { kind: 'ing', group: null }],
  ['食材清单', { kind: 'ing', group: null }],
  ['食材准备', { kind: 'ing', group: null }],
  ['准备食材', { kind: 'ing', group: null }],
  ['准备材料', { kind: 'ing', group: null }],
  ['食材', { kind: 'ing', group: null }],
  ['用料', { kind: 'ing', group: null }],
  ['材料', { kind: 'ing', group: null }],
  ['原料', { kind: 'ing', group: null }],
  ['主料', { kind: 'ing', group: '主料' }],
  ['主食材', { kind: 'ing', group: '主料' }],
  ['辅料', { kind: 'ing', group: '辅料' }],
  ['配料', { kind: 'ing', group: '辅料' }],
  ['配菜', { kind: 'ing', group: '辅料' }],
  ['调味料', { kind: 'ing', group: '调料' }],
  ['调料', { kind: 'ing', group: '调料' }],
  ['调味', { kind: 'ing', group: '调料' }],
  ['酱汁', { kind: 'ing', group: '调料' }],
  ['做法步骤', { kind: 'step' }],
  ['制作步骤', { kind: 'step' }],
  ['烹饪步骤', { kind: 'step' }],
  ['操作步骤', { kind: 'step' }],
  ['制作方法', { kind: 'step' }],
  ['制作过程', { kind: 'step' }],
  ['详细步骤', { kind: 'step' }],
  ['做法', { kind: 'step' }],
  ['步骤', { kind: 'step' }],
  ['大厨贴士', { kind: 'tip' }],
  ['烹饪贴士', { kind: 'tip' }],
  ['小贴士', { kind: 'tip' }],
  ['贴士', { kind: 'tip' }],
  ['注意事项', { kind: 'tip' }],
  ['小技巧', { kind: 'tip' }],
  ['小窍门', { kind: 'tip' }],
  ['技巧', { kind: 'tip' }],
  ['避坑', { kind: 'tip' }],
  ['要点', { kind: 'tip' }],
  ['心得', { kind: 'tip' }],
  ['tips', { kind: 'tip' }],
];

function detectHeader(raw: string): { section: Section; rest: string } | null {
  const line = stripDecor(raw).replace(/^[【\[［(（]/, '');
  const lower = line.toLowerCase();
  for (const [kw, section] of HEADERS) {
    if (!lower.startsWith(kw)) continue;
    let rest = line.slice(kw.length);
    rest = rest.replace(/^[】\]］)）]/, '');
    rest = rest.replace(/^\s*[（(][^）)]{0,12}[）)]/, '');
    rest = rest.replace(/^[】\]］)）]/, '');
    if (rest === '' || /^\s*[:：]/.test(rest)) {
      return { section, rest: rest.replace(/^\s*[:：]\s*/, '').trim() };
    }
    if (/^\s+$/.test(rest)) return { section, rest: '' };
    return null;
  }
  return null;
}

/* ---------- 步骤识别 ---------- */

const STEP_PREFIX_RE =
  /^(?:第\s*[0-9一二三四五六七八九十]+\s*步\s*[:：、.．]?|步骤\s*[0-9一二三四五六七八九十]+\s*[:：、.．]?|step\s*\d+\s*[:：.、]?|[0-9]{1,2}\s*[、.．)）:：](?!\d)|[（(]\s*\d{1,2}\s*[)）]|[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳]|[一二三四五六七八九十]{1,2}\s*[、.．])\s*/i;

const TS_RE = /[▶►⏯⏱🎬]?\s*[\[【(（]?\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*[\]】)）]?/u;

function normalizeTimestamp(ts: string): string {
  const parts = ts.split(':').map((p) => p.padStart(2, '0'));
  return parts.join(':');
}

export function detectHeat(text: string): Heat | undefined {
  const fires: [Heat, RegExp][] = [
    ['大火', /大火|旺火|猛火|武火/],
    ['中火', /中火/],
    ['中小火', /中小火/],
    ['小火', /(?<!中)小火|文火|微火/],
  ];
  let best: { heat: Heat; idx: number } | null = null;
  for (const [heat, re] of fires) {
    const m = text.match(re);
    if (m && m.index !== undefined && (!best || m.index < best.idx)) best = { heat, idx: m.index };
  }
  if (best) return best.heat;
  if (/腌/.test(text)) return '腌制';
  const cooking = /炸|炒|煎|煮|蒸|烧|焖|炖|熬|爆|焯|烤|煸|加入勾芡|勾芡即可|收汁/.test(text);
  if (/焯水|烧开|水开|爆炒/.test(text)) return '大火';
  if (!cooking && /切|洗净|清洗|浸泡|泡软|泡发|剁|备用|调.{0,4}汁|搅匀|搅拌|打散|去皮|去籽|改刀|拍碎/.test(text)) return '备菜';
  return undefined;
}

export function detectDuration(text: string): number | undefined {
  let best = 0;
  const combo = text.matchAll(/(\d+)\s*分(?:钟)?\s*(\d+)\s*秒/g);
  for (const m of combo) best = Math.max(best, Number(m[1]) * 60 + Number(m[2]));
  if (/半\s*个?\s*小时/.test(text)) best = Math.max(best, 1800);
  const re = /(\d+(?:\.\d+)?|[一二两三四五六七八九十]{1,3}|半)\s*(个半小时|个小时|小时|分钟|分(?![熟之饱满])|秒钟|秒)/g;
  for (const m of text.matchAll(re)) {
    const n = cnToNumber(m[1]);
    if (n === null) continue;
    const unit = m[2];
    let sec = 0;
    if (unit === '个半小时') sec = (n + 0.5) * 3600;
    else if (unit.includes('小时')) sec = n * 3600;
    else if (unit.startsWith('分')) sec = n * 60;
    else sec = n;
    best = Math.max(best, Math.round(sec));
  }
  return best > 0 ? best : undefined;
}

function parseStepText(raw: string): Step {
  let text = raw;
  let timestamp: string | undefined;
  const ts = text.match(TS_RE);
  if (ts) {
    timestamp = normalizeTimestamp(ts[1]);
    text = text.replace(ts[0], ' ');
  }
  text = text
    .replace(/[（(]\s*[)）]/g, '')
    .replace(/[▶►]\s*$/u, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,，:：]+|[\s,，]+$/g, '')
    .trim();
  const heat = detectHeat(text);
  const duration = detectDuration(text);
  return { id: uid('s'), text, ...(heat ? { heat } : {}), ...(duration ? { duration } : {}), ...(timestamp ? { timestamp } : {}) };
}

/* ---------- 食材识别 ---------- */

const SEASONINGS = [
  '盐', '糖', '冰糖', '生抽', '老抽', '酱油', '醋', '料酒', '黄酒', '蚝油', '淀粉', '生粉', '胡椒', '花椒粉', '鸡精', '味精', '鸡粉',
  '油', '香油', '麻油', '豆瓣', '豆豉', '辣椒面', '辣椒粉', '辣椒油', '番茄酱', '甜面酱', '黄豆酱', '五香粉', '十三香', '孜然',
  '芝麻', '豉油', '鱼露', '咖喱', '腐乳', '水', '高汤', '可乐', '啤酒', '蜂蜜', '酱',
];
const AROMATICS = ['葱', '姜', '蒜', '小米辣', '干辣椒', '香菜', '八角', '桂皮', '香叶', '花椒', '洋葱', '青椒', '红椒', '虾米', '辣椒'];

const MAIN_VEGETABLES = /蒜苔|蒜薹|蒜苗|韭菜|韭黄|葱头/;

function classify(name: string): IngredientGroup {
  if (MAIN_VEGETABLES.test(name)) return '主料';
  if (AROMATICS.some((k) => name.includes(k)) && !/粉|油|酱/.test(name)) return '辅料';
  if (SEASONINGS.some((k) => name.includes(k))) return '调料';
  return '主料';
}

const UNIT_RE =
  /^(?:g|kg|ml|l|克|千克|公斤|斤|两|毫升|升|个|只|根|片|瓣|块|颗|粒|勺|小勺|大勺|汤勺|汤匙|茶匙|小匙|匙|碗|小碗|杯|条|把|小把|段|张|袋|包|盒|罐|瓶|朵|棵|头|cm|厘米)$/i;
const NON_NUMERIC_RE = /(适量|少许|少量|若干|一点点?|一些|随意|按口味|依口味|可选)$/;
const AMOUNT_START_RE = /^(\d|适量|少许|少量|若干|一点|一些|[（(])/;

function splitIngredientItems(line: string): string[] {
  const coarse = line
    .split(/[、，,；;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const items: string[] = [];
  for (const chunk of coarse) {
    const tokens = chunk.split(/\s+/).filter(Boolean);
    const merged: string[] = [];
    for (const t of tokens) {
      if (merged.length && (AMOUNT_START_RE.test(t) || UNIT_RE.test(t))) {
        merged[merged.length - 1] += t;
      } else {
        merged.push(t);
      }
    }
    items.push(...merged);
  }
  return items;
}

function parseIngredientItem(item: string, group: IngredientGroup | null): Ingredient | null {
  let s = item.replace(/^[\s\-–•·*]+/, '').replace(/[。.]$/, '').trim();
  if (!s || s.length > 30) return null;
  let note = '';
  const paren = s.match(/[（(]([^）)]*)[）)]\s*$/);
  if (paren) {
    note = paren[1];
    s = s.slice(0, paren.index).trim();
  }
  let name = s;
  let amount = '';
  let unit = '';
  const digit = s.search(/\d/);
  if (digit > 0) {
    name = s.slice(0, digit);
    const rest = s.slice(digit);
    const m = rest.match(/^(\d+(?:\.\d+)?(?:\s*\/\s*\d+)?(?:\s*[-~～]\s*\d+(?:\.\d+)?)?)\s*(.*)$/);
    if (m) {
      amount = m[1].replace(/\s+/g, '').replace(/[~～]/, '-');
      unit = m[2].trim();
    }
  } else {
    const nn = s.match(NON_NUMERIC_RE);
    if (nn && nn.index !== undefined && nn.index > 0) {
      name = s.slice(0, nn.index);
      amount = nn[1];
    } else {
      const cn = s.match(/(半|一|两|二|三|四|五|六|七|八|九|十)(个|只|根|片|瓣|块|颗|勺|小勺|大勺|碗|杯|条|把|粒|段|张|斤)$/);
      if (cn && cn.index !== undefined && cn.index > 0) {
        name = s.slice(0, cn.index);
        amount = String(cnToNumber(cn[1]) ?? cn[1]);
        unit = cn[2];
      }
    }
  }
  name = name.replace(/[:：\s]+$/g, '').replace(/^[:：\s]+/, '').trim();
  if (!name || /^\d/.test(name)) return null;
  if (!amount) amount = note && NON_NUMERIC_RE.test(note) ? note : '适量';
  const ing: Ingredient = { id: uid('i'), name, amount, unit, group: group ?? classify(name) };
  if (/可选|可不放|可省略|选用/.test(note + item)) ing.optional = true;
  return ing;
}

function parseIngredientLine(line: string, group: IngredientGroup | null): Ingredient[] {
  return splitIngredientItems(line)
    .map((it) => parseIngredientItem(it, group))
    .filter((x): x is Ingredient => x !== null);
}

/* ---------- 标题 / 元信息 ---------- */

/** 各平台分享文案里的引导语，如「复制此链接，打开Dou音搜索，直接观看视频！」 */
const SHARE_NOISE_RE = /(复制(此|这条|本条)?(链接|信息|口令|内容)|打开\s*(Dou音|抖音|小红书|【小红书】|快手|哔哩哔哩|B站)|-哔哩哔哩|直接观看视频|查看精彩内容)/i;

function stripShareNoise(line: string): string {
  return line
    .replace(URL_RE, ' ')
    .replace(/(复制(此|这条|本条)?(链接|信息|口令|内容)|打开\s*(Dou音|抖音|小红书|【小红书】|快手)).*$/i, '')
    .replace(/[-_]哔哩哔哩.*$/, '')
    .replace(/#\s*[^#\s]+#?/g, ' ')
    .trim();
}

function cleanTitle(line: string): string {
  let s = stripShareNoise(line);
  // 抖音分享口令前缀（如「0.02 :1pm zgB:/ 12/14 T@Y.zT」）
  const junk = s.match(/^[\x00-\x7F]+(?=[\u4e00-\u9fa5【《「])/);
  if (junk && junk[0].length >= 6 && /[\s:/@]/.test(junk[0])) s = s.slice(junk[0].length);
  s = s.replace(/^(标题|菜名|菜谱)\s*[:：]\s*/, '');
  const bracket = s.match(/[【《「\[]([^】》」\]]{1,16})[】》」\]]/);
  const outside = s.replace(/[【《「\[][^】》」\]]*[】》」\]]/g, '').trim();
  const noise = /分钟|搞定|家常|简单|教程|零失败|超|必学|新手|懒人|版|做法|合集|vlog/i;
  let candidate = outside;
  if (bracket && (!outside || !noise.test(bracket[1]))) {
    candidate = noise.test(bracket[1]) && outside ? outside : bracket[1];
  }
  candidate = stripDecor(candidate).split(/[，,。！!？?~～|｜丨\s]/)[0] ?? '';
  // 「家人们今天教大家做一道超下饭的青椒炒肉丝」→「青椒炒肉丝」
  const intro = candidate.match(/(?:做|分享|教|来|安排)(?:大家)?(?:做)?(?:一道|一个|一份|个|道|了)(.{2,})$/);
  if (intro) candidate = intro[1];
  const adj = candidate.match(/^(?:超|巨|特别|贼|很|最|好)?[\u4e00-\u9fa5]{1,4}的(.{2,})$/);
  if (adj && /下饭|好吃|香|嫩|简单|好做|鲜|美味|开胃|解馋|家常/.test(candidate.slice(0, candidate.indexOf('的')))) candidate = adj[1];
  candidate = candidate.replace(/(的)?(详细)?(家常)?(做法|教程|菜谱)$/, '').trim();
  return candidate.slice(0, 20);
}

const EMOJI_RULES: [RegExp, string][] = [
  [/面(?!包|粉)|米线|米粉/, '🍜'], [/饺|馄饨|包子/, '🥟'], [/(?<!下)饭|粥/, '🍚'], [/汤|羹|煲/, '🍲'],
  [/番茄|西红柿/, '🍅'], [/鸡蛋|蛋/, '🥚'], [/虾/, '🦐'], [/蟹/, '🦀'], [/鱼/, '🐟'], [/鸡翅|鸡腿|鸡/, '🍗'],
  [/牛/, '🥩'], [/排骨|猪|肉/, '🥩'], [/面|粉丝|米线/, '🍜'], [/饺|馄饨|包子/, '🥟'], [/饼/, '🫓'], [/饭|粥/, '🍚'],
  [/汤|羹|煲/, '🍲'], [/豆腐/, '🌶️'], [/土豆/, '🥔'], [/西兰花|青菜|白菜|菠菜|生菜/, '🥬'], [/茄子/, '🍆'],
  [/菇|蘑/, '🍄'], [/沙拉|轻食/, '🥗'],
];

function guessEmoji(title: string): string {
  for (const [re, e] of EMOJI_RULES) if (re.test(title)) return e;
  return '🍳';
}

function guessCategory(title: string, ingredients: Ingredient[], time: number): Category {
  if (/汤|羹|煲|粥/.test(title)) return '汤羹';
  if (/面|(?<!下)饭|饺|馄饨|包子|饼|馒头|粉|米线|卷/.test(title) && !/粉丝/.test(title)) return '主食面点';
  const mains = ingredients.filter((i) => i.group === '主料').map((i) => i.name).join('');
  const meaty = /肉|鸡|鸭|鱼|虾|蟹|牛|羊|排骨|猪|蛋/.test(mains + title);
  if (!meaty && ingredients.length > 0) return '素菜轻食';
  if (time <= 15) return '快手菜';
  return '下饭硬菜';
}

/* ---------- 无结构的口语化文案（抖音/小红书视频文字稿） ---------- */

const CN_FRACTION_RE = /([一二三四五六七八九十])分之([一二三四五六七八九十])/;
const QTY_NUM = '\\d+(?:\\.\\d+)?|[一二三四五六七八九十]分之[一二三四五六七八九十]|小半|大半|[一两二三四五六七八九十]+半?|半';
const QTY_UNIT = '千克|公斤|毫升|瓶盖|茶匙|汤匙|小勺|大勺|汤勺|小碗|kg|ml|克|g|斤|勺|匙|碗|杯|个|根|把|瓣|片|块|颗|只|条|段|粒|袋|包|盒|罐|瓶';
const QTY_RE = new RegExp(`(?:约|大约)?(${QTY_NUM})\\s*(${QTY_UNIT})(?:的)?([\\u4e00-\\u9fa5]{0,6})`, 'g');
const NOT_FOOD = /^(碗|锅|盘|盆|铲|勺子|筷子|刀|砧板|容器|保鲜盒|袋子|人|次|遍|下|点|会|半|边|面)$/;
const NAME_STOP = /调味|调色|提鲜|备用|左右|即可|进去|下去|进锅|搅|翻|炒|拌|切|煮|抓|腌|去|洗|泡|放|大概|大约|和|与|及|再|后|，|继续|一起|开始/;
/** 数量后面紧跟这些词时，食材名应在数量前面（如「猪里脊一块大概250克」「青椒三个去籽」） */
const FOLLOW_BAD = /^(大概|大约|左右|多|去|切|洗|抓|腌|放|加|下|炒|煮|就|即|的样子|备用)/;
const QTY_TAIL_RE = new RegExp(`(?:${QTY_NUM})\\s*(?:${QTY_UNIT})$`);

function qtyToAmount(num: string): string {
  if (/^\d/.test(num)) return num;
  const f = num.match(CN_FRACTION_RE);
  if (f) {
    const v = (cnToNumber(f[2]) ?? 1) / (cnToNumber(f[1]) ?? 1);
    return String(Math.round(v * 100) / 100);
  }
  if (num === '小半' || num === '大半') return num;
  const half = num.endsWith('半') && num.length > 1;
  const base = cnToNumber(half ? num.slice(0, -1) : num);
  if (base === null) return num;
  return String(half ? base + 0.5 : base);
}

function cleanProseName(raw: string): string {
  let n = raw.split(NAME_STOP)[0] ?? '';
  n = n.replace(/^(取|准备|备|用|加|放|下|倒|淋|入)+/, '').replace(/(约|大约|左右)$/, '');
  return n.trim();
}

const UNQUANTIFIED: [RegExp, string, IngredientGroup][] = [
  [/(?<!生|老)姜/, '姜', '辅料'],
  [/葱(?!油)/, '葱', '辅料'],
  [/小米辣/, '小米辣', '辅料'],
  [/干辣椒/, '干辣椒', '辅料'],
  [/花椒(?!粉)/, '花椒', '辅料'],
  [/八角/, '八角', '辅料'],
  [/香菜/, '香菜', '辅料'],
  [/料酒/, '料酒', '调料'],
  [/生抽/, '生抽', '调料'],
  [/老抽/, '老抽', '调料'],
  [/蚝油/, '蚝油', '调料'],
  [/(?<![白冰红])糖/, '白糖', '调料'],
  [/(?<![^，。；、\s加放撒少])盐/, '盐', '调料'],
  [/鸡精/, '鸡精', '调料'],
  [/胡椒粉/, '胡椒粉', '调料'],
  [/香油|麻油/, '香油', '调料'],
  [/底油|热油|倒油|少许油|起锅烧油|油温|油热/, '食用油', '调料'],
];

const STAGE_PREFIX_RE = /^[\u4e00-\u9fa5]{1,6}(阶段|部分|环节|准备)[:：]\s*/;
const OPTIONAL_PREFIX_RE = /^(?:习惯|喜欢|爱吃|爱|如果|要是|想要|追求)[^，,。]{0,8}的话/;
const OPTIONAL_CLAUSE_RE = /也可以不放|可以不放|可不放|也可以不加|可以不加|可不加|可省略|可选|不放也行|不加也行|可放可不放/;

/** 判断句子中某个位置提到的食材是否「可选」 */
function optionalAt(sentence: string, idx: number): boolean {
  if (OPTIONAL_PREFIX_RE.test(sentence)) return true;
  let pos = 0;
  const clauses = sentence.split(/(?<=[，,；;])/);
  for (let i = 0; i < clauses.length; i++) {
    const end = pos + clauses[i].length;
    if (idx < end) return OPTIONAL_CLAUSE_RE.test(clauses[i]) || OPTIONAL_CLAUSE_RE.test(clauses[i + 1] ?? '');
    pos = end;
  }
  return false;
}

/** 同一食材在不同用途里各出现一次时（如料汁和淀粉水各要一份清水），用来区分 */
function purposeOf(sentence: string): string | null {
  if (/淀粉水|勾芡|芡汁|淀粉/.test(sentence)) return '淀粉水';
  if (/料汁|调汁|酱汁|碗汁/.test(sentence)) return '调料汁';
  if (/腌/.test(sentence)) return '腌制';
  return null;
}

function extractProseIngredients(paragraphs: string[], title: string): Ingredient[] {
  const out: Ingredient[] = [];
  const purposes = new Map<string, string | null>();

  const add = (name: string, amount: string, unit: string, sentence: string, idx: number, group?: IngredientGroup) => {
    if (!name || name.length > 6 || NOT_FOOD.test(name)) return;
    const optional = optionalAt(sentence, idx);
    const purpose = purposeOf(sentence);
    const dup = out.find((i) => {
      const base = i.name.replace(/（.*）$/, '');
      return base === name || (base.length > 1 && name.includes(base)) || (name.length > 1 && base.includes(name));
    });
    if (dup) {
      const dupPurpose = purposes.get(dup.id) ?? null;
      const numeric = /^\d/.test(dup.amount) && /^\d/.test(amount);
      // 非数字用量（如「小半碗」）无法相加：用途不同就拆成两项
      if (!numeric && purpose && dupPurpose && purpose !== dupPurpose) {
        if (!dup.name.endsWith('）')) dup.name = `${dup.name}（${dupPurpose}）`;
        const ing: Ingredient = { id: uid('i'), name: `${name}（${purpose}）`, amount, unit, group: dup.group };
        if (optional) ing.optional = true;
        out.push(ing);
        purposes.set(ing.id, purpose);
        return;
      }
      // 同一食材既说了「一块」又说了「250克」，以重量/容量为准
      if (/^(克|千克|公斤|斤|毫升)$/.test(unit) && !/^(克|千克|公斤|斤|毫升)$/.test(dup.unit)) {
        dup.amount = amount;
        dup.unit = unit;
        return;
      }
      if (dup.unit === unit && numeric) dup.amount = String(Number(dup.amount) + Number(amount));
      // 任何一处是必需的，就不算可选
      if (!optional) delete dup.optional;
      return;
    }
    const inTitle = name.length >= 2 && title.includes(name) && !/^(清水|食用油)$/.test(name);
    const ing: Ingredient = { id: uid('i'), name, amount, unit, group: inTitle ? '主料' : group ?? classify(name) };
    if (optional && !inTitle) ing.optional = true;
    out.push(ing);
    purposes.set(ing.id, purpose);
  };

  const sentences = paragraphs.flatMap((p) => splitSentences(p.replace(STAGE_PREFIX_RE, '')));
  for (const sentence of sentences) {
    for (const m of sentence.matchAll(QTY_RE)) {
      const at = m.index ?? 0;
      const amount = qtyToAmount(m[1]);
      const unit = m[2] === 'g' ? '克' : m[2] === 'ml' ? '毫升' : m[2];
      let name = FOLLOW_BAD.test(m[3]) ? '' : cleanProseName(m[3]);
      if (!name) {
        // 「取蒜苔约200克」：食材名在数量前面
        let before = sentence.slice(Math.max(0, at - 12), at);
        for (let i = 0; i < 3; i++) before = before.replace(/(约|大约|大概|左右)$/, '').replace(QTY_TAIL_RE, '');
        const run = before.match(/([\u4e00-\u9fa5]{1,8})$/);
        name = run ? cleanProseName(run[1].split(/取|准备|备好|用/).pop() ?? '') : '';
      }
      if (amount === '小半' || amount === '大半') add(name, `${amount}${unit}`, '', sentence, at);
      else add(name, amount, unit, sentence, at);
    }
  }
  for (const [re, name, group] of UNQUANTIFIED) {
    const sentence = sentences.find((x) => re.test(x));
    if (sentence) add(name, '适量', '', sentence, sentence.search(re), group);
  }
  if (/拌饭|盖饭|盖浇饭|炒饭|焖饭|饭团/.test(title) && !out.some((i) => /饭/.test(i.name))) {
    add('米饭', '适量', '', '', 0, '主料');
  }
  const order: Record<IngredientGroup, number> = { 主料: 0, 辅料: 1, 调料: 2 };
  return out.sort((a, b) => order[a.group] - order[b.group] || Number(!!a.optional) - Number(!!b.optional));
}

const FLUFF_RE = /关注|点赞|收藏|评论区|艾特|@|交作业|带话题|跟我一起|做起来吧|大家好|宝子|姐妹们|家人们|今天(给大家)?(分享|教|做)|近日|本人|本研究|研究在|欢迎|记得|下期|成品图|一键三连/;
const ACTION_RE = /切|炒|煮|蒸|煎|炸|焯|腌|拌匀|翻拌|调制|调.{0,2}汁|搅|加入|下入|放入|倒入|淋入|准备|(?:^|[，。；])取|锅|火|勾芡|盛出|出锅|装盘/;
const TIP_RE = /不要|别|千万|一定要|注意|容易|比较好|才能|才会|否则|关键|秘诀|窍门/;
const STRONG_ACTION_RE = /下入|加入|放入|倒入|淋入|切成|切末|切段|切片|翻炒|炒至|煮|蒸|腌/;

function splitSentences(p: string): string[] {
  return p
    .split(/(?<=[。！!；;？?])/)
    .map((x) => x.trim())
    .filter(Boolean);
}

function parseProse(paragraphs: string[]): { steps: Step[]; tips: string[] } {
  const steps: Step[] = [];
  const tips: string[] = [];
  for (const para of paragraphs) {
    const kept: string[] = [];
    for (const sent of splitSentences(para.replace(STAGE_PREFIX_RE, ''))) {
      if (FLUFF_RE.test(sent) && !STRONG_ACTION_RE.test(sent)) continue;
      if (TIP_RE.test(sent) && !STRONG_ACTION_RE.test(sent)) {
        tips.push(sent.replace(/[。；;]$/, '。'));
        continue;
      }
      kept.push(sent);
    }
    if (!kept.length || !ACTION_RE.test(kept.join(''))) continue;
    // 按长度把句子分成几步，太短的句子并入上一步
    const chunks: string[] = [];
    for (const sent of kept) {
      const last = chunks[chunks.length - 1];
      if (last !== undefined && (last.length + sent.length <= 60 || sent.length < 15)) chunks[chunks.length - 1] = last + sent;
      else chunks.push(sent);
    }
    chunks.forEach((c) => {
      const st = parseStepText(c.replace(/；$/, '。'));
      if (OPTIONAL_PREFIX_RE.test(st.text)) st.optional = true;
      steps.push(st);
    });
  }
  // 口语稿常只在开头说一次火候，后续炒制步骤沿用上一个火候
  let lastHeat: Heat | undefined;
  for (const st of steps) {
    if (st.heat && st.heat !== '备菜' && st.heat !== '腌制') lastHeat = st.heat;
    else if (!st.heat && lastHeat && /炒|煮|烧|焖|炖|煎|勾芡/.test(st.text)) st.heat = lastHeat;
  }
  return { steps, tips };
}

/* ---------- 主入口 ---------- */

export function parseRecipeText(input: string, extraUrl = ''): ParseReport {
  const text = input.replace(/\r\n?/g, '\n');
  const urls = [...(extraUrl.match(URL_RE) ?? []), ...(text.match(URL_RE) ?? [])];
  const videoUrl = urls[0] ?? '';

  const ingredients: Ingredient[] = [];
  const steps: Step[] = [];
  const tips: string[] = [];
  let title = '';

  const explicitTitle = text.match(/(?:^|\n)\s*(?:标题|菜名)\s*[:：]\s*(.+)/);
  const mdTitle = text.match(/(?:^|\n)\s*#{2,3}\s+([^\n#]+)/);
  if (explicitTitle) title = cleanTitle(explicitTitle[1]);
  else if (mdTitle) title = cleanTitle(mdTitle[1]);

  let section: Section | null = null;
  let structured = false;
  const paragraphs: string[] = [];
  const lines = text.split('\n');

  for (const rawLine of lines) {
    const noUrl = rawLine.replace(URL_RE, '').trim();
    if (!noUrl) continue;
    if (/^(#\s*[^#\s]+#?\s*)+$/.test(noUrl)) continue;
    if (/^(标题|菜名)\s*[:：]/.test(noUrl)) continue;
    if (/^#{1,6}\s/.test(noUrl)) continue;
    if (/^[-*_]{3,}$/.test(noUrl)) continue;
    if (SHARE_NOISE_RE.test(rawLine) && rawLine.match(URL_RE)) {
      if (!title) title = cleanTitle(noUrl);
      continue;
    }

    const header = detectHeader(noUrl);
    if (header) {
      structured = true;
      section = header.section;
      if (header.rest) {
        if (section.kind === 'ing') ingredients.push(...parseIngredientLine(header.rest, section.group));
        else if (section.kind === 'tip') tips.push(stripDecor(header.rest));
        else steps.push(parseStepText(header.rest));
      }
      continue;
    }

    const line = stripDecor(noUrl);
    if (!line) continue;

    const isTipLine = /^(💡|⚠️|⚠|❗|‼️|注意|提示|tips?\b|小贴士|贴士)/iu.test(noUrl.trim());
    if (isTipLine) {
      tips.push(line.replace(/^(注意|提示|tips?|小贴士|贴士)\s*[:：]?\s*/i, '').trim());
      continue;
    }

    const stepPrefix = line.match(STEP_PREFIX_RE);
    if (stepPrefix && !(section?.kind === 'ing' && /\d\s*[a-z克个勺]/i.test(line.slice(stepPrefix[0].length, stepPrefix[0].length + 3)))) {
      const body = line.slice(stepPrefix[0].length).trim();
      structured = true;
      if (body) {
        if (section?.kind === 'tip') tips.push(body);
        else steps.push(parseStepText(body));
      }
      continue;
    }

    if (section?.kind === 'ing') {
      ingredients.push(...parseIngredientLine(line, section.group));
      continue;
    }
    if (section?.kind === 'step') {
      if (/^\d{1,2}:\d{2}/.test(line) && /开场|片头|片尾|成品|结尾|试吃/.test(line)) continue;
      if (line.length >= 4) steps.push(parseStepText(line));
      continue;
    }
    if (section?.kind === 'tip') {
      tips.push(line);
      continue;
    }

    // 无段落标题：先当标题，再尝试识别食材行
    if (!title) {
      const t = cleanTitle(noUrl);
      if (t) {
        title = t;
        continue;
      }
    }
    if (/^\d{1,2}:\d{2}/.test(line)) {
      structured = true;
      if (!/开场|片头|片尾|成品|结尾|试吃/.test(line)) steps.push(parseStepText(line));
      continue;
    }
    const maybe = parseIngredientLine(line, null);
    const withAmount = maybe.filter((i) => i.amount !== '适量' || /适量|少许/.test(line));
    const avgLen = maybe.reduce((a, i) => a + i.name.length, 0) / (maybe.length || 1);
    if (maybe.length >= 2 && withAmount.length >= Math.ceil(maybe.length / 2) && line.length < 120 && avgLen <= 6) {
      ingredients.push(...maybe);
      continue;
    }
    if (line !== title) paragraphs.push(line);
  }

  // 没有任何「食材/步骤」标题或编号：按口语化文字稿处理
  if (!structured && steps.length === 0 && paragraphs.length) {
    const prose = parseProse(paragraphs);
    steps.push(...prose.steps);
    tips.push(...prose.tips);
    if (ingredients.length === 0) ingredients.push(...extractProseIngredients(paragraphs, title));
  }

  const sMatch = text.match(/([0-9]+|[一二两三四五六七八九十])\s*(?:人份|人量|人吃)/);
  const servings = sMatch ? Math.max(1, Math.min(20, Math.round(cnToNumber(sMatch[1]) ?? 2))) : 2;

  const tMatch = text.match(/(?:总?耗时|用时|烹饪时间|时间)\s*[:：]?\s*(?:约)?\s*(\d+)\s*分钟/);
  let time: number;
  if (tMatch) time = Number(tMatch[1]);
  else {
    const titleMin = text.match(/(\d+)\s*分钟(?:搞定|快手|出锅|上桌)/);
    if (titleMin) time = Number(titleMin[1]);
    else {
      const sum = steps.reduce((a, s) => a + (s.duration ? s.duration / 60 + 0.5 : 2.5), 0);
      time = Math.max(10, Math.ceil(sum / 5) * 5);
    }
  }

  // 口语稿会按句子拆出更多步骤，难度阈值相应放宽
  const [easyMax, midMax] = structured ? [5, 8] : [6, 10];
  let difficulty: Difficulty = steps.length <= easyMax ? '简单' : steps.length <= midMax ? '中等' : '进阶';
  const dMatch = text.match(/难度\s*[:：]?\s*(简单|容易|入门|中等|一般|进阶|困难|较难)/);
  if (dMatch) difficulty = /简单|容易|入门/.test(dMatch[1]) ? '简单' : /中等|一般/.test(dMatch[1]) ? '中等' : '进阶';

  const finalTitle = title || '未命名菜谱';
  const staged = deriveStages(steps);
  const draft: RecipeDraft = {
    title: finalTitle,
    emoji: guessEmoji(finalTitle),
    category: guessCategory(finalTitle, ingredients, time),
    time,
    difficulty,
    servings,
    videoUrl,
    ingredients,
    stages: staged.stages,
    steps: staged.steps,
    tips: tips.filter(Boolean),
  };

  return {
    draft,
    found: {
      title: Boolean(title),
      url: Boolean(videoUrl),
      ingredients: ingredients.length,
      steps: steps.length,
      stages: staged.stages.length,
      tips: draft.tips.length,
      timers: steps.filter((s) => s.duration).length,
      timestamps: steps.filter((s) => s.timestamp).length,
    },
  };
}
