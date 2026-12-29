import type { Ingredient, Recipe, Step } from '../types';
import { displayAmount, parseAmount } from './utils';

export interface StepIngredient {
  ingredient: Ingredient;
  /** 已按份数换算好的用量文字，如「667 g」「少许」 */
  amountText: string;
  /** 这一步只用其中一部分（食材分多步使用、步骤里又没写具体用量） */
  partOfTotal: boolean;
}

/* ---------- 名称匹配 ---------- */

/** 食材名在步骤文字里可能出现的写法：「带皮五花肉」→「五花肉」，「嫩豆腐」→「豆腐」，「大蒜」→「蒜」 */
function nameVariants(name: string): string[] {
  const base = name.replace(/（.*?）|\(.*?\)/g, '').trim();
  const out = new Set<string>([base]);
  const stripped = base.replace(/^(带皮|新鲜|鲜|嫩|大|小|熟)/, '');
  if (stripped && stripped !== base) out.add(stripped);
  if (base.length >= 4) out.add(base.slice(-3));
  if (base.length >= 3 && !/^(干|白|红|青|黄)/.test(base.slice(-2))) out.add(base.slice(-2));
  return [...out].filter((v) => v.length >= 1).sort((a, b) => b.length - a.length);
}

/** 「清水（淀粉水）」这类带用途的食材，只在提到该用途的步骤里出现 */
function purposeMatches(name: string, text: string): boolean {
  const m = name.match(/（(.+?)）/);
  if (!m) return true;
  const label = m[1];
  return text.includes(label) || text.includes(label.slice(-2)) || text.includes(label.slice(0, 2));
}

type Hit = { at: number; len: number };

/** 某食材在文字里的所有出现位置（长写法优先） */
function findAll(ing: Ingredient, text: string): Hit[] {
  if (!purposeMatches(ing.name, text)) return [];
  const hits: Hit[] = [];
  for (const v of nameVariants(ing.name)) {
    for (let at = text.indexOf(v); at >= 0; at = text.indexOf(v, at + 1)) {
      if (!hits.some((h) => h.at <= at && h.at + h.len >= at + v.length)) hits.push({ at, len: v.length });
    }
  }
  return hits.sort((a, b) => a.at - b.at);
}

/**
 * 文字里提到的食材及其第一次「独立」出现的位置。
 * 被别的、更长的食材名包住的出现会跳过：「番茄酱」里的「番茄」、「蒜苔」里的「蒜」。
 */
function matchAll(ingredients: Ingredient[], text: string): { ing: Ingredient; hit: Hit }[] {
  const all = ingredients.map((ing) => ({ ing, hits: findAll(ing, text) }));
  const out: { ing: Ingredient; hit: Hit }[] = [];
  for (const { ing, hits } of all) {
    const free = hits.find(
      (h) => !all.some((o) => o.ing !== ing && o.hits.some((x) => x.len > h.len && x.at <= h.at && x.at + x.len >= h.at + h.len)),
    );
    if (free) out.push({ ing, hit: free });
  }
  return out;
}

/* ---------- 从步骤文字里读出本步用量 ---------- */

const UNIT_GROUPS: string[][] = [
  ['g', '克'],
  ['ml', '毫升'],
  ['勺', '汤勺', '大勺', '汤匙'],
  ['小勺', '茶匙', '小匙'],
];

function sameUnit(a: string, b: string): boolean {
  if (a === b) return true;
  return UNIT_GROUPS.some((g) => g.includes(a) && g.includes(b));
}

const NUM = '[一二两三四五六七八九十]分之[一二三四五六七八九十]|\\d+(?:\\.\\d+)?|半|一|两|二|三|四|五|六|七|八|九|十';
const UNIT = '瓶盖|茶匙|汤匙|小勺|大勺|汤勺|小碗|小匙|勺|克|g|毫升|ml|个|根|片|瓣|块|颗|碗|杯|把|粒|段|条|只';
/** 食材名前面：「加入两瓶盖生抽」「加入约四分之一茶匙盐」 */
const BEFORE_RE = new RegExp(`(?<!分之)(${NUM})\\s*(${UNIT})\\s*$`);
/** 食材名后面：「取蒜苔约200克」 */
const AFTER_RE = new RegExp(`^\\s*(?:约|大约|大概)?\\s*(${NUM})\\s*(${UNIT})`);

