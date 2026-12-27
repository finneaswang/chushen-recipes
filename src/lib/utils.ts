import type { Category, Heat, Ingredient } from '../types';

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/* ---------- 用量解析与换算 ---------- */

const CN_NUM: Record<string, number> = { 半: 0.5, 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };

function parseSingle(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  if (/^\d+(\.\d+)?$/.test(t)) return parseFloat(t);
  const frac = t.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (frac && Number(frac[2]) !== 0) return Number(frac[1]) / Number(frac[2]);
  const mixed = t.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed && Number(mixed[3]) !== 0) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  if (t in CN_NUM) return CN_NUM[t];
  return null;
}

/** 将用量解析为数字区间；非数字用量（适量、少许）返回 null */
export function parseAmount(amount: string): [number, number] | null {
  const t = amount.trim();
  const range = t.split(/\s*[-~～—至]\s*/);
  if (range.length === 2) {
    const a = parseSingle(range[0]);
    const b = parseSingle(range[1]);
    if (a !== null && b !== null) return [a, b];
  }
  const v = parseSingle(t);
  return v === null ? null : [v, v];
}

export function formatNumber(n: number): string {
  if (!isFinite(n)) return '';
  let v: number;
  if (n >= 10) v = Math.round(n);
  else v = Math.round(n * 10) / 10;
  if (v === 0 && n > 0) v = Math.round(n * 100) / 100;
  return String(v);
}

export function scaleAmount(amount: string, ratio: number): string {
  const parsed = parseAmount(amount);
  if (!parsed) return amount;
  if (ratio === 1) return amount;
  const [a, b] = parsed;
  return a === b ? formatNumber(a * ratio) : `${formatNumber(a * ratio)}-${formatNumber(b * ratio)}`;
}

export function displayAmount(ing: Pick<Ingredient, 'amount' | 'unit'>, ratio = 1): string {
  const amt = scaleAmount(ing.amount, ratio);
  if (!amt) return ing.unit;
  return parseAmount(ing.amount) ? `${amt}${ing.unit ? ' ' + ing.unit : ''}` : `${amt}${ing.unit}`;
}

