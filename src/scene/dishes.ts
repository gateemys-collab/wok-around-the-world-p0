import * as THREE from 'three';
import type { AssetBank } from './assets';
import { renderIcon, type IconKey } from '../ui/icons';

export type DishId = string;
export type ContainerType = 'plate' | 'bowl' | 'slate' | 'bamboo';
export type ToppingType = 'none' | 'cheese' | 'pineapple' | 'chili' | 'choco' | 'icecream' | 'bacon';

export type BaseKind = 'dumpling' | 'mapo' | 'kung_pao' | 'rice' | 'bao' | 'mantou';
export type TwistKind = 'classic' | 'cheese' | 'pineapple' | 'choco' | 'icecream' | 'bacon';
export type MethodKind = 'wok' | 'fry' | 'steam';
export type StockKey = 'dough' | 'protein' | 'rice' | 'dairy' | 'exotic';

export type SupplierKind = 'chinatown' | 'farm';

export interface StockItemDef {
  key: StockKey;
  icon: IconKey;
  label: string;
  unitCost: number;
  supplier: SupplierKind;
}

export const STOCK_CATALOG: StockItemDef[] = [
  { key: 'dough', icon: 'dumpling', label: '面点饺皮', unitCost: 2, supplier: 'chinatown' },
  { key: 'protein', icon: 'kung_pao', label: '鸡肉豆腐', unitCost: 3, supplier: 'chinatown' },
  { key: 'rice', icon: 'rice', label: '香米鸡蛋', unitCost: 2, supplier: 'chinatown' },
  { key: 'dairy', icon: 'cheese', label: '芝士冰球', unitCost: 3, supplier: 'farm' },
  { key: 'exotic', icon: 'pineapple', label: '菠萝黑巧培根', unitCost: 3, supplier: 'farm' },
];

export function getBaseStockKey(base: BaseKind): StockKey {
  if (base === 'dumpling' || base === 'bao' || base === 'mantou') return 'dough';
  if (base === 'rice') return 'rice';
  return 'protein';
}

export function getTwistStockKey(twist: TwistKind): StockKey | null {
  if (twist === 'classic') return null;
  if (twist === 'cheese' || twist === 'icecream') return 'dairy';
  return 'exotic';
}

export interface MarketEvent {
  id: string;
  icon: IconKey;
  badge: string;          // Short 6-10 char HUD chip
  saleStock?: StockKey;   // Chinatown 50% off special
  farmSale?: StockKey;    // Local farm 50% off special
  boostTakeout?: boolean; // Rainy NYC day: faster & +$4 takeout orders!
  boostSpicyTip?: boolean;// Spicy night rush: +35% tip on mapo/kung_pao
  boostFusion?: boolean;  // Local fusion demand: fusion dishes +$3!
  boostTrad?: boolean;    // Chinatown gathering: traditional dishes +2x rep!
}

export const MARKET_EVENTS: MarketEvent[] = [
  { id: 'cheese_sale', icon: 'cheese', badge: '农场芝士半价 · 融合热卖', saleStock: 'dough', farmSale: 'dairy', boostFusion: true },
  { id: 'rainy_nyc', icon: 'rain', badge: '雨夜外卖需求高 +$4', saleStock: 'rice', farmSale: 'exotic', boostTakeout: true },
  { id: 'spicy_fri', icon: 'mapo', badge: '周末微辣夜 · 辣菜小费+35%', saleStock: 'protein', farmSale: 'dairy', boostSpicyTip: true },
  { id: 'fruit_sale', icon: 'pineapple', badge: '农场菠萝特价 · 融合+$3', saleStock: 'dough', farmSale: 'exotic', boostFusion: true },
  { id: 'chinatown_day', icon: 'lantern', badge: '老乡聚餐夜 · 传统口碑×2', saleStock: 'protein', farmSale: 'dairy', boostTrad: true },
];

export interface StreetEventDef {
  id: string;
  title: string;
  speaker: string;
  speakerCharId: 'customer_a' | 'customer_b' | 'customer_c' | 'customer_d';
  desc: string;
  optA: { label: string; detail: string };
  optB: { label: string; detail: string };
}

