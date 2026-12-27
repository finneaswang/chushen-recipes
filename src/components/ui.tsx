import { AlertTriangle, Check, X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import type { Category, Heat, Recipe } from '../types';
import { CATEGORY_STYLE, HEAT_ICON, HEAT_STYLE, cn, detectPlatform } from '../lib/utils';

/* ---------- 弹窗 ---------- */

export function useEscape(handler: () => void, active = true) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') ref.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);
}

export function useBodyLock(active = true) {
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  useEscape(onClose, open);
  useBodyLock(open);
  if (!open) return null;
  const width = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' }[size];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade-in bg-charcoal/40 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={cn(
          'relative flex max-h-[92vh] w-full animate-slide-up flex-col overflow-hidden rounded-t-3xl bg-white shadow-lift sm:rounded-3xl',
          width,
        )}
      >
        {title !== undefined && (
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <h2 className="font-serif text-lg font-bold text-charcoal">{title}</h2>
            <button onClick={onClose} className="btn-icon" aria-label="关闭">
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="border-t border-line bg-cream/60 px-5 py-3 sm:px-6">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmText = '确认',
  danger = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} size="sm">
      <div className="p-6 text-center">
        <div className={cn('mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full', danger ? 'bg-terracotta-light text-terracotta' : 'bg-sage-light text-sage-dark')}>
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h3 className="font-serif text-lg font-bold">{title}</h3>
        <div className="mt-2 text-sm leading-relaxed text-charcoal-soft">{message}</div>
        <div className="mt-6 flex gap-3">
          <button className="btn-secondary flex-1" onClick={onCancel}>
            取消
          </button>
          <button className={cn('flex-1', danger ? 'btn-danger' : 'btn-primary')} onClick={onConfirm} autoFocus>
            {confirmText}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ---------- 封面 ---------- */

export function Cover({
  recipe,
  className,
  emojiClass = 'text-6xl',
  showBadge = true,
}: {
  recipe: Pick<Recipe, 'emoji' | 'category'>;
  className?: string;
  emojiClass?: string;
  showBadge?: boolean;
}) {
  const style = CATEGORY_STYLE[recipe.category];
  return (
    <div className={cn('relative overflow-hidden', className)} style={{ background: style.gradient }}>
      <div
        className="absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, #fff 0 2px, transparent 3px), radial-gradient(circle at 70% 60%, #fff 0 1.5px, transparent 2.5px)',
          backgroundSize: '38px 38px, 26px 26px',
        }}
      />
      <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/20" />
      <div className="absolute -bottom-10 -left-6 h-28 w-28 rounded-full bg-white/10" />
      <div className="relative flex h-full w-full items-center justify-center">
        <span className={cn('drop-shadow-[0_6px_10px_rgba(31,28,24,0.25)] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6', emojiClass)}>
          {recipe.emoji}
        </span>
      </div>
      {showBadge && (
        <span className="absolute bottom-2.5 left-2.5 rounded-full bg-white/85 px-2 py-0.5 text-[11px] font-semibold text-charcoal backdrop-blur">
          {style.icon} {recipe.category}
        </span>
      )}
    </div>
  );
}

export function CategoryBadge({ category, className }: { category: Category; className?: string }) {
  const s = CATEGORY_STYLE[category];
  return <span className={cn('chip', s.badge, className)}>{s.icon} {category}</span>;
}

export function HeatTag({ heat, large }: { heat: Heat; large?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border font-semibold', HEAT_STYLE[heat], large ? 'px-3 py-1 text-base' : 'px-2 py-0.5 text-xs')}>
      <span className={large ? 'text-sm' : 'text-[10px]'}>{HEAT_ICON[heat]}</span>
      {heat}
    </span>
  );
}

export function PlatformTag({ url, className }: { url?: string; className?: string }) {
  const p = detectPlatform(url);
  if (!p) return null;
  return <span className={cn('rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide', p.className, className)}>▶ {p.name}</span>;
}

export function Checkbox({ checked, large }: { checked: boolean; large?: boolean }) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-md border-2 transition-colors',
        large ? 'h-7 w-7' : 'h-5 w-5',
        checked ? 'border-sage bg-sage text-white' : 'border-[#D6CCBE] bg-white',
      )}
    >
      {checked && <Check className={large ? 'h-5 w-5' : 'h-3.5 w-3.5'} strokeWidth={3} />}
    </span>
  );
}

export function EmptyState({ emoji, title, children }: { emoji: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-3 text-5xl">{emoji}</div>
      <p className="font-serif text-lg font-bold text-charcoal">{title}</p>
      {children && <div className="mt-2 max-w-sm text-sm text-charcoal-muted">{children}</div>}
    </div>
  );
}
