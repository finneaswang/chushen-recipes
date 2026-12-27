import type { Recipe, ShoppingState } from '../types';
import { formatNumber, parseAmount } from './utils';

export interface MergedItem {
  key: string;
  name: string;
  unit: string;
  display: string;
  sources: string[];
  isSeasoning: boolean;
  /** 所有来源都是可选食材 */
  optional: boolean;
}

export function itemKey(name: string, unit: string): string {
  return `${name.trim()}|${unit.trim()}`;
}

export function mergeShopping(recipes: Recipe[], state: ShoppingState): MergedItem[] {
  const map = new Map<
    string,
    { name: string; unit: string; min: number; max: number; hasNum: boolean; texts: Set<string>; sources: Set<string>; seasoningVotes: number; total: number; optionalCount: number }
  >();
  for (const ref of state.recipes) {
    const recipe = recipes.find((r) => r.id === ref.id);
    if (!recipe) continue;
    const ratio = ref.servings / (recipe.servings || 1);
    for (const ing of recipe.ingredients) {
      if (!ing.name.trim()) continue;
      const key = itemKey(ing.name, ing.unit);
      let entry = map.get(key);
      if (!entry) {
        entry = { name: ing.name.trim(), unit: ing.unit.trim(), min: 0, max: 0, hasNum: false, texts: new Set(), sources: new Set(), seasoningVotes: 0, total: 0, optionalCount: 0 };
        map.set(key, entry);
      }
      const parsed = parseAmount(ing.amount);
      if (parsed) {
        entry.min += parsed[0] * ratio;
        entry.max += parsed[1] * ratio;
        entry.hasNum = true;
      } else if (ing.amount.trim()) {
        entry.texts.add(ing.amount.trim());
      }
      entry.sources.add(recipe.title);
      entry.total++;
      if (ing.group === '调料') entry.seasoningVotes++;
      if (ing.optional) entry.optionalCount++;
    }
  }
  const items: MergedItem[] = [];
  for (const [key, e] of map) {
    if (state.cleared.includes(key)) continue;
    const parts: string[] = [];
    if (e.hasNum) {
      const num = Math.abs(e.max - e.min) < 1e-9 ? formatNumber(e.min) : `${formatNumber(e.min)}-${formatNumber(e.max)}`;
      parts.push(`${num}${e.unit ? ' ' + e.unit : ''}`);
    }
    for (const t of e.texts) parts.push(`${t}${e.hasNum ? '' : e.unit}`);
    items.push({
      key,
      name: e.name,
      unit: e.unit,
      display: parts.join(' + '),
      sources: Array.from(e.sources),
      isSeasoning: e.seasoningVotes * 2 > e.total,
      optional: e.optionalCount === e.total,
    });
  }
  return items;
}

export function shoppingToText(items: MergedItem[], state: ShoppingState, recipes: Recipe[]): string {
  const lines: string[] = ['🛒 厨神 · 买菜清单'];
  const titles = state.recipes
    .map((r) => {
      const recipe = recipes.find((x) => x.id === r.id);
      return recipe ? `${recipe.title}（${r.servings}人份）` : null;
    })
    .filter(Boolean);
  if (titles.length) lines.push(`菜谱：${titles.join('、')}`);
  const fmt = (checked: boolean, text: string) => `${checked ? '☑' : '☐'} ${text}`;
  const food = items.filter((i) => !i.isSeasoning);
  const season = items.filter((i) => i.isSeasoning);
  if (food.length) {
    lines.push('', '【食材】');
    food.forEach((i) => lines.push(fmt(state.checked.includes(i.key), `${i.name} ${i.display}${i.optional ? '（可选）' : ''}`.trim())));
  }
  if (season.length) {
    lines.push('', '【调料】');
    season.forEach((i) => lines.push(fmt(state.checked.includes(i.key), `${i.name} ${i.display}${i.optional ? '（可选）' : ''}`.trim())));
  }
  if (state.custom.length) {
    lines.push('', '【其它】');
    state.custom.forEach((c) => lines.push(fmt(c.checked, c.text)));
  }
  return lines.join('\n');
}