export const STREET_EVENTS: StreetEventDef[] = [
  {
    id: 'tailor_catering',
    title: '隔壁裁缝铺订晚饭团餐',
    speaker: '林阿婆 · 老街坊',
    speakerCharId: 'customer_d',
    desc: '裁缝铺今晚赶工，想先付 $32 现金订 4 份不辣晚饭，但要提前扣掉 2 份面点与 2 份香米。',
    optA: { label: '接下团餐 (+$32)', detail: '现收 $32 · 消耗面点×2、香米×2 · 老乡口碑 +4' },
    optB: { label: '婉拒留料', detail: '保留全部库存冲今晚堂食 · 免费切配提速 3 道' },
  },
  {
    id: 'farm_cheese_clearance',
    title: '本地农场鲜芝士清仓',
    speaker: '大卫 · 街区常客',
    speakerCharId: 'customer_b',
    desc: '清晨送货的农场熟人剩了一批鲜车打与培根，只要 $8 就能全收，今晚正好主推中西融合菜。',
    optA: { label: '抄底收下 (-$8)', detail: '芝士冰球 +4 · 菠萝培根 +2 · 适合今晚推融合菜' },
    optB: { label: '只要试菜小样', detail: '不花钱免费拿 1 份芝士 · 本地人气 +2' },
  },
  {
    id: 'sichuan_peppercorn',
    title: '唐人街老乡捎来汉源花椒',
    speaker: '小美 · 留学生',
    speakerCharId: 'customer_c',
    desc: '老乡刚托运来一箱正宗红花椒，$10 分你一半；今晚川味辣菜锅气更足，但要花点本钱。',
    optA: { label: '收下花椒 (-$10)', detail: '今晚辣菜小费 +40% · 老乡口碑 +6' },
    optB: { label: '礼貌谢绝', detail: '省下现金稳妥周转 · 获赠 2 份鸡肉豆腐' },
  },
  {
    id: 'roadwork_signage',
    title: '街口施工车位变少',
    speaker: '克洛伊 · 社区杂志编辑',
    speakerCharId: 'customer_a',
    desc: '门口那条街傍晚修路，路人容易绕行。要不要花 $12 摆手绘指引牌到转角拉客？',
    optA: { label: '路口摆牌 (-$12)', detail: '今晚客流 +25% · 本地人气 +5' },
    optB: { label: '专注招呼熟客', detail: '不花钱 · 今晚食客耐心 +25% · 自动送热茶' },
  },
  {
    id: 'magazine_feature',
    title: '社区杂志来拍后厨实录',
    speaker: '克洛伊 · 社区杂志编辑',
    speakerCharId: 'customer_a',
    desc: '杂志想写一篇《街角中餐馆的烟火气》，同意拍摄的话今晚打烊保住 A 级卫生就给 $20 稿费与高口碑。',
    optA: { label: '欢迎来拍 (保 A 奖 $20)', detail: '打烊保持 A 级奖 $20 & 本地人气 +9（掉级扣口碑）' },
    optB: { label: '专心备菜不打扰', detail: '稳健经营 · 立刻完成 5 道备菜切配提速' },
  },
];

export interface RecipeDef {
  id: string;
  name: string;
  icon: IconKey;
  price: number;
  base: BaseKind;
  twist: TwistKind;
  method: MethodKind;
  container: ContainerType;
  tradScore: number;  // 1-5 传统度
  localScore: number; // 1-5 本地人气
  verdict: string;    // 极简4字标签
  isFusion: boolean;
  isDarkCuisine?: boolean;
  cookSec: number;
  shortShock: string; // 2-5字第一反应
  shortYum: string;   // 2-5字吃完反应
}

export const FUSION_BASES: Array<{
  id: BaseKind;
  label: string;
  icon: IconKey;
  starterUnlocked: boolean;
  unlockCost: number;
  unlockNote: string;
}> = [
  { id: 'kung_pao', label: '宫保鸡丁', icon: 'kung_pao', starterUnlocked: true, unlockCost: 0, unlockNote: '初始镇店招牌' },
  { id: 'mapo', label: '麻婆豆腐', icon: 'mapo', starterUnlocked: true, unlockCost: 0, unlockNote: '初始川味底料' },
  { id: 'dumpling', label: '饺子', icon: 'dumpling', starterUnlocked: true, unlockCost: 0, unlockNote: '初始手工面点' },
  { id: 'rice', label: '蛋炒饭', icon: 'rice', starterUnlocked: false, unlockCost: 26, unlockNote: '金黄粒粒香 · 走量稳胆' },
  { id: 'bao', label: '小笼包', icon: 'bao', starterUnlocked: false, unlockCost: 45, unlockNote: '鲜汁薄皮 · 绝配竹笼预蒸' },
  { id: 'mantou', label: '馒头', icon: 'mantou', starterUnlocked: false, unlockCost: 65, unlockNote: '外酥里软 · 可做中式汉堡与甜品' },
];

export const FUSION_TWISTS: Array<{
  id: TwistKind;
  label: string;
  icon: IconKey;
  starterUnlocked: boolean;
  unlockCost: number;
  unlockNote: string;
}> = [
  { id: 'classic', label: '本味', icon: 'plate', starterUnlocked: true, unlockCost: 0, unlockNote: '地道中式本味' },
  { id: 'cheese', label: '车打芝士', icon: 'cheese', starterUnlocked: true, unlockCost: 0, unlockNote: '初始本地融合料' },
  { id: 'pineapple', label: '煎菠萝', icon: 'pineapple', starterUnlocked: false, unlockCost: 30, unlockNote: '酸甜解辣 · 解锁菠萝麻婆/宫保' },
  { id: 'bacon', label: '枫糖培根', icon: 'bacon', starterUnlocked: false, unlockCost: 48, unlockNote: '焦香咸甜 · 解锁培根炒饭/炸馒头' },
  { id: 'choco', label: '黑巧流心', icon: 'choco', starterUnlocked: false, unlockCost: 68, unlockNote: '热乎流心 · 解锁黑巧小笼包' },
  { id: 'icecream', label: '香草冰球', icon: 'icecream', starterUnlocked: false, unlockCost: 88, unlockNote: '冷热交织 · 解锁冰火炸馒头' },
];

export const FUSION_METHODS: Array<{ id: MethodKind; label: string; icon: IconKey }> = [
  { id: 'wok', label: '猛火炒', icon: 'wok' },
  { id: 'fry', label: '脆油炸', icon: 'fry' },
  { id: 'steam', label: '竹笼蒸', icon: 'steam' },
];