/* ---------- 时间 ---------- */

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (x: number) => String(x).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} 秒`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const parts: string[] = [];
  if (h) parts.push(`${h} 小时`);
  if (m) parts.push(`${m} 分钟`);
  if (s) parts.push(`${s} 秒`);
  return parts.join(' ');
}

/* ---------- 视频平台 ---------- */

export interface Platform {
  name: string;
  className: string;
}

export function detectPlatform(url?: string): Platform | null {
  if (!url) return null;
  const u = url.toLowerCase();
  if (u.includes('bilibili') || u.includes('b23.tv')) return { name: 'B站', className: 'bg-[#FDE7F0] text-[#C2417A]' };
  if (u.includes('douyin') || u.includes('iesdouyin')) return { name: '抖音', className: 'bg-[#1F1C18] text-white' };
  if (u.includes('xiaohongshu') || u.includes('xhslink')) return { name: '小红书', className: 'bg-[#FDE4E4] text-[#D2353A]' };
  if (u.includes('youtube') || u.includes('youtu.be')) return { name: 'YouTube', className: 'bg-[#FDE3DF] text-[#C4302B]' };
  return { name: '视频', className: 'bg-terracotta-light text-terracotta-dark' };
}

export function isSafeUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const p = new URL(url);
    return p.protocol === 'https:' || p.protocol === 'http:';
  } catch {
    return false;
  }
}

/* ---------- 视觉样式 ---------- */

export const CATEGORY_STYLE: Record<Category, { gradient: string; badge: string; icon: string }> = {
  快手菜: {
    gradient: 'linear-gradient(135deg, #FFE3B8 0%, #F9B97A 55%, #EE8F52 100%)',
    badge: 'bg-[#FFF1DC] text-[#B4651E]',
    icon: '⚡',
  },
  下饭硬菜: {
    gradient: 'linear-gradient(135deg, #F8C9A8 0%, #E77B54 55%, #C2462A 100%)',
    badge: 'bg-terracotta-light text-terracotta-dark',
    icon: '🍚',
  },
  汤羹: {
    gradient: 'linear-gradient(135deg, #FFF0C9 0%, #F6CF7D 55%, #DFA242 100%)',
    badge: 'bg-[#FFF5D9] text-[#9A6B12]',
    icon: '🍲',
  },
  主食面点: {
    gradient: 'linear-gradient(135deg, #F7E8D0 0%, #E6C79A 55%, #C99B63 100%)',
    badge: 'bg-[#F5ECDD] text-[#8B6234]',
    icon: '🍜',
  },
  素菜轻食: {
    gradient: 'linear-gradient(135deg, #F3EBC8 0%, #CBD7A4 55%, #93AE7E 100%)',
    badge: 'bg-sage-light text-sage-dark',
    icon: '🥬',
  },
};

export const HEAT_STYLE: Record<Heat, string> = {
  大火: 'bg-[#FCE2DA] text-[#B8341A] border-[#F3B9A8]',
  中火: 'bg-[#FDEBD8] text-[#B45F1A] border-[#F2C9A0]',
  中小火: 'bg-[#FEF0DC] text-[#A86A16] border-[#F0D2A4]',
  小火: 'bg-[#FFF4D6] text-[#9A7414] border-[#EED9A0]',
  腌制: 'bg-[#EFE7F5] text-[#7A5594] border-[#D9C8E6]',
  备菜: 'bg-sage-light text-sage-dark border-[#C9D9C6]',
};

export const HEAT_ICON: Record<Heat, string> = {
  大火: '🔥🔥🔥',
  中火: '🔥🔥',
  中小火: '🔥½',
  小火: '🔥',
  腌制: '🧂',
  备菜: '🔪',
};

export const EMOJI_CHOICES = [
  '🍳', '🍅', '🥩', '🍗', '🌶️', '🥦', '🥔', '🥤', '🐟', '🦐', '🦀', '🥚',
  '🍲', '🥣', '🍜', '🍝', '🍚', '🥟', '🥞', '🫓', '🥬', '🥕', '🍆', '🍄',
  '🧄', '🧅', '🌽', '🫑', '🥗', '🍤', '🥘', '🍖', '🥓', '🫕', '🍱', '🥮',
];

/* ---------- 其它 ---------- */

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fallback below */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

let audioCtx: AudioContext | null = null;

/** 计时完成提示音（三声短促的「叮」） */
export function playChime(): void {
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    audioCtx = audioCtx ?? new Ctor();
    const ctx = audioCtx;
    if (ctx.state === 'suspended') void ctx.resume();
    [0, 0.35, 0.7].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      const t = ctx.currentTime + offset;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  } catch {
    /* 静默失败 */
  }
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    /* ignore */
  }
}

export function timestampToSeconds(ts: string): number {
  return ts.split(':').map(Number).reduce((acc, n) => acc * 60 + (isFinite(n) ? n : 0), 0);
}

/** 生成带时间戳跳转的视频链接（仅对可识别的单个视频页生效） */
export function videoUrlAt(url: string | undefined, ts?: string): string | undefined {
  if (!url || !isSafeUrl(url)) return undefined;
  if (!ts) return url;
  const sec = timestampToSeconds(ts);
  try {
    const u = new URL(url);
    const host = u.hostname;
    if (host.includes('bilibili.com') && u.pathname.startsWith('/video/')) {
      u.searchParams.set('t', String(sec));
      return u.toString();
    }
    if ((host.includes('youtube.com') && u.pathname === '/watch') || host === 'youtu.be') {
      u.searchParams.set('t', `${sec}s`);
      return u.toString();
    }
  } catch {
    /* ignore */
  }
  return url;
}
