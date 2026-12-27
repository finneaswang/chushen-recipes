# 厨神 · 私人菜谱库

Vite + React + TypeScript + Tailwind CSS + lucide-react 的纯前端菜谱网站，数据全部保存在浏览器 localStorage。

```bash
npm install
npm run dev     # 开发
npm run build   # 构建到 dist/
```

## 目录

- `src/data/defaultRecipes.ts`：预置 8 道家常菜
- `src/lib/parser.ts`：视频简介 / 菜谱文本智能解析（含示例文本）
- `src/lib/search.ts`：菜名 + 多食材搜索
- `src/lib/shopping.ts`：买菜清单合并与纯文本导出
- `src/lib/validate.ts`：导入备份的校验与清洗
- `src/store.tsx`：全局数据与持久化；`src/timers.tsx`：全局倒计时
- `src/components/`：首页、卡片、详情、做菜模式、录入弹窗、买菜清单、设置等