export function getRecipeFormulaIcons(r: RecipeDef): string {
  return renderFormulaHtml(r.base, r.twist, r.method, 20);
}

export function renderFormulaHtml(
  base: BaseKind,
  twist: TwistKind,
  method: MethodKind,
  size = 20
): string {
  const bIcon = renderIcon(base, size);
  const mIcon = renderIcon(method, size);
  if (twist === 'classic') {
    return `<span class="formula-icons">${bIcon}<span class="f-plus">+</span>${mIcon}</span>`;
  }
  const tIcon = renderIcon(twist, size);
  return `<span class="formula-icons">${bIcon}<span class="f-plus">+</span>${tIcon}<span class="f-plus">+</span>${mIcon}</span>`;
}

export const STARTER_RECIPES: RecipeDef[] = [
  {
    id: 'kung_pao',
    name: '宫保鸡丁',
    icon: 'kung_pao',
    price: 16,
    base: 'kung_pao',
    twist: 'classic',
    method: 'wok',
    container: 'plate',
    tradScore: 5,
    localScore: 4,
    verdict: '镇店招牌',
    isFusion: false,
    cookSec: 4.5,
    shortShock: '好香！',
    shortYum: '锅气十足',
  },
  {
    id: 'mapo_tofu',
    name: '麻婆豆腐',
    icon: 'mapo',
    price: 14,
    base: 'mapo',
    twist: 'classic',
    method: 'wok',
    container: 'bowl',
    tradScore: 5,
    localScore: 3,
    verdict: '地道下饭',
    isFusion: false,
    cookSec: 4.2,
    shortShock: '看着好辣',
    shortYum: '麻香过瘾',
  },
  {
    id: 'egg_fried_rice',
    name: '蛋炒饭',
    icon: 'rice',
    price: 12,
    base: 'rice',
    twist: 'classic',
    method: 'wok',
    container: 'bowl',
    tradScore: 5,
    localScore: 5,
    verdict: '国民稳胆',
    isFusion: false,
    cookSec: 3.6,
    shortShock: '粒粒金黄',
    shortYum: '吃得精光',
  },
  {
    id: 'boiled_dumplings',
    name: '鲜肉水饺',
    icon: 'dumpling',
    price: 13,
    base: 'dumpling',
    twist: 'classic',
    method: 'steam',
    container: 'plate',
    tradScore: 5,
    localScore: 4,
    verdict: '老乡最爱',
    isFusion: false,
    cookSec: 3.8,
    shortShock: '手工现包',
    shortYum: '蘸醋绝配',
  },
  {
    id: 'cheese_fried_dumplings',
    name: '芝士脆饺',
    icon: 'cheese',
    price: 17,
    base: 'dumpling',
    twist: 'cheese',
    method: 'fry',
    container: 'plate',
    tradScore: 2,
    localScore: 5,
    verdict: '本地人气',
    isFusion: true,
    cookSec: 4.2,
    shortShock: '浇芝士?!',
    shortYum: '酥脆拉丝',
  },
  {
    id: 'pineapple_mapo_tofu',
    name: '菠萝麻婆',
    icon: 'pineapple',
    price: 18,
    base: 'mapo',
    twist: 'pineapple',
    method: 'wok',
    container: 'bowl',
    tradScore: 2,
    localScore: 4,
    verdict: '奇妙酸辣',
    isFusion: true,
    cookSec: 4.4,
    shortShock: '放菠萝?!',
    shortYum: '酸甜解辣',
  },
];

