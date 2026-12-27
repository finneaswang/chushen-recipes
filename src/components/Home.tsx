import { Dices, Plus, Refrigerator, Search, Star, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORIES, type Category } from '../types';
import { useStore } from '../store';
import { searchRecipes, tokenize } from '../lib/search';
import { CATEGORY_STYLE, cn } from '../lib/utils';
import { RecipeCard } from './RecipeCard';
import { RandomPicker } from './RandomPicker';
import { EmptyState } from './ui';

export type TimeFilter = 'all' | '15' | '30';
export interface HomeFilters {
  query: string;
  category: Category | '全部';
  time: TimeFilter;
  favOnly: boolean;
}
export const DEFAULT_FILTERS: HomeFilters = { query: '', category: '全部', time: 'all', favOnly: false };

const FRIDGE_SUGGESTIONS = ['鸡蛋', '番茄', '土豆', '鸡', '豆腐', '五花肉', '西兰花', '青椒'];

export function Home({
  filters,
  setFilters,
  onOpenRecipe,
  onCreate,
}: {
  filters: HomeFilters;
  setFilters: (f: HomeFilters) => void;
  onOpenRecipe: (id: string) => void;
  onCreate: () => void;
}) {
  const { recipes, favorites } = useStore();
  const [randomOpen, setRandomOpen] = useState(false);
  const set = (patch: Partial<HomeFilters>) => setFilters({ ...filters, ...patch });

  const tokens = useMemo(() => tokenize(filters.query), [filters.query]);

  const results = useMemo(() => {
    const filtered = recipes.filter((r) => {
      if (filters.category !== '全部' && r.category !== filters.category) return false;
      if (filters.time === '15' && r.time > 15) return false;
      if (filters.time === '30' && r.time > 30) return false;
      if (filters.favOnly && !favorites.includes(r.id)) return false;
      return true;
    });
    return searchRecipes(filtered, filters.query);
  }, [recipes, favorites, filters]);

  const pool = useMemo(() => {
    const list = results.map((r) => r.recipe);
    return list.length ? list : recipes;
  }, [results, recipes]);

  const scopeLabel = results.length && (filters.query || filters.category !== '全部' || filters.time !== 'all' || filters.favOnly) ? '当前筛选' : '全部菜谱';
  const hasFilter = filters.query || filters.category !== '全部' || filters.time !== 'all' || filters.favOnly;
  const multiIngredient = tokens.length > 1;

  const addToken = (t: string) => {
    if (tokens.includes(t.toLowerCase())) return;
    set({ query: (filters.query.trim() ? filters.query.trim() + ' ' : '') + t });
  };

  const counts = useMemo(() => {
    const m: Record<string, number> = { 全部: recipes.length };
    for (const c of CATEGORIES) m[c] = recipes.filter((r) => r.category === c).length;
    return m;
  }, [recipes]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
      {/* Hero */}
      <section className="pb-6 pt-8 sm:pb-8 sm:pt-12">
        <p className="eyebrow">Private Recipe Journal · Vol.{String(recipes.length).padStart(2, '0')}</p>
        <div className="mt-2 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-serif text-3xl font-black leading-tight tracking-tight text-charcoal sm:text-5xl">
              收藏过的好菜，
              <br className="hidden sm:block" />
              <span className="relative inline-block">
                <span className="relative z-10">一页就看懂</span>
                <span className="absolute inset-x-0 bottom-1 z-0 h-3 bg-terracotta/20 sm:h-4" />
              </span>
              。
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-charcoal-soft sm:text-base">
              不用再一个个翻视频——食材、火候、计时、避坑贴士全在这儿。冰箱里有什么，就搜什么。
            </p>
          </div>
          <button
            onClick={() => setRandomOpen(true)}
            className="group flex items-center gap-3 self-start rounded-2xl border-2 border-dashed border-terracotta/40 bg-white px-4 py-3 text-left transition-all hover:border-terracotta hover:shadow-card md:self-auto"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-terracotta text-white transition-transform group-hover:rotate-12">
              <Dices className="h-6 w-6" />
            </span>
            <span>
              <span className="block font-serif text-base font-bold text-charcoal">今天吃什么？</span>
              <span className="block text-xs text-charcoal-muted">选择困难？随机抽一道</span>
            </span>
          </button>
        </div>
      </section>

      {/* Search */}
      <section className="sticky top-14 z-20 -mx-4 bg-cream/95 px-4 pb-3 pt-2 backdrop-blur sm:top-16 sm:-mx-6 sm:px-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-charcoal-muted" />
          <input
            value={filters.query}
            onChange={(e) => set({ query: e.target.value })}
            placeholder="搜菜名，或输入冰箱里的食材：鸡蛋 番茄，土豆"
            className="w-full rounded-2xl border border-line bg-white py-3.5 pl-12 pr-12 text-base shadow-card outline-none transition placeholder:text-charcoal-muted/70 focus:border-terracotta/50 focus:ring-4 focus:ring-terracotta/10"
            aria-label="搜索菜名或食材"
          />
          {filters.query && (
            <button onClick={() => set({ query: '' })} className="btn-icon absolute right-2 top-1/2 -translate-y-1/2" aria-label="清空搜索">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="no-scrollbar mt-2.5 flex items-center gap-1.5 overflow-x-auto text-xs">
          <span className="inline-flex shrink-0 items-center gap-1 text-charcoal-muted">
            <Refrigerator className="h-3.5 w-3.5" />
            冰箱里有：
          </span>
          {FRIDGE_SUGGESTIONS.map((s) => {
            const on = tokens.includes(s.toLowerCase());
            return (
              <button
                key={s}
                onClick={() => (on ? set({ query: tokens.filter((t) => t !== s.toLowerCase()).join(' ') }) : addToken(s))}
                className={cn('min-h-10 shrink-0 rounded-full border px-3.5 text-sm transition', on ? 'border-sage bg-sage-light font-semibold text-sage-dark' : 'border-line bg-white text-charcoal-soft hover:border-sage/60')}
              >
                {on ? '✓ ' : '+ '}
                {s}
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <div className="mt-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
            {(['全部', ...CATEGORIES] as const).map((c) => (
              <button
                key={c}
                onClick={() => set({ category: c })}
                className={cn('filter-pill', filters.category === c ? 'filter-pill-on' : 'filter-pill-off')}
              >
                {c !== '全部' && <span>{CATEGORY_STYLE[c].icon}</span>}
                {c}
                <span className={cn('text-[11px]', filters.category === c ? 'text-white/60' : 'text-charcoal-muted/70')}>{counts[c]}</span>
              </button>
            ))}
          </div>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
            {([
              ['all', '全部耗时'],
              ['15', '15分钟内'],
              ['30', '30分钟内'],
            ] as const).map(([v, label]) => (
              <button key={v} onClick={() => set({ time: v })} className={cn('filter-pill', filters.time === v ? 'filter-pill-on' : 'filter-pill-off')}>
                {label}
              </button>
            ))}
            <button
              onClick={() => set({ favOnly: !filters.favOnly })}
              className={cn('filter-pill', filters.favOnly ? 'border-[#E9A23B] bg-[#FFF4DF] text-[#A86B0C]' : 'filter-pill-off')}
              aria-pressed={filters.favOnly}
            >
              <Star className="h-3.5 w-3.5" fill={filters.favOnly ? 'currentColor' : 'none'} />
              仅看收藏
            </button>
          </div>
        </div>
      </section>

      {/* Result info */}
      <div className="mb-4 mt-4 flex items-center justify-between gap-2 text-sm text-charcoal-muted">
        <span>
          {multiIngredient ? (
            <>
              按食材找菜：<b className="text-charcoal">{tokens.join(' + ')}</b> · 找到 <b className="text-terracotta">{results.length}</b> 道（命中越多越靠前）
            </>
          ) : (
            <>
              共 <b className="text-charcoal">{results.length}</b> 道菜谱
            </>
          )}
        </span>
        {hasFilter && (
          <button className="shrink-0 text-xs font-semibold text-terracotta hover:underline" onClick={() => setFilters(DEFAULT_FILTERS)}>
            清除筛选
          </button>
        )}
      </div>

      {results.length === 0 ? (
        <div className="card">
          <EmptyState emoji={filters.favOnly ? '⭐' : '🥢'} title={recipes.length === 0 ? '菜谱库还是空的' : '没有找到合适的菜'}>
            {recipes.length === 0 ? '点击下方按钮录入第一道菜谱，或在设置里恢复默认菜谱。' : '换个关键词、减少食材或放宽筛选条件试试。'}
            <div className="mt-4 flex justify-center gap-2">
              {hasFilter && (
                <button className="btn-secondary" onClick={() => setFilters(DEFAULT_FILTERS)}>
                  清除筛选
                </button>
              )}
              <button className="btn-primary" onClick={onCreate}>
                <Plus className="h-4 w-4" /> 录入新菜谱
              </button>
            </div>
          </EmptyState>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((r) => (
            <RecipeCard
              key={r.recipe.id}
              recipe={r.recipe}
              matched={r.matchedIngredients}
              matchInfo={multiIngredient ? `命中 ${r.matchedTokens}/${tokens.length}` : undefined}
              onOpen={() => onOpenRecipe(r.recipe.id)}
            />
          ))}
          <button
            onClick={onCreate}
            className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-line text-charcoal-muted transition hover:border-terracotta/50 hover:bg-white hover:text-terracotta"
          >
            <Plus className="h-8 w-8" />
            <span className="font-serif font-bold">录入新菜谱</span>
            <span className="text-xs">粘贴视频链接 + 简介，一键解析</span>
          </button>
        </div>
      )}

      <RandomPicker
        open={randomOpen}
        pool={pool}
        scopeLabel={scopeLabel}
        onClose={() => setRandomOpen(false)}
        onOpenRecipe={(id) => {
          setRandomOpen(false);
          onOpenRecipe(id);
        }}
      />
    </div>
  );
}
