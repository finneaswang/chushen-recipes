import { ArrowRight, Clock, Dices, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Recipe } from '../types';
import { CategoryBadge, Cover, Modal } from './ui';

export function RandomPicker({
  open,
  pool,
  scopeLabel,
  onClose,
  onOpenRecipe,
}: {
  open: boolean;
  pool: Recipe[];
  scopeLabel: string;
  onClose: () => void;
  onOpenRecipe: (id: string) => void;
}) {
  const [current, setCurrent] = useState<Recipe | null>(null);
  const [rolling, setRolling] = useState(false);
  const timer = useRef<number | null>(null);

  const roll = useCallback(() => {
    if (pool.length === 0) return;
    if (timer.current) window.clearInterval(timer.current);
    setRolling(true);
    let n = 0;
    let last = current?.id;
    timer.current = window.setInterval(() => {
      n++;
      const candidates = pool.length > 1 ? pool.filter((r) => r.id !== last) : pool;
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      last = pick.id;
      setCurrent(pick);
      if (n >= 9) {
        if (timer.current) window.clearInterval(timer.current);
        timer.current = null;
        setRolling(false);
      }
    }, 70);
  }, [pool, current]);

  useEffect(() => {
    if (open) roll();
    else setCurrent(null);
    // 仅在打开时抽一次
  }, [open]);

  useEffect(() => () => {
    if (timer.current) window.clearInterval(timer.current);
  }, []);

  return (
    <Modal open={open} onClose={onClose} title={<span className="flex items-center gap-2"><Dices className="h-5 w-5 text-terracotta" />今天吃什么？</span>} size="sm">
      {pool.length === 0 || !current ? (
        <div className="p-8 text-center text-sm text-charcoal-muted">当前没有可抽取的菜谱，先去添加几道吧～</div>
      ) : (
        <div className="p-5">
          <p className="mb-3 text-center text-xs text-charcoal-muted">从「{scopeLabel}」的 {pool.length} 道菜里为你抽签</p>
          <div className="overflow-hidden rounded-2xl border border-line">
            <Cover recipe={current} className="aspect-[4/3]" emojiClass={rolling ? 'text-7xl blur-[1px]' : 'text-8xl'} />
            <div className="p-4 text-center">
              <h3 className={`font-serif text-2xl font-bold ${rolling ? 'text-charcoal-muted' : 'text-charcoal'}`}>{current.title}</h3>
              <div className="mt-2 flex items-center justify-center gap-2 text-xs text-charcoal-muted">
                <CategoryBadge category={current.category} />
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {current.time} 分钟
                </span>
                <span>· {current.difficulty}</span>
              </div>
              {!rolling && <p className="mt-3 text-sm text-terracotta">就决定是你了！🎉</p>}
            </div>
          </div>
          <div className="mt-4 flex gap-3">
            <button className="btn-secondary flex-1" onClick={roll} disabled={rolling || pool.length < 2}>
              <RefreshCw className={`h-4 w-4 ${rolling ? 'animate-spin' : ''}`} />
              再换一道
            </button>
            <button className="btn-primary flex-1" disabled={rolling} onClick={() => onOpenRecipe(current.id)}>
              就吃这个
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
