import { CheckCircle2, AlarmClock, Info, X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { cn } from '../lib/utils';

type ToastKind = 'success' | 'info' | 'alarm';
interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

const ToastContext = createContext<(message: string, kind?: ToastKind) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);

  const push = useCallback(
    (message: string, kind: ToastKind = 'success') => {
      const id = ++seq.current;
      setItems((xs) => [...xs.slice(-3), { id, message, kind }]);
      window.setTimeout(() => dismiss(id), kind === 'alarm' ? 8000 : 2600);
    },
    [dismiss],
  );

  const value = useMemo(() => push, [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex max-w-md animate-slide-up items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium shadow-lift',
              t.kind === 'alarm' ? 'bg-terracotta text-white' : 'bg-charcoal text-white',
            )}
          >
            {t.kind === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0 text-sage-light" />}
            {t.kind === 'info' && <Info className="h-4 w-4 shrink-0 text-[#F6CF7D]" />}
            {t.kind === 'alarm' && <AlarmClock className="h-4 w-4 shrink-0 animate-wobble" />}
            <span>{t.message}</span>
            <button onClick={() => dismiss(t.id)} className="-my-1 -mr-2 ml-1 flex h-9 w-9 items-center justify-center rounded-full opacity-70 hover:opacity-100" aria-label="关闭提示">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
