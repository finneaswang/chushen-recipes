/**
 * DishProgressCanvas · 菜品慢慢成型区
 * ------------------------------------------------------------
 * 用纯本地 SVG + CSS 动画，按做菜进度展示「这道菜一步步成型」：
 *
 *   备料 prep    → 砧板：整颗食材慢慢变成切好的小丁，菜刀一下下切
 *   调汁 season  → 小碗：酱汁倒入、液面上升、搅拌旋涡
 *   下锅 cook    → 炒锅：火苗（随火候大小变化）、食材翻炒变色、冒泡、热气
 *   出锅 finish  → 盘子：菜堆逐渐装满，酱汁发亮
 *   完成 done    → 盘子装满 + 闪光 + 热气
 *
 * 想定制的话：
 *   - 颜色：改 PALETTES（按菜谱分类）
 *   - 每个场景：改下面的 PrepScene / SeasonScene / CookScene / PlateScene
 *   - 动效：改 CANVAS_CSS 里的 @keyframes（类名都以 dpc- 开头）
 *
 * 注意：带 CSS 动画的 SVG 元素不要再写 transform 属性（CSS 会覆盖它），
 * 需要定位时在外面包一层 <g transform="...">。
 */
import { useId, type ReactNode } from 'react';
import type { Category, Heat } from '../types';
import type { DishProgress } from '../lib/stages';
import { cn } from '../lib/utils';

/* ============================================================
 * 配色：每个分类一套「生 → 熟」的颜色
 * ============================================================ */

interface Palette {
  /** 生食材主色 */
  raw: string;
  /** 生食材副色（切丁时交替使用） */
  raw2: string;
  /** 熟透、上色后的颜色 */
  cooked: string;
  /** 酱汁颜色 */
  sauce: string;
  /** 葱花等点缀 */
  garnish: string;
  /** 背景顶部的暖色 */
  bg: string;
}

const PALETTES: Record<Category, Palette> = {
  快手菜: { raw: '#F4B9A0', raw2: '#FCE3A6', cooked: '#D9532F', sauce: '#E8763F', garnish: '#7C9A7E', bg: '#FFE9CF' },
  下饭硬菜: { raw: '#F2C6B4', raw2: '#F7DCCB', cooked: '#9E3B1E', sauce: '#B4532B', garnish: '#7C9A7E', bg: '#FBDCCB' },
  汤羹: { raw: '#FFF0C9', raw2: '#F7D9A8', cooked: '#D99A2E', sauce: '#F2C46B', garnish: '#7C9A7E', bg: '#FFF2D4' },
  主食面点: { raw: '#F6E7C8', raw2: '#EFD6A8', cooked: '#C98B4A', sauce: '#A9662F', garnish: '#7C9A7E', bg: '#F7E8D0' },
  素菜轻食: { raw: '#CFE3B0', raw2: '#F3EBC8', cooked: '#4F8A3C', sauce: '#9CB86A', garnish: '#E9C46A', bg: '#EAF1DC' },
};

/** 火候 → 火苗大小 */
const FLAME_SCALE: Partial<Record<Heat, number>> = { 大火: 1.25, 中火: 1, 中小火: 0.8, 小火: 0.6 };

