import { ChevronLeft, ChevronRight, ListChecks, Sun, SunDim, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Recipe } from '../types';
import { useStore } from '../store';
import { useTimers } from '../timers';
import { progressFromIndex, stageInfos } from '../lib/stages';
import { useWakeLock, type WakeLockStatus } from '../lib/useWakeLock';
import { cn, videoUrlAt } from '../lib/utils';
import { DishProgressCanvas } from './DishProgressCanvas';
import { IngredientChecklist } from './IngredientChecklist';
import { lastNoteLine, NoteQuickTags, StepIngredientChips } from './StagePieces';
import { StepTimer } from './StepTimer';
import { useToast } from './Toast';
import { HeatTag, useBodyLock } from './ui';

const WAKE_TEXT: Record<WakeLockStatus, { label: string; hint: string }> = {
  pending: { label: '正在开启常亮', hint: '正在申请屏幕常亮' },
  active: { label: '屏幕常亮中', hint: '做菜期间屏幕不会自动熄灭' },
  released: { label: '常亮已暂停', hint: '切回来后会自动重新开启，也可以点这里重试' },
  error: { label: '常亮未开启 · 点击重试', hint: '可能处于省电模式，点这里重试' },
  unsupported: { label: '不支持防熄屏', hint: '当前浏览器不支持屏幕常亮，可在系统设置里临时延长自动锁屏时间' },
};

