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

/** 做菜板块类型：决定「菜品成型区」展示哪个场景 */
export const STAGE_KINDS = ['prep', 'season', 'cook', 'finish'] as const;
export type StageKind = (typeof STAGE_KINDS)[number];

export const STAGE_KIND_LABEL: Record<StageKind, string> = {
  prep: '备料切配',
  season: '调汁腌制',
  cook: '下锅炒制',
  finish: '收汁出锅',
};

/** 做菜前速览的「大板块」，每个步骤归属其中一个 */
export interface Stage {
  id: string;
  title: string;
  /** 这个板块的核心目标，一句话 */
  goal: string;
  kind: StageKind;
}

/** 步骤用到的食材；amount 为空表示用该食材的全部用量 */
export interface StepUse {
  ingredientId: string;
  /** 本步用量（按原份数，单位同食材单位），如 "1"、"0.5"、"少许" */
  amount?: string;
}

export interface Step {
  id: string;
  text: string;
  /** 所属板块 */
  stageId?: string;
  /** 本步用料；未设置时按步骤文字自动匹配 */
  uses?: StepUse[];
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
  /** 3–4 个做菜大板块 */
  stages: Stage[];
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
  /** 每道菜已完成的步骤 id */
  stepDone?: Record<string, string[]>;
  shopping: ShoppingState;
}
