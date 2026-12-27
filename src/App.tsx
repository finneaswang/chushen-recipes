import { Plus, Settings, ShoppingBasket } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_FILTERS, Home, type HomeFilters } from './components/Home';
import { RecipeDetail } from './components/RecipeDetail';
import { RecipeEditor } from './components/RecipeEditor';
import { SettingsModal } from './components/SettingsModal';
import { ShoppingDrawer } from './components/ShoppingDrawer';
import { TimerDock } from './components/StepTimer';
import { EmptyState } from './components/ui';
import { InstallHint } from './components/InstallHint';
import { useStore } from './store';

type Route = { name: 'home' } | { name: 'recipe'; id: string };

function parseHash(): Route {
  const m = window.location.hash.match(/^#\/recipe\/(.+)$/);
  return m ? { name: 'recipe', id: decodeURIComponent(m[1]) } : { name: 'home' };
}

function useHashRoute() {
  const [route, setRoute] = useState<Route>(parseHash);
  useEffect(() => {
    const on = () => setRoute(parseHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const navigate = useCallback((r: Route) => {
    window.location.hash = r.name === 'home' ? '#/' : `#/recipe/${encodeURIComponent(r.id)}`;
  }, []);
  return [route, navigate] as const;
}

export default function App() {
  const store = useStore();
  const [route, navigate] = useHashRoute();
  const [filters, setFilters] = useState<HomeFilters>(DEFAULT_FILTERS);
  const [editor, setEditor] = useState<{ open: boolean; editingId: string | null }>({ open: false, editingId: null });
  const [shoppingOpen, setShoppingOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const openRecipe = useCallback((id: string) => navigate({ name: 'recipe', id }), [navigate]);
  const goHome = useCallback(() => navigate({ name: 'home' }), [navigate]);
  const openCreate = () => setEditor({ open: true, editingId: null });

  const current = route.name === 'recipe' ? store.getRecipe(route.id) : undefined;
  const editing = editor.editingId ? store.getRecipe(editor.editingId) ?? null : null;
  const cartCount = store.shopping.recipes.length + store.shopping.custom.length;

  useEffect(() => {
    document.title = current ? `${current.title} · 厨神` : '厨神 · 私人菜谱库';
  }, [current]);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 h-14 border-b border-line/80 bg-cream/90 backdrop-blur sm:h-16">
        <div className="mx-auto flex h-full max-w-6xl items-center gap-3 px-4 sm:px-6">
          <button onClick={goHome} className="flex items-center gap-2.5" aria-label="返回首页">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-terracotta text-lg shadow-sm">🍳</span>
            <span className="text-left leading-tight">
              <span className="block font-serif text-lg font-black tracking-tight">
                厨神<span className="mx-1 text-terracotta">·</span>私人菜谱库
              </span>
              <span className="hidden text-[10px] tracking-[0.25em] text-charcoal-muted sm:block">MY KITCHEN NOTEBOOK</span>
            </span>
          </button>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <button className="btn-primary px-3 sm:px-4" onClick={openCreate} aria-label="快速录入">
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">快速录入</span>
            </button>
            <button className="btn-secondary relative px-3" onClick={() => setShoppingOpen(true)} aria-label="买菜清单">
              <ShoppingBasket className="h-4 w-4" />
              <span className="hidden md:inline">买菜清单</span>
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-terracotta px-1 text-[11px] font-bold text-white ring-2 ring-cream">
                  {cartCount}
                </span>
              )}
            </button>
            <button className="btn-icon" onClick={() => setSettingsOpen(true)} aria-label="设置" title="设置 · 备份">
              <Settings className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <main>
        {route.name === 'home' && <Home filters={filters} setFilters={setFilters} onOpenRecipe={openRecipe} onCreate={openCreate} />}
        {route.name === 'recipe' &&
          (current ? (
            <RecipeDetail key={current.id} recipe={current} onBack={goHome} onEdit={() => setEditor({ open: true, editingId: current.id })} />
          ) : (
            <div className="mx-auto max-w-lg px-4 py-16">
              <div className="card">
                <EmptyState emoji="🍽️" title="这道菜谱找不到了">
                  它可能已被删除。
                  <div className="mt-4">
                    <button className="btn-primary" onClick={goHome}>
                      返回菜谱库
                    </button>
                  </div>
                </EmptyState>
              </div>
            </div>
          ))}
      </main>

      <footer className="border-t border-line py-6 text-center text-xs text-charcoal-muted">
        厨神 · 私人菜谱库 —— 数据仅保存在本机浏览器
      </footer>

      <RecipeEditor
        open={editor.open}
        editing={editing}
        onClose={() => setEditor({ open: false, editingId: null })}
        onSaved={(id) => {
          setEditor({ open: false, editingId: null });
          openRecipe(id);
        }}
      />
      <ShoppingDrawer
        open={shoppingOpen}
        onClose={() => setShoppingOpen(false)}
        onOpenRecipe={(id) => {
          setShoppingOpen(false);
          openRecipe(id);
        }}
      />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <TimerDock onOpen={openRecipe} />
      <InstallHint />
    </div>
  );
}
