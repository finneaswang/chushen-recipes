import { CATEGORIES, DIFFICULTIES, HEATS, INGREDIENT_GROUPS } from '../types';
import type { BackupData, Ingredient, Recipe, ShoppingState, Step } from '../types';
import { uid } from './utils';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : d);
const num = (v: unknown, d: number): number => (typeof v === 'number' && isFinite(v) ? v : Number(v) > 0 ? Number(v) : d);

function sanitizeIngredient(v: unknown): Ingredient | null {
  if (!isObj(v)) return null;
  const name = str(v.name).trim();
  if (!name) return null;
  const group = INGREDIENT_GROUPS.includes(v.group as never) ? (v.group as Ingredient['group']) : '主料';
  const ing: Ingredient = { id: str(v.id) || uid('i'), name: name.slice(0, 40), amount: str(v.amount).slice(0, 20), unit: str(v.unit).slice(0, 10), group };
  if (v.optional === true) ing.optional = true;
  return ing;
}

function sanitizeStep(v: unknown): Step | null {
  if (!isObj(v)) return null;
  const text = str(v.text).trim();
  if (!text) return null;
  const step: Step = { id: str(v.id) || uid('s'), text: text.slice(0, 1000) };
  if (HEATS.includes(v.heat as never)) step.heat = v.heat as Step['heat'];
  const d = num(v.duration, 0);
  if (d > 0) step.duration = Math.round(Math.min(d, 24 * 3600));
  const ts = str(v.timestamp).trim();
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(ts)) step.timestamp = ts;
  if (v.optional === true) step.optional = true;
  return step;
}

export function sanitizeRecipe(v: unknown): Recipe | null {
  if (!isObj(v)) return null;
  const title = str(v.title).trim();
  if (!title) return null;
  return {
    id: str(v.id) || uid('r'),
    title: title.slice(0, 40),
    emoji: str(v.emoji, '🍳').slice(0, 8) || '🍳',
    category: CATEGORIES.includes(v.category as never) ? (v.category as Recipe['category']) : '下饭硬菜',
    time: Math.max(1, Math.round(num(v.time, 30))),
    difficulty: DIFFICULTIES.includes(v.difficulty as never) ? (v.difficulty as Recipe['difficulty']) : '简单',
    servings: Math.max(1, Math.min(50, Math.round(num(v.servings, 2)))),
    videoUrl: str(v.videoUrl).trim() || undefined,
    ingredients: Array.isArray(v.ingredients) ? v.ingredients.map(sanitizeIngredient).filter((x): x is Ingredient => !!x) : [],
    steps: Array.isArray(v.steps) ? v.steps.map(sanitizeStep).filter((x): x is Step => !!x) : [],
    tips: Array.isArray(v.tips) ? v.tips.map((t) => str(t).trim()).filter(Boolean) : [],
    createdAt: num(v.createdAt, Date.now()),
    builtIn: v.builtIn === true ? true : undefined,
  };
}

export function isRecipeArray(v: unknown): v is Recipe[] {
  return Array.isArray(v) && v.every((r) => isObj(r) && typeof r.id === 'string' && typeof r.title === 'string' && Array.isArray(r.ingredients) && Array.isArray(r.steps));
}

export function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

export function isStringRecord(v: unknown): v is Record<string, string> {
  return isObj(v) && Object.values(v).every((x) => typeof x === 'string');
}

export function isStringArrayRecord(v: unknown): v is Record<string, string[]> {
  return isObj(v) && Object.values(v).every(isStringArray);
}

export function isShoppingState(v: unknown): v is ShoppingState {
  return isObj(v) && Array.isArray(v.recipes) && Array.isArray(v.custom) && isStringArray(v.checked) && isStringArray(v.cleared);
}

export const EMPTY_SHOPPING: ShoppingState = { recipes: [], custom: [], checked: [], cleared: [] };

export function parseBackup(v: unknown): BackupData | null {
  if (!isObj(v) || !Array.isArray(v.recipes)) return null;
  const recipes = v.recipes.map(sanitizeRecipe).filter((x): x is Recipe => !!x);
  const ids = new Set(recipes.map((r) => r.id));
  const favorites = isStringArray(v.favorites) ? v.favorites.filter((id) => ids.has(id)) : [];
  const notes: Record<string, string> = {};
  if (isObj(v.notes)) for (const [k, val] of Object.entries(v.notes)) if (ids.has(k) && typeof val === 'string') notes[k] = val;
  const checks: Record<string, string[]> = {};
  if (isObj(v.checks)) for (const [k, val] of Object.entries(v.checks)) if (ids.has(k) && isStringArray(val)) checks[k] = val;
  let shopping = EMPTY_SHOPPING;
  if (isObj(v.shopping)) {
    const s = v.shopping;
    shopping = {
      recipes: Array.isArray(s.recipes)
        ? s.recipes
            .filter((r): r is { id: string; servings: number } => isObj(r) && typeof r.id === 'string' && ids.has(r.id))
            .map((r) => ({ id: r.id, servings: Math.max(1, Math.round(num(r.servings, 2))) }))
        : [],
      custom: Array.isArray(s.custom)
        ? s.custom
            .filter((c): c is Record<string, unknown> => isObj(c) && typeof c.text === 'string')
            .map((c) => ({ id: str(c.id) || uid('c'), text: str(c.text), checked: c.checked === true }))
        : [],
      checked: isStringArray(s.checked) ? s.checked : [],
      cleared: isStringArray(s.cleared) ? s.cleared : [],
    };
  }
  return { app: 'chushen', version: 1, exportedAt: str(v.exportedAt), recipes, favorites, notes, checks, shopping };
}
