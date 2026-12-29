import { ArrowDown, ArrowUp, ClipboardPaste, FileText, LayoutGrid, Link2, Plus, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, DIFFICULTIES, HEATS, INGREDIENT_GROUPS, STAGE_KINDS, STAGE_KIND_LABEL, type Heat, type Ingredient, type Recipe, type Stage, type StageKind, type Step } from '../types';
import { deriveStages, makeStage, normalizeStages } from '../lib/stages';
import { parseRecipeText, SAMPLE_TEXT, type ParseReport, type RecipeDraft } from '../lib/parser';
import { useStore } from '../store';
import { cn, detectPlatform, EMOJI_CHOICES, uid } from '../lib/utils';
import { useToast } from './Toast';
import { Cover, Modal } from './ui';

const emptyDraft = (): RecipeDraft => ({
  title: '',
  emoji: '🍳',
  category: '快手菜',
  time: 20,
  difficulty: '简单',
  servings: 2,
  videoUrl: '',
  ingredients: [
    { id: uid('i'), name: '', amount: '', unit: '', group: '主料' },
  ],
  stages: [],
  steps: [{ id: uid('s'), text: '' }],
  tips: [],
});

const toDraft = (r: Recipe): RecipeDraft => ({
  title: r.title,
  emoji: r.emoji,
  category: r.category,
  time: r.time,
  difficulty: r.difficulty,
  servings: r.servings,
  videoUrl: r.videoUrl ?? '',
  ingredients: r.ingredients.map((i) => ({ ...i })),
  stages: r.stages.map((st) => ({ ...st })),
  steps: r.steps.map((s) => ({ ...s, uses: s.uses?.map((u) => ({ ...u })) })),
  tips: [...r.tips],
});

type Tab = 'parse' | 'form';

