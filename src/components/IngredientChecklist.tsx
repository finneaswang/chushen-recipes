import { INGREDIENT_GROUPS, type IngredientGroup, type Recipe } from '../types';
import { useStore } from '../store';
import { cn, displayAmount } from '../lib/utils';
import { Checkbox } from './ui';

const GROUP_META: Record<IngredientGroup, { icon: string; desc: string }> = {
  主料: { icon: '🥩', desc: '决定这道菜' },
  辅料: { icon: '🧄', desc: '提香配色' },
  调料: { icon: '🧂', desc: '调味灵魂' },
};

export function IngredientChecklist({ recipe, ratio, large }: { recipe: Recipe; ratio: number; large?: boolean }) {
  const { checks, toggleCheck } = useStore();
  const checked = checks[recipe.id] ?? [];

  return (
    <div className="space-y-5">
      {INGREDIENT_GROUPS.map((g) => {
        const items = recipe.ingredients.filter((i) => i.group === g);
        if (!items.length) return null;
        const doneCount = items.filter((i) => checked.includes(i.id)).length;
        return (
          <div key={g}>
            <div className="mb-2 flex items-center justify-between">
              <h4 className={cn('flex items-center gap-1.5 font-bold text-charcoal', large ? 'text-lg' : 'text-sm')}>
                <span>{GROUP_META[g].icon}</span>
                {g}
                <span className="text-xs font-normal text-charcoal-muted">· {GROUP_META[g].desc}</span>
              </h4>
              <span className={cn('text-xs tabular-nums', doneCount === items.length ? 'font-semibold text-sage-dark' : 'text-charcoal-muted')}>
                {doneCount}/{items.length}
              </span>
            </div>
            <ul className="divide-y divide-dashed divide-line overflow-hidden rounded-2xl border border-line bg-white">
              {items.map((i) => {
                const on = checked.includes(i.id);
                return (
                  <li key={i.id}>
                    <button
                      onClick={() => toggleCheck(recipe.id, i.id)}
                      className={cn(
                        'flex w-full items-center gap-3 text-left transition-colors',
                        large ? 'min-h-16 px-4 py-3.5' : 'min-h-14 px-4 py-3',
                        on ? 'bg-sage-light/70' : 'hover:bg-cream',
                      )}
                      aria-pressed={on}
                    >
                      <Checkbox checked={on} large />
                      <span className={cn('flex-1 font-medium transition-colors', large ? 'text-lg' : 'text-[15px]', on ? 'text-sage-dark line-through decoration-sage/70 decoration-2' : 'text-charcoal')}>
                        {i.name}
                        {i.optional && <span className="ml-1.5 rounded bg-cream px-1.5 py-0.5 align-middle text-xs font-normal text-charcoal-muted no-underline">可选</span>}
                      </span>
                      <span className={cn('shrink-0 tabular-nums', large ? 'text-lg' : 'text-sm', on ? 'text-sage-dark/70 line-through' : 'font-semibold text-terracotta-dark')}>
                        {displayAmount(i, ratio)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export function ServingsStepper({ value, onChange, base }: { value: number; onChange: (n: number) => void; base: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="inline-flex items-center rounded-full border border-line bg-white p-1 shadow-sm">
        <button
          onClick={() => onChange(Math.max(1, value - 1))}
          disabled={value <= 1}
          className="flex h-11 w-11 items-center justify-center rounded-full text-2xl font-bold text-charcoal-soft hover:bg-cream disabled:opacity-30"
          aria-label="减少份数"
        >
          −
        </button>
        <span className="min-w-[4.5rem] text-center text-base font-bold tabular-nums">{value} 人份</span>
        <button
          onClick={() => onChange(Math.min(20, value + 1))}
          disabled={value >= 20}
          className="flex h-11 w-11 items-center justify-center rounded-full text-2xl font-bold text-charcoal-soft hover:bg-cream disabled:opacity-30"
          aria-label="增加份数"
        >
          +
        </button>
      </div>
      {value !== base && (
        <button onClick={() => onChange(base)} className="min-h-11 px-1 text-sm font-semibold text-terracotta hover:underline">
          还原 {base} 人份
        </button>
      )}
    </div>
  );
}
