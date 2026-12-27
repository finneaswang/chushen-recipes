import type { Recipe } from '../types';

export function tokenize(query: string): string[] {
  return Array.from(
    new Set(
      query
        .split(/[\s,，、;；/|+]+/)
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}

export interface SearchResult {
  recipe: Recipe;
  /** 命中的食材名（用于卡片高亮） */
  matchedIngredients: string[];
  /** 命中的搜索词数量 */
  matchedTokens: number;
  titleMatch: boolean;
}

function ingredientMatches(name: string, token: string): boolean {
  const n = name.toLowerCase();
  return n.includes(token) || (n.length >= 2 && token.includes(n));
}

/**
 * 单个词：按菜名或食材匹配；
 * 多个词：视为「冰箱现有食材」，命中任一即展示，按命中数量排序。
 */
export function searchRecipes(recipes: Recipe[], query: string): SearchResult[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) {
    return recipes.map((recipe) => ({ recipe, matchedIngredients: [], matchedTokens: 0, titleMatch: false }));
  }
  const results: SearchResult[] = [];
  for (const recipe of recipes) {
    const title = recipe.title.toLowerCase();
    const matched = new Set<string>();
    let matchedTokens = 0;
    let titleMatch = false;
    for (const token of tokens) {
      let hit = false;
      if (title.includes(token)) {
        titleMatch = true;
        hit = true;
      }
      for (const ing of recipe.ingredients) {
        if (ingredientMatches(ing.name, token)) {
          matched.add(ing.name);
          hit = true;
        }
      }
      if (hit) matchedTokens++;
    }
    if (matchedTokens > 0) {
      results.push({ recipe, matchedIngredients: Array.from(matched), matchedTokens, titleMatch });
    }
  }
  return results.sort((a, b) => {
    if (b.matchedTokens !== a.matchedTokens) return b.matchedTokens - a.matchedTokens;
    if (a.titleMatch !== b.titleMatch) return a.titleMatch ? -1 : 1;
    return 0;
  });
}
