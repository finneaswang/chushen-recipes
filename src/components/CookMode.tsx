import { ChevronLeft, ChevronRight, ListChecks, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Recipe } from '../types';
import { useStore } from '../store';
import { useTimers } from '../timers';
import { cn, videoUrlAt } from '../lib/utils';
import { IngredientChecklist } from './IngredientChecklist';
import { StepTimer } from './StepTimer';
import { HeatTag, useBodyLock } from './ui';

type WakeLockSentinelLike = { release: () => Promise<void> };

export function CookMode({ recipe, ratio, servings, onExit }: { recipe: Recipe; ratio: number; servings: number; onExit: () => void }) {
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const { checks } = useStore();
  const { toggle } = useTimers();
  const total = recipe.steps.length;
  const step = recipe.steps[Math.min(index, total - 1)];
  const checkedCount = recipe.ingredients.filter((i) => (checks[recipe.id] ?? []).includes(i.id)).length;
  const rootRef = useRef<HTMLDivElement>(null);
  const fsEntered = useRef(false);
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  useBodyLock(true);

  const next = useCallback(() => {
    if (finished) return;
    if (index < total - 1) setIndex((i) => i + 1);
    else setFinished(true);
  }, [index, total, finished]);

  const prev = useCallback(() => {
    if (finished) setFinished(false);
    else setIndex((i) => Math.max(0, i - 1));
  }, [finished]);

  // 键盘操作
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prev();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (drawer) setDrawer(false);
        else onExit();
      } else if ((e.key === ' ' || e.code === 'Space') && step?.duration && !finished) {
        e.preventDefault();
        toggle(`${recipe.id}::${step.id}`, step.duration, `${recipe.title} · 第 ${index + 1} 步`);
      } else if (e.key.toLowerCase() === 'i') {
        setDrawer((d) => !d);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, drawer, onExit, step, finished, toggle, recipe.id, recipe.title, index]);

  // 尝试保持屏幕常亮 & 进入浏览器全屏
  useEffect(() => {
    let lock: WakeLockSentinelLike | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinelLike> } };
    nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    const el = rootRef.current;
    if (el && document.fullscreenEnabled && !document.fullscreenElement && window.matchMedia('(min-width: 768px)').matches) {
      el.requestFullscreen?.().catch(() => {});
    }
    const onFs = () => {
      // 用户按 Esc 退出浏览器全屏时，同时退出做菜模式
      if (!document.fullscreenElement && fsEntered.current) onExitRef.current();
      if (document.fullscreenElement) fsEntered.current = true;
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      lock?.release().catch(() => {});
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);
  // 触摸左右滑动
  const touchX = useRef<number | null>(null);

  if (!step) return null;
  const progress = finished ? 100 : ((index + 1) / total) * 100;
  const tsUrl = videoUrlAt(recipe.videoUrl, step.timestamp);

  return (
    <div ref={rootRef} className="fixed inset-0 z-[60] flex animate-fade-in flex-col bg-cream" role="dialog" aria-modal="true" aria-label="专注做菜模式">
      {/* 顶栏 */}
      <div className="flex items-center gap-3 border-b border-line bg-white/80 px-4 py-3 backdrop-blur sm:px-6">
        <span className="text-2xl">{recipe.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-serif text-base font-bold sm:text-lg">{recipe.title}</p>
          <p className="text-xs text-charcoal-muted">专注做菜模式 · {servings} 人份</p>
        </div>
        <button
          onClick={() => setDrawer((d) => !d)}
          className={cn('btn h-12 border px-4 text-base', drawer ? 'border-sage bg-sage text-white' : 'border-line bg-white text-charcoal')}
          aria-expanded={drawer}
        >
          <ListChecks className="h-5 w-5" />
          <span>食材</span>
          <span className="text-xs tabular-nums opacity-80">
            {checkedCount}/{recipe.ingredients.length}
          </span>
        </button>
        <button onClick={onExit} className="btn-secondary h-12 px-4 text-base" aria-label="退出做菜模式">
          <X className="h-5 w-5" />
          <span className="hidden sm:inline">退出</span>
          <kbd className="hidden rounded bg-cream px-1 text-[10px] text-charcoal-muted md:inline">Esc</kbd>
        </button>
      </div>

      {/* 进度条 */}
      <div className="h-1.5 bg-line">
        <div className="h-full bg-terracotta transition-all duration-300" style={{ width: `${progress}%` }} />
      </div>

      <div className="relative flex min-h-0 flex-1">
        {/* 主体 */}
        <main
          className="flex min-w-0 flex-1 flex-col overflow-y-auto"
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) > 50) (dx < 0 ? next : prev)();
          }}
        >
          {finished ? (
            <div className="m-auto max-w-lg px-6 py-10 text-center">
              <div className="text-8xl">🎉</div>
              <h2 className="mt-4 font-serif text-4xl font-black">大功告成！</h2>
              <p className="mt-3 text-lg text-charcoal-soft">「{recipe.title}」做好啦，趁热开吃。别忘了在笔记里记下这次的心得～</p>
              <div className="mt-8 flex justify-center gap-3">
                <button className="btn-secondary h-16 px-6 text-lg" onClick={() => { setFinished(false); setIndex(0); }}>
                  从头再看
                </button>
                <button className="btn-primary h-16 px-6 text-lg" onClick={onExit}>
                  返回菜谱
                </button>
              </div>
            </div>
          ) : (
            <div key={step.id} className="mx-auto flex w-full max-w-3xl flex-1 animate-slide-up flex-col justify-center px-5 py-8 sm:px-8">
              <div className="flex items-baseline gap-3">
                <span className="font-serif text-7xl font-black leading-none text-terracotta sm:text-8xl">{String(index + 1).padStart(2, '0')}</span>
                <span className="text-lg font-semibold text-charcoal-muted">/ {String(total).padStart(2, '0')}</span>
              </div>
              {(step.heat || step.timestamp || step.optional) && (
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  {step.optional && <span className="rounded-full border border-line bg-white px-3 py-1 text-base font-semibold text-charcoal-muted">可选步骤</span>}
                  {step.heat && <HeatTag heat={step.heat} large />}
                  {step.timestamp &&
                    (tsUrl ? (
                      <a href={tsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-charcoal px-4 font-mono text-base font-semibold text-white hover:bg-terracotta">
                        ▶ {step.timestamp}
                      </a>
                    ) : (
                      <span className="rounded-full bg-charcoal px-3 py-1 font-mono text-base font-semibold text-white">▶ {step.timestamp}</span>
                    ))}
                </div>
              )}
              <p className="mt-5 text-2xl font-medium leading-relaxed text-charcoal sm:text-3xl sm:leading-[1.6] lg:text-4xl lg:leading-[1.55]">{step.text}</p>
              {step.duration && (
                <div className="mt-8">
                  <StepTimer timerKey={`${recipe.id}::${step.id}`} duration={step.duration} label={`${recipe.title} · 第 ${index + 1} 步`} size="lg" />
                  <p className="mt-3 hidden text-xs text-charcoal-muted md:block">提示：按空格键开始 / 暂停计时</p>
                </div>
              )}
              {index < total - 1 && (
                <p className="mt-10 border-t border-dashed border-line pt-4 text-sm text-charcoal-muted">
                  <span className="font-semibold text-charcoal-soft">下一步：</span>
                  {recipe.steps[index + 1].text.slice(0, 40)}
                  {recipe.steps[index + 1].text.length > 40 && '…'}
                </p>
              )}
            </div>
          )}
        </main>

        {/* 食材抽屉 */}
        {drawer && (
          <>
            <div className="absolute inset-0 z-10 bg-charcoal/30 lg:hidden" onClick={() => setDrawer(false)} />
            <aside className="absolute inset-x-0 bottom-0 z-20 max-h-[75%] animate-slide-up overflow-y-auto rounded-t-3xl border-t border-line bg-white p-5 shadow-lift lg:static lg:inset-auto lg:max-h-none lg:w-[380px] lg:animate-slide-left lg:rounded-none lg:border-l lg:border-t-0 lg:shadow-none">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-serif text-xl font-bold">食材清单 · {servings} 人份</h3>
                <button className="btn-icon h-12 w-12" onClick={() => setDrawer(false)} aria-label="收起食材">
                  <X className="h-6 w-6" />
                </button>
              </div>
              <IngredientChecklist recipe={recipe} ratio={ratio} large />
            </aside>
          </>
        )}
      </div>

      {/* 底部导航 */}
      <div className="pb-safe border-t border-line bg-white">
        <div className="no-scrollbar flex justify-center overflow-x-auto px-4 pt-1">
          {recipe.steps.map((s, i) => (
            <button
              key={s.id}
              onClick={() => {
                setFinished(false);
                setIndex(i);
              }}
              className="flex h-11 min-w-[2.25rem] shrink-0 items-center justify-center"
              aria-label={`跳到第 ${i + 1} 步`}
            >
              <span className={cn('block h-3 rounded-full transition-all', !finished && i === index ? 'w-10 bg-terracotta' : i < index || finished ? 'w-3 bg-terracotta/40' : 'w-3 bg-line')} />
            </button>
          ))}
        </div>
        <div className="flex gap-3 px-4 py-3 sm:px-6">
          <button onClick={prev} disabled={index === 0 && !finished} className="btn-secondary h-20 flex-1 rounded-3xl text-xl sm:flex-none sm:px-12">
            <ChevronLeft className="h-7 w-7" />
            上一步
          </button>
          <button onClick={next} disabled={finished} className="btn-primary h-20 flex-[2] rounded-3xl text-xl sm:flex-1">
            {index === total - 1 ? '完成 🎉' : '下一步'}
            {index < total - 1 && <ChevronRight className="h-7 w-7" />}
          </button>
        </div>
        <p className="hidden pb-2 text-center text-[11px] text-charcoal-muted md:block">← → 方向键切换步骤 · I 键开关食材 · Esc 退出</p>
      </div>
    </div>
  );
}
