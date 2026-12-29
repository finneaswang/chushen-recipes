import {
  ArrowLeft, Check, ChefHat, Clock, ExternalLink, Lightbulb, Pencil, Play, RotateCcw,
  ShoppingBasket, Star, Trash2, Users, Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Recipe } from '../types';
import { useStore } from '../store';
import { formatEstimate, progressFromDone, stageInfos } from '../lib/stages';
import { cn, detectPlatform, formatDuration, isSafeUrl, videoUrlAt } from '../lib/utils';
import { CookMode } from './CookMode';
import { DishProgressCanvas } from './DishProgressCanvas';
import { IngredientChecklist, ServingsStepper } from './IngredientChecklist';
import { NotesSection, StageMap, StepIngredientChips, SubstituteGuide } from './StagePieces';
import { StepTimer } from './StepTimer';
import { useToast } from './Toast';
import { CategoryBadge, ConfirmDialog, Cover, HeatTag } from './ui';

export function RecipeDetail({ recipe, onBack, onEdit }: { recipe: Recipe; onBack: () => void; onEdit: () => void }) {
  const store = useStore();
  const toast = useToast();
  const [servings, setServings] = useState(recipe.servings);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [cooking, setCooking] = useState(false);

  useEffect(() => {
    setServings(recipe.servings);
  }, [recipe.id, recipe.servings]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [recipe.id]);

  const ratio = servings / (recipe.servings || 1);
  const fav = store.favorites.includes(recipe.id);
  const inCart = store.isInShopping(recipe.id);
  const checked = store.checks[recipe.id] ?? [];
  const checkedCount = recipe.ingredients.filter((i) => checked.includes(i.id)).length;
  const allPrepped = recipe.ingredients.length > 0 && checkedCount === recipe.ingredients.length;
  const platform = detectPlatform(recipe.videoUrl);
  const videoOk = isSafeUrl(recipe.videoUrl);
  const totalTimer = recipe.steps.reduce((a, s) => a + (s.duration ?? 0), 0);

  // 板块与进度
  const doneIds = store.stepDone[recipe.id] ?? [];
  const infos = useMemo(() => stageInfos(recipe), [recipe]);
  const prepRatio = recipe.ingredients.length ? checkedCount / recipe.ingredients.length : 0;
  const progress = progressFromDone(recipe, doneIds, prepRatio);
  const allDone = progress.phase === 'done';
  const nextStep = recipe.steps.find((st) => !doneIds.includes(st.id));
  const estTotal = infos.reduce((a, i) => a + i.estSeconds, 0);
  const timerCount = recipe.steps.filter((st) => st.duration).length;

  // 点击板块：高亮并平滑滚动到对应步骤
  const [highlight, setHighlight] = useState<string | null>(null);
  const highlightTimer = useRef<number | null>(null);
  const selectStage = (stageId: string) => {
    setHighlight(stageId);
    document.getElementById(`stage-${stageId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (highlightTimer.current) window.clearTimeout(highlightTimer.current);
    highlightTimer.current = window.setTimeout(() => setHighlight(null), 2600);
  };
  useEffect(() => () => {
    if (highlightTimer.current) window.clearTimeout(highlightTimer.current);
  }, []);

  const toggleStep = (stepId: string, idx: number) => {
    const wasDone = doneIds.includes(stepId);
    store.toggleStepDone(recipe.id, stepId);
    if (!wasDone) {
      const after = progressFromDone(recipe, [...doneIds, stepId], prepRatio);
      toast(after.phase === 'done' ? `全部完成，${recipe.title} 出锅啦 🎉` : `第 ${idx + 1} 步完成 · 菜品成型 ${after.percent}%`);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-4 sm:px-6 sm:pt-6">
      <button onClick={onBack} className="btn-ghost -ml-3 mb-3">
        <ArrowLeft className="h-4 w-4" />
        返回菜谱库
      </button>

      {/* 头部 */}
      <header className="card overflow-hidden md:flex">
        <Cover recipe={recipe} className="aspect-[16/9] md:aspect-auto md:w-[38%] md:min-h-[280px]" emojiClass="text-8xl md:text-9xl" showBadge={false} />
        <div className="flex flex-1 flex-col p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <CategoryBadge category={recipe.category} />
            {platform && <span className={cn('chip', platform.className)}>▶ {platform.name}原视频</span>}
            {!recipe.builtIn && <span className="chip bg-cream text-charcoal-muted">我的录入</span>}
          </div>
          <h1 className="mt-3 font-serif text-3xl font-black leading-tight tracking-tight sm:text-4xl">{recipe.title}</h1>

          <dl className="mt-4 grid grid-cols-3 gap-2 sm:max-w-md">
            {[
              { icon: Clock, label: '耗时', value: `${recipe.time} 分钟` },
              { icon: ChefHat, label: '难度', value: recipe.difficulty },
              { icon: Users, label: '原份量', value: `${recipe.servings} 人份` },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="rounded-2xl bg-cream px-3 py-2.5">
                <dt className="flex items-center gap-1 text-[11px] text-charcoal-muted">
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </dt>
                <dd className="mt-0.5 text-sm font-bold">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
            <button className="btn-primary px-5 py-2.5 text-base" onClick={() => setCooking(true)} disabled={recipe.steps.length === 0}>
              <Play className="h-4 w-4" fill="currentColor" />
              {progress.doneCount > 0 && !allDone ? '继续做菜' : '开始做菜'}
            </button>
            {videoOk && (
              <a className="btn-secondary py-2.5" href={recipe.videoUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" />
                打开原视频
              </a>
            )}
            <button
              className={cn('btn py-2.5', fav ? 'bg-[#FFF4DF] text-[#A86B0C]' : 'btn-secondary')}
              onClick={() => {
                store.toggleFavorite(recipe.id);
                toast(fav ? '已取消收藏' : '已加入收藏');
              }}
              aria-pressed={fav}
            >
              <Star className="h-4 w-4" fill={fav ? 'currentColor' : 'none'} />
              {fav ? '已收藏' : '收藏'}
            </button>
            <div className="ml-auto flex gap-1">
              <button className="btn-icon" onClick={onEdit} title="编辑" aria-label="编辑菜谱">
                <Pencil className="h-[18px] w-[18px]" />
              </button>
              <button className="btn-icon hover:bg-terracotta-light hover:text-terracotta" onClick={() => setConfirmDelete(true)} title="删除" aria-label="删除菜谱">
                <Trash2 className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 开火前 10 秒速览 */}
      {infos.length > 0 && (
        <section className="card mt-6 p-4 sm:p-6" aria-labelledby="preview-title">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="eyebrow">Before You Fire Up</p>
              <h2 id="preview-title" className="section-title mt-1">
                <Zap className="h-5 w-5 text-terracotta" />
                开火前 10 秒速览
              </h2>
            </div>
            <p className="text-sm text-charcoal-muted">
              {infos.length} 个板块 · {recipe.steps.length} 步 · {formatEstimate(estTotal)}
              {timerCount > 0 && ` · ${timerCount} 个计时`}
            </p>
          </div>
          <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
            <DishProgressCanvas
              progress={progress}
              stageCount={infos.length}
              category={recipe.category}
              emoji={recipe.emoji}
              heat={nextStep?.heat}
            />
            <div className="min-w-0">
              <StageMap
                infos={infos}
                doneIds={doneIds}
                currentIndex={progress.stageIndex}
                allDone={allDone}
                highlightId={highlight}
                onSelect={selectStage}
              />
              <p className="mt-3 text-xs text-charcoal-muted">点板块跳到对应步骤 · 勾选步骤完成，上面的菜会一步步成型</p>
            </div>
          </div>
        </section>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* 左：食材 + 贴士 */}
        <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <section className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="section-title">
                <span className="text-terracotta">01</span> 备菜清单
              </h2>
              <ServingsStepper value={servings} onChange={setServings} base={recipe.servings} />
            </div>

            <div className="mt-3 flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-sage transition-all duration-300" style={{ width: `${recipe.ingredients.length ? (checkedCount / recipe.ingredients.length) * 100 : 0}%` }} />
              </div>
              <span className={cn('text-xs font-semibold tabular-nums', allPrepped ? 'text-sage-dark' : 'text-charcoal-muted')}>
                {allPrepped ? '✓ 备菜完成' : `已备 ${checkedCount}/${recipe.ingredients.length}`}
              </span>
              {checkedCount > 0 && (
                <button className="text-charcoal-muted hover:text-terracotta" onClick={() => store.clearChecks(recipe.id)} title="重置勾选" aria-label="重置勾选">
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="mt-4">
              {recipe.ingredients.length ? (
                <IngredientChecklist recipe={recipe} ratio={ratio} />
              ) : (
                <p className="py-6 text-center text-sm text-charcoal-muted">还没有录入食材</p>
              )}
            </div>

            <button
              className={cn('btn mt-4 w-full py-2.5', inCart ? 'bg-sage-light text-sage-dark hover:bg-sage hover:text-white' : 'bg-terracotta-light text-terracotta-dark hover:bg-terracotta hover:text-white')}
              onClick={() => {
                store.addToShopping(recipe.id, servings);
                toast(inCart ? `买菜清单已更新为 ${servings} 人份` : `已按 ${servings} 人份加入买菜清单`);
              }}
            >
              {inCart ? <Check className="h-4 w-4" /> : <ShoppingBasket className="h-4 w-4" />}
              {inCart ? `已在买菜清单 · 按 ${servings} 人份更新` : `按 ${servings} 人份加入买菜清单`}
            </button>
          </section>

          {recipe.tips.length > 0 && (
            <section className="relative overflow-hidden rounded-3xl border-2 border-[#F2C9A0] bg-[#FFF6EA] p-5">
              <div className="absolute -right-4 -top-4 text-7xl opacity-10">💡</div>
              <h2 className="section-title text-[#8A4B12]">
                <Lightbulb className="h-5 w-5 text-[#E08A2C]" />
                大厨避坑贴士
              </h2>
              <ul className="mt-3 space-y-2.5">
                {recipe.tips.map((t, i) => (
                  <li key={i} className="flex gap-2.5 text-[15px] leading-relaxed text-[#5C3A17]">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E08A2C] text-[11px] font-bold text-white">{i + 1}</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <SubstituteGuide recipe={recipe} />
        </aside>

        {/* 右：步骤 + 笔记 */}
        <div className="space-y-6">
          <section>
            {/* 宽屏：步骤栏顶部吸附一条成型进度，勾选时能直接看到变化 */}
            {infos.length > 0 && (
              <div className="sticky top-20 z-10 mb-4 hidden lg:block">
                <DishProgressCanvas
                  progress={progress}
                  stageCount={infos.length}
                  category={recipe.category}
                  emoji={recipe.emoji}
                  heat={nextStep?.heat}
                  variant="compact"
                  className="shadow-card"
                />
              </div>
            )}
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <h2 className="section-title">
                <span className="text-terracotta">02</span> 精简步骤
                <span className="text-sm font-normal text-charcoal-muted">
                  已完成 {progress.doneCount}/{recipe.steps.length}
                </span>
              </h2>
              <div className="flex items-center gap-3">
                {totalTimer > 0 && <span className="text-xs text-charcoal-muted">计时合计约 {formatDuration(totalTimer)}</span>}
                {doneIds.length > 0 && (
                  <button className="btn-ghost px-3 text-xs" onClick={() => store.clearStepDone(recipe.id)}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    重置进度
                  </button>
                )}
              </div>
            </div>
            {recipe.steps.length === 0 ? (
              <div className="card p-8 text-center text-sm text-charcoal-muted">还没有录入步骤</div>
            ) : (
              <div className="space-y-6">
                {infos.map((info) => {
                  const active = highlight === info.stage.id;
                  if (!info.steps.length) return null;
                  return (
                    <div key={info.stage.id} id={`stage-${info.stage.id}`} className="scroll-mt-24 lg:scroll-mt-48">
                      <div
                        className={cn(
                          'mb-3 flex items-center gap-3 rounded-2xl px-3 py-2 transition-colors duration-500',
                          active ? 'bg-terracotta text-white' : 'bg-transparent',
                        )}
                      >
                        <span className={cn('font-serif text-sm font-black tracking-widest', active ? 'text-white' : 'text-terracotta')}>
                          板块 {String(info.index + 1).padStart(2, '0')}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="font-serif text-lg font-bold">{info.stage.title}</span>
                          <span className={cn('ml-2 text-sm', active ? 'text-white/80' : 'text-charcoal-muted')}>{info.stage.goal}</span>
                        </span>
                        <span className={cn('hidden shrink-0 text-xs sm:inline', active ? 'text-white/80' : 'text-charcoal-muted')}>
                          {formatEstimate(info.estSeconds)}
                        </span>
                      </div>
                      <ol className="space-y-3">
                        {info.steps.map((s) => {
                          const idx = recipe.steps.indexOf(s);
                          const tsUrl = videoUrlAt(recipe.videoUrl, s.timestamp);
                          const isDone = doneIds.includes(s.id);
                          return (
                            <li
                              key={s.id}
                              className={cn(
                                'card flex gap-3 p-4 transition-all duration-500 sm:gap-4 sm:p-5',
                                active && 'ring-2 ring-terracotta/60',
                                isDone && 'bg-sage-light/40',
                              )}
                            >
                              <span className={cn('font-serif text-3xl font-black leading-none tabular-nums sm:text-4xl', isDone ? 'text-sage' : 'text-terracotta/85')}>
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <div className="min-w-0 flex-1">
                                {(s.heat || s.timestamp || s.optional) && (
                                  <div className="mb-2 flex flex-wrap items-center gap-2">
                                    {s.optional && <span className="chip border border-line bg-white text-charcoal-muted">可选</span>}
                                    {s.heat && <HeatTag heat={s.heat} />}
                                    {s.timestamp &&
                                      (tsUrl ? (
                                        <a
                                          href={tsUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex min-h-9 items-center rounded-full bg-charcoal px-3 font-mono text-sm font-semibold text-white hover:bg-terracotta"
                                          title="在原视频中查看这一步"
                                        >
                                          ▶ {s.timestamp}
                                        </a>
                                      ) : (
                                        <span className="rounded-full bg-charcoal px-2 py-0.5 font-mono text-xs font-semibold text-white">▶ {s.timestamp}</span>
                                      ))}
                                  </div>
                                )}
                                <p className={cn('text-[15px] leading-relaxed sm:text-base', isDone ? 'text-charcoal-muted' : 'text-charcoal')}>{s.text}</p>
                                <StepIngredientChips recipe={recipe} step={s} ratio={ratio} />
                                {s.duration && (
                                  <div className="mt-3">
                                    <StepTimer timerKey={`${recipe.id}::${s.id}`} duration={s.duration} label={`${recipe.title} · 第 ${idx + 1} 步`} />
                                  </div>
                                )}
                              </div>
                              <button
                                onClick={() => toggleStep(s.id, idx)}
                                aria-pressed={isDone}
                                aria-label={isDone ? `取消完成第 ${idx + 1} 步` : `完成第 ${idx + 1} 步`}
                                title={isDone ? '已完成（点击取消）' : '完成这一步'}
                                className={cn(
                                  'flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                                  isDone ? 'border-sage bg-sage text-white' : 'border-line bg-white text-charcoal-muted hover:border-sage hover:text-sage-dark',
                                )}
                              >
                                <Check className="h-6 w-6" strokeWidth={3} />
                              </button>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <NotesSection recipeId={recipe.id} />
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={`删除「${recipe.title}」？`}
        message="删除后该菜谱的收藏、笔记和买菜清单记录都会一并移除，无法撤销。建议先在设置里导出备份。"
        confirmText="确认删除"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          store.deleteRecipe(recipe.id);
          toast(`已删除「${recipe.title}」`, 'info');
          onBack();
        }}
      />

      {recipe.steps.length > 0 && !cooking && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-4 pt-3 backdrop-blur lg:hidden">
          <button className="btn-primary mb-3 h-16 w-full rounded-2xl text-lg" onClick={() => setCooking(true)}>
            <Play className="h-5 w-5" fill="currentColor" />
            {progress.doneCount > 0 && !allDone ? `继续做菜 · 从第 ${recipe.steps.indexOf(nextStep!) + 1} 步开始` : '开始做菜 · 一步一屏大字模式'}
          </button>
        </div>
      )}

      {cooking && <CookMode recipe={recipe} ratio={ratio} servings={servings} onExit={() => setCooking(false)} />}
    </div>
  );
}
