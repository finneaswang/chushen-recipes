import { Check, ChefHat, Clock, ShoppingBasket, Star } from 'lucide-react';
import type { Recipe } from '../types';
import { useStore } from '../store';
import { cn } from '../lib/utils';
import { Cover, PlatformTag } from './ui';
import { useToast } from './Toast';

const DIFF_DOTS: Record<Recipe['difficulty'], number> = { 简单: 1, 中等: 2, 进阶: 3 };

export function RecipeCard({
  recipe,
  matched,
  matchInfo,
  onOpen,
}: {
  recipe: Recipe;
  matched: string[];
  matchInfo?: string;
  onOpen: () => void;
}) {
  const { favorites, toggleFavorite, isInShopping, addToShopping, removeFromShopping } = useStore();
  const toast = useToast();
  const fav = favorites.includes(recipe.id);
  const inCart = isInShopping(recipe.id);

  const main = recipe.ingredients.filter((i) => i.group === '主料');
  const summaryList = (main.length ? main : recipe.ingredients).slice(0, 4);
  // 把命中的非主料食材也补进摘要，确保高亮可见
  const extra = recipe.ingredients.filter((i) => matched.includes(i.name) && !summaryList.includes(i)).slice(0, 3);
  const summary = [...summaryList, ...extra];

  return (
    <article className="group card flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative">
        <button onClick={onOpen} className="block w-full text-left" aria-label={`查看 ${recipe.title}`}>
          <Cover recipe={recipe} className="aspect-[16/10]" />
        </button>
        <button
          onClick={() => {
            toggleFavorite(recipe.id);
            toast(fav ? '已取消收藏' : `已收藏「${recipe.title}」`);
          }}
          className={cn(
            'absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full backdrop-blur transition-all hover:scale-110',
            fav ? 'bg-white text-[#E9A23B]' : 'bg-white/70 text-charcoal-soft hover:bg-white',
          )}
          aria-label={fav ? '取消收藏' : '收藏'}
          aria-pressed={fav}
        >
          <Star className="h-[18px] w-[18px]" fill={fav ? 'currentColor' : 'none'} />
        </button>
        {recipe.videoUrl && <PlatformTag url={recipe.videoUrl} className="absolute left-2.5 top-2.5 shadow-sm" />}
        {matchInfo && (
          <span className="absolute bottom-2.5 right-2.5 rounded-full bg-sage px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">{matchInfo}</span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <button onClick={onOpen} className="text-left">
          <h3 className="font-serif text-lg font-bold leading-snug text-charcoal transition-colors group-hover:text-terracotta">{recipe.title}</h3>
        </button>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-charcoal-muted">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {recipe.time} 分钟
          </span>
          <span className="inline-flex items-center gap-1">
            <ChefHat className="h-3.5 w-3.5" />
            {recipe.difficulty}
            <span className="ml-0.5 inline-flex gap-0.5">
              {[1, 2, 3].map((n) => (
                <span key={n} className={cn('h-1.5 w-1.5 rounded-full', n <= DIFF_DOTS[recipe.difficulty] ? 'bg-terracotta' : 'bg-line')} />
              ))}
            </span>
          </span>
          <span>{recipe.steps.length} 步</span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {summary.map((i) => {
            const hit = matched.includes(i.name);
            return (
              <span
                key={i.id}
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-xs',
                  hit ? 'bg-sage-light font-semibold text-sage-dark ring-1 ring-sage/50' : 'bg-cream text-charcoal-soft',
                )}
              >
                {hit && '✓ '}
                {i.name}
              </span>
            );
          })}
          {recipe.ingredients.length > summary.length && (
            <span className="px-1 py-0.5 text-xs text-charcoal-muted">等 {recipe.ingredients.length} 样</span>
          )}
        </div>

        <div className="mt-auto flex items-center gap-2 pt-4">
          <button onClick={onOpen} className="btn-secondary flex-1 py-1.5">
            查看做法
          </button>
          <button
            onClick={() => {
              if (inCart) {
                removeFromShopping(recipe.id);
                toast('已从买菜清单移除', 'info');
              } else {
                addToShopping(recipe.id);
                toast(`已加入买菜清单：${recipe.title}`);
              }
            }}
            className={cn('btn py-1.5', inCart ? 'bg-sage text-white hover:bg-sage-dark' : 'bg-terracotta-light text-terracotta-dark hover:bg-terracotta hover:text-white')}
            title={inCart ? '已在买菜清单（点击移除）' : '加入买菜清单'}
          >
            {inCart ? <Check className="h-4 w-4" /> : <ShoppingBasket className="h-4 w-4" />}
            <span className="hidden sm:inline">{inCart ? '已加入' : '买菜'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
