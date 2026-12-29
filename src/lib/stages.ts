import { STAGE_KINDS, STAGE_KIND_LABEL, type Recipe, type Stage, type StageKind, type Step } from '../types';
import { uid } from './utils';

/* ---------- 默认文案 ---------- */

export const STAGE_DEFAULT_GOAL: Record<StageKind, string> = {
  prep: '食材洗净切好，摆在手边',
  season: '料汁提前调好、肉先腌上，下锅不手忙脚乱',
  cook: '控好火候，炒出香味和颜色',
  finish: '收汁调味，装盘上桌',
};

/** 某类板块步骤太多需要拆开时，后半段的标题 */
const SPLIT_TITLE: Record<StageKind, string> = {
  prep: '切配就位',
  season: '调好料汁',
  cook: '调味翻炒',
  finish: '装盘上桌',
};

const KIND_ORDER: Record<StageKind, number> = { prep: 0, season: 1, cook: 2, finish: 3 };

export function makeStage(kind: StageKind, title?: string, goal?: string): Stage {
  return { id: uid('st'), kind, title: title ?? STAGE_KIND_LABEL[kind], goal: goal ?? STAGE_DEFAULT_GOAL[kind] };
}

/* ---------- 自动划分 ---------- */

const COOKING_RE = /炒|煎|煮|蒸|炸|焯|烧|焖|炖|熬|爆|烤|煸|下锅|入锅|热锅|起锅|锅中|锅内|油温|上锅/;
const FINISH_RE = /出锅|装盘|盛出|收汁|勾芡|即可|上桌/;

function classifyStep(step: Step, i: number, n: number): StageKind | null {
  const t = step.text;
  const cooking = COOKING_RE.test(t);
  if (n >= 3 && i === n - 1 && (FINISH_RE.test(t) || /撒|淋|浇|拌匀/.test(t))) return 'finish';
  if (n >= 3 && i === n - 2 && /收汁|勾芡/.test(t)) return 'finish';
  if (step.heat === '腌制' || (!cooking && /腌|调.{0,3}汁|料汁|酱汁|淀粉水|兑汁/.test(t))) return 'season';
  if (step.heat === '备菜' && !cooking) return 'prep';
  if (cooking || (step.heat && step.heat !== '备菜')) return 'cook';
  if (/切|洗|泡|去皮|去籽|剁|拍|备用/.test(t)) return 'prep';
  return null;
}

/**
 * 根据步骤的火候和文字，把步骤划分为最多 4 个板块（备料 → 调汁腌制 → 下锅 → 出锅）。
 * 板块顺序单调不回退，保证每个板块是连续的一段步骤。
 */
export function deriveStages(steps: Step[]): { stages: Stage[]; steps: Step[] } {
  const n = steps.length;
  if (n === 0) return { stages: [], steps };

  let prev: StageKind = 'prep';
  const kinds: StageKind[] = steps.map((s, i) => {
    const own = classifyStep(s, i, n) ?? (i === 0 ? 'prep' : prev);
    const k = KIND_ORDER[own] >= KIND_ORDER[prev] ? own : prev;
    prev = k;
    return k;
  });

  // 按连续段落分组
  type Group = { kind: StageKind; idx: number[]; title?: string };
  let groups: Group[] = [];
  kinds.forEach((k, i) => {
    const last = groups[groups.length - 1];
    if (last && last.kind === k) last.idx.push(i);
    else groups.push({ kind: k, idx: [i] });
  });

  // 不足 3 个板块时：先把最后一步拆成「出锅」，再拆最大的板块
  if (groups.length < 3 && n >= 3) {
    const last = groups[groups.length - 1];
    if (last.kind !== 'finish' && last.kind !== 'prep' && last.idx.length >= 2) {
      const tail = last.idx.pop()!;
      groups.push({ kind: 'finish', idx: [tail] });
    }
  }
  while (groups.length < 3 && n >= 3) {
    const biggest = groups.reduce((a, g) => (g.idx.length > a.idx.length ? g : a), groups[0]);
    if (biggest.idx.length < 2) break;
    const half = Math.ceil(biggest.idx.length / 2);
    const second: Group = { kind: biggest.kind, idx: biggest.idx.slice(half), title: SPLIT_TITLE[biggest.kind] };
    biggest.idx = biggest.idx.slice(0, half);
    const at = groups.indexOf(biggest);
    groups = [...groups.slice(0, at + 1), second, ...groups.slice(at + 1)];
  }

  const stages: Stage[] = groups.map((g) => makeStage(g.kind, g.title));
  const stageOfStep: string[] = [];
  groups.forEach((g, gi) => g.idx.forEach((i) => (stageOfStep[i] = stages[gi].id)));
  return { stages, steps: steps.map((s, i) => ({ ...s, stageId: stageOfStep[i] })) };
}

/**
 * 保证板块数据可用：没有板块就自动划分；步骤引用了不存在的板块时，
 * 归入上一步所在的板块（第一步则归入第一个板块）。
 */