/* ============================================================
 * 工具
 * ============================================================ */

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** 两个十六进制颜色之间插值，t=0 为 a，t=1 为 b */
function mix(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const k = clamp01(t);
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * k)).join(',')})`;
}

const delay = (s: number) => ({ animationDelay: `${s}s` });

/* ============================================================
 * 场景：备料切配（砧板）
 * ============================================================ */

/** 砧板上 12 个切好的小丁的位置 */
const DICE = Array.from({ length: 12 }, (_, i) => ({ x: 172 + (i % 4) * 17, y: 104 + Math.floor(i / 4) * 13 }));

function PrepScene({ t, pal }: { t: number; pal: Palette }) {
  const whole = 1 - t * 0.85;
  return (
    <g>
      <ellipse cx="160" cy="151" rx="120" ry="8" fill="rgba(31,28,24,0.12)" />
      {/* 砧板 */}
      <rect x="44" y="104" width="232" height="44" rx="12" fill="#D4A06C" />
      <rect x="44" y="98" width="232" height="44" rx="12" fill="#E8BD8C" />
      <path d="M64 112c30 4 60-4 92 0s60 4 92 0" stroke="#D4A06C" strokeWidth="2" fill="none" opacity="0.6" />
      <path d="M70 128c28 3 56-3 86 0s56 3 86 0" stroke="#D4A06C" strokeWidth="2" fill="none" opacity="0.45" />
      <circle cx="262" cy="110" r="4.5" fill="#C99360" />

      {/* 整颗食材：随进度变淡 */}
      <g opacity={whole}>
        <circle cx="92" cy="94" r="20" fill={pal.raw} />
        <ellipse cx="86" cy="86" rx="6" ry="3.5" fill="#fff" opacity="0.45" />
        <path d="M92 74c-4-6 6-8 4-2 5-4 8 2 2 3" stroke="#6E8F57" strokeWidth="3" fill="none" strokeLinecap="round" />
        <ellipse cx="134" cy="102" rx="14" ry="11" fill="#F6EDE0" stroke="#E6D8C4" />
        <path d="M134 91v-6" stroke="#B7A78F" strokeWidth="2" strokeLinecap="round" />
        <path d="M150 110c4-16 14-26 22-30-2 12-8 24-22 30z" fill={pal.garnish} />
      </g>

      {/* 切好的小丁：按进度一颗颗出现 */}
      {DICE.map((d, i) =>
        i < Math.round(t * DICE.length) ? (
          <g key={i} transform={`translate(${d.x} ${d.y})`}>
            <rect className="dpc-pop" width="11" height="10" rx="2.5" fill={i % 3 === 2 ? pal.garnish : i % 2 ? pal.raw2 : pal.raw} style={delay(i * 0.04)} />
          </g>
        ) : null,
      )}

      {/* 菜刀：一下下切 */}
      <g transform="translate(196 44)">
        <g className="dpc-chop">
          <path d="M0 40 L52 8 L60 20 L10 52 Z" fill="#E3E6E8" stroke="#BFC5C9" strokeWidth="1.5" />
          <path d="M52 8 L74 -6 L82 6 L60 20 Z" fill="#3A332D" />
        </g>
      </g>
    </g>
  );
}

/* ============================================================
 * 场景：调汁腌制（小碗）
 * ============================================================ */

function SeasonScene({ t, pal, clipId }: { t: number; pal: Palette; clipId: string }) {
  // 碗口 y=92，碗底 y≈138；液面从碗底慢慢升到接近碗口
  const surfaceY = 132 - 30 * t;
  const rx = 62 * Math.sqrt(Math.max(0, 1 - ((surfaceY - 92) / 46) ** 2));
  return (
    <g>
      <ellipse cx="160" cy="146" rx="78" ry="7" fill="rgba(31,28,24,0.12)" />

      {/* 旁边的小碟：腌着的肉 */}
      <ellipse cx="62" cy="134" rx="34" ry="9" fill="#FFFFFF" stroke="#E7DED2" />
      {[0, 1, 2, 3].map((i) => (
        <ellipse key={i} cx={48 + i * 9} cy={130 - (i % 2) * 3} rx="7" ry="5" fill={mix(pal.raw, pal.sauce, t * 0.6)} />
      ))}

      {/* 碗 */}
      <defs>
        <clipPath id={clipId}>
          <path d="M98 92 A62 46 0 0 0 222 92 Z" />
        </clipPath>
      </defs>
      <path d="M98 92 A62 46 0 0 0 222 92 Z" fill="#FFFDF9" stroke="#E7DED2" strokeWidth="2" />
      <g clipPath={`url(#${clipId})`}>
        <rect x="96" y={surfaceY} width="128" height="60" fill={pal.sauce} opacity="0.9" />
        {/* 液面上的搅拌旋涡 */}
        <g transform={`translate(160 ${surfaceY})`}>
          <g className="dpc-spin">
            <path d="M-18 0 a18 4 0 1 1 36 0 a12 3 0 1 1 -24 0 a6 1.5 0 1 1 12 0" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2" fill="none" />
          </g>
        </g>
      </g>
      <ellipse cx="160" cy={surfaceY} rx={rx} ry={Math.max(1, rx * 0.12)} fill={mix(pal.sauce, '#FFFFFF', 0.18)} />
      <ellipse cx="160" cy="92" rx="62" ry="8" fill="none" stroke="#E7DED2" strokeWidth="2.5" />

      {/* 调料瓶：往碗里滴 */}
      <g transform="translate(212 18) rotate(32)">
        <rect x="0" y="0" width="20" height="40" rx="5" fill="#7A4A2A" />
        <rect x="3" y="12" width="14" height="14" rx="2" fill="#FAF7F2" />
        <rect x="6" y="40" width="8" height="10" rx="2" fill="#5C3A1E" />
      </g>
      {[0, 0.35, 0.7].map((d, i) => (
        <g key={i} transform="translate(198 66)">
          <circle className="dpc-drip" r="3" fill={pal.sauce} style={delay(d)} />
        </g>
      ))}
    </g>
  );
}