// Deterministic rule-based evaluator for any Base x Twist x Method combination!
export function evaluateFusionRecipe(base: BaseKind, twist: TwistKind, method: MethodKind): RecipeDef {
  // Check known iconic recipes first
  const exact = STARTER_RECIPES.find((r) => r.base === base && r.twist === twist && r.method === method);
  if (exact) return exact;

  const baseInfo = FUSION_BASES.find((b) => b.id === base)!;
  const twistInfo = FUSION_TWISTS.find((t) => t.id === twist)!;

  let container: ContainerType = 'plate';
  if (base === 'mapo' || base === 'rice') container = 'bowl';
  else if (base === 'bao' && method === 'steam') container = 'bamboo';
  else if (twist === 'choco' || twist === 'icecream') container = 'slate';

  let trad = twist === 'classic' ? 5 : 2;
  let local = 3;
  let price = 14;
  let verdict = '街区新品';
  let isDark = false;
  let shortShock = '这搭配?!';
  let shortYum = '意外不错';
  let name =
    twist === 'classic'
      ? `${method === 'fry' ? '香煎' : method === 'steam' ? '清蒸' : '爆炒'}${baseInfo.label}`
      : `${twistInfo.label.slice(0, 2)}${method === 'fry' ? '炸' : method === 'steam' ? '蒸' : ''}${baseInfo.label}`;

  // Flavor affinity rules (natural culinary logic!)
  if (base === 'bao' && twist === 'choco' && method === 'steam') {
    name = '黑巧小笼包';
    trad = 1;
    local = 5;
    price = 19;
    verdict = '人气甜点';
    shortShock = '巧克力馅?!';
    shortYum = '热乎流心!';
  } else if (base === 'mantou' && twist === 'icecream' && method === 'fry') {
    name = '冰火炸馒头';
    trad = 2;
    local = 5;
    price = 18;
    verdict = '招牌甜品';
    shortShock = '配冰激凌?!';
    shortYum = '外脆里冰!';
  } else if (base === 'rice' && twist === 'bacon' && method === 'wok') {
    name = '培根枫糖炒饭';
    trad = 2;
    local = 5;
    price = 18;
    verdict = '美式下饭';
    shortShock = '咸甜炒饭?';
    shortYum = '咸甜焦香!';
  } else if (base === 'kung_pao' && twist === 'pineapple' && method === 'wok') {
    name = '菠萝宫保鸡';
    trad = 3;
    local = 5;
    price = 19;
    verdict = '酸甜人气';
    shortShock = '加菠萝块?';
    shortYum = '酸甜开胃!';
  } else if (base === 'rice' && twist === 'cheese' && method === 'wok') {
    name = '芝士焗炒饭';
    trad = 2;
    local = 5;
    price = 17;
    verdict = '浓郁拉丝';
    shortShock = '炒饭拉丝?';
    shortYum = '奶香浓郁!';
  } else if (base === 'mantou' && twist === 'bacon' && method === 'fry') {
    name = '培根炸馒头';
    trad = 2;
    local = 5;
    price = 16;
    verdict = '酥脆解馋';
    shortShock = '中式汉堡?';
    shortYum = '外酥里软!';
  } else if (
    (base === 'mapo' && (twist === 'choco' || twist === 'icecream')) ||
    (base === 'kung_pao' && (twist === 'choco' || twist === 'icecream')) ||
    (twist === 'icecream' && method === 'steam') ||
    (base === 'rice' && twist === 'choco')
  ) {
    // Genuine culinary disaster — funny, honest reaction!
    trad = 1;
    local = 2;
    price = 15;
    verdict = '风味冲突';
    isDark = true;
    shortShock = '这搭配?!';
    shortYum = '口味太跳了';
  } else {
    // Solid creative mashup
    local = twist === 'cheese' || twist === 'bacon' || twist === 'pineapple' ? 4 : 3;
    if (method === 'fry' && (base === 'dumpling' || base === 'mantou')) local = Math.min(5, local + 1);
    if (method === 'wok' && (base === 'rice' || base === 'kung_pao' || base === 'mapo')) trad = Math.min(5, trad + 1);
    price = 14 + local;
    verdict = local >= 4 ? '跨界好评' : '街坊尝鲜';
  }

  return {
    id: `custom_${base}_${twist}_${method}`,
    name,
    icon: twist === 'classic' ? baseInfo.icon : twistInfo.icon,
    price,
    base,
    twist,
    method,
    container,
    tradScore: trad,
    localScore: local,
    verdict,
    isFusion: twist !== 'classic',
    isDarkCuisine: isDark,
    cookSec: 4.0 + (method === 'wok' ? 0.4 : 0),
    shortShock,
    shortYum,
  };
}

export interface DishFlavorProfile {
  spicy: number;      // 1-5 麻辣
  wokHei: number;     // 1-5 锅气
  sweetSour: number;  // 1-5 酸甜
  creamy: number;     // 1-5 奶香酥脆
}

export interface TastingReport {
  recipeId: string;
  recipeName: string;
  bridgeTag: string;
  flavor: DishFlavorProfile;
  localTaster: string;
  localQuote: string;
  tradTaster: string;
  tradQuote: string;
  suggestedPrice: number;
}

export function getDishFlavorProfile(r: RecipeDef): DishFlavorProfile {
  let spicy = r.base === 'mapo' ? 5 : r.base === 'kung_pao' ? 3 : 1;
  let wokHei = r.method === 'wok' ? 5 : r.method === 'fry' ? 4 : 2;
  let sweetSour = r.base === 'kung_pao' ? 3 : 1;
  let creamy = r.method === 'fry' ? 3 : 1;

  if (r.twist === 'cheese') {
    spicy = Math.max(1, spicy - 2);
    creamy = 5;
  } else if (r.twist === 'pineapple') {
    spicy = Math.max(1, spicy - 1);
    sweetSour = 5;
  } else if (r.twist === 'bacon') {
    wokHei = Math.min(5, wokHei + 1);
    sweetSour = Math.min(5, sweetSour + 1);
    creamy = Math.min(5, creamy + 2);
  } else if (r.twist === 'choco') {
    sweetSour = 4;
    creamy = 4;
  } else if (r.twist === 'icecream') {
    spicy = 1;
    sweetSour = 3;
    creamy = 5;
  }
  return { spicy, wokHei, sweetSour, creamy };
}