export function normalizeStages<T extends { stages?: Stage[]; steps: Step[] }>(r: T): { stages: Stage[]; steps: Step[] } {
  const stages = (r.stages ?? []).filter((s) => s && s.id && s.title?.trim());
  if (stages.length === 0) return deriveStages(r.steps);
  const ids = new Set(stages.map((s) => s.id));
  let last = stages[0].id;
  const steps = r.steps.map((s) => {
    const id = s.stageId && ids.has(s.stageId) ? s.stageId : last;
    last = id;
    return s.stageId === id ? s : { ...s, stageId: id };
  });
  return { stages: stages.map((s) => (STAGE_KINDS.includes(s.kind) ? s : { ...s, kind: 'cook' })), steps };
}

/* ---------- 统计 ---------- */

/** 没写时长的步骤按 90 秒估算 */
const DEFAULT_STEP_SECONDS = 90;

export interface StageInfo {
  stage: Stage;
  index: number;
  steps: Step[];
  /** 板块内第一步在全部步骤里的序号（0 起） */
  firstStepIndex: number;
  estSeconds: number;
}

export function stageInfos(recipe: Pick<Recipe, 'stages' | 'steps'>): StageInfo[] {
  return recipe.stages.map((stage, index) => {
    const steps = recipe.steps.filter((s) => s.stageId === stage.id);
    return {
      stage,
      index,
      steps,
      firstStepIndex: steps.length ? recipe.steps.indexOf(steps[0]) : -1,
      estSeconds: steps.reduce((a, s) => a + (s.duration ?? DEFAULT_STEP_SECONDS), 0),
    };
  });
}

export function formatEstimate(seconds: number): string {
  const min = Math.max(1, Math.round(seconds / 60));
  return min >= 60 && min % 60 === 0 ? `约 ${min / 60} 小时` : `约 ${min} 分钟`;
}

/* ---------- 进度 ---------- */

export interface DishProgress {
  /** 0–100 */
  percent: number;
  /** 当前所在板块序号；全部完成时为最后一个板块 */
  stageIndex: number;
  stage: Stage | null;
  /** 成型区要展示的场景 */
  phase: StageKind | 'done';
  /** 当前板块内的完成度 0–1 */
  local: number;
  doneCount: number;
}

/**
 * 详情页进度：已勾选完成的步骤 + 备菜勾选（备菜整体算作开头的一小步）。
 * 当前板块 = 第一个还没完成的步骤所在的板块。
 */
export function progressFromDone(recipe: Pick<Recipe, 'stages' | 'steps'>, doneIds: readonly string[], prepRatio: number): DishProgress {
  const done = new Set(doneIds);
  const total = recipe.steps.length;
  const doneCount = recipe.steps.filter((s) => done.has(s.id)).length;
  const firstUndone = recipe.steps.findIndex((s) => !done.has(s.id));
  if (total > 0 && firstUndone === -1) return finished(recipe, doneCount);

  const current = recipe.steps[Math.max(0, firstUndone)];
  const prep = Math.max(0, Math.min(1, prepRatio));
  const percent = total ? Math.round((100 * (doneCount + prep)) / (total + 1)) : Math.round(prep * 100);
  return atStep(recipe, current, (s) => done.has(s.id), percent, doneCount, firstUndone <= 0 ? prep * 0.5 : 0);
}

/** 做菜模式进度：当前步之前的都算完成 */
export function progressFromIndex(recipe: Pick<Recipe, 'stages' | 'steps'>, index: number, isFinished: boolean): DishProgress {
  const total = recipe.steps.length;
  if (isFinished || total === 0) return finished(recipe, total);
  const i = Math.max(0, Math.min(index, total - 1));
  const percent = Math.round((100 * i) / total);
  return atStep(recipe, recipe.steps[i], (s) => recipe.steps.indexOf(s) < i, percent, i, 0);
}

function finished(recipe: Pick<Recipe, 'stages' | 'steps'>, doneCount: number): DishProgress {
  const last = recipe.stages.length - 1;
  return { percent: 100, stageIndex: Math.max(0, last), stage: recipe.stages[last] ?? null, phase: 'done', local: 1, doneCount };
}

function atStep(
  recipe: Pick<Recipe, 'stages' | 'steps'>,
  current: Step | undefined,
  isDone: (s: Step) => boolean,
  percent: number,
  doneCount: number,
  bonus: number,
): DishProgress {
  const stageIndex = Math.max(0, recipe.stages.findIndex((st) => st.id === current?.stageId));
  const stage = recipe.stages[stageIndex] ?? null;
  const inStage = recipe.steps.filter((s) => s.stageId === stage?.id);
  const local = inStage.length ? Math.min(1, (inStage.filter(isDone).length + bonus) / inStage.length) : 0;
  return { percent, stageIndex, stage, phase: stage?.kind ?? 'prep', local, doneCount };
}
