/** 临时缺料替代速查（完全离线）。用量都是相对原配方的大致比例，替换后记得尝味。 */
export interface Substitute {
  name: string;
  /** 菜谱食材名包含这些词时，认为本菜用到了它 */
  aliases: string[];
  options: { use: string; note: string }[];
}

export const SUBSTITUTES: Substitute[] = [
  {
    name: '料酒',
    aliases: ['料酒', '黄酒', '花雕'],
    options: [
      { use: '黄酒 / 花雕', note: '等量替换，香味更足' },
      { use: '啤酒', note: '炖肉、焖鸡翅可用，约 1.5 倍量' },
      { use: '白酒', note: '只用 1/3 量，去腥力强' },
      { use: '葱姜水', note: '不想用酒时：葱姜拍碎泡水，去腥' },
    ],
  },
  {
    name: '蚝油',
    aliases: ['蚝油'],
    options: [
      { use: '生抽 + 少许白糖', note: '1 勺蚝油 ≈ 1 勺生抽 + 1/3 勺糖' },
      { use: '再加一点水淀粉', note: '更接近蚝油的浓稠挂汁感' },
      { use: '香菇酱油 / 素蚝油', note: '吃素时替换，等量' },
    ],
  },
  {
    name: '淀粉 / 水淀粉',
    aliases: ['淀粉', '生粉', '水淀粉'],
    options: [
      { use: '玉米、土豆、红薯淀粉', note: '可以互换，等量' },
      { use: '面粉', note: '约 2 倍量，勾芡会略浑、不够亮' },
      { use: '藕粉', note: '等量，芡汁更透亮' },
    ],
  },
  {
    name: '生抽',
    aliases: ['生抽', '酱油'],
    options: [
      { use: '普通酱油 / 味极鲜', note: '等量；味极鲜更咸更鲜，先少放' },
      { use: '老抽 + 少许盐', note: '老抽减半，颜色会深一些' },
    ],
  },
  {
    name: '老抽',
    aliases: ['老抽'],
    options: [
      { use: '生抽 + 少许红糖', note: '主要是上色，颜色会浅一点' },
      { use: '炒一点糖色', note: '冰糖或白糖小火炒成枣红色代替上色' },
    ],
  },
  {
    name: '陈醋 / 香醋',
    aliases: ['陈醋', '香醋'],
    options: [
      { use: '陈醋 ↔ 香醋', note: '互相替换，等量' },
      { use: '米醋 / 白醋 + 少许生抽', note: '颜色和醇厚感差一点，风味接近' },
    ],
  },
  {
    name: '白醋',
    aliases: ['白醋', '米醋'],
    options: [
      { use: '米醋 / 苹果醋', note: '等量替换' },
      { use: '柠檬汁', note: '凉拌菜可用，酸味更清新' },
    ],
  },
  {
    name: '冰糖',
    aliases: ['冰糖'],
    options: [
      { use: '白糖', note: '等量；炒糖色更容易焦，火要更小' },
      { use: '红糖', note: '约 2/3 量，颜色更深、有焦香' },
      { use: '蜂蜜', note: '约 2/3 量，最后收汁时再加' },
    ],
  },
  {
    name: '白糖',
    aliases: ['白糖', '糖'],
    options: [
      { use: '冰糖', note: '敲碎后等量' },
      { use: '蜂蜜', note: '约 2/3 量，出锅前加' },
    ],
  },
  {
    name: '郫县豆瓣酱',
    aliases: ['豆瓣'],
    options: [
      { use: '辣椒酱 + 少许黄豆酱', note: '约 1:1，红油会少一点' },
      { use: '老干妈 + 生抽', note: '风味不同，但下饭' },
    ],
  },
  {
    name: '豆豉',
    aliases: ['豆豉'],
    options: [
      { use: '老干妈风味豆豉', note: '少量，带辣' },
      { use: '黄豆酱', note: '半量，补一点酱香' },
    ],
  },
  {
    name: '花椒 / 花椒粉',
    aliases: ['花椒'],
    options: [
      { use: '花椒油 / 藤椒油', note: '出锅前淋几滴' },
      { use: '花椒粒 ↔ 花椒粉', note: '粉的用量约为粒的一半' },
    ],
  },
  {
    name: '八角 / 桂皮 / 香叶',
    aliases: ['八角', '桂皮', '香叶'],
    options: [
      { use: '五香粉', note: '约 1/2 小勺，炖煮时加' },
      { use: '十三香', note: '少量，味道更重' },
    ],
  },
  {
    name: '番茄酱',
    aliases: ['番茄酱'],
    options: [
      { use: '番茄 + 白糖', note: '多加半个番茄炒到出沙，补一点糖' },
      { use: '番茄沙司', note: '等量，偏甜，糖可少放' },
    ],
  },
  {
    name: '蒸鱼豉油',
    aliases: ['蒸鱼豉油'],
    options: [{ use: '生抽 + 白糖 + 开水', note: '约 2:1:1 调匀，可再加几滴老抽' }],
  },
  {
    name: '香油 / 麻油',
    aliases: ['香油', '麻油'],
    options: [
      { use: '花椒油 / 葱油', note: '香型不同，量相同' },
      { use: '芝麻酱', note: '少量用温水化开，凉拌菜可用' },
    ],
  },
  {
    name: '干辣椒',
    aliases: ['干辣椒'],
    options: [
      { use: '辣椒面', note: '约 1 小勺，小火炒香，容易糊' },
      { use: '小米辣', note: '更辣，切圈少放' },
    ],
  },
  {
    name: '葱',
    aliases: ['葱'],
    options: [
      { use: '洋葱', note: '切丝，香味更甜' },
      { use: '韭菜 / 蒜苗', note: '出锅前放，增色增香' },
    ],
  },
  {
    name: '姜',
    aliases: ['姜'],
    options: [
      { use: '姜粉', note: '一小撮，炖肉、腌肉可用' },
      { use: '料酒', note: '只为去腥时，多放半勺料酒' },
    ],
  },
  {
    name: '蒜',
    aliases: ['蒜'],
    options: [{ use: '蒜粉', note: '1 瓣蒜 ≈ 1/4 小勺蒜粉，别炒糊' }],
  },
  {
    name: '可乐',
    aliases: ['可乐'],
    options: [{ use: '冰糖 + 生抽 + 清水', note: '30g 冰糖 + 1 勺生抽 + 300ml 水，焖出来同样红亮' }],
  },
  {
    name: '肉末',
    aliases: ['肉末', '牛肉末', '猪肉末'],
    options: [
      { use: '猪肉末 ↔ 牛肉末', note: '等量；牛肉更瘦，多放一点油' },
      { use: '香菇丁', note: '吃素时替换，同样炒到焦香' },
    ],
  },
];

/** 本菜用到的替代项排在前面 */
export function substitutesFor(ingredientNames: string[]): { relevant: Substitute[]; others: Substitute[] } {
  const relevant: Substitute[] = [];
  const others: Substitute[] = [];
  for (const s of SUBSTITUTES) {
    const used = ingredientNames.some((n) => s.aliases.some((a) => n.includes(a)));
    (used ? relevant : others).push(s);
  }
  return { relevant, others };
}
