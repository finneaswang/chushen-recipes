import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { DEFAULT_RECIPES } from './data/defaultRecipes';
import type { RecipeDraft } from './lib/parser';
import { itemKey } from './lib/shopping';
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

export function StoreProvider({ children }: { children: ReactNode }) {
  const [recipes, setRecipes] = usePersistentState<Recipe[]>('recipes', cloneDefaults, isRecipeArray);
  const [favorites, setFavorites] = usePersistentState<string[]>('favorites', () => ['braised-pork', 'tomato-egg'], isStringArray);
  const [notes, setNotes] = usePersistentState<Record<string, string>>('notes', () => ({}), isStringRecord);
  const [checks, setChecks] = usePersistentState<Record<string, string[]>>('checks', () => ({}), isStringArrayRecord);
  const [shopping, setShopping] = usePersistentState<ShoppingState>('shopping', () => EMPTY_SHOPPING, isShoppingState);

  const getRecipe = useCallback((id: string) => recipes.find((r) => r.id === id), [recipes]);

  const addRecipe = useCallback(
    (draft: RecipeDraft) => {
      const id = uid('r');
      setRecipes((rs) => [{ ...draft, id, createdAt: Date.now() }, ...rs]);
      return id;
    },
    [setRecipes],
  );

  const updateRecipe = useCallback(
    (id: string, draft: RecipeDraft) => {
      setRecipes((rs) => rs.map((r) => (r.id === id ? { ...r, ...draft, id, createdAt: r.createdAt } : r)));
    },
    [setRecipes],
  );

  const deleteRecipe = useCallback(
    (id: string) => {
      setRecipes((rs) => rs.filter((r) => r.id !== id));
      setFavorites((f) => f.filter((x) => x !== id));
      setNotes(({ [id]: _n, ...rest }) => rest);
      setChecks(({ [id]: _c, ...rest }) => rest);
      setShopping((s) => ({ ...s, recipes: s.recipes.filter((r) => r.id !== id) }));
    },
    [setRecipes, setFavorites, setNotes, setChecks, setShopping],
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
    (): BackupData => ({ app: 'chushen', version: 1, exportedAt: new Date().toISOString(), recipes, favorites, notes, checks, shopping }),
    [recipes, favorites, notes, checks, shopping],
  );

  const importData = useCallback(
    (data: BackupData) => {
      setRecipes(data.recipes);
      setFavorites(data.favorites);
      setNotes(data.notes);
      setChecks(data.checks);
      setShopping(data.shopping);
    },
    [setRecipes, setFavorites, setNotes, setChecks, setShopping],
  );

  const resetDefaults = useCallback(() => {
    const defaults = cloneDefaults();
    const ids = new Set(defaults.map((r) => r.id));
    setRecipes(defaults);
    setFavorites((f) => f.filter((id) => ids.has(id)));
    setNotes((n) => Object.fromEntries(Object.entries(n).filter(([k]) => ids.has(k))));
    setChecks({});
    setShopping((s) => ({ ...s, recipes: s.recipes.filter((r) => ids.has(r.id)) }));
  }, [setRecipes, setFavorites, setNotes, setChecks, setShopping]);

  const value = useMemo<Store>(
    () => ({
      recipes, getRecipe, addRecipe, updateRecipe, deleteRecipe,
      favorites, toggleFavorite,
      notes, setNote,
      checks, toggleCheck, clearChecks,
      shopping, isInShopping, addToShopping, removeFromShopping, toggleShoppingItem,
      addCustomItem, toggleCustomItem, removeCustomItem, clearCompleted, clearShopping,
      exportData, importData, resetDefaults,
    }),
    [
      recipes, getRecipe, addRecipe, updateRecipe, deleteRecipe, favorites, toggleFavorite, notes, setNote,
      checks, toggleCheck, clearChecks, shopping, isInShopping, addToShopping, removeFromShopping,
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
