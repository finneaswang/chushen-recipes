import type { Category, Difficulty, Heat, Ingredient, IngredientGroup, Recipe, Step } from '../types';
import { uid } from './utils';

export type RecipeDraft = Omit<Recipe, 'id' | 'createdAt' | 'builtIn'>;

export interface ParseReport {
  draft: RecipeDraft;
  found: { title: boolean; url: boolean; ingredients: number; steps: number; tips: number; timers: number; timestamps: number };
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
    ['小火', /小火|文火|微火/],
  ];
  let best: { heat: Heat; idx: number } | null = null;
  for (const [heat, re] of fires) {
    const m = text.match(re);
    if (m && m.index !== undefined && (!best || m.index < best.idx)) best = { heat, idx: m.index };
  }
  if (best) return best.heat;
  if (/腌/.test(text)) return '腌制';
  const cooking = /炸|炒|煎|煮|蒸|烧|焖|炖|熬|爆|焯|烤|煸/.test(text);
  if (/焯水|烧开|水开|爆炒/.test(text)) return '大火';
  if (!cooking && /切|洗净|清洗|浸泡|泡软|泡发|剁|备用|调.{0,4}汁|搅匀|打散|去皮|去籽|改刀|拍碎/.test(text)) return '备菜';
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

function classify(name: string): IngredientGroup {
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
  return { id: uid('i'), name, amount, unit, group: group ?? classify(name) };
}

function parseIngredientLine(line: string, group: IngredientGroup | null): Ingredient[] {
  return splitIngredientItems(line)
    .map((it) => parseIngredientItem(it, group))
    .filter((x): x is Ingredient => x !== null);
}

/* ---------- 标题 / 元信息 ---------- */

function cleanTitle(line: string): string {
  let s = line.replace(URL_RE, '').replace(/#[^#\s]+#?/g, '').trim();
  s = s.replace(/^(标题|菜名|菜谱)\s*[:：]\s*/, '');
  const bracket = s.match(/[【《「\[]([^】》」\]]{1,16})[】》」\]]/);
  const outside = s.replace(/[【《「\[][^】》」\]]*[】》」\]]/g, '').trim();
  const noise = /分钟|搞定|家常|简单|教程|零失败|超|必学|新手|懒人|版|做法|合集|vlog/i;
  let candidate = outside;
  if (bracket && (!outside || !noise.test(bracket[1]))) {
    candidate = noise.test(bracket[1]) && outside ? outside : bracket[1];
  }
  candidate = stripDecor(candidate).split(/[，,。！!？?~～|｜丨\s]/)[0] ?? '';
  candidate = candidate.replace(/(的)?(详细)?(家常)?(做法|教程|菜谱)$/, '').trim();
  return candidate.slice(0, 20);
}

const EMOJI_RULES: [RegExp, string][] = [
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
  if (/面|饭|饺|馄饨|包子|饼|馒头|粉|米线|卷/.test(title) && !/粉丝/.test(title)) return '主食面点';
  const mains = ingredients.filter((i) => i.group === '主料').map((i) => i.name).join('');
  const meaty = /肉|鸡|鸭|鱼|虾|蟹|牛|羊|排骨|猪|蛋/.test(mains + title);
  if (!meaty && ingredients.length > 0) return '素菜轻食';
  if (time <= 15) return '快手菜';
  return '下饭硬菜';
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
  if (explicitTitle) title = cleanTitle(explicitTitle[1]);

  let section: Section | null = null;
  const lines = text.split('\n');

  for (const rawLine of lines) {
    const noUrl = rawLine.replace(URL_RE, '').trim();
    if (!noUrl) continue;
    if (/^(#[^#\s]+#?\s*)+$/.test(noUrl)) continue;
    if (/^(标题|菜名)\s*[:：]/.test(noUrl)) continue;

    const header = detectHeader(noUrl);
    if (header) {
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
      if (!/开场|片头|片尾|成品|结尾|试吃/.test(line)) steps.push(parseStepText(line));
      continue;
    }
    const maybe = parseIngredientLine(line, null);
    const withAmount = maybe.filter((i) => i.amount !== '适量' || /适量|少许/.test(line));
    if (maybe.length >= 2 && withAmount.length >= Math.ceil(maybe.length / 2) && line.length < 120) {
      ingredients.push(...maybe);
    }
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
      const sum = steps.reduce((a, s) => a + (s.duration ?? 0), 0) / 60 + steps.length * 1.5;
      time = Math.max(10, Math.ceil(sum / 5) * 5);
    }
  }

  let difficulty: Difficulty = steps.length <= 5 ? '简单' : steps.length <= 8 ? '中等' : '进阶';
  const dMatch = text.match(/难度\s*[:：]?\s*(简单|容易|入门|中等|一般|进阶|困难|较难)/);
  if (dMatch) difficulty = /简单|容易|入门/.test(dMatch[1]) ? '简单' : /中等|一般/.test(dMatch[1]) ? '中等' : '进阶';

  const finalTitle = title || '未命名菜谱';
  const draft: RecipeDraft = {
    title: finalTitle,
    emoji: guessEmoji(finalTitle),
    category: guessCategory(finalTitle, ingredients, time),
    time,
    difficulty,
    servings,
    videoUrl,
    ingredients,
    steps,
    tips: tips.filter(Boolean),
  };

  return {
    draft,
    found: {
      title: Boolean(title),
      url: Boolean(videoUrl),
      ingredients: ingredients.length,
      steps: steps.length,
      tips: draft.tips.length,
      timers: steps.filter((s) => s.duration).length,
      timestamps: steps.filter((s) => s.timestamp).length,
    },
  };
}