export function generateTastingFeedback(r: RecipeDef): TastingReport {
  const flavor = getDishFlavorProfile(r);
  let bridgeTag = '地道老味道';
  let localQuote = `火候利落，摆上今晚黑板可以卖到 $${r.price}。`;
  let tradQuote = '基本功扎实，老街坊吃着顺口。';

  if (r.isDarkCuisine) {
    bridgeTag = '风味冲突';
    localQuote = '味道层次打架了，建议换个更柔和的配料或火候。';
    tradQuote = '这道太出格了，街坊一时半会儿接受不了。';
  } else if (r.isFusion && flavor.spicy >= 2 && (r.twist === 'cheese' || r.twist === 'pineapple')) {
    bridgeTag = '味蕾桥梁菜';
    localQuote = `${r.twist === 'cheese' ? '芝士' : '煎菠萝'}刚好缓和了川菜辣口，本地客很容易入门，值 $${r.price + 1}！`;
    tradQuote = '虽做了改良，但底味和锅气还在，带外国朋友来吃挺合适。';
  } else if (r.isFusion && r.localScore >= 5) {
    bridgeTag = '本地人气菜';
    localQuote = `外脆内香又照顾了本地口味，今晚挂上黑板肯定抢手！`;
    tradQuote = '做法巧，不油腻，年轻人应该会很喜欢。';
  } else if (!r.isFusion && flavor.spicy >= 4) {
    bridgeTag = '正宗川湘味';
    localQuote = '辣度偏高，熟客或能吃辣的人会爱，定价别太激进。';
    tradQuote = '这麻香和锅气太正了，跟在国内巷子口吃的一样！';
  } else if (!r.isFusion) {
    bridgeTag = '地道老味道';
    localQuote = '干净顺口、老少咸宜，适合做今晚走量稳胆菜。';
    tradQuote = '清清爽爽见功夫，老乡进门就认这一口。';
  } else {
    bridgeTag = '跨界试水';
    localQuote = '搭配挺有意思，摆上黑板可以看看今晚街坊反响。';
    tradQuote = '中式底子稳，稍微收点汁会更入味。';
  }

  return {
    recipeId: r.id,
    recipeName: r.name,
    bridgeTag,
    flavor,
    localTaster: '克洛伊（本地口）',
    localQuote,
    tradTaster: '林阿婆（老乡口）',
    tradQuote,
    suggestedPrice: r.isDarkCuisine ? Math.max(12, r.price - 2) : r.price,
  };
}

// Legacy catalog export so dish viewer & verification tools stay 100% compatible
export const DISH_CATALOG: RecipeDef[] = [
  ...STARTER_RECIPES,
  evaluateFusionRecipe('bao', 'choco', 'steam'),
  evaluateFusionRecipe('mantou', 'icecream', 'fry'),
];