/* ============================================================
 * 场景：下锅炒制（炒锅 + 火苗 + 翻炒 + 冒泡 + 热气）
 * ============================================================ */

/** 锅里的食材块 */
const PIECES = [
  { x: 122, y: 102, rx: 11, ry: 7 },
  { x: 142, y: 99, rx: 10, ry: 7 },
  { x: 162, y: 103, rx: 12, ry: 7 },
  { x: 182, y: 99, rx: 10, ry: 6 },
  { x: 200, y: 103, rx: 10, ry: 7 },
  { x: 134, y: 108, rx: 9, ry: 6 },
  { x: 172, y: 109, rx: 10, ry: 6 },
];

function CookScene({ t, pal, heat }: { t: number; pal: Palette; heat?: Heat }) {
  const flame = FLAME_SCALE[heat ?? '中火'] ?? 0.9;
  const simmer = heat === '小火' || heat === '中小火';
  const food = mix(pal.raw, pal.cooked, t);
  return (
    <g>
      {/* 灶头 + 火苗 */}
      <ellipse cx="160" cy="152" rx="56" ry="7" fill="#3A332D" />
      {[-30, -15, 0, 15, 30].map((dx, i) => (
        <g key={i} transform={`translate(${160 + dx} 150) scale(${flame * (i === 2 ? 1.15 : 0.9)})`}>
          <path className="dpc-flicker" d="M0 0 C-7 -6 -6 -16 0 -26 C6 -16 7 -6 0 0 Z" fill="#F08A3A" style={delay(i * 0.11)} />
          <path className="dpc-flicker" d="M0 0 C-3.5 -4 -3 -10 0 -16 C3 -10 3.5 -4 0 0 Z" fill="#FFD36B" style={delay(i * 0.11 + 0.2)} />
        </g>
      ))}

      {/* 炒锅 */}
      <path d="M232 98 L290 86" stroke="#2E2925" strokeWidth="7" strokeLinecap="round" />
      <path d="M272 89.5 L292 85.5" stroke="#9C6B42" strokeWidth="9" strokeLinecap="round" />
      <path d="M84 98 Q160 172 236 98 Z" fill="#2E2925" />
      <ellipse cx="160" cy="98" rx="76" ry="9" fill="#3D3631" stroke="#4A423B" strokeWidth="2" />

      {/* 酱汁：越往后越亮 */}
      <ellipse cx="160" cy="104" rx="56" ry="6" fill={pal.sauce} opacity={0.15 + 0.6 * t} />

      {/* 食材翻炒：颜色由生变熟 */}
      {PIECES.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y})`}>
          <ellipse className="dpc-toss" rx={p.rx} ry={p.ry} fill={i % 3 === 2 ? mix(pal.garnish, pal.cooked, t * 0.3) : food} style={delay(i * 0.17)} />
        </g>
      ))}

      {/* 冒泡：小火慢炖时更多 */}
      {(simmer ? [0, 0.3, 0.6, 0.9, 1.2, 1.5] : [0, 0.6, 1.2]).map((d, i) => (
        <g key={i} transform={`translate(${126 + ((i * 23) % 70)} 104)`}>
          <circle className="dpc-bubble" r={2.2 + (i % 2)} fill="#FFFFFF" fillOpacity="0.75" style={delay(d)} />
        </g>
      ))}

      {/* 锅铲：来回翻炒 */}
      <g transform="translate(176 26)">
        <g className="dpc-stir">
          <path d="M40 0 L10 62" stroke="#B98A5B" strokeWidth="5" strokeLinecap="round" />
          <path d="M2 58 L20 66 L14 80 L-4 72 Z" fill="#9AA2A8" />
        </g>
      </g>

      <Steam xs={[128, 158, 190]} baseY={84} opacity={0.35 + 0.65 * t} />
    </g>
  );
}

/* ============================================================
 * 场景：收汁出锅 / 完成（装盘）
 * ============================================================ */

const MOUND = [
  { x: 136, y: 112, r: 16 },
  { x: 160, y: 104, r: 19 },
  { x: 184, y: 112, r: 16 },
  { x: 148, y: 119, r: 14 },
  { x: 172, y: 119, r: 14 },
];

function PlateScene({ t, pal, done, emoji }: { t: number; pal: Palette; done: boolean; emoji: string }) {
  const fill = done ? 1 : 0.55 + 0.45 * t;
  const color = mix(pal.cooked, '#000000', done ? 0.08 : 0);
  return (
    <g>
      <ellipse cx="160" cy="148" rx="100" ry="9" fill="rgba(31,28,24,0.12)" />
      {/* 盘子 */}
      <ellipse cx="160" cy="126" rx="96" ry="24" fill="#FFFFFF" stroke="#E7DED2" strokeWidth="2" />
      <ellipse cx="160" cy="126" rx="74" ry="17" fill="#F8F3EC" />
      <ellipse cx="160" cy="128" rx={62 * fill} ry={12 * fill} fill={pal.sauce} opacity="0.75" />

      {/* 菜堆：装盘越多越满 */}
      <g transform={`translate(160 124) scale(${fill}) translate(-160 -124)`}>
        {MOUND.map((m, i) => (
          <circle key={i} cx={m.x} cy={m.y} r={m.r} fill={color} />
        ))}
        {/* 油亮高光 */}
        {MOUND.slice(0, 3).map((m, i) => (
          <ellipse key={i} className="dpc-glint" cx={m.x - m.r * 0.35} cy={m.y - m.r * 0.45} rx={m.r * 0.38} ry={m.r * 0.2} fill="#FFFFFF" style={delay(i * 0.5)} />
        ))}
        {/* 葱花、芝麻点缀 */}
        <g opacity={done ? 1 : t}>
          {[
            [146, 100], [168, 94], [186, 106], [156, 112], [176, 116], [138, 112],
          ].map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="5" height="3.5" rx="1.2" fill={pal.garnish} />
          ))}
          {[
            [152, 104], [164, 100], [180, 110], [144, 116],
          ].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="1.6" ry="1" fill="#FFF8E7" />
          ))}
        </g>
      </g>

      <Steam xs={[140, 176]} baseY={82} opacity={0.8} />

      {/* 完成：闪光 + 菜品 emoji */}
      {done && (
        <>
          {[
            [70, 60, 1], [252, 54, 0.8], [96, 34, 0.6], [228, 92, 0.7],
          ].map(([x, y, s], i) => (
            <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
              <path className="dpc-twinkle" d="M0 -10 L2.5 -2.5 L10 0 L2.5 2.5 L0 10 L-2.5 2.5 L-10 0 L-2.5 -2.5 Z" fill="#F6C453" style={delay(i * 0.35)} />
            </g>
          ))}
          <text x="160" y="52" textAnchor="middle" fontSize="30">
            {emoji}
          </text>
        </>
      )}
    </g>
  );
}

/** 袅袅热气 */
function Steam({ xs, baseY, opacity }: { xs: number[]; baseY: number; opacity: number }) {
  return (
    <g opacity={opacity} stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" fill="none">
      {xs.map((x, i) => (
        <g key={i} transform={`translate(${x} ${baseY})`}>
          <path className="dpc-steam" d="M0 0 c-8 -8 8 -14 0 -24 c-8 -8 8 -14 0 -22" style={delay(i * 0.8)} />
        </g>
      ))}
    </g>
  );
}

/* ============================================================
 * 文案
 * ============================================================ */

function caption(phase: DishProgress['phase'], t: number, heat?: Heat): string {
  switch (phase) {
    case 'prep':
      return t < 0.5 ? '食材就位，开始切配' : '切配进行中，马上开火';
    case 'season':
      return '调汁腌制，慢慢入味';
    case 'cook':
      return heat === '小火' || heat === '中小火' ? '咕嘟咕嘟，小火慢慢来' : '锅中翻炒，香气上来了';
    case 'finish':
      return '收汁装盘，就差最后一步';
    case 'done':
      return '色泽诱人，开饭啦！';
  }
}

/* ============================================================
 * 组件
 * ============================================================ */

export interface DishProgressCanvasProps {
  progress: DishProgress;
  stageCount: number;
  category: Category;
  emoji: string;
  /** 当前步骤的火候，影响火苗大小和是否「咕嘟冒泡」 */
  heat?: Heat;
  /** full：大卡片（详情页速览）；compact：横条（做菜模式手机端、侧边栏） */
  variant?: 'full' | 'compact';
  className?: string;
}

export function DishProgressCanvas({ progress, stageCount, category, emoji, heat, variant = 'full', className }: DishProgressCanvasProps) {
  const uid = useId().replace(/:/g, '');
  const pal = PALETTES[category];
  const { phase, local, percent, stage, stageIndex } = progress;
  const done = phase === 'done';
  const overall = percent / 100;

  // 炒锅里食材的颜色用整体进度（多个「下锅」板块之间不会退回生色）
  let scene: ReactNode;
  if (phase === 'prep') scene = <PrepScene t={local} pal={pal} />;
  else if (phase === 'season') scene = <SeasonScene t={local} pal={pal} clipId={`bowl-${uid}`} />;
  else if (phase === 'cook') scene = <CookScene t={clamp01(overall / 0.85)} pal={pal} heat={heat} />;
  else scene = <PlateScene t={local} pal={pal} done={done} emoji={emoji} />;

  const stageLabel = done ? '全部完成' : stage ? `板块 ${stageIndex + 1}/${stageCount} · ${stage.title}` : '准备开始';
  const text = caption(phase, local, heat);

  const svg = (
    <svg viewBox="0 0 320 170" className="block h-full w-full" aria-hidden>
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={pal.bg} />
          <stop offset="1" stopColor="#FFF9F0" />
        </linearGradient>
        <radialGradient id={`glow-${uid}`} cx="0.5" cy="0.85" r="0.6">
          <stop offset="0" stopColor="#F6A25A" stopOpacity={phase === 'cook' ? 0.35 : 0} />
          <stop offset="1" stopColor="#F6A25A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="170" fill={`url(#bg-${uid})`} />
      <rect width="320" height="170" fill={`url(#glow-${uid})`} />
      <rect y="140" width="320" height="30" fill="#EAD7BF" />
      <path d="M0 140H320" stroke="#D9C2A4" strokeWidth="1.5" />
      {/* key 变化时场景淡入切换 */}
      <g key={phase} className="dpc-fade">
        {scene}
      </g>
    </svg>
  );

  const bar = (
    <div
      className="flex gap-1"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label="菜品成型进度"
    >
      {Array.from({ length: Math.max(1, stageCount) }, (_, i) => {
        const w = done || i < stageIndex ? 100 : i === stageIndex ? local * 100 : 0;
        return (
          <div key={i} className="h-2 flex-1 overflow-hidden rounded-full bg-line">
            <div className={cn('h-full rounded-full transition-all duration-500', done ? 'bg-sage' : 'bg-terracotta')} style={{ width: `${w}%` }} />
          </div>
        );
      })}
    </div>
  );

  const label = `菜品成型 ${percent}%，${stageLabel}`;

  if (variant === 'compact') {
    return (
      <div className={cn('dpc-root flex items-center gap-3 overflow-hidden rounded-2xl border border-line bg-white p-2 pr-4', className)} role="group" aria-label={label}>
        <style>{CANVAS_CSS}</style>
        <div className="h-[72px] w-[136px] shrink-0 overflow-hidden rounded-xl">{svg}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-sm font-bold text-charcoal">{stageLabel}</p>
            <p className={cn('font-serif text-2xl font-black tabular-nums', done ? 'text-sage-dark' : 'text-terracotta')}>{percent}%</p>
          </div>
          <p className="mb-1.5 truncate text-xs text-charcoal-muted">{text}</p>
          {bar}
        </div>
      </div>
    );
  }

  return (
    <div className={cn('dpc-root overflow-hidden rounded-3xl border border-line bg-white', className)} role="group" aria-label={label}>
      <style>{CANVAS_CSS}</style>
      <div className="relative">
        <div className="aspect-[320/170] w-full">{svg}</div>
        <span className="absolute left-3 top-3 max-w-[70%] truncate rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-charcoal shadow-sm backdrop-blur">
          {done ? '✓ ' : ''}
          {stageLabel}
        </span>
        <span className={cn('absolute right-3 top-2 font-serif text-3xl font-black tabular-nums drop-shadow-sm', done ? 'text-sage-dark' : 'text-terracotta')}>
          {percent}%
        </span>
      </div>
      <div className="space-y-2 px-4 pb-4 pt-3">
        <p className="text-sm font-semibold text-charcoal-soft">{text}</p>
        {bar}
      </div>
    </div>
  );
}

