import {
  ArrowLeft, Check, ChefHat, Clock, ExternalLink, Lightbulb, NotebookPen, Pencil, Play, RotateCcw,
  ShoppingBasket, Star, Trash2, Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Recipe } from '../types';
import { useStore } from '../store';
import { cn, detectPlatform, formatDuration, isSafeUrl, videoUrlAt } from '../lib/utils';
import { CookMode } from './CookMode';
import { IngredientChecklist, ServingsStepper } from './IngredientChecklist';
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
              开始做菜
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
        </aside>

        {/* 右：步骤 + 笔记 */}
        <div className="space-y-6">
          <section>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <h2 className="section-title">
                <span className="text-terracotta">02</span> 精简步骤
                <span className="text-sm font-normal text-charcoal-muted">共 {recipe.steps.length} 步</span>
              </h2>
              {totalTimer > 0 && <span className="text-xs text-charcoal-muted">计时合计约 {formatDuration(totalTimer)}</span>}
            </div>
            {recipe.steps.length === 0 ? (
              <div className="card p-8 text-center text-sm text-charcoal-muted">还没有录入步骤</div>
            ) : (
              <ol className="space-y-3">
                {recipe.steps.map((s, idx) => {
                  const tsUrl = videoUrlAt(recipe.videoUrl, s.timestamp);
                  return (
                    <li key={s.id} className="card flex gap-4 p-4 sm:p-5">
                      <span className="font-serif text-3xl font-black leading-none text-terracotta/85 tabular-nums sm:text-4xl">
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
                        <p className="text-[15px] leading-relaxed text-charcoal sm:text-base">{s.text}</p>
                        {s.duration && (
                          <div className="mt-3">
                            <StepTimer timerKey={`${recipe.id}::${s.id}`} duration={s.duration} label={`${recipe.title} · 第 ${idx + 1} 步`} />
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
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
            开始做菜 · 一步一屏大字模式
          </button>
        </div>
      )}

      {cooking && <CookMode recipe={recipe} ratio={ratio} servings={servings} onExit={() => setCooking(false)} />}
    </div>
  );
}

function NotesSection({ recipeId }: { recipeId: string }) {
  const { notes, setNote } = useStore();
  const value = notes[recipeId] ?? '';
  const [savedAt, setSavedAt] = useState<number | null>(null);

  return (
    <section className="card p-5">
      <div className="flex items-center justify-between">
        <h2 className="section-title">
          <NotebookPen className="h-5 w-5 text-terracotta" />
          我的做菜笔记
        </h2>
        <span className={cn('text-xs transition-opacity', savedAt ? 'text-sage-dark opacity-100' : 'opacity-0')}>✓ 已自动保存</span>
      </div>
      <textarea
        value={value}
        onChange={(e) => {
          setNote(recipeId, e.target.value);
          setSavedAt(Date.now());
        }}
        rows={5}
        placeholder="记录你的心得：比如「糖少放一半刚好」「下次试试加土豆」……内容会实时保存在本机。"
        className="field mt-3 resize-y bg-[repeating-linear-gradient(transparent,transparent_27px,#F1EBE1_28px)] leading-7"
      />
      <p className="mt-1.5 text-right text-xs text-charcoal-muted">{value.length} 字</p>
    </section>
  );
}
