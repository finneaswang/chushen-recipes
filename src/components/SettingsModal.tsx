import { Download, RotateCcw, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useStore } from '../store';
import { parseBackup } from '../lib/validate';
import type { BackupData } from '../types';
import { useToast } from './Toast';
import { ConfirmDialog, Modal } from './ui';

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const store = useStore();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<BackupData | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const custom = store.recipes.filter((r) => !r.builtIn).length;
  const noteCount = Object.values(store.notes).filter(Boolean).length;

  const doExport = () => {
    const data = store.exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    a.href = url;
    a.download = `厨神菜谱备份-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast(`已导出 ${data.recipes.length} 道菜谱`);
  };

  const onFile = async (file: File) => {
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('too large');
      const json: unknown = JSON.parse(await file.text());
      const data = parseBackup(json);
      if (!data) throw new Error('invalid');
      setPendingImport(data);
    } catch {
      toast('导入失败：不是有效的厨神备份文件', 'info');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <>
      <Modal open={open && !pendingImport && !confirmReset} onClose={onClose} title="设置 · 数据备份" size="md">
        <div className="space-y-4 p-5 sm:p-6">
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ['菜谱', store.recipes.length],
              ['我的录入', custom],
              ['收藏', store.favorites.length],
            ].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-cream py-3">
                <div className="font-serif text-2xl font-black">{v}</div>
                <div className="text-xs text-charcoal-muted">{k}</div>
              </div>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-charcoal-muted">
            所有数据（菜谱、收藏、{noteCount} 条笔记、买菜清单、备菜勾选）都只保存在这台设备的浏览器 localStorage 中。换设备或清理浏览器前，记得导出备份。
          </p>

          <button className="flex w-full items-center gap-4 rounded-2xl border border-line bg-white p-4 text-left transition hover:border-terracotta/40 hover:shadow-card" onClick={doExport}>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-terracotta-light text-terracotta">
              <Download className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-semibold">导出 JSON 备份</span>
              <span className="block text-xs text-charcoal-muted">下载包含全部数据的 .json 文件</span>
            </span>
          </button>

          <button className="flex w-full items-center gap-4 rounded-2xl border border-line bg-white p-4 text-left transition hover:border-sage/60 hover:shadow-card" onClick={() => fileRef.current?.click()}>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sage-light text-sage-dark">
              <Upload className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-semibold">从备份导入</span>
              <span className="block text-xs text-charcoal-muted">选择之前导出的 .json 文件，将覆盖当前数据</span>
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
            }}
          />

          <button className="flex w-full items-center gap-4 rounded-2xl border border-line bg-white p-4 text-left transition hover:border-[#B8341A]/40 hover:shadow-card" onClick={() => setConfirmReset(true)}>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FCE2DA] text-[#B8341A]">
              <RotateCcw className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-semibold">恢复默认菜谱</span>
              <span className="block text-xs text-charcoal-muted">重置为预置的 8 道家常菜，删除你录入的菜谱</span>
            </span>
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!pendingImport}
        danger={false}
        title="确认导入备份？"
        message={
          pendingImport && (
            <>
              备份中包含 <b>{pendingImport.recipes.length}</b> 道菜谱、<b>{pendingImport.favorites.length}</b> 个收藏、
              <b>{Object.keys(pendingImport.notes).length}</b> 条笔记。导入将<b>覆盖</b>当前所有数据。
            </>
          )
        }
        confirmText="覆盖导入"
        onCancel={() => setPendingImport(null)}
        onConfirm={() => {
          if (pendingImport) {
            store.importData(pendingImport);
            toast(`已导入 ${pendingImport.recipes.length} 道菜谱`);
          }
          setPendingImport(null);
          onClose();
        }}
      />

      <ConfirmDialog
        open={confirmReset}
        title="恢复默认菜谱？"
        message={
          <>
            菜谱库将重置为预置的 8 道家常菜，{custom > 0 ? <b>你录入的 {custom} 道菜谱会被删除</b> : '对预置菜谱的修改会被还原'}，备菜勾选也会清空。建议先导出备份。
          </>
        }
        confirmText="恢复默认"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          store.resetDefaults();
          setConfirmReset(false);
          toast('已恢复默认菜谱');
          onClose();
        }}
      />
    </>
  );
}