/* ============================================================
 * 动效（所有类名以 dpc- 开头，只作用于 .dpc-root 内）
 * ============================================================ */

const CANVAS_CSS = `
.dpc-root .dpc-chop{transform-box:fill-box;transform-origin:90% 70%;animation:dpc-chop .9s ease-in-out infinite}
@keyframes dpc-chop{0%,100%{transform:rotate(-12deg)}45%{transform:rotate(6deg)}}
.dpc-root .dpc-pop{transform-box:fill-box;transform-origin:center;animation:dpc-pop .35s ease-out both}
@keyframes dpc-pop{from{transform:scale(0);opacity:0}to{transform:scale(1);opacity:1}}
.dpc-root .dpc-flicker{transform-box:fill-box;transform-origin:50% 100%;animation:dpc-flicker .45s ease-in-out infinite alternate}
@keyframes dpc-flicker{from{transform:scale(1.05,.8)}to{transform:scale(.92,1.12)}}
.dpc-root .dpc-toss{transform-box:fill-box;transform-origin:center;animation:dpc-toss 1.4s ease-in-out infinite}
@keyframes dpc-toss{0%,100%{transform:translateY(0) rotate(0)}40%{transform:translateY(-10px) rotate(-16deg)}62%{transform:translateY(-6px) rotate(10deg)}}
.dpc-root .dpc-bubble{transform-box:fill-box;transform-origin:center;animation:dpc-bubble 1.8s ease-in infinite}
@keyframes dpc-bubble{0%{transform:translateY(0) scale(.4);opacity:0}30%{opacity:.9}100%{transform:translateY(-16px) scale(1.1);opacity:0}}
.dpc-root .dpc-steam{animation:dpc-steam 3s ease-in-out infinite}
@keyframes dpc-steam{0%{transform:translateY(8px);opacity:0}35%{opacity:.9}100%{transform:translateY(-20px);opacity:0}}
.dpc-root .dpc-stir{transform-box:fill-box;transform-origin:100% 0%;animation:dpc-stir 1.6s ease-in-out infinite}
@keyframes dpc-stir{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(12deg)}}
.dpc-root .dpc-spin{transform-box:fill-box;transform-origin:center;animation:dpc-spin 2.4s linear infinite}
@keyframes dpc-spin{to{transform:rotate(360deg)}}
.dpc-root .dpc-drip{animation:dpc-drip 1.1s ease-in infinite}
@keyframes dpc-drip{0%{transform:translateY(0);opacity:0}15%{opacity:1}100%{transform:translateY(34px);opacity:0}}
.dpc-root .dpc-twinkle{transform-box:fill-box;transform-origin:center;animation:dpc-twinkle 1.6s ease-in-out infinite}
@keyframes dpc-twinkle{0%,100%{transform:scale(.4);opacity:.2}50%{transform:scale(1);opacity:1}}
.dpc-root .dpc-glint{animation:dpc-glint 2.2s ease-in-out infinite}
@keyframes dpc-glint{0%,100%{opacity:.25}50%{opacity:.75}}
.dpc-root .dpc-fade{animation:dpc-fade .45s ease-out}
@keyframes dpc-fade{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion: reduce){.dpc-root *{animation:none !important}}
`;
