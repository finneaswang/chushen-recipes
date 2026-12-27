export const CATEGORIES = ['快手菜', '下饭硬菜', '汤羹', '主食面点', '素菜轻食'] as const;
export type Category = (typeof CATEGORIES)[number];

export const DIFFICULTIES = ['简单', '中等', '进阶'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const INGREDIENT_GROUPS = ['主料', '辅料', '调料'] as const;
export type IngredientGroup = (typeof INGREDIENT_GROUPS)[number];

export const HEATS = ['大火', '中火', '中小火', '小火', '腌制', '备菜'] as const;
export type Heat = (typeof HEATS)[number];

export interface Ingredient {
  id: string;
  name: string;
  /** 数字用量（如 "3"、"0.5"、"1/2"、"2-3"）或非数字描述（如 "适量"） */
  amount: string;
  unit: string;
  group: IngredientGroup;
  /** 可选食材（原文写了「也可以不放」「喜欢的话」等） */
  optional?: boolean;
}

export interface Step {
  id: string;
  text: string;
  heat?: Heat;
  /** 步骤时长，单位秒 */
  duration?: number;
  /** 原视频时间戳，如 "01:25" */
  timestamp?: string;
  /** 可选步骤（如「习惯勾芡的话……」） */
  optional?: boolean;
}

export interface Recipe {
  id: string;
  title: string;
  emoji: string;
  category: Category;
  /** 总耗时，单位分钟 */
  time: number;
  difficulty: Difficulty;
  servings: number;
  videoUrl?: string;
  ingredients: Ingredient[];
  steps: Step[];
  tips: string[];
  createdAt: number;
  builtIn?: boolean;
}

export interface ShoppingRecipeRef {
  id: string;
  servings: number;
}

export interface CustomShoppingItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface ShoppingState {
  recipes: ShoppingRecipeRef[];
  custom: CustomShoppingItem[];
  /** 已勾选的合并项 key */
  checked: string[];
  /** 已被「清除已完成」隐藏的合并项 key */
  cleared: string[];
}

export interface BackupData {
  app: 'chushen';
  version: 1;
  exportedAt: string;
  recipes: Recipe[];
  favorites: string[];
  notes: Record<string, string>;
  checks: Record<string, string[]>;
  shopping: ShoppingState;
}
