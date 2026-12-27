import { Download, Share, SquarePlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { readStorage, writeStorage } from '../lib/storage';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'installHintDismissed';

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}

function isIosSafari(): boolean {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
  // iOS 上的 Chrome / Firefox / Edge 等也基于 WebKit，但只有 Safari 菜单里能稳定找到「添加到主屏幕」
  const otherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|MicroMessenger|QQ\//.test(ua);
  return ios && !otherBrowser;
}

/** 引导把网页安装成 App：iOS Safari 显示操作说明，Chrome/安卓显示安装按钮 */
export function InstallHint() {
  const [mode, setMode] = useState<'ios' | 'prompt' | null>(null);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (isStandalone() || readStorage<boolean>(DISMISS_KEY, false)) return;
    if (isIosSafari()) {
      const t = window.setTimeout(() => setMode('ios'), 1500);
      return () => window.clearTimeout(t);
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setMode('prompt');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!mode) return null;

  const dismiss = () => {
    writeStorage(DISMISS_KEY, true);
    setMode(null);
  };

  return (
    <div className="pb-safe fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:inset-x-auto sm:right-4 sm:max-w-sm">
      <div className="flex animate-slide-up items-start gap-3 rounded-2xl border border-line bg-white p-4 shadow-lift">
        <img src="./apple-touch-icon.png" alt="" className="h-11 w-11 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-bold text-charcoal">把「厨神」装到主屏幕</p>
          {mode === 'ios' ? (
            <p className="mt-1 leading-relaxed text-charcoal-soft">
              点 Safari 底部的
              <Share className="mx-1 inline h-4 w-4 -translate-y-0.5 text-[#007AFF]" />
              分享按钮，再选
              <span className="mx-1 inline-flex items-center gap-0.5 font-semibold text-charcoal">
                <SquarePlus className="h-4 w-4" />
                添加到主屏幕
              </span>
              ，以后像 App 一样全屏打开，离线也能看菜谱。
            </p>
          ) : (
            <>
              <p className="mt-1 leading-relaxed text-charcoal-soft">像 App 一样全屏打开，离线也能看菜谱。</p>
              <button
                className="btn-primary mt-2 py-1.5"
                onClick={async () => {
                  if (!deferred) return;
                  await deferred.prompt();
                  await deferred.userChoice;
                  setDeferred(null);
                  setMode(null);
                }}
              >
                <Download className="h-4 w-4" />
                安装 App
              </button>
            </>
          )}
        </div>
        <button className="btn-icon -mr-1 -mt-1 h-8 w-8" onClick={dismiss} aria-label="不再提示">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
