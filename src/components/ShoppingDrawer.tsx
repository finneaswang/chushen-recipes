import { Copy, Plus, ShoppingBasket, Sparkles, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { mergeShopping, shoppingToText, type MergedItem } from '../lib/shopping';
import { cn, copyText } from '../lib/utils';
import { useToast } from './Toast';
import { Checkbox, ConfirmDialog, EmptyState, useBodyLock, useEscape } from './ui';

export function ShoppingDrawer({ open, onClose, onOpenRecipe }: { open: boolean; onClose: () => void; onOpenRecipe: (id: string) => void }) {
  const store = useStore();
  const { shopping, recipes } = store;
  const toast = useToast();
  const [input, setInput] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  useEscape(onClose, open && !confirmClear);
  useBodyLock(open);

  const items = useMemo(() => mergeShopping(recipes, shopping), [recipes, shopping]);
  const food = items.filter((i) => !i.isSeasoning);
  const seasoning = items.filter((i) => i.isSeasoning);
  const totalCount = items.length + shopping.custom.length;
  const doneCount = items.filter((i) => shopping.checked.includes(i.key)).length + shopping.custom.filter((c) => c.checked).length;
  const selected = shopping.recipes.map((r) => ({ ref: r, recipe: recipes.find((x) => x.id === r.id) })).filter((x) => x.recipe);

  if (!open) return null;

  const renderItem = (i: MergedItem) => {
    const on = shopping.checked.includes(i.key);
    return (
      <li key={i.key}>
        <button onClick={() => store.toggleShoppingItem(i.key)} className={cn('flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors', on ? 'bg-sage-light/60' : 'hover:bg-cream')}>
          <Checkbox checked={on} large />
          <span className="min-w-0 flex-1">
            <span className={cn('block text-[15px] font-medium', on ? 'text-sage-dark line-through decoration-2' : 'text-charcoal')}>{i.name}
              {i.optional && <span className="ml-1.5 text-xs font-normal text-charcoal-muted no-underline">（可选）</span>}
            </span>
            {i.sources.length > 1 && <span className="block truncate text-[11px] text-charcoal-muted">{i.sources.join(' · ')}</span>}
          </span>
          <span className={cn('shrink-0 text-sm tabular-nums', on ? 'text-sage-dark/70 line-through' : 'font-semibold text-terracotta-dark')}>{i.display}</span>
        </button>
      </li>
    );
  };

  const addCustom = () => {
    if (!input.trim()) return;
    store.addCustomItem(input);
    setInput('');
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="买菜清单">
      <div className="absolute inset-0 animate-fade-in bg-charcoal/40" onClick={onClose} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md animate-slide-left flex-col bg-cream shadow-lift">
        <header className="flex items-center gap-3 border-b border-line bg-white px-5 py-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-terracotta text-white">
            <ShoppingBasket className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <h2 className="font-serif text-lg font-bold">合并买菜清单</h2>
            <p className="text-xs text-charcoal-muted">{totalCount ? `已买 ${doneCount}/${totalCount} 项 · 同名同单位自动合并` : '勾选的菜谱食材会自动汇总在这里'}</p>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="关闭">
            <X className="h-5 w-5" />
          </button>
        </header>

        {totalCount > 0 && (
          <div className="h-1 bg-line">
            <div className="h-full bg-sage transition-all" style={{ width: `${(doneCount / totalCount) * 100}%` }} />
          </div>
        )}

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {/* 已选菜谱 */}
          <section>
            <h3 className="mb-2 text-xs font-bold tracking-wide text-charcoal-soft">已选菜谱（{selected.length}）</h3>
            {selected.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line bg-white p-4 text-center text-sm text-charcoal-muted">在菜谱卡片或详情页点击「买菜」即可加入</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selected.map(({ ref, recipe }) => (
                  <span key={ref.id} className="inline-flex items-center gap-1 rounded-full border border-line bg-white py-0.5 pl-3 pr-0.5 text-base">
                    <button className="inline-flex min-h-10 items-center gap-1 hover:text-terracotta" onClick={() => onOpenRecipe(ref.id)}>
                      <span>{recipe!.emoji}</span>
                      <span className="font-medium">{recipe!.title}</span>
                      <span className="text-xs text-charcoal-muted">{ref.servings}人份</span>
                    </button>
                    <button
                      className="flex h-10 w-10 items-center justify-center rounded-full text-charcoal-muted hover:bg-terracotta-light hover:text-terracotta"
                      onClick={() => store.removeFromShopping(ref.id)}
                      aria-label={`移除 ${recipe!.title}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* 添加自定义 */}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addCustom();
            }}
          >
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="手动添加：比如 牛奶 1 盒、厨房纸" className="field flex-1" maxLength={60} />
            <button type="submit" className="btn-primary px-3" disabled={!input.trim()} aria-label="添加">
              <Plus className="h-4 w-4" />
            </button>
          </form>

          {totalCount === 0 ? (
            <EmptyState emoji="🧺" title="清单空空如也">
              挑几道想做的菜加进来，食材会按份数自动换算并合并。
            </EmptyState>
          ) : (
            <>
              {food.length > 0 && (
                <section>
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-charcoal-soft">🥬 食材 · {food.length}</h3>
                  <ul className="divide-y divide-dashed divide-line overflow-hidden rounded-2xl border border-line bg-white">{food.map(renderItem)}</ul>
                </section>
              )}
              {seasoning.length > 0 && (
                <section>
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-charcoal-soft">🧂 调料（家里有的可直接勾掉） · {seasoning.length}</h3>
                  <ul className="divide-y divide-dashed divide-line overflow-hidden rounded-2xl border border-line bg-white">{seasoning.map(renderItem)}</ul>
                </section>
              )}
              {shopping.custom.length > 0 && (
                <section>
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-charcoal-soft">
                    <Sparkles className="h-3.5 w-3.5" /> 自定义 · {shopping.custom.length}
                  </h3>
                  <ul className="divide-y divide-dashed divide-line overflow-hidden rounded-2xl border border-line bg-white">
                    {shopping.custom.map((c) => (
                      <li key={c.id} className={cn('flex min-h-14 items-center gap-3 py-1 pl-4 pr-1', c.checked && 'bg-sage-light/60')}>
                        <button onClick={() => store.toggleCustomItem(c.id)} className="flex min-h-12 flex-1 items-center gap-3 text-left">
                          <Checkbox checked={c.checked} large />
                          <span className={cn('text-[15px] font-medium', c.checked ? 'text-sage-dark line-through decoration-2' : 'text-charcoal')}>{c.text}</span>
                        </button>
                        <button className="btn-icon hover:text-terracotta" onClick={() => store.removeCustomItem(c.id)} aria-label="删除">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>

        <footer className="pb-safe space-y-2 border-t border-line bg-white p-4">
          <button
            className="btn-primary w-full py-2.5"
            disabled={totalCount === 0}
            onClick={async () => {
              const ok = await copyText(shoppingToText(items, shopping, recipes));
              toast(ok ? '清单已复制，可直接粘贴到微信' : '复制失败，请手动复制', ok ? 'success' : 'info');
            }}
          >
            <Copy className="h-4 w-4" />
            一键复制纯文本清单
          </button>
          <div className="flex gap-2">
            <button
              className="btn-secondary flex-1"
              disabled={doneCount === 0}
              onClick={() => {
                store.clearCompleted();
                toast(`已清除 ${doneCount} 项已完成`);
              }}
            >
              清除已完成
            </button>
            <button className="btn-ghost flex-1" disabled={totalCount === 0 && selected.length === 0} onClick={() => setConfirmClear(true)}>
              清空清单
            </button>
          </div>
        </footer>
      </aside>

      <ConfirmDialog
        open={confirmClear}
        title="清空买菜清单？"
        message="会移除所有已选菜谱和自定义项。"
        confirmText="清空"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          store.clearShopping();
          setConfirmClear(false);
          toast('买菜清单已清空', 'info');
        }}
      />
    </div>
  );
}