export function CookMode({ recipe, ratio, servings, onExit }: { recipe: Recipe; ratio: number; servings: number; onExit: () => void }) {
  const store = useStore();
  const toast = useToast();
  const total = recipe.steps.length;

  // 从第一个还没完成的步骤继续
  const [index, setIndex] = useState(() => {
    const done = store.stepDone[recipe.id] ?? [];
    const i = recipe.steps.findIndex((s) => !done.includes(s.id));
    return i > 0 ? i : 0;
  });
  const resumed = useRef(index > 0);
  const [finished, setFinished] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const { toggle } = useTimers();
  const step = recipe.steps[Math.min(index, total - 1)];
  const checkedCount = recipe.ingredients.filter((i) => (store.checks[recipe.id] ?? []).includes(i.id)).length;
  const infos = useMemo(() => stageInfos(recipe), [recipe]);
  const progress = progressFromIndex(recipe, index, finished);
  const stageInfo = infos.find((i) => i.stage.id === step?.stageId);
  const lastNote = lastNoteLine(store.notes[recipe.id]);

  const rootRef = useRef<HTMLDivElement>(null);
  const fsEntered = useRef(false);
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  useBodyLock(true);

  /* ---------- 屏幕常亮 ---------- */
  const wake = useWakeLock(true);
  const warned = useRef(false);
  useEffect(() => {
    if (wake.status === 'unsupported' && !warned.current) {
      warned.current = true;
      toast('当前浏览器不支持防熄屏，可在系统设置里临时延长自动锁屏', 'info');
    }
  }, [wake.status, toast]);

  useEffect(() => {
    if (resumed.current) toast(`已从上次的第 ${index + 1} 步继续`, 'info');
    // 只在进入时提示一次
  }, []);

  /* ---------- 翻页：下一步时把当前步记为完成，详情页进度同步 ---------- */
  const next = useCallback(() => {
    if (finished || !step) return;
    store.setStepDone(recipe.id, step.id, true);
    if (index < total - 1) setIndex((i) => i + 1);
    else setFinished(true);
  }, [index, total, finished, step, store, recipe.id]);

  const prev = useCallback(() => {
    if (finished) setFinished(false);
    else setIndex((i) => Math.max(0, i - 1));
  }, [finished]);

  const goTo = (i: number) => {
    setFinished(false);
    setIndex(Math.max(0, Math.min(total - 1, i)));
  };

  /* ---------- 键盘 ---------- */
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

  /* ---------- 桌面端进入浏览器全屏 ---------- */
  useEffect(() => {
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
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  // 触摸左右滑动
  const touchX = useRef<number | null>(null);

  if (!step) return null;
  const tsUrl = videoUrlAt(recipe.videoUrl, step.timestamp);
  const wakeText = WAKE_TEXT[wake.status];
  const canRetryWake = wake.status === 'error' || wake.status === 'released';

  const canvas = (variant: 'full' | 'compact') => (
    <DishProgressCanvas
      progress={progress}
      stageCount={infos.length}
      category={recipe.category}
      emoji={recipe.emoji}
      heat={finished ? undefined : step.heat}
      variant={variant}
    />
  );

  return (
    <div ref={rootRef} className="fixed inset-0 z-[60] flex animate-fade-in flex-col bg-cream" role="dialog" aria-modal="true" aria-label="专注做菜模式">
      {/* 顶栏 */}
      <div className="flex items-center gap-2 border-b border-line bg-white/80 px-3 py-2.5 backdrop-blur sm:gap-3 sm:px-6">
        <span className="hidden text-2xl sm:inline">{recipe.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-serif text-base font-bold sm:text-lg">{recipe.title}</p>
          <button
            onClick={() => canRetryWake && void wake.retry()}
            disabled={!canRetryWake}
            title={wakeText.hint}
            aria-label={`${wakeText.label}：${wakeText.hint}`}
            className={cn(
              'mt-0.5 inline-flex min-h-6 items-center gap-1 rounded-full text-xs font-semibold',
              wake.status === 'active' ? 'text-sage-dark' : wake.status === 'pending' ? 'text-charcoal-muted' : 'text-[#B45F1A]',
              canRetryWake && 'underline decoration-dotted underline-offset-2',
            )}
            data-wake-status={wake.status}
          >
            {wake.status === 'active' ? <Sun className="h-3.5 w-3.5" /> : <SunDim className="h-3.5 w-3.5" />}
            {wakeText.label}
            <span className="font-normal text-charcoal-muted">· {servings} 人份</span>
          </button>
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
        <div className="h-full bg-terracotta transition-all duration-300" style={{ width: `${finished ? 100 : ((index + 1) / total) * 100}%` }} />
      </div>

      <div className="relative flex min-h-0 flex-1">
        {/* 宽屏左侧：成型区 + 板块导航 */}
        <aside className="hidden w-[320px] shrink-0 flex-col gap-4 overflow-y-auto border-r border-line bg-white/60 p-5 lg:flex">
          {canvas('full')}
          <ol className="space-y-2" aria-label="做菜板块">
            {infos.map((info) => {
              const current = !finished && info.stage.id === step.stageId;
              const passed = finished || (info.firstStepIndex >= 0 && info.firstStepIndex + info.steps.length <= index);
              return (
                <li key={info.stage.id}>
                  <button
                    onClick={() => info.firstStepIndex >= 0 && goTo(info.firstStepIndex)}
                    disabled={info.firstStepIndex < 0}
                    className={cn(
                      'flex min-h-14 w-full items-center gap-3 rounded-2xl border px-3 text-left transition',
                      current ? 'border-terracotta bg-terracotta-light/60' : passed ? 'border-sage/40 bg-sage-light/50' : 'border-line bg-white hover:border-charcoal/20',
                    )}
                  >
                    <span className={cn('font-serif text-xl font-black tabular-nums', passed && !current ? 'text-sage-dark' : 'text-terracotta')}>
                      {String(info.index + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{info.stage.title}</span>
                      <span className="block text-xs text-charcoal-muted">{info.steps.length} 步</span>
                    </span>
                    {passed && !current && <span className="text-sage-dark">✓</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* 手机：顶部成型横条 */}
          <div className="px-3 pt-3 lg:hidden">{canvas('compact')}</div>

          {/* 主体 */}
          <main
            className="flex min-h-0 flex-1 flex-col overflow-y-auto"
            onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchX.current === null) return;
              const dx = e.changedTouches[0].clientX - touchX.current;
              touchX.current = null;
              if (Math.abs(dx) > 50) (dx < 0 ? next : prev)();
            }}
          >
            {finished ? (
              <div className="m-auto max-w-lg px-6 py-8 text-center">
                <div className="text-7xl">🎉</div>
                <h2 className="mt-3 font-serif text-4xl font-black">大功告成！</h2>
                <p className="mt-3 text-lg text-charcoal-soft">「{recipe.title}」做好啦，趁热开吃。这次有什么要微调的？点一下就记进笔记：</p>
                <div className="mt-5 flex justify-center">
                  <NoteQuickTags recipeId={recipe.id} large onAdded={(t) => toast(`已记进笔记：${t}`)} />
                </div>
                <div className="mt-8 flex justify-center gap-3">
                  <button className="btn-secondary h-16 px-6 text-lg" onClick={() => goTo(0)}>
                    从头再看
                  </button>
                  <button className="btn-primary h-16 px-6 text-lg" onClick={onExit}>
                    返回菜谱
                  </button>
                </div>
              </div>
            ) : (
              <div key={step.id} className="mx-auto flex w-full max-w-3xl flex-1 animate-slide-up flex-col justify-center px-5 py-6 sm:px-8">
                {stageInfo && (
                  <p className="mb-2 text-sm font-bold tracking-wide text-terracotta">
                    板块 {stageInfo.index + 1}/{infos.length} · {stageInfo.stage.title}
                  </p>
                )}
                <div className="flex items-baseline gap-3">
                  <span className="font-serif text-6xl font-black leading-none text-terracotta sm:text-8xl">{String(index + 1).padStart(2, '0')}</span>
                  <span className="text-lg font-semibold text-charcoal-muted">/ {String(total).padStart(2, '0')}</span>
                </div>
                {(step.heat || step.timestamp || step.optional) && (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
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
                <p className="mt-4 text-2xl font-medium leading-relaxed text-charcoal sm:text-3xl sm:leading-[1.6] lg:text-4xl lg:leading-[1.55]">{step.text}</p>

                <StepIngredientChips recipe={recipe} step={step} ratio={ratio} large />

                {step.duration && (
                  <div className="mt-7">
                    <StepTimer timerKey={`${recipe.id}::${step.id}`} duration={step.duration} label={`${recipe.title} · 第 ${index + 1} 步`} size="lg" />
                    <p className="mt-3 hidden text-xs text-charcoal-muted md:block">提示：按空格键开始 / 暂停计时</p>
                  </div>
                )}
                {index === 0 && lastNote && (
                  <p className="mt-6 rounded-2xl border border-[#F2C9A0] bg-[#FFF6EA] px-4 py-3 text-base text-[#5C3A17]">
                    📝 上次的微调：{lastNote}
                  </p>
                )}
                {index < total - 1 && (
                  <p className="mt-8 border-t border-dashed border-line pt-4 text-sm text-charcoal-muted">
                    <span className="font-semibold text-charcoal-soft">下一步：</span>
                    {recipe.steps[index + 1].text.slice(0, 40)}
                    {recipe.steps[index + 1].text.length > 40 && '…'}
                  </p>
                )}
              </div>
            )}
          </main>
        </div>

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

      {/* 底部导航：超大触控区，湿手、手背也能点 */}
      <div className="pb-safe border-t border-line bg-white">
        <div className="no-scrollbar flex justify-center overflow-x-auto px-4">
          {recipe.steps.map((s, i) => (
            <button key={s.id} onClick={() => goTo(i)} className="flex h-11 min-w-[2.25rem] shrink-0 items-center justify-center" aria-label={`跳到第 ${i + 1} 步`}>
              <span className={cn('block h-3 rounded-full transition-all', !finished && i === index ? 'w-10 bg-terracotta' : i < index || finished ? 'w-3 bg-terracotta/40' : 'w-3 bg-line')} />
            </button>
          ))}
        </div>
        <div className="flex gap-2 px-2 pb-2 sm:gap-3 sm:px-6 sm:pb-3">
          <button
            onClick={prev}
            disabled={index === 0 && !finished}
            className="btn-secondary h-24 flex-[2] flex-col gap-0 rounded-3xl border-2 text-xl sm:h-20 sm:flex-none sm:flex-row sm:gap-1.5 sm:px-12"
          >
            <span className="inline-flex items-center gap-1">
              <ChevronLeft className="h-8 w-8" />
              上一步
            </span>
          </button>
          <button onClick={next} disabled={finished} className="btn-primary h-24 flex-[3] flex-col gap-0 rounded-3xl text-2xl sm:h-20 sm:flex-1 sm:flex-row sm:gap-1.5">
            <span className="inline-flex items-center gap-1">
              {index === total - 1 ? '完成出锅 🎉' : '下一步'}
              {index < total - 1 && <ChevronRight className="h-8 w-8" />}
            </span>
            {!finished && index < total - 1 && <span className="text-xs font-medium opacity-80 sm:hidden">第 {index + 2}/{total} 步</span>}
          </button>
        </div>
        <p className="hidden pb-2 text-center text-[11px] text-charcoal-muted md:block">← → 方向键切换步骤 · 空格开始计时 · I 键开关食材 · Esc 退出</p>
      </div>
    </div>
  );
}