export function RecipeEditor({
  open,
  editing,
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: Recipe | null;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const store = useStore();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('parse');
  const [draft, setDraft] = useState<RecipeDraft>(emptyDraft);
  const [tipsText, setTipsText] = useState('');
  const [pasteUrl, setPasteUrl] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [report, setReport] = useState<ParseReport['found'] | null>(null);
  const [error, setError] = useState('');
  /** 板块自动划分（新建/解析时默认开启；编辑已有菜谱时用已保存的板块） */
  const [autoStages, setAutoStages] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      const d = toDraft(editing);
      setDraft(d);
      setTipsText(d.tips.join('\n'));
      setTab('form');
      setAutoStages(false);
    } else {
      setDraft(emptyDraft());
      setTipsText('');
      setTab('parse');
      setAutoStages(true);
    }
    setPasteUrl('');
    setPasteText('');
    setReport(null);
    setError('');
  }, [open, editing]);

  const patch = (p: Partial<RecipeDraft>) => setDraft((d) => ({ ...d, ...p }));
  const patchIng = (id: string, p: Partial<Ingredient>) => patch({ ingredients: draft.ingredients.map((i) => (i.id === id ? { ...i, ...p } : i)) });
  const patchStep = (id: string, p: Partial<Step>) => patch({ steps: draft.steps.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  const moveStep = (idx: number, dir: -1 | 1) => {
    const arr = [...draft.steps];
    const j = idx + dir;
    if (j < 0 || j >= arr.length) return;
    [arr[idx], arr[j]] = [arr[j], arr[idx]];
    patch({ steps: arr });
  };

  // 自动模式下实时预览划分结果
  const preview = useMemo(() => deriveStages(draft.steps.filter((st) => st.text.trim())), [draft.steps]);
  const patchStage = (id: string, p: Partial<Stage>) => patch({ stages: draft.stages.map((st) => (st.id === id ? { ...st, ...p } : st)) });
  const switchToManual = () => {
    // 把自动划分结果复制成可编辑的板块
    const derived = deriveStages(draft.steps);
    setDraft((d) => ({ ...d, stages: derived.stages.length ? derived.stages : [makeStage('prep'), makeStage('cook'), makeStage('finish')], steps: derived.steps }));
    setAutoStages(false);
  };
  const toggleUse = (stepId: string, ingredientId: string) =>
    patch({
      steps: draft.steps.map((st) => {
        if (st.id !== stepId) return st;
        const cur = st.uses ?? [];
        const has = cur.some((u) => u.ingredientId === ingredientId);
        const next = has ? cur.filter((u) => u.ingredientId !== ingredientId) : [...cur, { ingredientId }];
        return { ...st, uses: next.length ? next : undefined };
      }),
    });

  const runParse = () => {
    if (!pasteText.trim() && !pasteUrl.trim()) {
      setError('请先粘贴视频简介或菜谱文本');
      return;
    }
    const r = parseRecipeText(pasteText, pasteUrl);
    const d = r.draft;
    if (!d.ingredients.length) d.ingredients = emptyDraft().ingredients;
    if (!d.steps.length) d.steps = emptyDraft().steps;
    setDraft(d);
    setTipsText(d.tips.join('\n'));
    setReport(r.found);
    setError('');
    setAutoStages(true);
    setTab('form');
    toast(`解析完成：${r.found.ingredients} 样食材、${r.found.steps} 个步骤`);
  };

  const save = () => {
    const title = draft.title.trim();
    if (!title) {
      setError('请填写菜名');
      setTab('form');
      return;
    }
    const usableIds = new Set(draft.ingredients.filter((i) => i.name.trim()).map((i) => i.id));
    const clean: RecipeDraft = {
      ...draft,
      title,
      videoUrl: draft.videoUrl?.trim() || undefined,
      time: Math.max(1, Math.round(Number(draft.time) || 1)),
      servings: Math.max(1, Math.min(20, Math.round(Number(draft.servings) || 1))),
      ingredients: draft.ingredients
        .filter((i) => i.name.trim())
        .map((i) => ({ ...i, name: i.name.trim(), amount: i.amount.trim() || '适量', unit: i.unit.trim() })),
      steps: draft.steps
        .filter((s) => s.text.trim())
        .map((s) => {
          const out: Step = { id: s.id, text: s.text.trim() };
          if (s.stageId) out.stageId = s.stageId;
          if (s.uses) out.uses = s.uses.filter((u) => usableIds.has(u.ingredientId));
          if (s.heat) out.heat = s.heat;
          if (s.duration && s.duration > 0) out.duration = Math.round(s.duration);
          const ts = s.timestamp?.trim();
          if (ts && /^\d{1,2}:\d{2}(:\d{2})?$/.test(ts)) out.timestamp = ts;
          return out;
        }),
      tips: tipsText
        .split('\n')
        .map((t) => t.replace(/^[\s\-•·*\d.、]+/, '').trim())
        .filter(Boolean),
    };
    const staged = autoStages
      ? deriveStages(clean.steps)
      : normalizeStages({ stages: draft.stages.filter((st) => st.title.trim()).map((st) => ({ ...st, title: st.title.trim(), goal: st.goal.trim() })), steps: clean.steps });
    clean.stages = staged.stages;
    clean.steps = staged.steps;
    if (clean.videoUrl && !/^https?:\/\//i.test(clean.videoUrl)) {
      setError('视频链接需以 http:// 或 https:// 开头');
      return;
    }
    if (editing) {
      store.updateRecipe(editing.id, clean);
      toast('菜谱已更新');
      onSaved(editing.id);
    } else {
      const id = store.addRecipe(clean);
      toast(`已保存「${clean.title}」`);
      onSaved(id);
    }
  };

  const platform = detectPlatform(pasteUrl || pasteText.match(/https?:\/\/\S+/)?.[0]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={editing ? `编辑菜谱 · ${editing.title}` : '快速录入 · 视频转菜谱'}
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-xs text-terracotta">{error}</p>
          <div className="flex shrink-0 gap-2">
            <button className="btn-secondary" onClick={onClose}>
              取消
            </button>
            {tab === 'parse' ? (
              <button className="btn-primary" onClick={runParse}>
                <Wand2 className="h-4 w-4" />
                智能解析
              </button>
            ) : (
              <button className="btn-primary" onClick={save}>
                {editing ? '保存修改' : '保存菜谱'}
              </button>
            )}
          </div>
        </div>
      }
    >
      {/* Tabs */}
      <div className="sticky top-0 z-10 flex gap-1 border-b border-line bg-white px-5 pt-3 sm:px-6">
        {([
          ['parse', '智能解析粘贴', Sparkles],
          ['form', editing ? '编辑菜谱' : '手动结构化录入', FileText],
        ] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              '-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 pb-2.5 pt-1 text-sm font-semibold transition-colors',
              tab === key ? 'border-terracotta text-terracotta' : 'border-transparent text-charcoal-muted hover:text-charcoal',
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'parse' ? (
        <div className="space-y-4 p-5 sm:p-6">
          <div className="rounded-2xl bg-cream p-4 text-sm leading-relaxed text-charcoal-soft">
            <p className="font-semibold text-charcoal">📋 把视频「简介 / 置顶评论 / 笔记正文」整段粘进来</p>
            <p className="mt-1">
              支持 B站、抖音、小红书、YouTube。纯本地解析，自动识别<b>菜名、视频链接、主料/辅料/调料、编号步骤、火候、时长、时间戳</b>和<b>小贴士</b>，解析后可在表单里逐项核对。
            </p>
          </div>

          <div>
            <label className="label" htmlFor="paste-url">视频链接（可选，也可以直接包含在下方文本里）</label>
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-muted" />
              <input
                id="paste-url"
                value={pasteUrl}
                onChange={(e) => setPasteUrl(e.target.value)}
                placeholder="https://www.bilibili.com/video/BV…  /  https://v.douyin.com/…"
                className="field pl-9 pr-20"
              />
              {platform && <span className={cn('absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-1.5 py-0.5 text-[11px] font-bold', platform.className)}>{platform.name}</span>}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="label mb-0" htmlFor="paste-text">视频简介 / 菜谱文本</label>
              <div className="flex gap-1">
                <button
                  className="btn-ghost px-2 py-1 text-xs"
                  onClick={async () => {
                    try {
                      const t = await navigator.clipboard.readText();
                      if (t) setPasteText(t);
                    } catch {
                      toast('浏览器不允许读取剪贴板，请手动粘贴', 'info');
                    }
                  }}
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  从剪贴板粘贴
                </button>
                <button
                  className="btn px-2.5 py-1 text-xs bg-terracotta-light text-terracotta-dark hover:bg-terracotta hover:text-white"
                  onClick={() => {
                    setPasteText(SAMPLE_TEXT);
                    setPasteUrl('');
                    setError('');
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  填入示例文本
                </button>
              </div>
            </div>
            <textarea
              id="paste-text"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={14}
              placeholder={'例如：\n【家常版】可乐鸡翅\n食材：鸡翅 10个、可乐 1罐、姜 3片\n调料：生抽 2勺、老抽 1勺\n做法：\n1. 鸡翅冷水下锅焯水 2 分钟 ▶ 00:30\n2. 小火煎至两面金黄 ▶ 01:40\n小贴士：用普通可乐，无糖的会发苦'}
              className="field font-mono text-[13px] leading-relaxed"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-6 p-5 sm:p-6">
          {report && (
            <div className="rounded-2xl border border-sage/40 bg-sage-light/60 p-4 text-sm">
              <p className="font-semibold text-sage-dark">✨ 已从文本中智能解析，请核对后保存</p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                {[
                  ['菜名', report.title ? '✓' : '未识别'],
                  ['视频链接', report.url ? '✓' : '无'],
                  ['食材', `${report.ingredients} 样`],
                  ['步骤', `${report.steps} 步`],
                  ['板块', `${report.stages} 个`],
                  ['计时', `${report.timers} 个`],
                  ['时间戳', `${report.timestamps} 个`],
                  ['贴士', `${report.tips} 条`],
                ].map(([k, v]) => (
                  <span key={k} className="rounded-full bg-white px-2 py-0.5 text-charcoal-soft">
                    {k}：<b className="text-charcoal">{v}</b>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 基本信息 */}
          <section className="grid gap-4 md:grid-cols-[180px_1fr]">
            <div>
              <Cover recipe={draft} className="aspect-square rounded-2xl" emojiClass="text-6xl" />
              <div className="mt-2 grid max-h-28 grid-cols-6 gap-1 overflow-y-auto rounded-xl border border-line p-1.5">
                {EMOJI_CHOICES.map((e) => (
                  <button
                    key={e}
                    onClick={() => patch({ emoji: e })}
                    className={cn('rounded-lg py-0.5 text-lg transition hover:bg-cream', draft.emoji === e && 'bg-terracotta-light ring-1 ring-terracotta/40')}
                    aria-label={`选择 ${e}`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="col-span-2 sm:col-span-4">
                <label className="label">菜名 *</label>
                <input value={draft.title} onChange={(e) => patch({ title: e.target.value })} placeholder="例如：葱油拌面" className="field text-base font-semibold" maxLength={40} />
              </div>
              <div className="col-span-2">
                <label className="label">分类</label>
                <select value={draft.category} onChange={(e) => patch({ category: e.target.value as RecipeDraft['category'] })} className="field">
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="label">难度</label>
                <div className="flex gap-1.5">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d}
                      onClick={() => patch({ difficulty: d })}
                      className={cn('flex-1 rounded-xl border py-2 text-sm font-medium transition', draft.difficulty === d ? 'border-charcoal bg-charcoal text-white' : 'border-line bg-white text-charcoal-soft hover:border-charcoal/30')}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">耗时（分钟）</label>
                <input type="number" min={1} value={draft.time} onChange={(e) => patch({ time: Number(e.target.value) })} className="field" />
              </div>
              <div>
                <label className="label">原份量（人份）</label>
                <input type="number" min={1} max={20} value={draft.servings} onChange={(e) => patch({ servings: Number(e.target.value) })} className="field" />
              </div>
              <div className="col-span-2">
                <label className="label">原视频链接</label>
                <input value={draft.videoUrl ?? ''} onChange={(e) => patch({ videoUrl: e.target.value })} placeholder="https://…" className="field" />
              </div>
            </div>
          </section>

          {/* 食材 */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-serif text-base font-bold">食材清单</h3>
              <span className="text-xs text-charcoal-muted">用量写数字才能按份数换算，如 300 / 0.5 / 2-3；「适量」保持原样</span>
            </div>
            <div className="space-y-2">
              {draft.ingredients.map((i) => (
                <div key={i.id} className="grid grid-cols-[1fr_72px_64px_36px] gap-2 sm:grid-cols-[1fr_90px_80px_96px_36px]">
                  <input value={i.name} onChange={(e) => patchIng(i.id, { name: e.target.value })} placeholder="食材名" className="field" aria-label="食材名" />
                  <input value={i.amount} onChange={(e) => patchIng(i.id, { amount: e.target.value })} placeholder="用量" className="field" aria-label="用量" />
                  <input value={i.unit} onChange={(e) => patchIng(i.id, { unit: e.target.value })} placeholder="单位" className="field" aria-label="单位" />
                  <select
                    value={i.group}
                    onChange={(e) => patchIng(i.id, { group: e.target.value as Ingredient['group'] })}
                    className="field col-span-3 row-start-2 sm:col-span-1 sm:row-start-auto"
                    aria-label="分组"
                  >
                    {INGREDIENT_GROUPS.map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => patch({ ingredients: draft.ingredients.filter((x) => x.id !== i.id) })}
                    className="btn-icon self-center hover:bg-terracotta-light hover:text-terracotta"
                    aria-label="删除食材"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {INGREDIENT_GROUPS.map((g) => (
                <button
                  key={g}
                  className="btn-ghost border border-dashed border-line px-3 py-1.5 text-xs"
                  onClick={() => patch({ ingredients: [...draft.ingredients, { id: uid('i'), name: '', amount: '', unit: '', group: g }] })}
                >
                  <Plus className="h-3.5 w-3.5" />
                  添加{g}
                </button>
              ))}
            </div>
          </section>

          {/* 做菜板块 */}
          <section>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 font-serif text-base font-bold">
                <LayoutGrid className="h-4 w-4 text-terracotta" />
                做菜板块（开火前速览）
              </h3>
              {autoStages ? (
                <button className="btn-secondary px-3 text-xs" onClick={switchToManual}>
                  手动调整板块
                </button>
              ) : (
                <button className="btn-ghost px-3 text-xs" onClick={() => setAutoStages(true)}>
                  <Wand2 className="h-3.5 w-3.5" />
                  改回自动划分
                </button>
              )}
            </div>
            {autoStages ? (
              <div className="rounded-2xl border border-dashed border-line bg-cream/50 p-3 text-sm">
                <p className="text-xs text-charcoal-muted">按步骤的火候和文字自动划分为 3–4 个板块，保存时生效：</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {preview.stages.length ? (
                    preview.stages.map((st, i) => (
                      <span key={st.id} className="rounded-full bg-white px-3 py-1 font-semibold text-charcoal">
                        {i + 1}. {st.title}
                        <span className="ml-1 font-normal text-charcoal-muted">{preview.steps.filter((x) => x.stageId === st.id).length} 步</span>
                      </span>
                    ))
                  ) : (
                    <span className="text-charcoal-muted">先填写步骤</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {draft.stages.map((st, i) => (
                  <div key={st.id} className="grid grid-cols-[28px_110px_1fr_44px] items-center gap-2 sm:grid-cols-[28px_120px_160px_1fr_44px]">
                    <span className="font-serif text-lg font-black text-terracotta">{i + 1}</span>
                    <select value={st.kind} onChange={(e) => patchStage(st.id, { kind: e.target.value as StageKind })} className="field" aria-label={`板块 ${i + 1} 类型`}>
                      {STAGE_KINDS.map((k) => (
                        <option key={k} value={k}>
                          {STAGE_KIND_LABEL[k]}
                        </option>
                      ))}
                    </select>
                    <input value={st.title} onChange={(e) => patchStage(st.id, { title: e.target.value })} placeholder="板块名，如：备料切配" className="field" maxLength={20} aria-label={`板块 ${i + 1} 名称`} />
                    <input
                      value={st.goal}
                      onChange={(e) => patchStage(st.id, { goal: e.target.value })}
                      placeholder="核心目标，如：料汁提前调好"
                      className="field col-span-2 col-start-2 row-start-2 sm:col-span-1 sm:col-start-auto sm:row-start-auto"
                      maxLength={60}
                      aria-label={`板块 ${i + 1} 核心目标`}
                    />
                    <button
                      className="btn-icon hover:bg-terracotta-light hover:text-terracotta"
                      disabled={draft.stages.length <= 1}
                      onClick={() =>
                        patch({
                          stages: draft.stages.filter((x) => x.id !== st.id),
                          steps: draft.steps.map((x) => (x.stageId === st.id ? { ...x, stageId: undefined } : x)),
                        })
                      }
                      aria-label={`删除板块 ${i + 1}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <button
                  className="btn-ghost border border-dashed border-line px-3 text-xs"
                  disabled={draft.stages.length >= 4}
                  onClick={() => patch({ stages: [...draft.stages, makeStage('cook', '')] })}
                >
                  <Plus className="h-3.5 w-3.5" />
                  添加板块（最多 4 个）
                </button>
              </div>
            )}
          </section>

          {/* 步骤 */}
          <section>
            <h3 className="mb-2 font-serif text-base font-bold">步骤</h3>
            <div className="space-y-3">
              {draft.steps.map((s, idx) => {
                const min = s.duration ? Math.floor(s.duration / 60) : '';
                const sec = s.duration ? s.duration % 60 : '';
                const setDur = (m: number, sc: number) => {
                  const total = Math.max(0, (m || 0) * 60 + (sc || 0));
                  patchStep(s.id, { duration: total > 0 ? total : undefined });
                };
                return (
                  <div key={s.id} className="rounded-2xl border border-line bg-cream/50 p-3">
                    <div className="flex gap-2">
                      <span className="mt-1 font-serif text-xl font-black text-terracotta">{String(idx + 1).padStart(2, '0')}</span>
                      <textarea
                        value={s.text}
                        onChange={(e) => patchStep(s.id, { text: e.target.value })}
                        rows={2}
                        placeholder="描述这一步要做什么"
                        className="field flex-1"
                        aria-label={`第 ${idx + 1} 步内容`}
                      />
                      <div className="flex flex-col">
                        <button className="btn-icon h-10 w-10" onClick={() => moveStep(idx, -1)} disabled={idx === 0} aria-label="上移">
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button className="btn-icon h-10 w-10" onClick={() => moveStep(idx, 1)} disabled={idx === draft.steps.length - 1} aria-label="下移">
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          className="btn-icon h-10 w-10 hover:bg-terracotta-light hover:text-terracotta"
                          onClick={() => patch({ steps: draft.steps.filter((x) => x.id !== s.id) })}
                          aria-label="删除步骤"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 pl-8 text-xs">
                      <select
                        value={s.heat ?? ''}
                        onChange={(e) => patchStep(s.id, { heat: (e.target.value || undefined) as Heat | undefined })}
                        className="field w-auto py-1.5 text-xs"
                        aria-label="火候"
                      >
                        <option value="">火候：无</option>
                        {HEATS.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                      <span className="text-charcoal-muted">计时</span>
                      <input type="number" min={0} value={min} onChange={(e) => setDur(Number(e.target.value), Number(sec))} className="field w-16 py-1.5 text-xs" placeholder="0" aria-label="分钟" />
                      <span className="text-charcoal-muted">分</span>
                      <input type="number" min={0} max={59} value={sec} onChange={(e) => setDur(Number(min), Number(e.target.value))} className="field w-16 py-1.5 text-xs" placeholder="0" aria-label="秒" />
                      <span className="text-charcoal-muted">秒</span>
                      <span className="ml-2 text-charcoal-muted">视频时间戳</span>
                      <input value={s.timestamp ?? ''} onChange={(e) => patchStep(s.id, { timestamp: e.target.value })} placeholder="01:25" className="field w-20 py-1.5 font-mono text-xs" aria-label="视频时间戳" />
                      {!autoStages && draft.stages.length > 0 && (
                        <select
                          value={s.stageId && draft.stages.some((st) => st.id === s.stageId) ? s.stageId : ''}
                          onChange={(e) => patchStep(s.id, { stageId: e.target.value || undefined })}
                          className="field w-auto py-1.5 text-xs"
                          aria-label={`第 ${idx + 1} 步所属板块`}
                        >
                          <option value="">板块：跟随上一步</option>
                          {draft.stages.map((st, i) => (
                            <option key={st.id} value={st.id}>
                              板块 {i + 1} · {st.title || '未命名'}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    {draft.ingredients.some((i) => i.name.trim()) && (
                      <div className="mt-2 pl-8">
                        <p className="mb-1 text-xs text-charcoal-muted">本步用料{s.uses?.length ? '' : '（不选则按步骤文字自动匹配）'}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {draft.ingredients
                            .filter((i) => i.name.trim())
                            .map((i) => {
                              const on = !!s.uses?.some((u) => u.ingredientId === i.id);
                              return (
                                <button
                                  key={i.id}
                                  onClick={() => toggleUse(s.id, i.id)}
                                  aria-pressed={on}
                                  className={cn(
                                    'min-h-9 rounded-full border px-3 text-xs transition',
                                    on ? 'border-terracotta bg-terracotta text-white' : 'border-line bg-white text-charcoal-soft hover:border-terracotta/40',
                                  )}
                                >
                                  {i.name}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <button className="btn-ghost mt-2 border border-dashed border-line px-3 py-1.5 text-xs" onClick={() => patch({ steps: [...draft.steps, { id: uid('s'), text: '' }] })}>
              <Plus className="h-3.5 w-3.5" />
              添加步骤
            </button>
          </section>

          {/* 贴士 */}
          <section>
            <h3 className="mb-2 font-serif text-base font-bold">大厨避坑贴士</h3>
            <textarea value={tipsText} onChange={(e) => setTipsText(e.target.value)} rows={3} placeholder="每行一条，例如：炒糖色全程小火" className="field" />
          </section>
        </div>
      )}
    </Modal>
  );
}
