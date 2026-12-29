import { Check, ChevronDown, Clock, Footprints, NotebookPen, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Recipe, Step } from '../types';
import { formatEstimate, type StageInfo } from '../lib/stages';
import { ingredientsForStep } from '../lib/stepIngredients';
import { substitutesFor, type Substitute } from '../lib/substitutes';
import { useStore } from '../store';
import { cn } from '../lib/utils';

/* ---------- 开火前 10 秒速览：板块卡片流 ---------- */

export function StageMap({
  infos,
  doneIds,
  currentIndex,
  allDone,
  highlightId,
  onSelect,
}: {
  infos: StageInfo[];
  doneIds: readonly string[];
  currentIndex: number;
  allDone: boolean;
  highlightId: string | null;
  onSelect: (stageId: string) => void;
}) {
  return (
    <ol className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-1" aria-label="做菜板块">
      {infos.map((info) => {
        const done = info.steps.length > 0 && info.steps.every((s) => doneIds.includes(s.id));
        const current = !allDone && info.index === currentIndex;
        const active = highlightId === info.stage.id;
        return (
          <li key={info.stage.id} className="w-[78%] shrink-0 snap-start sm:w-[220px] xl:w-auto xl:flex-1">
            <button
              onClick={() => onSelect(info.stage.id)}
              className={cn(
                'flex h-full min-h-[168px] w-full flex-col rounded-2xl border-2 p-4 text-left transition-all',
                active
                  ? 'border-terracotta bg-terracotta-light/60 shadow-card'
                  : current
                    ? 'border-terracotta/50 bg-white shadow-card'
                    : done
                      ? 'border-sage/50 bg-sage-light/50'
                      : 'border-line bg-white hover:border-charcoal/20',
              )}
              aria-pressed={active}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={cn('font-serif text-3xl font-black leading-none tabular-nums', done ? 'text-sage-dark' : 'text-terracotta')}>
                  {String(info.index + 1).padStart(2, '0')}
                </span>
                {done ? (
                  <span className="chip bg-sage text-white">
                    <Check className="h-3 w-3" strokeWidth={3} />
                    已完成
                  </span>
                ) : current ? (
                  <span className="chip bg-terracotta text-white">进行中</span>
                ) : null}
              </div>
              <h3 className="mt-2 font-serif text-lg font-bold leading-snug text-charcoal">{info.stage.title}</h3>
              <p className="mt-1 line-clamp-2 flex-1 text-sm leading-relaxed text-charcoal-soft">{info.stage.goal}</p>
              <div className="mt-3 flex items-center gap-3 text-xs font-semibold text-charcoal-muted">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {formatEstimate(info.estSeconds)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Footprints className="h-3.5 w-3.5" />
                  {info.steps.length} 步
                </span>
              </div>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- 本步用料（跟随份数换算） ---------- */

export function StepIngredientChips({ recipe, step, ratio, large }: { recipe: Recipe; step: Step; ratio: number; large?: boolean }) {
  const { checks, toggleCheck } = useStore();
  const items = ingredientsForStep(recipe, step, ratio);
  if (!items.length) return null;
  const checked = checks[recipe.id] ?? [];
  return (
    <div className={cn(large ? 'mt-6' : 'mt-3')}>
      <p className={cn('mb-1.5 font-semibold text-charcoal-muted', large ? 'text-sm' : 'text-xs')}>{large ? '这一步要用（点一下标记已备好）' : '本步用料'}</p>
      <ul className="flex flex-wrap gap-2">
        {items.map(({ ingredient, amountText, partOfTotal }) => {
          const on = checked.includes(ingredient.id);
          return (
            <li key={ingredient.id}>
              <button
                onClick={() => toggleCheck(recipe.id, ingredient.id)}
                aria-pressed={on}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border transition-colors',
                  large ? 'min-h-14 px-4 text-lg' : 'min-h-10 px-3 text-sm',
                  on ? 'border-sage/60 bg-sage-light text-sage-dark' : 'border-line bg-cream/70 text-charcoal hover:border-terracotta/40',
                )}
              >
                {on && <Check className={large ? 'h-5 w-5' : 'h-4 w-4'} strokeWidth={3} />}
                <span className="font-medium">{ingredient.name}</span>
                <span className={cn('tabular-nums', on ? 'text-sage-dark/80' : 'font-bold text-terracotta-dark')}>
                  {partOfTotal ? `共 ${amountText}` : amountText}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- 临时缺料替代速查 ---------- */

export function SubstituteGuide({ recipe }: { recipe: Recipe }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const { relevant, others } = useMemo(() => substitutesFor(recipe.ingredients.map((i) => i.name)), [recipe.ingredients]);
  const q = query.trim();
  const filtered = q
    ? [...relevant, ...others].filter((s) => s.name.includes(q) || s.aliases.some((a) => a.includes(q) || q.includes(a)) || s.options.some((o) => o.use.includes(q)))
    : null;

  return (
    <section className="card overflow-hidden">
      <button onClick={() => setOpen((o) => !o)} className="flex min-h-16 w-full items-center gap-3 px-5 py-3 text-left" aria-expanded={open}>
        <span className="text-2xl">🔄</span>
        <span className="min-w-0 flex-1">
          <span className="block font-serif text-lg font-bold">临时缺料替代</span>
          <span className="block text-xs text-charcoal-muted">
            {relevant.length ? `本菜有 ${relevant.length} 样调料可替代 · 离线可查` : '常见中餐调料替代 · 离线可查'}
          </span>
        </span>
        <ChevronDown className={cn('h-5 w-5 text-charcoal-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-4 border-t border-line px-5 pb-5 pt-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="缺什么？比如：蚝油、料酒" className="field pl-9" aria-label="搜索缺少的调料" />
          </div>
          {filtered ? (
            filtered.length ? (
              <SubList items={filtered} />
            ) : (
              <p className="py-3 text-center text-sm text-charcoal-muted">没有收录「{q}」的替代方案</p>
            )
          ) : (
            <>
              {relevant.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-bold tracking-wide text-terracotta">本菜用得上</p>
                  <SubList items={relevant} />
                </div>
              )}
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold text-charcoal-soft">
                  <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                  更多常见替代（{others.length}）
                </summary>
                <div className="mt-2">
                  <SubList items={others} />
                </div>
              </details>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function SubList({ items }: { items: Substitute[] }) {
  return (
    <ul className="space-y-2">
      {items.map((s) => (
        <li key={s.name} className="rounded-2xl bg-cream/70 p-3">
          <p className="font-bold text-charcoal">缺 {s.name}</p>
          <ul className="mt-1 space-y-1">
            {s.options.map((o) => (
              <li key={o.use} className="text-sm leading-relaxed text-charcoal-soft">
                → <b className="font-semibold text-charcoal">{o.use}</b>
                <span className="text-charcoal-muted"> · {o.note}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/* ---------- 个人微调笔记 ---------- */

export const NOTE_TAGS = [
  '偏咸了，下次少放盐',
  '偏淡了，可以多加点盐',
  '下次少放半勺生抽',
  '有点甜，糖减半',
  '火候过了，时间缩短点',
  '没炒透，多炒一会儿',
  '辣度刚好 👍',
  '家人很爱吃 ❤️',
];

function today(): string {
  const d = new Date();
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/** 快捷标签：一点就把「日期 + 标签」追加到笔记末尾 */
export function NoteQuickTags({ recipeId, large, onAdded }: { recipeId: string; large?: boolean; onAdded?: (tag: string) => void }) {
  const { notes, setNote } = useStore();
  const add = (tag: string) => {
    const cur = notes[recipeId] ?? '';
    const line = `· ${today()} ${tag}`;
    setNote(recipeId, cur ? `${cur.replace(/\s+$/, '')}\n${line}` : line);
    onAdded?.(tag);
  };
  return (
    <div className="flex flex-wrap gap-2">
      {NOTE_TAGS.map((t) => (
        <button
          key={t}
          onClick={() => add(t)}
          className={cn(
            'rounded-full border border-line bg-white text-charcoal-soft transition hover:border-terracotta/50 hover:text-terracotta active:bg-terracotta-light',
            large ? 'min-h-12 px-4 text-base' : 'min-h-10 px-3.5 text-sm',
          )}
        >
          + {t}
        </button>
      ))}
    </div>
  );
}

/** 笔记最后一行（做菜模式里提醒「上次的微调」） */
export function lastNoteLine(note: string | undefined): string | null {
  const lines = (note ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  return lines.length ? lines[lines.length - 1].replace(/^·\s*/, '') : null;
}

export function NotesSection({ recipeId }: { recipeId: string }) {
  const { notes, setNote } = useStore();
  const value = notes[recipeId] ?? '';
  const [saved, setSaved] = useState(false);

  return (
    <section className="card p-5">
      <div className="flex items-center justify-between">
        <h2 className="section-title">
          <NotebookPen className="h-5 w-5 text-terracotta" />
          我的微调笔记
        </h2>
        <span className={cn('text-xs transition-opacity', saved ? 'text-sage-dark opacity-100' : 'opacity-0')}>✓ 已自动保存</span>
      </div>
      <p className="mb-2 mt-3 text-xs font-semibold text-charcoal-muted">快捷记录（自动加上日期）</p>
      <NoteQuickTags recipeId={recipeId} onAdded={() => setSaved(true)} />
      <textarea
        value={value}
        onChange={(e) => {
          setNote(recipeId, e.target.value);
          setSaved(true);
        }}
        rows={5}
        placeholder="记录这次的微调：比如「上次偏咸，下次少放半勺生抽」……内容实时保存在本机。"
        className="field mt-3 resize-y bg-[repeating-linear-gradient(transparent,transparent_27px,#F1EBE1_28px)] leading-7"
        aria-label="我的微调笔记"
      />
      <p className="mt-1.5 text-right text-xs text-charcoal-muted">{value.length} 字</p>
    </section>
  );
}