function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createFriedRiceTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#efe2be';
  ctx.fillRect(0, 0, 256, 256);

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext('2d')!;
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 256, 256);

  const rand = seeded(4099);
  // Individual plump rice grains!
  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const ang = rand() * Math.PI * 2;
    const shade = Math.floor(234 + rand() * 20);
    const gold = rand() > 0.65;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = gold ? '#f4cd58' : `rgb(${shade}, ${shade - 10}, ${shade - 32})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.2, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    bctx.save();
    bctx.translate(x, y);
    bctx.rotate(ang);
    bctx.fillStyle = '#d8d8d8';
    bctx.beginPath();
    bctx.ellipse(0, 0, 4.8, 2.2, 0, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  }
  // Tiny vibrant green peas, diced ham, and scallion flecks
  for (let i = 0; i < 65; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const pick = i % 3;
    ctx.fillStyle = pick === 0 ? '#4e9139' : pick === 1 ? '#d46c56' : '#f2c230';
    ctx.beginPath();
    ctx.arc(x, y, pick === 2 ? 4.5 : 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  const bump = new THREE.CanvasTexture(b);
  bump.needsUpdate = true;
  return { map, bump };
}

export class DishComposer {
  private assets: AssetBank;
  private vinegarDipMat: THREE.MeshPhysicalMaterial;
  private chiliOilMat: THREE.MeshPhysicalMaterial;
  private kungPaoGlazeMat: THREE.MeshPhysicalMaterial;
  private honeyGlazeMat: THREE.MeshPhysicalMaterial;
  private caramelChiliMat: THREE.MeshPhysicalMaterial;
  private cheeseGlossMat: THREE.MeshPhysicalMaterial;
  private chocoGlossMat: THREE.MeshPhysicalMaterial;
  private friedRiceMat: THREE.MeshStandardMaterial;

  constructor(assets: AssetBank) {
    this.assets = assets;
    this.vinegarDipMat = new THREE.MeshPhysicalMaterial({
      color: 0x38120a,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    this.chiliOilMat = new THREE.MeshPhysicalMaterial({
      color: 0xa61e0d,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.10,
      reflectivity: 0.9,
    });
    this.kungPaoGlazeMat = new THREE.MeshPhysicalMaterial({
      color: 0x7a2b10,
      roughness: 0.18,
      clearcoat: 0.95,
      clearcoatRoughness: 0.14,
    });
    this.honeyGlazeMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9841e,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    });
    this.caramelChiliMat = new THREE.MeshPhysicalMaterial({
      color: 0xb23e14,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.10,
    });
    this.cheeseGlossMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4b62a,
      roughness: 0.22,
      clearcoat: 0.82,
      clearcoatRoughness: 0.18,
    });
    this.chocoGlossMat = new THREE.MeshPhysicalMaterial({
      color: 0x33160d,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.10,
    });

    const frTex = createFriedRiceTexture();
    this.friedRiceMat = new THREE.MeshStandardMaterial({
      map: frTex.map,
      bumpMap: frTex.bump,
      bumpScale: 0.008,
      roughness: 0.42,
    });
  }

  private clonePart(key: string): THREE.Object3D {
    const src = this.assets.dishParts[key];
    if (!src) {
      return new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.02, 0.02),
        new THREE.MeshStandardMaterial({ color: 0xcc8844 })
      );
    }
    const c = src.clone(true);
    c.position.set(0, 0, 0);
    c.rotation.set(0, 0, 0);
    c.scale.set(1, 1, 1);
    return c;
  }

  private overrideMat(obj: THREE.Object3D, mat: THREE.Material) {
    obj.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        (o as THREE.Mesh).material = mat;
      }
    });
  }

  public compose(
    dishId: DishId,
    overrides?: { container?: ContainerType; topping?: ToppingType; recipe?: RecipeDef }
  ): THREE.Group {
    const recipe =
      overrides?.recipe ??
      DISH_CATALOG.find((d) => d.id === dishId) ??
      STARTER_RECIPES[0];
    return this.composeRecipe(recipe, overrides?.container, overrides?.topping);
  }

  public composeRecipe(
    recipe: RecipeDef,
    containerOverride?: ContainerType,
    toppingOverride?: ToppingType
  ): THREE.Group {
    const container = containerOverride ?? recipe.container;
    const twist: TwistKind =
      toppingOverride && toppingOverride !== 'none'
        ? (toppingOverride === 'chili' ? 'classic' : toppingOverride)
        : recipe.twist;
    const extraChili = toppingOverride === 'chili';

    const seedNum =
      recipe.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) * 31 +
      container.length * 13 +
      twist.length * 7;
    const rand = seeded(seedNum);

    const group = new THREE.Group();
    group.name = `Dish_${recipe.id}`;

    // 1. Container Layer (Blue-rim plate, Red-rim bowl, Slate platter, or Mini Bamboo Steamer!)
    let baseY = 0.015;
    let spreadR = 0.068;
    if (container === 'bowl') {
      group.add(this.clonePart('bowl_ceramic'));
      baseY = 0.036;
      spreadR = 0.056;
    } else if (container === 'slate') {
      group.add(this.clonePart('plate_slate'));
      baseY = 0.016;
      spreadR = 0.072;
    } else if (container === 'bamboo') {
      group.add(this.clonePart('plate_bamboo'));
      baseY = 0.017;
      spreadR = 0.058;
    } else {
      group.add(this.clonePart('plate_ceramic'));
      baseY = 0.014;
      spreadR = 0.070;
    }

    // 2. Glossy Clearcoat Sauce Pool Layer
    if (recipe.base === 'mapo' || recipe.base === 'kung_pao' || extraChili) {
      const sMat =
        recipe.base === 'mapo' || extraChili ? this.chiliOilMat : this.kungPaoGlazeMat;
      const puddleR = container === 'bowl' ? 0.075 : 0.078;
      const puddle = new THREE.Mesh(
        new THREE.CylinderGeometry(puddleR, puddleR * 0.92, 0.006, 24),
        sMat
      );
      puddle.position.y = baseY + (container === 'bowl' ? 0.015 : 0.002);
      group.add(puddle);
    }

    // 3. Sculpted Core Dish Base
    if (recipe.base === 'kung_pao') {
      for (let i = 0; i < 16; i++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * spreadR * 0.85;
        const p = this.clonePart('chicken_chunk');
        p.position.set(Math.cos(a) * r, baseY + 0.006 + (1 - r / spreadR) * 0.022, Math.sin(a) * r);
        p.rotation.set((rand() - 0.5) * 0.7, rand() * Math.PI * 2, (rand() - 0.5) * 0.7);
        p.scale.setScalar(1.0 + rand() * 0.35);
        group.add(p);
      }
      for (let i = 0; i < 12; i++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * spreadR * 0.90;
        const n = this.clonePart('peanut_piece');
        n.position.set(Math.cos(a) * r, baseY + 0.017 + (1 - r / spreadR) * 0.018, Math.sin(a) * r);
        n.rotation.set(rand(), rand() * 6, rand());
        group.add(n);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rand() * 0.5;
        const r = 0.02 + rand() * spreadR * 0.65;
        const ch = this.clonePart('chili_piece');
        ch.position.set(Math.cos(a) * r, baseY + 0.024, Math.sin(a) * r);
        ch.rotation.set(0.2, rand() * Math.PI * 2, 0.2);
        group.add(ch);
      }
      this.scatterPart(group, 'scallion_ring', 11, baseY + 0.030, spreadR * 0.68, rand);
    } else if (recipe.base === 'mapo') {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + rand() * 0.35;
        const r = i < 4 ? 0.016 : 0.036 + rand() * 0.024;
        const tf = this.clonePart('tofu_cube');
        tf.position.set(Math.cos(a) * r, baseY + 0.013 + (i < 4 ? 0.010 : 0.002), Math.sin(a) * r);
        tf.rotation.set((rand() - 0.5) * 0.32, rand() * Math.PI, (rand() - 0.5) * 0.32);
        tf.scale.setScalar(0.92 + rand() * 0.24);
        group.add(tf);
      }
      // Savory spiced pork mince crumbles scattered over tofu & chili oil!
      this.scatterPart(group, 'mince_bit', 16, baseY + 0.025, 0.056, rand);
      for (let i = 0; i < 5; i++) {
        const a = rand() * Math.PI * 2;
        const r = rand() * 0.048;
        const ch = this.clonePart('chili_piece');
        ch.position.set(Math.cos(a) * r, baseY + 0.029, Math.sin(a) * r);
        ch.rotation.y = rand() * Math.PI * 2;
        ch.scale.setScalar(0.85);
        group.add(ch);
      }
      this.scatterPart(group, 'scallion_ring', 14, baseY + 0.033, 0.052, rand);
    } else if (recipe.base === 'rice') {
      const mound = this.clonePart('rice_mound');
      this.overrideMat(mound, this.friedRiceMat);
      mound.position.y = baseY + (container === 'bowl' ? 0.006 : 0.0);
      mound.scale.setScalar(container === 'bowl' ? 1.06 : 1.14);
      group.add(mound);
      for (let i = 0; i < 16; i++) {
        const phi = rand() * Math.PI * 0.42;
        const theta = rand() * Math.PI * 2;
        const rad = 0.068;
        const eg = this.clonePart('egg_bit');
        eg.position.set(
          Math.sin(phi) * Math.cos(theta) * rad,
          baseY + 0.012 + Math.cos(phi) * 0.052,
          Math.sin(phi) * Math.sin(theta) * rad
        );
        eg.rotation.set(rand(), rand() * 6, rand());
        group.add(eg);
      }
      for (let i = 0; i < 14; i++) {
        const phi = rand() * Math.PI * 0.40;
        const theta = rand() * Math.PI * 2;
        const rad = 0.068;
        const sc = this.clonePart('scallion_ring');
        sc.position.set(
          Math.sin(phi) * Math.cos(theta) * rad,
          baseY + 0.014 + Math.cos(phi) * 0.053,
          Math.sin(phi) * Math.sin(theta) * rad
        );
        sc.rotation.set((rand() - 0.5) * 0.5, rand() * 6, (rand() - 0.5) * 0.5);
        group.add(sc);
      }
    } else if (recipe.base === 'dumpling') {
      const isFried = recipe.method === 'fry' || recipe.method === 'wok';
      const partKey = isFried ? 'dumpling_fried' : 'dumpling_boiled';
      const count = 6;
      const ringR = container === 'bowl' || container === 'bamboo' ? 0.046 : 0.070;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + 0.25;
        const d = this.clonePart(partKey);
        d.position.set(Math.cos(a) * ringR, baseY + 0.004, Math.sin(a) * ringR);
        d.rotation.set(0.14, -a + Math.PI / 2, 0);
        d.scale.setScalar(1.12);
        group.add(d);
      }
      if (!isFried && twist === 'classic') {
        const saucer = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.018, 0.012, 16),
          new THREE.MeshStandardMaterial({ color: 0xf4efe5, roughness: 0.20 })
        );
        saucer.position.y = baseY + 0.008;
        group.add(saucer);
        const dip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.017, 0.004, 16), this.vinegarDipMat);
        dip.position.y = baseY + 0.013;
        group.add(dip);
      } else {
        const centerD = this.clonePart(partKey);
        centerD.position.set(0, baseY + 0.012, 0);
        centerD.rotation.set(0.12, 0.5, 0.06);
        centerD.scale.setScalar(1.08);
        group.add(centerD);
      }
    } else if (recipe.base === 'bao') {
      const positions = [
        [0, 0],
        [-0.052, -0.024],
        [0.052, -0.024],
        [-0.044, 0.036],
        [0.044, 0.036],
      ];
      positions.forEach(([bx, bz], i) => {
        const bun = this.clonePart('bao_bun');
        bun.position.set(bx, baseY, bz);
        bun.scale.setScalar(1.08);
        group.add(bun);
        if (twist === 'choco') {
          const choco = this.clonePart('choco_drop');
          this.overrideMat(choco, this.chocoGlossMat);
          choco.position.set(bx, baseY + 0.036, bz);
          choco.scale.set(1.12, 1.0, 1.12);
          group.add(choco);
          if (i === 0) {
            const leaf = this.clonePart('scallion_ring');
            leaf.position.set(bx + 0.008, baseY + 0.046, bz);
            leaf.scale.setScalar(1.3);
            group.add(leaf);
          }
        }
      });
    } else if (recipe.base === 'mantou') {
      for (const mx of [-0.046, 0.046]) {
        const bun = this.clonePart('mantou_bun');
        bun.position.set(mx, baseY, 0);
        bun.rotation.y = mx < 0 ? 0.14 : -0.16;
        group.add(bun);
      }
    }

    // 4. Fusion Twist / Garnish Layer (Works on ANY Base!)
    const topY =
      baseY +
      (recipe.base === 'rice'
        ? 0.048
        : recipe.base === 'mantou'
        ? 0.040
        : recipe.base === 'bao'
        ? 0.038
        : 0.024);

    if (twist === 'cheese') {
      const melt = this.clonePart('cheese_melt');
      this.overrideMat(melt, this.cheeseGlossMat);
      melt.position.set(0, topY - 0.005, 0);
      melt.scale.set(0.62, 0.62, 0.62);
      group.add(melt);
      const drizzle = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.0042, 8, 24), this.cheeseGlossMat);
      drizzle.rotation.x = Math.PI / 2;
      drizzle.position.y = topY + 0.004;
      group.add(drizzle);
      this.scatterPart(group, 'scallion_ring', 9, topY + 0.011, 0.052, rand);
    } else if (twist === 'pineapple') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const r = i === 0 ? 0.008 : 0.038 + rand() * 0.014;
        const pin = this.clonePart('pineapple_chunk');
        pin.position.set(Math.cos(a) * r, topY + 0.004 + (i === 0 ? 0.007 : 0), Math.sin(a) * r);
        pin.rotation.set((rand() - 0.5) * 0.45, a + 0.6, (rand() - 0.5) * 0.35);
        pin.scale.setScalar(1.12);
        group.add(pin);
      }
    } else if (twist === 'choco' && recipe.base !== 'bao') {
      for (let i = 0; i < 3; i++) {
        const ch = this.clonePart('choco_drop');
        this.overrideMat(ch, this.chocoGlossMat);
        const a = (i / 3) * Math.PI * 2;
        ch.position.set(Math.cos(a) * 0.028, topY + 0.004, Math.sin(a) * 0.028);
        ch.scale.set(1.5, 1.1, 1.5);
        group.add(ch);
      }
    } else if (twist === 'icecream') {
      const xs = recipe.base === 'mantou' ? [-0.046, 0.046] : [0];
      for (const mx of xs) {
        const scoop = this.clonePart('icecream_scoop');
        scoop.position.set(mx, topY - 0.002, 0);
        scoop.scale.setScalar(recipe.base === 'mantou' ? 0.96 : 1.12);
        group.add(scoop);

        const drizzle = new THREE.Mesh(new THREE.TorusGeometry(0.020, 0.0038, 8, 18), this.caramelChiliMat);
        drizzle.rotation.x = Math.PI / 2;
        drizzle.position.set(mx, topY + 0.034, 0);
        group.add(drizzle);

        const chili = this.clonePart('chili_piece');
        chili.position.set(mx + 0.006, topY + 0.048, 0.004);
        chili.scale.setScalar(0.75);
        group.add(chili);
      }
    } else if (twist === 'bacon') {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const bc = this.clonePart('bacon_strip');
        bc.position.set(Math.cos(a) * 0.024, topY + 0.004 + (i % 2) * 0.004, Math.sin(a) * 0.024);
        bc.rotation.set(0.15, a + 0.8, 0.08);
        group.add(bc);
      }
      const maple = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.003, 8, 20), this.honeyGlazeMat);
      maple.rotation.x = Math.PI / 2;
      maple.position.y = topY + 0.012;
      group.add(maple);
      this.scatterPart(group, 'scallion_ring', 6, topY + 0.013, 0.042, rand);
    }

    if (extraChili) {
      for (let i = 0; i < 4; i++) {
        const a = rand() * Math.PI * 2;
        const r = 0.015 + rand() * 0.035;
        const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.004, 12), this.chiliOilMat);
        drop.position.set(Math.cos(a) * r, topY + 0.002, Math.sin(a) * r);
        group.add(drop);
        const ch = this.clonePart('chili_piece');
        ch.position.set(Math.cos(a + 0.4) * r, topY + 0.006, Math.sin(a + 0.4) * r);
        ch.rotation.y = rand() * Math.PI;
        group.add(ch);
      }
    }

    return this.mergeGroupByMaterial(group);
  }

  private mergeGroupByMaterial(group: THREE.Group): THREE.Group {
    group.updateMatrixWorld(true);
    const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
        g.applyMatrix4(mesh.matrixWorld);
        if (!g.attributes.normal) g.computeVertexNormals();
        const arr = buckets.get(mat) ?? [];
        arr.push(g);
        buckets.set(mat, arr);
      }
    });
    const merged = new THREE.Group();
    merged.name = group.name;
    for (const [mat, geos] of buckets.entries()) {
      const hasUv = geos.every((g) => Boolean(g.attributes.uv));
      let totalVerts = 0;
      for (const g of geos) totalVerts += g.attributes.position.count;
      const pos = new Float32Array(totalVerts * 3);
      const nor = new Float32Array(totalVerts * 3);
      const uvs = hasUv ? new Float32Array(totalVerts * 2) : null;
      let off3 = 0;
      let off2 = 0;
      for (const g of geos) {
        const p = g.attributes.position.array as Float32Array;
        const n = g.attributes.normal.array as Float32Array;
        pos.set(p, off3);
        nor.set(n, off3);
        off3 += p.length;
        if (uvs && g.attributes.uv) {
          const u = g.attributes.uv.array as Float32Array;
          uvs.set(u, off2);
          off2 += u.length;
        }
        g.dispose();
      }
      const outGeo = new THREE.BufferGeometry();
      outGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      outGeo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      if (uvs) outGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      const m = new THREE.Mesh(outGeo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      merged.add(m);
    }
    return merged;
  }

  private scatterPart(
    parent: THREE.Group,
    key: string,
    count: number,
    y: number,
    radius: number,
    rand: () => number
  ) {
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * radius;
      const p = this.clonePart(key);
      p.position.set(Math.cos(a) * r, y + (rand() - 0.5) * 0.004, Math.sin(a) * r);
      p.rotation.y = rand() * Math.PI * 2;
      parent.add(p);
    }
  }
}
