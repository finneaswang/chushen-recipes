import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { DEFAULT_RECIPES } from './data/defaultRecipes';
import type { RecipeDraft } from './lib/parser';
import { itemKey } from './lib/shopping';
import { normalizeStages } from './lib/stages';
import { usePersistentState } from './lib/storage';
import { uid } from './lib/utils';
import {
  EMPTY_SHOPPING,
  isRecipeArray,
  isShoppingState,
  isStringArray,
  isStringArrayRecord,
  isStringRecord,
} from './lib/validate';
import type { BackupData, Recipe, ShoppingState } from './types';

interface Store {
  recipes: Recipe[];
  getRecipe: (id: string) => Recipe | undefined;
  addRecipe: (draft: RecipeDraft) => string;
  updateRecipe: (id: string, draft: RecipeDraft) => void;
  deleteRecipe: (id: string) => void;

  favorites: string[];
  toggleFavorite: (id: string) => void;

  notes: Record<string, string>;
  setNote: (id: string, text: string) => void;

  checks: Record<string, string[]>;
  toggleCheck: (recipeId: string, ingredientId: string) => void;
  clearChecks: (recipeId: string) => void;

  stepDone: Record<string, string[]>;
  toggleStepDone: (recipeId: string, stepId: string) => void;
  setStepDone: (recipeId: string, stepId: string, done: boolean) => void;
  clearStepDone: (recipeId: string) => void;

  shopping: ShoppingState;
  isInShopping: (id: string) => boolean;
  addToShopping: (id: string, servings?: number) => void;
  removeFromShopping: (id: string) => void;
  toggleShoppingItem: (key: string) => void;
  addCustomItem: (text: string) => void;
  toggleCustomItem: (id: string) => void;
  removeCustomItem: (id: string) => void;
  clearCompleted: () => void;
  clearShopping: () => void;

  exportData: () => BackupData;
  importData: (data: BackupData) => void;
  resetDefaults: () => void;
}

const StoreContext = createContext<Store | null>(null);

const cloneDefaults = (): Recipe[] => JSON.parse(JSON.stringify(DEFAULT_RECIPES)) as Recipe[];

/**
 * 旧版本存下的菜谱没有「板块」：预置菜谱补上手写的板块和每步用料（步骤没改过时），
 * 其它菜谱按步骤自动划分。
 */