const CN_DIGIT: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };

function numberOf(raw: string): number | null {
  const frac = raw.match(/^([一二两三四五六七八九十])分之([一二三四五六七八九十])$/);
  if (frac) return CN_DIGIT[frac[2]] / CN_DIGIT[frac[1]];
  const parsed = parseAmount(raw);
  return parsed ? parsed[0] : null;
}

/** 读出步骤文字里紧挨着食材名写的用量（单位要和食材单位一致） */
function amountInText(text: string, hit: Hit, ing: Ingredient): string | null {
  const before = text.slice(Math.max(0, hit.at - 10), hit.at).match(BEFORE_RE);
  const after = text.slice(hit.at + hit.len, hit.at + hit.len + 10).match(AFTER_RE);
  for (const m of [before, after]) {
    if (!m || !sameUnit(m[2], ing.unit)) continue;
    const n = numberOf(m[1]);
    if (n !== null) return String(Math.round(n * 1000) / 1000);
  }
  return null;
}

/** 「下葱白」「放入葱绿」= 这一步要放进去；「下入切好的蒜苔段」= 用的是前面备好的，不算 */
const ADD_VERB_RE = /(?:下入|加入|放入|倒入|淋入|撒入|下|加|放|倒|淋|撒)([^，。；、]{0,3})$/;

function isAdded(text: string, at: number): boolean {
  const m = text.slice(Math.max(0, at - 6), at).match(ADD_VERB_RE);
  return !!m && !m[1].includes('的');
}

/* ---------- 主入口 ---------- */

/**
 * 某一步要用的食材和用量（已按份数比例换算）。
 * - 步骤有 `uses`（预置菜谱、手动选择）时按 uses；
 * - 否则按步骤文字匹配食材名，并尽量读出文字里写的用量。
 */
export function ingredientsForStep(recipe: Pick<Recipe, 'ingredients' | 'steps'>, step: Step, ratio: number): StepIngredient[] {
  if (step.uses) {
    return step.uses
      .map((u) => {
        const ing = recipe.ingredients.find((i) => i.id === u.ingredientId);
        if (!ing) return null;
        const amountText = u.amount ? displayAmount({ amount: u.amount, unit: parseAmount(u.amount) ? ing.unit : '' }, ratio) : displayAmount(ing, ratio);
        return { ingredient: ing, amountText, partOfTotal: false };
      })
      .filter((x): x is StepIngredient => x !== null);
  }

  // 每一步的文字匹配结果（自动模式只看没有手动指定用料的步骤）
  const autoSteps = recipe.steps.filter((x) => !x.uses);
  const matches = new Map(autoSteps.map((x) => [x.id, matchAll(recipe.ingredients, x.text)]));
  const hitIn = (x: Step, ing: Ingredient): Hit | undefined => matches.get(x.id)?.find((m) => m.ing.id === ing.id)?.hit;

  const out: StepIngredient[] = [];
  for (const { ing, hit } of matches.get(step.id) ?? matchAll(recipe.ingredients, step.text)) {
    const fromText = amountInText(step.text, hit, ing);
    if (fromText) {
      out.push({ ingredient: ing, amountText: displayAmount({ amount: fromText, unit: ing.unit }, ratio), partOfTotal: false });
      continue;
    }
    // 别的步骤写明了用量：这一步只是提到就不重复，真正「放进锅」才展示
    const amountElsewhere = autoSteps.some((x) => {
      const h = hitIn(x, ing);
      return x.id !== step.id && h && amountInText(x.text, h, ing);
    });
    if (amountElsewhere) {
      if (isAdded(step.text, hit.at)) out.push({ ingredient: ing, amountText: displayAmount(ing, ratio), partOfTotal: false });
      continue;
    }
    // 都没写用量：第一次出现时展示，之后只在「放进锅里」的步骤展示
    const shownIn = autoSteps.filter((x, i) => {
      const h = hitIn(x, ing);
      if (!h) return false;
      const first = autoSteps.findIndex((y) => hitIn(y, ing)) === i;
      return first || isAdded(x.text, h.at);
    });
    if (!shownIn.some((x) => x.id === step.id)) continue;
    out.push({ ingredient: ing, amountText: displayAmount(ing, ratio), partOfTotal: shownIn.length > 1 && parseAmount(ing.amount) !== null });
  }
  return out;
}