function migrateRecipes(list: Recipe[]): Recipe[] {
  const defaults = new Map(DEFAULT_RECIPES.map((r) => [r.id, r]));
  return list.map((r) => {
    if (Array.isArray(r.stages) && r.stages.length) return { ...r, ...normalizeStages(r) };
    const d = defaults.get(r.id);
    const sameSteps = d && r.builtIn && d.steps.length === r.steps.length && d.steps.every((s, i) => s.id === r.steps[i].id);
    if (d && sameSteps) {
      const ingIds = new Set(r.ingredients.map((i) => i.id));
      const steps = r.steps.map((s, i) => ({
        ...s,
        stageId: d.steps[i].stageId,
        uses: d.steps[i].uses?.filter((u) => ingIds.has(u.ingredientId)),
      }));
      return { ...r, stages: d.stages.map((st) => ({ ...st })), steps };
    }
    return { ...r, ...normalizeStages({ steps: r.steps }) };
  });
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [recipes, setRecipes] = usePersistentState<Recipe[]>('recipes', cloneDefaults, isRecipeArray, migrateRecipes);
  const [favorites, setFavorites] = usePersistentState<string[]>('favorites', () => ['braised-pork', 'tomato-egg'], isStringArray);
  const [notes, setNotes] = usePersistentState<Record<string, string>>('notes', () => ({}), isStringRecord);
  const [checks, setChecks] = usePersistentState<Record<string, string[]>>('checks', () => ({}), isStringArrayRecord);
  const [stepDone, setStepDoneMap] = usePersistentState<Record<string, string[]>>('stepDone', () => ({}), isStringArrayRecord);
  const [shopping, setShopping] = usePersistentState<ShoppingState>('shopping', () => EMPTY_SHOPPING, isShoppingState);

  const getRecipe = useCallback((id: string) => recipes.find((r) => r.id === id), [recipes]);

  const addRecipe = useCallback(
    (draft: RecipeDraft) => {
      const id = uid('r');
      setRecipes((rs) => [{ ...draft, ...normalizeStages(draft), id, createdAt: Date.now() }, ...rs]);
      return id;
    },
    [setRecipes],
  );

  const updateRecipe = useCallback(
    (id: string, draft: RecipeDraft) => {
      setRecipes((rs) => rs.map((r) => (r.id === id ? { ...r, ...draft, ...normalizeStages(draft), id, createdAt: r.createdAt } : r)));
      // 步骤可能被改过：只保留仍存在的已完成步骤
      const stepIds = new Set(draft.steps.map((s) => s.id));
      setStepDoneMap((m) => (m[id] ? { ...m, [id]: m[id].filter((x) => stepIds.has(x)) } : m));
    },
    [setRecipes, setStepDoneMap],
  );

  const deleteRecipe = useCallback(
    (id: string) => {
      setRecipes((rs) => rs.filter((r) => r.id !== id));
      setFavorites((f) => f.filter((x) => x !== id));
      setNotes(({ [id]: _n, ...rest }) => rest);
      setChecks(({ [id]: _c, ...rest }) => rest);
      setStepDoneMap(({ [id]: _d, ...rest }) => rest);
      setShopping((s) => ({ ...s, recipes: s.recipes.filter((r) => r.id !== id) }));
    },
    [setRecipes, setFavorites, setNotes, setChecks, setStepDoneMap, setShopping],
  );

  const toggleFavorite = useCallback(
    (id: string) => setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id])),
    [setFavorites],
  );

  const setNote = useCallback(
    (id: string, text: string) =>
      setNotes((n) => {
        if (!text) {
          const { [id]: _removed, ...rest } = n;
          return rest;
        }
        return { ...n, [id]: text };
      }),
    [setNotes],
  );

  const toggleCheck = useCallback(
    (recipeId: string, ingredientId: string) =>
      setChecks((c) => {
        const cur = c[recipeId] ?? [];
        const next = cur.includes(ingredientId) ? cur.filter((x) => x !== ingredientId) : [...cur, ingredientId];
        return { ...c, [recipeId]: next };
      }),
    [setChecks],
  );

  const clearChecks = useCallback((recipeId: string) => setChecks(({ [recipeId]: _x, ...rest }) => rest), [setChecks]);

  const setStepDone = useCallback(
    (recipeId: string, stepId: string, done: boolean) =>
      setStepDoneMap((m) => {
        const cur = m[recipeId] ?? [];
        if (done === cur.includes(stepId)) return m;
        return { ...m, [recipeId]: done ? [...cur, stepId] : cur.filter((x) => x !== stepId) };
      }),
    [setStepDoneMap],
  );

  const toggleStepDone = useCallback(
    (recipeId: string, stepId: string) =>
      setStepDoneMap((m) => {
        const cur = m[recipeId] ?? [];
        return { ...m, [recipeId]: cur.includes(stepId) ? cur.filter((x) => x !== stepId) : [...cur, stepId] };
      }),
    [setStepDoneMap],
  );

  const clearStepDone = useCallback((recipeId: string) => setStepDoneMap(({ [recipeId]: _x, ...rest }) => rest), [setStepDoneMap]);

  const isInShopping = useCallback((id: string) => shopping.recipes.some((r) => r.id === id), [shopping.recipes]);

  const addToShopping = useCallback(
    (id: string, servings?: number) => {
      const recipe = recipes.find((r) => r.id === id);
      if (!recipe) return;
      const keys = new Set(recipe.ingredients.map((i) => itemKey(i.name, i.unit)));
      setShopping((s) => {
        const exists = s.recipes.some((r) => r.id === id);
        const list = exists
          ? s.recipes.map((r) => (r.id === id ? { ...r, servings: servings ?? r.servings } : r))
          : [...s.recipes, { id, servings: servings ?? recipe.servings }];
        return { ...s, recipes: list, cleared: s.cleared.filter((k) => !keys.has(k)) };
      });
    },
    [recipes, setShopping],
  );

  const removeFromShopping = useCallback(
    (id: string) => setShopping((s) => ({ ...s, recipes: s.recipes.filter((r) => r.id !== id) })),
    [setShopping],
  );

  const toggleShoppingItem = useCallback(
    (key: string) =>
      setShopping((s) => ({ ...s, checked: s.checked.includes(key) ? s.checked.filter((k) => k !== key) : [...s.checked, key] })),
    [setShopping],
  );

  const addCustomItem = useCallback(
    (text: string) => {
      const t = text.trim();
      if (!t) return;
      setShopping((s) => ({ ...s, custom: [...s.custom, { id: uid('c'), text: t.slice(0, 60), checked: false }] }));
    },
    [setShopping],
  );

  const toggleCustomItem = useCallback(
    (id: string) => setShopping((s) => ({ ...s, custom: s.custom.map((c) => (c.id === id ? { ...c, checked: !c.checked } : c)) })),
    [setShopping],
  );

  const removeCustomItem = useCallback(
    (id: string) => setShopping((s) => ({ ...s, custom: s.custom.filter((c) => c.id !== id) })),
    [setShopping],
  );

  const clearCompleted = useCallback(
    () =>
      setShopping((s) => ({
        ...s,
        custom: s.custom.filter((c) => !c.checked),
        cleared: Array.from(new Set([...s.cleared, ...s.checked])),
        checked: [],
      })),
    [setShopping],
  );

  const clearShopping = useCallback(() => setShopping(EMPTY_SHOPPING), [setShopping]);

  const exportData = useCallback(
    (): BackupData => ({ app: 'chushen', version: 1, exportedAt: new Date().toISOString(), recipes, favorites, notes, checks, stepDone, shopping }),
    [recipes, favorites, notes, checks, stepDone, shopping],
  );

  const importData = useCallback(
    (data: BackupData) => {
      setRecipes(data.recipes);
      setFavorites(data.favorites);
      setNotes(data.notes);
      setChecks(data.checks);
      setStepDoneMap(data.stepDone ?? {});
      setShopping(data.shopping);
    },
    [setRecipes, setFavorites, setNotes, setChecks, setStepDoneMap, setShopping],
  );

  const resetDefaults = useCallback(() => {
    const defaults = cloneDefaults();
    const ids = new Set(defaults.map((r) => r.id));
    setRecipes(defaults);
    setFavorites((f) => f.filter((id) => ids.has(id)));
    setNotes((n) => Object.fromEntries(Object.entries(n).filter(([k]) => ids.has(k))));
    setChecks({});
    setStepDoneMap({});
    setShopping((s) => ({ ...s, recipes: s.recipes.filter((r) => ids.has(r.id)) }));
  }, [setRecipes, setFavorites, setNotes, setChecks, setStepDoneMap, setShopping]);

  const value = useMemo<Store>(
    () => ({
      recipes, getRecipe, addRecipe, updateRecipe, deleteRecipe,
      favorites, toggleFavorite,
      notes, setNote,
      checks, toggleCheck, clearChecks,
      stepDone, toggleStepDone, setStepDone, clearStepDone,
      shopping, isInShopping, addToShopping, removeFromShopping, toggleShoppingItem,
      addCustomItem, toggleCustomItem, removeCustomItem, clearCompleted, clearShopping,
      exportData, importData, resetDefaults,
    }),
    [
      recipes, getRecipe, addRecipe, updateRecipe, deleteRecipe, favorites, toggleFavorite, notes, setNote,
      checks, toggleCheck, clearChecks, stepDone, toggleStepDone, setStepDone, clearStepDone, shopping, isInShopping, addToShopping, removeFromShopping,
      toggleShoppingItem, addCustomItem, toggleCustomItem, removeCustomItem, clearCompleted, clearShopping,
      exportData, importData, resetDefaults,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
