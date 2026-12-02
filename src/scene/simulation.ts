import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { AssetBank, CharacterId } from './assets';
import type { DioramaController, StationHit } from './diorama';
import type { AmbientEffects } from './effects';
import type { IconKey } from '../ui/icons';
import {
  DISH_CATALOG,
  DishComposer,
  FUSION_BASES,
  FUSION_TWISTS,
  MARKET_EVENTS,
  STARTER_RECIPES,
  STOCK_CATALOG,
  STREET_EVENTS,
  evaluateFusionRecipe,
  generateTastingFeedback,
  getBaseStockKey,
  getRecipeFormulaIcons,
  getTwistStockKey,
  type BaseKind,
  type ContainerType,
  type DishId,
  type MarketEvent,
  type MethodKind,
  type RecipeDef,
  type StockKey,
  type StreetEventDef,
  type TastingReport,
  type ToppingType,
  type TwistKind,
} from './dishes';
import { createExpressionBank, type ExpressionBank, type ExpressionId } from './expressions';
import { sfx } from '../audio/sfx';

export type DayPhase = 'day_prep' | 'evening_service' | 'closing';
export type SousRole = 'cook' | 'support';
export type WaiterRole = 'serve' | 'hospitality';

export type StationAction =
  | { kind: 'take_order'; tableIndex: number }
  | { kind: 'select_ticket'; ticketId: string }
  | { kind: 'fire_ticket'; ticketId: string }
  | { kind: 'wok_interact'; wokIndex: number }
  | { kind: 'serve_pass'; passId: string }
  | { kind: 'checkout'; tableIndex: number }
  | { kind: 'takeout_accept' }
  | { kind: 'takeout_serve'; passId: string }
  | { kind: 'wash_sink' }
  | { kind: 'restock_fridge' }
  | { kind: 'pour_tea'; tableIndex: number }
  | { kind: 'pickup_supply_crate' }
  | { kind: 'pickup_parcel' }
  | { kind: 'toggle_chalkboard' }
  | { kind: 'morning_prep' }
  | { kind: 'open_street_event' }
  | { kind: 'open_tasting_lab' }
  | { kind: 'open_chinatown_stall' }
  | { kind: 'open_farm_stall' }
  | { kind: 'pre_steam_batch' }
  | { kind: 'collect_street_cart' };

export interface SpatialBubbleData {
  id: string;
  worldPos: THREE.Vector3;
  text: string;
  textHtml?: string;
  subtext?: string;
  subIcon?: IconKey;
  icon: IconKey;
  visible: boolean;
  mood?: 'normal' | 'shock' | 'yum' | 'spicy' | 'action' | 'urgent' | 'gold' | 'serve';
  action?: StationAction;
  secondaryAction?: { icon: IconKey; label: string; action: StationAction };
  progress?: number;
  sweetSpot?: [number, number];
  inSweetSpot?: boolean;
}

export interface FloatingPopup {
  id: string;
  worldPos: THREE.Vector3;
  icon?: IconKey;
  text: string;
  color: 'gold' | 'green' | 'red';
  age: number;
}

export interface PendingTicket {
  id: string;
  targetType: 'table' | 'takeout';
  tableIndex: number;
  label: string;
  recipe: RecipeDef;
  formulaIcons: string;
  isCustom?: boolean;
  customNote?: string;
}

export type HealthGrade = 'A' | 'B' | 'C';

export interface RegularProfile {
  charId: CharacterId;
  name: string;
  role: string;
  palateLabel: string;
  palate: 'fusion' | 'mild' | 'value' | 'trad';
  visits: number;
  stars: number; // 0..3
}

export interface DaySummary {
  day: number;
  served: number;
  wokHei: number;
  wrongCount: number;
  missed: number;
  grossRevenue: number;
  tips: number;
  stockSpent: number;
  spoiledUnits: number;
  rent: number;
  netProfit: number;
  cashAfter: number;
  tradRep: number;
  localRep: number;
  healthGrade: HealthGrade;
  hygieneScore: number;
  regularStarsTotal: number;
  topDishName: string;
  eventBonusNote?: string;
}

export interface UpgradeFlags {
  kitchenUpgraded: boolean;
  expandedTables: boolean;
  bistroChairs: boolean;
  takeoutUpgraded: boolean;
  dishwasher: boolean;
  teaDispenser: boolean;
  autoRestock: boolean;
  bambooSteamer: boolean;
  patioSeating: boolean;
  streetCart: boolean;
}

export interface GameHudState {
  mode: 'service' | 'showcase';
  dayPhase: DayPhase;
  day: number;
  dayProgress: number;
  clockText: string;
  cash: number;
  tradRep: number;
  localRep: number;
  servedToday: number;
  wokHeiToday: number;
  cleanPlates: number;
  maxPlates: number;
  dirtyPlates: number;
  hygieneScore: number;
  healthGrade: HealthGrade;
  inspectionActive: boolean;
  inspectionSec: number;
  preppedDishesLeft: number;
  steamerStock: number;
  streetCartCash: number;
  unlockedBases: BaseKind[];
  unlockedTwists: TwistKind[];
  sousRole: SousRole;
  waiterRole: WaiterRole;
  streetEvent: StreetEventDef | null;
  streetEventResolved: boolean;
  streetEventChoiceText: string | null;
  activeMenuCount: number;
  maxActiveMenu: number;
  eveningBuffTags: string[];
  regulars: RegularProfile[];
  stock: Record<StockKey, number>;
  market: MarketEvent;
  pendingTickets: PendingTicket[];
  selectedTicketId: string | null;
  freeWoks: number;
  passCount: number;
  dayOver: boolean;
  prepPhase: boolean;
  summary: DaySummary | null;
}

interface BoneEntry {
  bone: THREE.Bone;
  restQuat: THREE.Quaternion;
  restPos: THREE.Vector3;
  curX: number;
  curY: number;
  curZ: number;
}

interface SkinnedRig {
  root: THREE.Object3D;
  bones: Record<string, BoneEntry>;
  contactShadow: THREE.Mesh;
  curHipsDrop: number;
}

const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _tmpQuat = new THREE.Quaternion();

let _clayBumpTex: THREE.CanvasTexture | null = null;
function getClayBumpTexture(): THREE.CanvasTexture {
  if (_clayBumpTex) return _clayBumpTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(256, 256);
  const d = img.data;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < d.length; i += 4) {
    const px = (i / 4) % 256;
    const py = Math.floor(i / 4 / 256);
    const wave = Math.sin(px * 0.22) * Math.cos(py * 0.22) * 14;
    const grain = (rand() - 0.5) * 44;
    const v = Math.max(0, Math.min(255, Math.round(128 + wave + grain)));
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  _clayBumpTex = tex;
  return tex;
}

let _contactShadowMat: THREE.MeshBasicMaterial | null = null;
function getContactShadowMaterial(): THREE.MeshBasicMaterial {
  if (_contactShadowMat) return _contactShadowMat;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(34, 24, 16, 0.50)');
  g.addColorStop(0.48, 'rgba(34, 24, 16, 0.26)');
  g.addColorStop(0.82, 'rgba(34, 24, 16, 0.08)');
  g.addColorStop(1.0, 'rgba(34, 24, 16, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  _contactShadowMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  return _contactShadowMat;
}

const _contactShadowGeo = new THREE.PlaneGeometry(1, 1);

function extractSkinnedRig(model: THREE.Object3D): SkinnedRig {
  const bones: Record<string, BoneEntry> = {};
  const clayBump = getClayBumpTexture();

  model.traverse((o) => {
    if ((o as THREE.Bone).isBone) {
      const b = o as THREE.Bone;
      bones[b.name] = {
        bone: b,
        restQuat: b.quaternion.clone(),
        restPos: b.position.clone(),
        curX: 0,
        curY: 0,
        curZ: 0,
      };
    }
    if ((o as THREE.Mesh).isMesh) {
      const mesh = o as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m || m.name.startsWith('mat_face')) return;
        const sm = m as THREE.MeshStandardMaterial;
        if (sm.isMeshStandardMaterial && !sm.userData._clayEnhanced) {
          sm.userData._clayEnhanced = true;
          const isShoeOrLeather = /shoe|sole|leather|boot|glasses|strap|handbag|belt/i.test(sm.name);
          const isSkin = /skin|nose/i.test(sm.name);
          const isHair = /hair|mustache/i.test(sm.name);
          sm.bumpMap = clayBump;
          sm.bumpScale = isSkin ? 0.0012 : isHair ? 0.0020 : isShoeOrLeather ? 0.0022 : 0.0036;
          sm.envMapIntensity = isShoeOrLeather ? 0.85 : 0.45;
          if (sm.color.r > 0.92 && sm.color.g > 0.92 && sm.color.b > 0.92) {
            sm.color.setRGB(0.93, 0.90, 0.86);
          }
          sm.needsUpdate = true;
        }
      });
    }
  });

  const contactShadow = new THREE.Mesh(_contactShadowGeo, getContactShadowMaterial());
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.006, 0.02);
  contactShadow.scale.set(0.54, 0.42, 1);
  contactShadow.renderOrder = 2;
  model.add(contactShadow);

  return { root: model, bones, contactShadow, curHipsDrop: 0 };
}

function setBoneDelta(
  entry: BoneEntry | undefined,
  rx: number,
  ry: number,
  rz: number,
  lerp: number,
  inParentSpace = true
) {
  if (!entry) return;
  entry.curX = THREE.MathUtils.lerp(entry.curX, rx, lerp);
  entry.curY = THREE.MathUtils.lerp(entry.curY, ry, lerp);
  entry.curZ = THREE.MathUtils.lerp(entry.curZ, rz, lerp);
  _tmpEuler.set(entry.curX, entry.curY, entry.curZ, 'XYZ');
  _tmpQuat.setFromEuler(_tmpEuler);
  if (inParentSpace) {
    entry.bone.quaternion.copy(_tmpQuat).multiply(entry.restQuat);
  } else {
    entry.bone.quaternion.copy(entry.restQuat).multiply(_tmpQuat);
  }
}

type PoseMode =
  | 'idle'
  | 'walk'
  | 'sit_wait'
  | 'sit_eat'
  | 'sit_shock'
  | 'sit_yum'
  | 'cook'
  | 'scrub'
  | 'reach'
  | 'carry_walk'
  | 'wait';

function applySkinnedPose(rig: SkinnedRig, mode: PoseMode, phase: number, dt: number) {
  const lerp = Math.min(1, dt * 12);
  const B = rig.bones;
  const isSeated = mode === 'sit_eat' || mode === 'sit_shock' || mode === 'sit_yum' || mode === 'sit_wait';

  rig.contactShadow.position.z = THREE.MathUtils.lerp(rig.contactShadow.position.z, isSeated ? 0.24 : 0.02, lerp);
  rig.contactShadow.scale.x = THREE.MathUtils.lerp(rig.contactShadow.scale.x, isSeated ? 0.42 : 0.54, lerp);
  rig.contactShadow.scale.y = THREE.MathUtils.lerp(rig.contactShadow.scale.y, isSeated ? 0.34 : 0.42, lerp);

  let hipsDrop = 0;
  let spineX = 0, spineY = 0, spineZ = 0;
  let headX = 0, headY = 0, headZ = 0;
  let uaLX = 0, uaLZ = 0.08, laLX = 0;
  let uaRX = 0, uaRZ = -0.08, laRX = 0;
  let thLX = 0, thRX = 0, shLX = 0, shRX = 0;

  if (mode === 'walk' || mode === 'carry_walk') {
    const s = Math.sin(phase * 8.4);
    const c = Math.cos(phase * 8.4);
    hipsDrop = -Math.abs(c) * 0.032;
    spineY = -s * 0.09;
    spineZ = s * 0.05;
    headZ = -s * 0.035;
    thLX = -s * 0.54;
    thRX = s * 0.54;
    shLX = Math.max(0, -c) * 0.58;
    shRX = Math.max(0, c) * 0.58;
    if (mode === 'walk') {
      uaLX = s * 0.46;
      uaRX = -s * 0.46;
      laLX = -0.22 - Math.max(0, -s) * 0.22;
      laRX = -0.22 - Math.max(0, s) * 0.22;
    } else {
      uaLX = -0.62;
      uaRX = -0.62;
      laLX = -0.88;
      laRX = -0.88;
    }
  } else if (isSeated) {
    // Calibrated for cozy chubby 1:3.8 stop-motion leg proportions
    hipsDrop = 0.20;
    thLX = -1.46;
    thRX = -1.46;
    shLX = 1.44;
    shRX = 1.44;

    if (mode === 'sit_wait') {
      const wave = Math.sin(phase * 4.2);
      spineX = 0.05;
      headY = Math.sin(phase * 1.4) * 0.16;
      uaLX = -0.28;
      laLX = -0.46;
      uaRX = -1.16 + wave * 0.14;
      uaRZ = -0.20;
      laRX = -0.52 + wave * 0.18;
    } else if (mode === 'sit_shock') {
      const tremble = Math.sin(phase * 24.0) * 0.06;
      spineX = -0.14;
      headX = -0.09;
      headY = tremble;
      headZ = Math.sin(phase * 14.0) * 0.07;
      uaLX = -1.24;
      uaRX = -1.24;
      uaLZ = 0.12;
      uaRZ = -0.12;
      laLX = -1.14;
      laRX = -1.14;
    } else if (mode === 'sit_yum') {
      const bounce = Math.abs(Math.sin(phase * 6.5));
      hipsDrop = 0.20 - bounce * 0.035;
      spineX = 0.06;
      headZ = Math.sin(phase * 6.5) * 0.14;
      headX = -0.05;
      uaLX = -0.76 - bounce * 0.20;
      uaRX = -0.76 - bounce * 0.20;
      uaLZ = 0.22;
      uaRZ = -0.22;
      laLX = -0.82;
      laRX = -0.82;
    } else {
      const eatWave = Math.sin(phase * 2.5);
      spineX = 0.10 + Math.max(0, eatWave) * 0.06;
      headX = 0.15 + Math.max(0, eatWave) * 0.10;
      headY = Math.sin(phase * 0.9) * 0.15;
      uaLX = -0.44;
      laLX = -0.64;
      uaRX = -0.64 - Math.max(0, eatWave) * 0.34;
      laRX = -0.76 - Math.max(0, eatWave) * 0.34;
    }
  } else if (mode === 'cook') {
    const stir = Math.sin(phase * 7.6);
    const toss = Math.sin(phase * 3.8);
    hipsDrop = 0.02 - Math.abs(toss) * 0.024;
    spineX = 0.14;
    spineY = stir * 0.14;
    headX = 0.14;
    headZ = stir * 0.05;
    uaLX = -0.78 + toss * 0.22;
    laLX = -0.68 + toss * 0.24;
    uaRX = -0.84 - stir * 0.30;
    laRX = -0.72 + stir * 0.36;
  } else if (mode === 'scrub') {
    // Energetic Airplane-Chefs style two-handed dish scrubbing at the 3D Sink!
    const scrub = Math.sin(phase * 15.0);
    hipsDrop = 0.04;
    spineX = 0.22;
    spineY = scrub * 0.08;
    headX = 0.28;
    uaLX = -0.88 + scrub * 0.18;
    laLX = -0.72 - scrub * 0.22;
    uaRX = -0.88 - scrub * 0.18;
    laRX = -0.72 + scrub * 0.22;
  } else if (mode === 'reach') {
    // Reaching into Fridge or sliding dish onto Pass Counter!
    spineX = 0.12;
    headX = -0.04;
    uaLX = -1.05;
    laLX = -0.45;
    uaRX = -1.05;
    laRX = -0.45;
  } else if (mode === 'wait') {
    const breath = Math.sin(phase * 2.2);
    hipsDrop = -breath * 0.008;
    headY = Math.sin(phase * 1.1) * 0.20;
    uaLX = -0.06;
    uaRX = -0.06;
    laLX = -0.16;
    laRX = -0.16;
  } else {
    const breath = Math.sin(phase * 2.1);
    hipsDrop = -breath * 0.007;
    headY = Math.sin(phase * 0.8) * 0.12;
    laLX = -0.14;
    laRX = -0.14;
  }

  rig.curHipsDrop = THREE.MathUtils.lerp(rig.curHipsDrop, hipsDrop, lerp);
  if (B.hips) {
    B.hips.bone.position.y = B.hips.restPos.y - rig.curHipsDrop;
  }

  setBoneDelta(B.spine, spineX, spineY, spineZ, lerp, true);
  setBoneDelta(B.head, headX, headY, headZ, lerp, true);
  setBoneDelta(B.upper_arm_L, uaLX, 0, uaLZ, lerp, true);
  setBoneDelta(B.lower_arm_L, laLX, 0, 0, lerp, false);
  setBoneDelta(B.upper_arm_R, uaRX, 0, uaRZ, lerp, true);
  setBoneDelta(B.lower_arm_R, laRX, 0, 0, lerp, false);
  setBoneDelta(B.thigh_L, thLX, 0, 0, lerp, true);
  setBoneDelta(B.shin_L, shLX, 0, 0, lerp, false);
  setBoneDelta(B.thigh_R, thRX, 0, 0, lerp, true);
  setBoneDelta(B.shin_R, shRX, 0, 0, lerp, false);
}

function moveAlongPath(
  pos: THREE.Vector3,
  rotY: { value: number },
  waypoints: THREE.Vector3[],
  idx: { value: number },
  speed: number,
  dt: number
): boolean {
  if (idx.value >= waypoints.length) return true;
  const target = waypoints[idx.value];
  const dx = target.x - pos.x;
  const dz = target.z - pos.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.06) {
    pos.x = target.x;
    pos.z = target.z;
    idx.value += 1;
    return idx.value >= waypoints.length;
  }
  const step = Math.min(dist, speed * dt);
  pos.x += (dx / dist) * step;
  pos.z += (dz / dist) * step;
  const desiredRot = Math.atan2(dx, dz);
  let diff = desiredRot - rotY.value;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  rotY.value += diff * Math.min(1, dt * 10);
  return false;
}

const V = (x: number, z: number) => new THREE.Vector3(x, 0, z);

interface ActiveCookOrder {
  id: string;
  targetType: 'table' | 'takeout';
  tableIndex: number;
  expectedRecipe: RecipeDef;
  cookedRecipe: RecipeDef;
  matched: boolean;
  cookedBySous?: boolean;
}

interface WokSlot {
  index: number;
  worldPos: THREE.Vector3;
  order: ActiveCookOrder | null;
  progress: number;
}

interface PassDish {
  id: string;
  order: ActiveCookOrder;
  wokHei: boolean;
  burnt: boolean;
}

interface CheckoutItem {
  tableIndex: number;
  amount: number;
  tip: number;
  wokHei: boolean;
  dishName?: string;
}

interface CustomerAgent {
  id: string;
  charId: CharacterId;
  prefersFusion: boolean;
  rig: SkinnedRig;
  tableIndex: number;
  seatIndex: number;
  recipe: RecipeDef;
  state: 'outside' | 'entering' | 'ready_order' | 'waiting_food' | 'eating' | 'leaving' | 'day_taster' | 'street_visitor';
  timer: number;
  patience: number;
  maxPatience: number;
  teaServed: boolean;
  phase: number;
  waypoints: THREE.Vector3[];
  wpIdx: { value: number };
  rotY: { value: number };
  expr: ExpressionId;
  reactMode: 'none' | 'shock' | 'yum' | 'spicy';
  reactTimer: number;
  reactQuote: string;
  reactNextMode: 'yum' | 'spicy';
  reactNextQuote: string;
  servedWokHei: boolean;
  servedBurnt: boolean;
  servedMatched: boolean;
  servedActual: RecipeDef;
  isCustomRequest?: boolean;
  customRequestNote?: string;
}

let _orderSeq = 1;

export class RestaurantSimulation {
  public group = new THREE.Group();
  private diorama: DioramaController;
  private dishComposer: DishComposer;
  private effects: AmbientEffects;
  private exprBank: ExpressionBank;

  public mode: 'service' | 'showcase' = 'service';
  public dayPhase: DayPhase = 'day_prep';
  public readonly maxActiveMenu = 4;
  // Progressive Pantry Unlocks: start with 3 core Chinese bases + 1 Western twist (cheese) & unlock more at the 3D Market Stalls!
  public unlockedBases = new Set<BaseKind>(['kung_pao', 'mapo', 'dumpling']);
  public unlockedTwists = new Set<TwistKind>(['classic', 'cheese']);
  public recipeBook: RecipeDef[] = [
    STARTER_RECIPES[0], // 宫保鸡丁
    STARTER_RECIPES[1], // 麻婆豆腐
    STARTER_RECIPES[3], // 鲜肉水饺
    STARTER_RECIPES[4], // 芝士脆饺
  ];
  public activeMenu: RecipeDef[] = [
    STARTER_RECIPES[0], // 宫保鸡丁
    STARTER_RECIPES[1], // 麻婆豆腐
    STARTER_RECIPES[3], // 鲜肉水饺
    STARTER_RECIPES[4], // 芝士脆饺
  ];
  public upgrades: UpgradeFlags = {
    kitchenUpgraded: false,
    expandedTables: false,
    bistroChairs: false,
    takeoutUpgraded: false,
    dishwasher: false,
    teaDispenser: false,
    autoRestock: false,
    bambooSteamer: false,
    patioSeating: false,
    streetCart: false,
  };

  // Economy, Inventory, Daily Market, Custom Pricing, Hygiene Inspection & Regulars
  public day = 1;
  public dayTime = 0;
  public readonly dayDuration = 80; // Snappy 80s evening golden rush!
  public cash = 48;
  public tradRep = 62;
  public localRep = 58;
  public dayOver = false;
  public prepPhase = true;
  public lastSummary: DaySummary | null = null;
  public market: MarketEvent = MARKET_EVENTS[0];

  // A+B Boss Management + P5 Living Street Block & Physical Expansions
  public sousRole: SousRole = 'cook';
  public waiterRole: WaiterRole = 'serve';
  public streetEvent: StreetEventDef = STREET_EVENTS[0];
  public streetEventResolved = false;
  public streetEventChoiceText: string | null = null;
  private eventSpicyBonus = false;
  private eventTrafficBoost = false;
  private eventPatienceBoost = false;
  private eventAutoTea = false;
  private eventMagazineTarget = false;
  private dishSales = new Map<string, number>();
  private autoServeTimer = 0;
  private autoHospitalityTimer = 0;
  public steamerStock = 0; // 0..3 pre-steamed dim sum/dumpling/bao/mantou ready for instant serve!
  public streetCartCash = 0;
  private streetCartTimer = 4.5;
  private taxiZ = -6.5;
  private strollers: Array<{
    rig: SkinnedRig;
    x: number;
    zMin: number;
    zMax: number;
    dir: number;
    speed: number;
    phase: number;
    pauseTimer: number;
  }> = [];
  public onUiTrigger?: (trigger: 'open_event' | 'open_lab' | 'open_chinatown' | 'open_farm') => void;

  private priceOverrides = new Map<string, number>();
  public hygieneScore = 92;
  public healthGrade: HealthGrade = 'A';
  private inspectionState: 'idle' | 'active' | 'done' = 'idle';
  private inspectionTimer = 0;
  public regulars: RegularProfile[] = [
    {
      charId: 'customer_a',
      name: '克洛伊',
      role: '社区杂志编辑',
      palateLabel: '偏爱中西融合 · 愿付溢价',
      palate: 'fusion',
      visits: 1,
      stars: 0,
    },
    {
      charId: 'customer_b',
      name: '大卫',
      role: '金融街白领',
      palateLabel: '怕辣赶时间 · 喜清淡/芝士',
      palate: 'mild',
      visits: 1,
      stars: 0,
    },
    {
      charId: 'customer_c',
      name: '小美',
      role: '留学生',
      palateLabel: '爱吃面点 · 看重性价比',
      palate: 'value',
      visits: 1,
      stars: 0,
    },
    {
      charId: 'customer_d',
      name: '林阿婆',
      role: '唐人街老街坊',
      palateLabel: '讲究传统地道 · 喜配热茶',
      palate: 'trad',
      visits: 2,
      stars: 1,
    },
  ];

  // Exterior Street Interactive Events (Wholesale Supply Van, Curbside Crates, Express Parcel & Chalkboard Promo!)
  public streetPromo: 'trad' | 'fusion' = 'trad';
  private vanState: 'hidden' | 'arriving' | 'parked' | 'leaving' = 'parked';
  private vanZ = -0.85;
  public curbCrateReady = true;
  public curbParcelReady = false;
  private parcelSpawnedToday = false;
  private midDayVanSpawned = false;
  public preppedDishesLeft = 0;

  public stock: Record<StockKey, number> = {
    dough: 7,
    protein: 7,
    rice: 6,
    dairy: 5,
    exotic: 5,
  };

  // Plate & Sink Bottleneck + Dynamic 3D Station Animations
  public cleanPlates = 6;
  public maxPlates = 6;
  public dirtyPlates = 0;
  private autoWashTimer = 0;
  private sinkWashTimer = 0;
  private sinkWashPhase = 0;
  private fridgePulseTimer = 0;
  private chefHopTimer = 0;

  // Shift Stats
  private dayServed = 0;
  private dayWokHei = 0;
  private dayWrong = 0;
  private dayMissed = 0;
  private dayGross = 0;
  private dayTips = 0;
  private dayStockSpent = 0;

  // Hands-On Assembly Ticket Queue & Kitchen Stations
  public pendingTickets: PendingTicket[] = [];
  public selectedTicketId: string | null = null;

  private woks: WokSlot[] = [
    { index: 0, worldPos: new THREE.Vector3(-1.35, 2.02, -3.15), order: null, progress: 0 },
    { index: 1, worldPos: new THREE.Vector3(-0.52, 2.02, -3.15), order: null, progress: 0 },
  ];
  private passDishes: PassDish[] = [];
  private checkouts: Map<number, CheckoutItem> = new Map();
  private popups: FloatingPopup[] = [];
  private wokBurstTimer = 0;

  // Staff Rigs + Bustling Kitchen State Machine ("Airplane Chefs" style movement!)
  private chefRig: SkinnedRig;
  private chefPhase = 0;
  private chefRot = { value: Math.PI };
  private chefMischiefTimer = 0;
  private chefTask: 'wok' | 'to_sink' | 'scrub_sink' | 'to_fridge' | 'reach_fridge' | 'to_pass' | 'reach_pass' = 'wok';
  private chefWorkTimer = 0;
  private chefTarget = new THREE.Vector3(-1.35, 0, -2.68);
  private chefTargetRot = Math.PI;

  // Live 3D Sous-Chef Apprentice Xiao-Bao (always visible from Day 1, switches between Auto-Cook & Support!)
  private sousRig: SkinnedRig;
  private sousPhase = 0;
  private sousRot = { value: Math.PI };
  private sousTask: 'idle' | 'to_sink' | 'scrub' | 'to_fridge' | 'reach' | 'to_wok' | 'cook_wok' = 'idle';
  private sousTimer = 0;
  private sousTarget = new THREE.Vector3(-2.65, 0, -2.55);
  private sousTargetRot = Math.PI;
  private sousPendingTicketId: string | null = null;

  // Neighborhood Word-of-Mouth Tip Rush (15s tip boost when Chloe loves a Fusion dish!)
  public viralRushTimer = 0;

  private waiterRig: SkinnedRig;
  private waiterTray: THREE.Group;
  private waiterDishSlot: THREE.Group;
  private waiterState: 'idle' | 'delivering' | 'returning' = 'idle';
  private waiterDelivery: PassDish | null = null;
  private waiterPhase = 0;
  private waiterRot = { value: -Math.PI * 0.5 };
  private waiterWpIdx = { value: 0 };
  private waiterPath: THREE.Vector3[] = [];

  private courierRig: SkinnedRig;
  private courierBag: THREE.Group;
  private courierState: 'outside' | 'entering' | 'needs_accept' | 'waiting_food' | 'leaving' = 'outside';
  private courierOrder: RecipeDef | null = null;
  private courierTimer = 9.0;
  private courierPatience = 30;
  private courierPhase = 0;
  private courierRot = { value: 0 };
  private courierWpIdx = { value: 0 };
  private courierPath: THREE.Vector3[] = [];

  private customers: CustomerAgent[] = [];
  private doorAngle = 0;
  private doorPos = new THREE.Vector3(-5.18, 0, 2.65);

  constructor(
    assets: AssetBank,
    diorama: DioramaController,
    dishComposer: DishComposer,
    effects: AmbientEffects
  ) {
    this.group.name = 'LivingSimulation';
    this.diorama = diorama;
    this.dishComposer = dishComposer;
    this.effects = effects;
    this.exprBank = createExpressionBank();

    // 1. Master Chef Zhang
    const chefModel = SkeletonUtils.clone(assets.chars.chef);
    chefModel.position.set(-1.35, 0, -2.68);
    chefModel.rotation.y = Math.PI;
    this.group.add(chefModel);
    this.chefRig = extractSkinnedRig(chefModel);
    this.exprBank.applyToCharacter(chefModel, 'happy');

    // 1b. Live 3D Sous-Chef Apprentice Xiao-Bao (part of your kitchen team from Day 1!)
    const sousModel = SkeletonUtils.clone(assets.chars.sous_chef);
    sousModel.position.set(-2.45, 0, -2.58);
    sousModel.rotation.y = Math.PI;
    sousModel.visible = true;
    this.group.add(sousModel);
    this.sousRig = extractSkinnedRig(sousModel);
    this.exprBank.applyToCharacter(sousModel, 'happy');

    // 2. Waiter Ming + Walnut Tray
    const waiterModel = SkeletonUtils.clone(assets.chars.waiter);
    waiterModel.position.set(1.55, 0, -0.82);
    waiterModel.rotation.y = -Math.PI * 0.5;
    this.group.add(waiterModel);
    this.waiterRig = extractSkinnedRig(waiterModel);
    this.exprBank.applyToCharacter(waiterModel, 'happy');

    this.waiterTray = new THREE.Group();
    const trayMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.20, 0.18, 0.02, 20),
      new THREE.MeshStandardMaterial({ color: 0x5c3c26, roughness: 0.48 })
    );
    trayMesh.castShadow = true;
    this.waiterTray.add(trayMesh);
    this.waiterDishSlot = new THREE.Group();
    this.waiterDishSlot.position.y = 0.012;
    this.waiterTray.add(this.waiterDishSlot);
    this.waiterTray.position.set(0, 1.06, 0.36);
    this.waiterTray.visible = false;
    waiterModel.add(this.waiterTray);

    // 3. NYC Delivery Rider Marcus (directly clickable!)
    const courierModel = SkeletonUtils.clone(assets.chars.courier);
    courierModel.position.set(-6.15, -0.04, -2.8);
    this.group.add(courierModel);
    this.courierRig = extractSkinnedRig(courierModel);
    courierModel.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.userData.stationHit = { kind: 'courier' } as StationHit;
    });
    this.exprBank.applyToCharacter(courierModel, 'happy');

    this.courierBag = new THREE.Group();
    const bagMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.13),
      new THREE.MeshStandardMaterial({ color: 0xc49c6e, roughness: 0.85 })
    );
    bagMesh.castShadow = true;
    this.courierBag.add(bagMesh);
    this.courierBag.position.set(-0.24, 0.78, 0.12);
    this.courierBag.visible = false;
    courierModel.add(this.courierBag);

    // 4. Five Diverse Neighborhood Customers
    const pool: Array<{ id: string; charId: CharacterId; prefersFusion: boolean; tableIndex: number; seatIndex: number }> = [
      { id: 'cust_a', charId: 'customer_a', prefersFusion: true, tableIndex: 0, seatIndex: 0 },
      { id: 'cust_b', charId: 'customer_b', prefersFusion: false, tableIndex: 2, seatIndex: 0 },
      { id: 'cust_c', charId: 'customer_c', prefersFusion: true, tableIndex: 3, seatIndex: 1 },
      { id: 'cust_d', charId: 'customer_d', prefersFusion: false, tableIndex: 4, seatIndex: 0 },
      { id: 'cust_e', charId: 'customer_a', prefersFusion: true, tableIndex: 1, seatIndex: 0 },
    ];

    pool.forEach((sp, i) => {
      const m = SkeletonUtils.clone(assets.chars[sp.charId]);
      this.group.add(m);
      const rig = extractSkinnedRig(m);
      this.exprBank.applyToCharacter(m, 'happy');
      const r = STARTER_RECIPES[i % STARTER_RECIPES.length];
      this.customers.push({
        id: sp.id,
        charId: sp.charId,
        prefersFusion: sp.prefersFusion,
        rig,
        tableIndex: sp.tableIndex,
        seatIndex: sp.seatIndex,
        recipe: r,
        state: 'outside',
        timer: 2 + i * 3,
        patience: 38,
        maxPatience: 38,
        teaServed: false,
        phase: i * 1.4,
        waypoints: [],
        wpIdx: { value: 0 },
        rotY: { value: 0 },
        expr: 'happy',
        reactMode: 'none',
        reactTimer: 0,
        reactQuote: '',
        reactNextMode: 'yum',
        reactNextQuote: '',
        servedWokHei: false,
        servedBurnt: false,
        servedMatched: true,
        servedActual: r,
      });
    });

    // 5. Two Strolling 3D Neighborhood Pedestrians (bringing the across-the-street Market Plaza & Corner Cart alive!)
    const strollSpecs: Array<{ charId: CharacterId; x: number; z: number; zMin: number; zMax: number; dir: number; speed: number }> = [
      { charId: 'customer_b', x: -12.15, z: -2.6, zMin: -4.4, zMax: 4.4, dir: 1, speed: 0.92 },
      { charId: 'customer_c', x: -6.58, z: 4.2, zMin: -3.2, zMax: 5.2, dir: -1, speed: 0.85 },
    ];
    strollSpecs.forEach((st, idx) => {
      const m = SkeletonUtils.clone(assets.chars[st.charId]);
      m.position.set(st.x, -0.04, st.z);
      m.rotation.y = st.dir > 0 ? 0 : Math.PI;
      this.group.add(m);
      const rig = extractSkinnedRig(m);
      this.exprBank.applyToCharacter(m, 'happy');
      this.strollers.push({
        rig,
        x: st.x,
        zMin: st.zMin,
        zMax: st.zMax,
        dir: st.dir,
        speed: st.speed,
        phase: idx * 2.1,
        pauseTimer: 0,
      });
    });

    this.setupDayPrep(true);
  }

  public unlockBase(base: BaseKind, free = false): boolean {
    if (this.unlockedBases.has(base)) return false;
    const def = FUSION_BASES.find((b) => b.id === base);
    if (!def) return false;
    if (!free) {
      if (this.cash < def.unlockCost) {
        sfx.warnBuzz();
        return false;
      }
      this.cash -= def.unlockCost;
      this.dayStockSpent += def.unlockCost;
    }
    this.unlockedBases.add(base);
    const classicMethod: MethodKind = base === 'bao' || base === 'dumpling' ? 'steam' : base === 'mantou' ? 'fry' : 'wok';
    const rec = evaluateFusionRecipe(base, 'classic', classicMethod);
    this.ensureInRecipeBook(rec);
    sfx.unlockPop();
    this.addPopup(new THREE.Vector3(-13.25, 2.35, -1.95), `早市解锁：${def.label}!`, 'green', def.icon);
    return true;
  }

  public unlockTwist(twist: TwistKind, free = false): boolean {
    if (this.unlockedTwists.has(twist)) return false;
    const def = FUSION_TWISTS.find((t) => t.id === twist);
    if (!def) return false;
    if (!free) {
      if (this.cash < def.unlockCost) {
        sfx.warnBuzz();
        return false;
      }
      this.cash -= def.unlockCost;
      this.dayStockSpent += def.unlockCost;
    }
    this.unlockedTwists.add(twist);
    // Automatically add a classic showcase fusion recipe for this unlocked Western ingredient!
    const sample: RecipeDef =
      twist === 'pineapple'
        ? evaluateFusionRecipe('mapo', 'pineapple', 'wok')
        : twist === 'bacon'
        ? evaluateFusionRecipe('dumpling', 'bacon', 'fry')
        : twist === 'choco'
        ? evaluateFusionRecipe(this.unlockedBases.has('bao') ? 'bao' : 'dumpling', 'choco', 'steam')
        : evaluateFusionRecipe(this.unlockedBases.has('mantou') ? 'mantou' : 'dumpling', 'icecream', 'fry');
    this.ensureInRecipeBook(sample);
    sfx.unlockPop();
    this.addPopup(new THREE.Vector3(-13.25, 2.35, 2.05), `农夫市集解锁：${def.label}!`, 'gold', def.icon);
    return true;
  }

  public getUnitStockCost(key: StockKey): number {
    const def = STOCK_CATALOG.find((s) => s.key === key)!;
    if (this.market.saleStock === key || this.market.farmSale === key) {
      return Math.max(1, Math.floor(def.unitCost * 0.5));
    }
    return def.unitCost;
  }

  /** Pre-shift stocking adjustment (+1 / -1) */
  public adjustPreShiftStock(key: StockKey, delta: number): boolean {
    const unit = this.getUnitStockCost(key);
    if (delta > 0) {
      if (this.cash < unit) return false;
      this.cash -= unit;
      this.dayStockSpent += unit;
      this.stock[key] += 1;
      sfx.ingredientPlop(1);
      return true;
    } else if (delta < 0 && this.stock[key] > 0) {
      this.stock[key] -= 1;
      this.cash += unit;
      this.dayStockSpent = Math.max(0, this.dayStockSpent - unit);
      sfx.ingredientPlop(0);
      return true;
    }
    return false;
  }

  public setSousRole(role: SousRole) {
    this.sousRole = role;
    this.sousTask = 'idle';
    this.sousPendingTicketId = null;
    sfx.ingredientPlop(role === 'cook' ? 4 : 2);
    this.addPopup(
      this.sousRig.root.position.clone().add(new THREE.Vector3(0, 1.65, 0)),
      role === 'cook' ? '小宝：自动掌勺' : '小宝：洗碗备菜',
      'gold',
      role === 'cook' ? 'wok' : 'sink'
    );
  }

  public setWaiterRole(role: WaiterRole) {
    this.waiterRole = role;
    sfx.ingredientPlop(role === 'serve' ? 3 : 1);
    this.addPopup(
      this.waiterRig.root.position.clone().add(new THREE.Vector3(0, 1.65, 0)),
      role === 'serve' ? '阿林：主动传菜' : '阿林：收桌沏茶',
      'gold',
      role === 'serve' ? 'plate' : 'tea'
    );
  }

  public resolveStreetEvent(choice: 'A' | 'B'): boolean {
    if (this.streetEventResolved) return false;
    const ev = this.streetEvent;
    if (ev.id === 'tailor_catering') {
      if (choice === 'A') {
        if (this.stock.dough < 2 || this.stock.rice < 2) {
          sfx.warnBuzz();
          this.addPopup(new THREE.Vector3(-5.48, 1.6, 0.72), '面点或香米不足 2 份!', 'red', 'warn');
          return false;
        }
        this.stock.dough -= 2;
        this.stock.rice -= 2;
        this.cash += 32;
        this.dayGross += 32;
        this.tradRep = Math.min(100, this.tradRep + 4);
        this.streetEventChoiceText = '接下裁缝铺团餐 (+$32)';
      } else {
        this.preppedDishesLeft = Math.max(this.preppedDishesLeft, 3);
        this.streetEventChoiceText = '留料冲晚市 · 备菜提速 3 道';
      }
    } else if (ev.id === 'farm_cheese_clearance') {
      if (choice === 'A') {
        if (this.cash < 8) {
          sfx.warnBuzz();
          this.addPopup(new THREE.Vector3(-5.48, 1.6, 0.72), '现金不足 $8!', 'red', 'coin');
          return false;
        }
        this.cash -= 8;
        this.dayStockSpent += 8;
        this.stock.dairy += 4;
        this.stock.exotic += 2;
        this.streetEventChoiceText = '抄底鲜芝士与培根 (+6 料)';
      } else {
        this.stock.dairy += 1;
        this.localRep = Math.min(100, this.localRep + 2);
        this.streetEventChoiceText = '收下试菜小样 (芝士+1)';
      }
    } else if (ev.id === 'sichuan_peppercorn') {
      if (choice === 'A') {
        if (this.cash < 10) {
          sfx.warnBuzz();
          this.addPopup(new THREE.Vector3(-5.48, 1.6, 0.72), '现金不足 $10!', 'red', 'coin');
          return false;
        }
        this.cash -= 10;
        this.dayStockSpent += 10;
        this.eventSpicyBonus = true;
        this.tradRep = Math.min(100, this.tradRep + 6);
        this.streetEventChoiceText = '汉源花椒入灶 · 辣菜小费+40%';
      } else {
        this.stock.protein += 2;
        this.streetEventChoiceText = '婉拒花椒 · 获赠鸡肉豆腐+2';
      }
    } else if (ev.id === 'roadwork_signage') {
      if (choice === 'A') {
        if (this.cash < 12) {
          sfx.warnBuzz();
          this.addPopup(new THREE.Vector3(-5.48, 1.6, 0.72), '现金不足 $12!', 'red', 'coin');
          return false;
        }
        this.cash -= 12;
        this.dayStockSpent += 12;
        this.eventTrafficBoost = true;
        this.localRep = Math.min(100, this.localRep + 5);
        this.streetEventChoiceText = '转角摆指引牌 · 晚市客流+25%';
      } else {
        this.eventPatienceBoost = true;
        this.eventAutoTea = true;
        this.streetEventChoiceText = '专注招呼熟客 · 耐心+25%';
      }
    } else if (ev.id === 'magazine_feature') {
      if (choice === 'A') {
        this.eventMagazineTarget = true;
        this.streetEventChoiceText = '杂志采风中 · 保 A 级奖 $20';
      } else {
        this.preppedDishesLeft = Math.max(this.preppedDishesLeft, 5);
        this.streetEventChoiceText = '专心备菜 · 免费切配 5 道';
      }
    }

    this.streetEventResolved = true;
    // Visitor politely steps away once decision is made
    const vis = this.customers.find((c) => c.state === 'street_visitor');
    if (vis) {
      vis.state = 'outside';
      vis.rig.root.position.set(-6.2, -0.04, -3.6);
    }
    sfx.unlockPop();
    this.addPopup(
      new THREE.Vector3(-5.48, 1.65, 0.72),
      this.streetEventChoiceText ?? '街区事件已处理',
      'green',
      'check'
    );
    return true;
  }

  public openPrepForNextDay() {
    this.day += 1;
    this.setupDayPrep(false);
  }

  /** Phase 1: Sunlit Daytime Free-Prep (NO countdown! Street events, Dual-Supplier crates, R&D Tasting, 4-Dish Chalkboard) */
  public setupDayPrep(isInitial = false) {
    this.dayPhase = 'day_prep';
    this.prepPhase = true;
    this.dayOver = false;
    this.dayTime = 0;
    this.lastSummary = null;
    this.market = MARKET_EVENTS[(this.day - 1) % MARKET_EVENTS.length];
    this.streetEvent = STREET_EVENTS[(this.day - 1) % STREET_EVENTS.length];
    this.streetEventResolved = false;
    this.streetEventChoiceText = null;
    this.eventSpicyBonus = false;
    this.eventTrafficBoost = false;
    this.eventPatienceBoost = false;
    this.eventAutoTea = false;
    this.eventMagazineTarget = false;
    this.dishSales.clear();

    this.dayServed = 0;
    this.dayWokHei = 0;
    this.dayWrong = 0;
    this.dayMissed = 0;
    this.dayGross = 0;
    this.dayTips = 0;
    this.dayStockSpent = 0;
    this.inspectionState = 'idle';
    this.inspectionTimer = 0;
    if (!isInitial) {
      this.hygieneScore = Math.max(78, Math.min(96, this.hygieneScore + 10));
    }
    this.diorama.setHealthGrade(this.healthGrade);

    // Park Chinatown Wholesale Van + Curbside Produce Crates outside for daytime receiving!
    this.vanState = 'parked';
    this.vanZ = -0.85;
    this.curbCrateReady = true;
    this.curbParcelReady = false;
    this.parcelSpawnedToday = false;
    this.midDayVanSpawned = false;
    this.diorama.setDeliveryVan(true, this.vanZ);
    this.diorama.setCurbCrates(true);
    this.diorama.setCurbParcel(false);
    this.diorama.setFunnyMenu(this.streetPromo === 'fusion');

    this.maxPlates = this.upgrades.expandedTables ? 9 : 6;
    this.cleanPlates = this.maxPlates;
    this.dirtyPlates = 0;
    this.sinkWashTimer = 0;
    this.fridgePulseTimer = 0;
    this.diorama.setSinkWashing(false, 0);
    this.diorama.setSinkDirtyCount(0);
    this.diorama.setPassCleanCount(this.cleanPlates);

    this.pendingTickets = [];
    this.selectedTicketId = null;
    this.woks.forEach((w, idx) => {
      w.order = null;
      w.progress = 0;
      this.diorama.setWokContent(idx, null);
      this.diorama.setWokMotion(idx, 0, 0);
    });
    this.passDishes = [];
    this.checkouts.clear();
    this.diorama.setPassDish(null);
    for (let t = 0; t < this.diorama.tableSlots.length; t++) {
      this.diorama.clearTableDish(t);
    }

    this.chefTask = 'wok';
    this.chefRig.root.position.set(-1.35, 0, -2.68);
    this.sousTask = 'idle';
    this.sousPendingTicketId = null;
    this.sousRig.root.visible = true;
    this.sousRig.root.position.set(-2.45, 0, -2.58);

    this.waiterState = 'idle';
    this.waiterDelivery = null;
    this.waiterTray.visible = false;
    this.waiterRig.root.position.set(1.55, 0, -0.82);

    this.courierState = 'outside';
    this.courierOrder = null;
    this.courierBag.visible = false;
    this.courierRig.root.position.set(-6.15, -0.04, -3.4);

    // Seat 1 friendly neighborhood regular at Table 0 as the R&D Tasting Guest,
    // and place 1 Street Event Visitor right outside on the sunlit sidewalk!
    const [cA, cB, cC, cD, cE] = this.customers;
    for (const c of [cB, cC, cE]) {
      c.state = 'outside';
      c.timer = 99;
      c.reactMode = 'none';
      c.rig.root.position.set(-6.2, -0.04, -3.8);
    }

    // Tasting Guest at Table 0 (front window seat!)
    const seat0 = this.diorama.tableSlots[0].seats[0];
    cA.tableIndex = 0;
    cA.seatIndex = 0;
    cA.state = 'day_taster';
    cA.reactMode = 'none';
    cA.reactTimer = 0;
    cA.rig.root.position.set(seat0.pos.x, 0, seat0.pos.z);
    cA.rig.root.rotation.y = seat0.chairRotY;
    cA.rotY.value = seat0.chairRotY;
    this.setCustomerExpr(cA, 'happy');
    applySkinnedPose(cA.rig, 'sit_eat', 0, 1.0);

    // Street Event Visitor outside storefront
    cD.state = 'street_visitor';
    cD.reactMode = 'none';
    cD.rig.root.position.set(-5.48, -0.04, 0.72);
    cD.rig.root.rotation.y = Math.PI * 0.45;
    cD.rotY.value = Math.PI * 0.45;
    this.setCustomerExpr(cD, 'happy');
    applySkinnedPose(cD.rig, 'wait', 0, 1.0);
  }

  public launchPreparedDay() {
    this.launchEveningService();
  }

  /** Phase 2: Snappy 80s Evening Golden Rush (17:30 -> 22:00) with One-Tap Wok & Staff Dispatch! */
  public launchEveningService() {
    this.dayPhase = 'evening_service';
    this.prepPhase = false;
    this.dayOver = false;
    this.dayTime = 0;
    this.lastSummary = null;
    this.inspectionState = 'idle';
    this.inspectionTimer = 0;
    this.diorama.setHealthGrade(this.healthGrade);

    this.maxPlates = this.upgrades.expandedTables ? 9 : 6;
    this.cleanPlates = this.maxPlates - 1;
    this.dirtyPlates = 1;
    this.diorama.setSinkDirtyCount(this.dirtyPlates);
    this.diorama.setPassCleanCount(this.cleanPlates);

    this.pendingTickets = [];
    this.selectedTicketId = null;
    this.woks.forEach((w, idx) => {
      w.order = null;
      w.progress = 0;
      this.diorama.setWokContent(idx, null);
      this.diorama.setWokMotion(idx, 0, 0);
    });
    this.passDishes = [];
    this.checkouts.clear();
    this.diorama.setPassDish(null);
    for (let t = 0; t < this.diorama.tableSlots.length; t++) {
      this.diorama.clearTableDish(t);
    }

    this.sousTask = 'idle';
    this.sousPendingTicketId = null;
    this.waiterState = 'idle';
    this.waiterDelivery = null;
    this.waiterTray.visible = false;
    this.waiterRig.root.position.set(1.55, 0, -0.82);

    this.courierState = 'outside';
    this.courierOrder = null;
    this.courierTimer = this.market.boostTakeout ? 5.5 : 11.0;
    this.courierBag.visible = false;
    this.courierRig.root.position.set(-6.15, -0.04, -3.2);

    const [cA, cB, cC, cD, cE] = this.customers;
    const seatGuest = (
      c: CustomerAgent,
      tIdx: number,
      sIdx: number,
      state: CustomerAgent['state'],
      recipe: RecipeDef,
      timer: number,
      patience = 42
    ) => {
      c.tableIndex = tIdx;
      c.seatIndex = sIdx;
      c.recipe = recipe;
      c.state = state;
      c.timer = timer;
      c.patience = patience * (this.eventPatienceBoost ? 1.25 : 1);
      c.maxPatience = 42 * (this.eventPatienceBoost ? 1.25 : 1);
      c.teaServed = false;
      c.isCustomRequest = false;
      c.customRequestNote = undefined;
      c.reactMode = 'none';
      c.reactTimer = 0;
      c.servedWokHei = false;
      c.servedBurnt = false;
      c.servedMatched = true;
      c.servedActual = recipe;
      const seat = this.diorama.tableSlots[tIdx].seats[sIdx];
      c.rig.root.position.set(seat.pos.x, 0, seat.pos.z);
      c.rig.root.rotation.y = seat.chairRotY;
      c.rotY.value = seat.chairRotY;
      this.setCustomerExpr(c, 'happy');
      applySkinnedPose(c.rig, state === 'ready_order' ? 'sit_wait' : 'sit_eat', c.phase, 1.0);
    };

    const r0 = this.activeMenu[0] ?? STARTER_RECIPES[0];
    const r1 = this.activeMenu[1] ?? r0;
    const r2 = this.activeMenu[2] ?? r0;
    const r3 = this.activeMenu[3] ?? r1;

    // Table 0: Chloe finishing her evening starter -> ready for checkout soon
    seatGuest(cA, 0, 0, 'eating', r3, 6.5);
    this.diorama.placeDishOnTable(0, r3.id, { recipe: r3 });

    // Table 2: David already ordered -> Ticket ready in 1-Tap Dispatch Bar (Xiao-Bao will auto-cook if set to 'cook'!)
    seatGuest(cB, 2, 0, 'waiting_food', r0, 0, 36);
    const starterTicket: PendingTicket = {
      id: `tkt_${_orderSeq++}`,
      targetType: 'table',
      tableIndex: 2,
      label: '3号桌',
      recipe: r0,
      formulaIcons: getRecipeFormulaIcons(r0),
    };
    this.pendingTickets.push(starterTicket);
    this.selectedTicketId = starterTicket.id;

    // Table 3: Mei waving hand ready to order!
    seatGuest(cC, 3, 1, 'ready_order', r2, 0, 26);

    // Table 4: Auntie Lin walking in from the evening sidewalk!
    cD.tableIndex = 4;
    cD.seatIndex = 0;
    cD.recipe = this.pickRecipeFor(cD);
    cD.state = 'entering';
    cD.rig.root.position.set(-6.15, -0.04, 1.5);
    cD.waypoints = this.buildEnterPath(4, 0);
    cD.wpIdx.value = 0;
    this.setCustomerExpr(cD, 'happy');

    cE.state = 'outside';
    cE.timer = this.eventTrafficBoost ? 3.2 : 5.2;
    cE.rig.root.position.set(-6.20, -0.04, -3.5);
    sfx.unlockPop();
  }

  public setupDayStart(isInitial = false) {
    if (isInitial) {
      this.setupDayPrep(true);
    } else {
      this.launchEveningService();
    }
  }

  public startNextDay() {
    this.openPrepForNextDay();
  }

  public ensureInRecipeBook(recipe: RecipeDef) {
    if (!this.recipeBook.some((r) => r.id === recipe.id)) {
      this.recipeBook.unshift(recipe);
    }
  }

  public addRecipeToMenu(recipe: RecipeDef): boolean {
    this.ensureInRecipeBook(recipe);
    const exists = this.activeMenu.some((r) => r.id === recipe.id);
    if (!exists) {
      this.activeMenu.unshift(recipe);
      if (this.activeMenu.length > this.maxActiveMenu) {
        this.activeMenu.pop();
      }
    }
    sfx.unlockPop();
    return !exists;
  }

  public toggleRecipeOnMenu(recipe: RecipeDef): { changed: boolean; reason?: string } {
    this.ensureInRecipeBook(recipe);
    const idx = this.activeMenu.findIndex((r) => r.id === recipe.id);
    if (idx >= 0) {
      if (this.activeMenu.length <= 2) return { changed: false, reason: '至少保留 2 道在售' };
      this.activeMenu.splice(idx, 1);
      sfx.ingredientPlop(1);
      return { changed: true };
    } else {
      if (this.activeMenu.length >= this.maxActiveMenu) {
        sfx.warnBuzz();
        return { changed: false, reason: `黑板最多精选 ${this.maxActiveMenu} 道菜` };
      }
      this.activeMenu.push(recipe);
      sfx.ingredientPlop(3);
      return { changed: true };
    }
  }

  /** Daytime / Anytime Live Regular Tasting in 3D + Authentic Dual-Palate Feedback Report */
  public tasteLabRecipe(recipe: RecipeDef): TastingReport {
    this.ensureInRecipeBook(recipe);
    const report = generateTastingFeedback(recipe);
    this.diorama.placeDishOnTable(0, recipe.id, { recipe });

    const taster =
      this.customers.find((c) => c.state === 'day_taster') ??
      this.customers.find((c) => c.tableIndex === 0 && c.state !== 'outside');
    if (taster) {
      taster.recipe = recipe;
      this.applyEatingReaction(taster, recipe, false, false, true);
      taster.reactTimer = 4.2;
      const pos = taster.rig.root.position.clone().add(new THREE.Vector3(0, 1.85, 0));
      this.addPopup(
        pos,
        recipe.isDarkCuisine ? `试吃：${recipe.shortYum}` : `试吃好评 · ${report.bridgeTag}`,
        recipe.isDarkCuisine ? 'red' : 'gold',
        recipe.icon
      );
    }
    this.chefMischiefTimer = 2.6;
    this.exprBank.applyToCharacter(this.chefRig.root, 'yum');
    sfx.plateReady();
    return report;
  }

  /** One-Tap Boss Wok Fire: fires the selected (or first) pending ticket straight into a free wok! */
  public fireTicketOneTap(ticketId?: string | null): { ok: boolean; reason?: string } {
    const t =
      (ticketId ? this.pendingTickets.find((x) => x.id === ticketId) : null) ??
      (this.selectedTicketId ? this.pendingTickets.find((x) => x.id === this.selectedTicketId) : null) ??
      this.pendingTickets[0];
    if (!t) return { ok: false, reason: '暂无待炒订单' };
    return this.cookAssembledDish(t.id, t.recipe.base, t.recipe.twist, t.recipe.method, false);
  }

  public getPopups(): FloatingPopup[] {
    return this.popups;
  }

  private addPopup(
    pos: THREE.Vector3,
    text: string,
    color: FloatingPopup['color'],
    icon?: IconKey
  ) {
    this.popups.push({
      id: `pop_${Date.now()}_${Math.random()}`,
      worldPos: pos.clone(),
      icon,
      text,
      color,
      age: 0,
    });
  }

  public getDishPrice(r: RecipeDef): number {
    return this.priceOverrides.get(r.id) ?? r.price;
  }

  public getDishFairPrice(r: RecipeDef): number {
    let fair = r.price;
    // Health Grade affects what diners feel is fair value
    if (this.healthGrade === 'A') fair += 1.5;
    else if (this.healthGrade === 'C') fair -= 2.5;
    // Cultural demand elasticity: fusion commands local premium; traditional rewards authentic reputation
    if (r.isFusion) {
      fair += Math.max(-1, (this.localRep - 55) / 14);
      if (this.market.boostFusion) fair += 2;
    } else {
      fair += Math.max(-1, (this.tradRep - 55) / 18);
      if (this.market.boostTrad) fair += 1;
    }
    return Math.round(fair * 2) / 2;
  }

  public getDishPriceInfo(r: RecipeDef): {
    price: number;
    fair: number;
    tag: '超值' | '合理' | '溢价' | '偏贵';
  } {
    const price = this.getDishPrice(r);
    const fair = this.getDishFairPrice(r);
    const diff = price - fair;
    const tag = diff <= -1 ? '超值' : diff <= 1.5 ? '合理' : diff <= 3 ? '溢价' : '偏贵';
    return { price, fair, tag };
  }

  public adjustDishPrice(recipeId: string, delta: number): number {
    const rec =
      this.activeMenu.find((r) => r.id === recipeId) ??
      DISH_CATALOG.find((r) => r.id === recipeId);
    if (!rec) return 0;
    const cur = this.getDishPrice(rec);
    const next = THREE.MathUtils.clamp(cur + delta, Math.max(6, rec.price - 3), rec.price + 8);
    this.priceOverrides.set(recipeId, next);
    sfx.ingredientPlop(delta > 0 ? 3 : 1);
    return next;
  }

  public getRegular(charId: CharacterId): RegularProfile | undefined {
    return this.regulars.find((r) => r.charId === charId);
  }

  public triggerInspectionNow(): HealthGrade {
    this.inspectionState = 'done';
    this.inspectionTimer = 0;
    return this.finalizeInspection();
  }

  private finalizeInspection(): HealthGrade {
    const prev = this.healthGrade;
    const next: HealthGrade =
      this.hygieneScore >= 80 ? 'A' : this.hygieneScore >= 55 ? 'B' : 'C';
    this.healthGrade = next;
    this.diorama.setHealthGrade(next);
    if (next === 'A') {
      this.localRep = Math.min(100, this.localRep + 4);
      sfx.unlockPop();
      this.addPopup(new THREE.Vector3(3.6, 2.2, -0.9), '卫生巡检 A 级 · 客流+15%', 'green', 'check');
    } else if (next === 'B') {
      this.addPopup(new THREE.Vector3(3.6, 2.2, -0.9), '卫生巡检 B 级 · 正常营业', 'gold', 'sink');
    } else {
      this.localRep = Math.max(0, this.localRep - 5);
      sfx.warnBuzz();
      this.addPopup(new THREE.Vector3(3.6, 2.2, -0.9), '卫生巡检 C 级 · 需及时洗盘', 'red', 'warn');
    }
    if (prev !== next) {
      this.diorama.setHealthGrade(next);
    }
    return next;
  }

  private pickRecipeFor(c: CustomerAgent): RecipeDef {
    c.isCustomRequest = false;
    c.customRequestNote = undefined;

    const customOrFusion = this.activeMenu.filter((r) => r.isFusion);
    const trads = this.activeMenu.filter((r) => !r.isFusion);

    // Cross-Cultural Custom Palate Request (~34% for non-traditional locals, using ONLY unlocked twists!):
    if (
      (c.charId === 'customer_a' || c.charId === 'customer_b' || c.charId === 'customer_c') &&
      trads.length > 0 &&
      Math.random() < 0.34
    ) {
      const baseTrad = trads[Math.floor(Math.random() * trads.length)];
      const rawPool: Array<{ twist: TwistKind; method: MethodKind; note: string }> =
        baseTrad.base === 'mapo'
          ? [
              { twist: 'pineapple', method: 'wok', note: '减辣·配菠萝' },
              { twist: 'cheese', method: 'wok', note: '中和辣·加芝士' },
            ]
          : baseTrad.base === 'dumpling'
          ? [
              { twist: 'cheese', method: 'fry', note: '香煎·加芝士' },
              { twist: 'bacon', method: 'fry', note: '香煎·配培根' },
            ]
          : [
              { twist: 'cheese', method: 'wok', note: '客制·加芝士' },
              { twist: 'bacon', method: 'wok', note: '客制·配培根' },
              { twist: 'pineapple', method: 'wok', note: '客制·配菠萝' },
            ];
      const twistPool = rawPool.filter((p) => this.unlockedTwists.has(p.twist));
      if (twistPool.length > 0) {
        const pick = twistPool[Math.floor(Math.random() * twistPool.length)];
        const customRec = evaluateFusionRecipe(baseTrad.base, pick.twist, pick.method);
        c.isCustomRequest = true;
        c.customRequestNote = pick.note;
        return customRec;
      }
    }

    if (c.prefersFusion && customOrFusion.length > 0 && Math.random() < 0.72) {
      return customOrFusion[Math.floor(Math.random() * customOrFusion.length)];
    }
    if (!c.prefersFusion && trads.length > 0 && Math.random() < 0.72) {
      return trads[Math.floor(Math.random() * trads.length)];
    }
    return this.activeMenu[Math.floor(Math.random() * this.activeMenu.length)];
  }

  /**
   * Fires a dish into an open Wok — OR instantly flash-plates from the 3D Bamboo Pre-Steamer if pre-steamed!
   */
  public cookAssembledDish(
    ticketId: string | null,
    base: BaseKind,
    twist: TwistKind,
    method: MethodKind,
    bySous = false
  ): { ok: boolean; reason?: string; matched?: boolean } {
    if (this.dayOver || this.dayPhase !== 'evening_service') return { ok: false, reason: '未营业' };
    const tIdx = this.pendingTickets.findIndex((t) => t.id === (ticketId ?? this.selectedTicketId));
    const ticket = tIdx >= 0 ? this.pendingTickets[tIdx] : this.pendingTickets[0];
    if (!ticket) return { ok: false, reason: '暂无待炒订单' };

    const cookedRecipe = evaluateFusionRecipe(base, twist, method);
    const matched =
      ticket.recipe.base === base &&
      ticket.recipe.twist === twist &&
      ticket.recipe.method === method;

    // NEW P5 MECHANIC: Bamboo Pre-Steamer Instant Flash-Serve for steamed / dough dim sum dishes!
    const isSteamerEligible =
      method === 'steam' || base === 'dumpling' || base === 'bao' || base === 'mantou';
    if (this.upgrades.bambooSteamer && this.steamerStock > 0 && isSteamerEligible && matched) {
      const twistKey = getTwistStockKey(twist);
      if (!twistKey || this.stock[twistKey] > 0) {
        if (twistKey) this.stock[twistKey] -= 1;
        this.steamerStock -= 1;
        this.diorama.setSteamerCount(this.steamerStock);
        const realIdx = this.pendingTickets.findIndex((t) => t.id === ticket.id);
        if (realIdx >= 0) this.pendingTickets.splice(realIdx, 1);
        this.selectedTicketId = this.pendingTickets[0]?.id ?? null;

        this.passDishes.push({
          id: `pass_${_orderSeq++}`,
          order: {
            id: ticket.id,
            targetType: ticket.targetType,
            tableIndex: ticket.tableIndex,
            expectedRecipe: ticket.recipe,
            cookedRecipe,
            matched: true,
            cookedBySous: bySous,
          },
          wokHei: true,
          burnt: false,
        });
        this.syncPassMount();
        this.effects.emitBurst('tea', new THREE.Vector3(0.86, 1.48, -3.65));
        sfx.wokHeiPerfect();
        this.addPopup(
          new THREE.Vector3(0.86, 1.82, -3.65),
          `竹笼秒出 · ${cookedRecipe.name}!`,
          'gold',
          'steam'
        );
        return { ok: true, matched: true };
      }
    }

    const maxWoks = this.upgrades.kitchenUpgraded ? 2 : 1;
    const freeWok = this.woks.slice(0, maxWoks).find((w) => !w.order);
    if (!freeWok) {
      if (!bySous) {
        sfx.warnBuzz();
        this.addPopup(new THREE.Vector3(-1.0, 2.2, -3.1), '灶台已满!', 'red', 'wok');
      }
      return { ok: false, reason: '灶台已满' };
    }

    // Check real ingredient stock!
    const baseKey = getBaseStockKey(base);
    const twistKey = getTwistStockKey(twist);
    if (this.stock[baseKey] <= 0) {
      if (!bySous) {
        sfx.warnBuzz();
        this.addPopup(new THREE.Vector3(-4.2, 2.3, -3.3), '缺主料! 点冰箱补货', 'red', 'fridge');
      }
      return { ok: false, reason: '缺主料' };
    }
    if (twistKey && this.stock[twistKey] <= 0) {
      if (!bySous) {
        sfx.warnBuzz();
        this.addPopup(new THREE.Vector3(-4.2, 2.3, -3.3), '缺配料! 点冰箱补货', 'red', 'fridge');
      }
      return { ok: false, reason: '缺配料' };
    }

    // Deduct stock
    this.stock[baseKey] -= 1;
    if (twistKey) this.stock[twistKey] -= 1;

    // Remove ticket from pending queue
    const realIdx = this.pendingTickets.findIndex((t) => t.id === ticket.id);
    if (realIdx >= 0) this.pendingTickets.splice(realIdx, 1);
    this.selectedTicketId = this.pendingTickets[0]?.id ?? null;

    let speedMul = this.preppedDishesLeft > 0 ? 0.72 : 1.0;
    if (this.preppedDishesLeft > 0) this.preppedDishesLeft -= 1;
    if (bySous && this.upgrades.autoRestock) speedMul *= 0.75;

    freeWok.order = {
      id: ticket.id,
      targetType: ticket.targetType,
      tableIndex: ticket.tableIndex,
      expectedRecipe: ticket.recipe,
      cookedRecipe: { ...cookedRecipe, cookSec: cookedRecipe.cookSec * speedMul },
      matched,
      cookedBySous: bySous,
    };
    freeWok.progress = 0.05;
    this.diorama.setWokContent(freeWok.index, cookedRecipe);
    this.effects.emitBurst('sizzle', new THREE.Vector3(freeWok.worldPos.x, 1.05, -3.55));
    sfx.wokStart();
    this.addPopup(
      freeWok.worldPos.clone().add(new THREE.Vector3(0, 0.25, 0)),
      bySous
        ? `小宝下锅 · ${cookedRecipe.name}`
        : matched
        ? `下锅 · ${cookedRecipe.name}`
        : `放错料 · ${cookedRecipe.name}`,
      matched ? 'gold' : 'red',
      matched ? 'wok' : 'warn'
    );
    return { ok: true, matched };
  }

  /** Returns all clickable 3D character roots (Customers, Daytime Taster, Street Visitor & Courier)! */
  public getCharacterHitTargets(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [this.courierRig.root];
    for (const c of this.customers) {
      if (c.state !== 'outside') {
        const hit: StationHit =
          c.state === 'street_visitor'
            ? { kind: 'street_visitor' }
            : c.state === 'day_taster'
            ? { kind: 'tasting_guest' }
            : { kind: 'table', index: c.tableIndex };
        c.rig.root.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.userData.stationHit = hit;
          }
        });
        out.push(c.rig.root);
      }
    }
    return out;
  }

  public getChefDebug() {
    return {
      x: Math.round(this.chefRig.root.position.x * 100) / 100,
      z: Math.round(this.chefRig.root.position.z * 100) / 100,
      task: this.chefTask,
      sousVisible: this.sousRig.root.visible,
      sousRole: this.sousRole,
      waiterRole: this.waiterRole,
      dayPhase: this.dayPhase,
      steamerStock: this.steamerStock,
      streetCartCash: this.streetCartCash,
    };
  }

  /** Returns floor center & radius for glowing 3D hover highlight ring (only if station has an active action!) */
  public getHitHoverInfo(hit: StationHit): { pos: THREE.Vector3; radius: number } | null {
    if (this.dayOver) return null;
    if (hit.kind === 'chinatown_stall') {
      return { pos: new THREE.Vector3(-13.25, -0.02, -1.95), radius: 1.35 };
    }
    if (hit.kind === 'farm_stall') {
      return { pos: new THREE.Vector3(-13.25, -0.02, 2.05), radius: 1.35 };
    }
    if (hit.kind === 'steamer' && this.upgrades.bambooSteamer && this.steamerStock < 3) {
      return { pos: new THREE.Vector3(0.86, 0, -3.65), radius: 0.56 };
    }
    if (hit.kind === 'street_cart' && this.upgrades.streetCart && this.streetCartCash > 0) {
      return { pos: new THREE.Vector3(-6.15, -0.02, 4.72), radius: 0.92 };
    }
    if (hit.kind === 'supply_crate' && this.curbCrateReady) {
      return { pos: new THREE.Vector3(-6.12, -0.02, -0.35), radius: 0.72 };
    }
    if (hit.kind === 'chalkboard') {
      return { pos: new THREE.Vector3(-5.92, -0.02, 1.38), radius: 0.54 };
    }
    if (hit.kind === 'prep_board' && this.preppedDishesLeft <= 0) {
      return { pos: new THREE.Vector3(1.15, 0, -3.55), radius: 0.72 };
    }
    if (this.dayPhase === 'day_prep') {
      if (hit.kind === 'street_visitor' && !this.streetEventResolved) {
        return { pos: new THREE.Vector3(-5.48, -0.02, 0.72), radius: 0.62 };
      }
      if (hit.kind === 'tasting_guest' || (hit.kind === 'table' && hit.index === 0)) {
        return { pos: this.diorama.tableSlots[0].center.clone(), radius: 0.88 };
      }
      return null;
    }

    if (hit.kind === 'sink' && this.dirtyPlates > 0) {
      return { pos: new THREE.Vector3(-2.95, 0, -3.52), radius: 0.72 };
    }
    if (hit.kind === 'fridge') {
      const low = (Object.keys(this.stock) as StockKey[]).some((k) => this.stock[k] <= 3);
      if (low) return { pos: new THREE.Vector3(-4.35, 0, -3.45), radius: 0.72 };
      return null;
    }
    if (hit.kind === 'wok') {
      if (this.woks[hit.index]?.order) {
        return { pos: new THREE.Vector3(hit.index === 0 ? -1.35 : -0.55, 0, -3.42), radius: 0.52 };
      }
      return null;
    }
    if (hit.kind === 'pass' && this.passDishes.length > 0 && this.waiterState === 'idle') {
      return { pos: new THREE.Vector3(-0.75, 0, -1.25), radius: 0.62 };
    }
    if (hit.kind === 'courier' && (this.courierState === 'needs_accept' || this.courierState === 'waiting_food')) {
      return { pos: this.courierRig.root.position.clone(), radius: 0.56 };
    }
    if (hit.kind === 'parcel' && this.curbParcelReady) {
      return { pos: new THREE.Vector3(-5.88, -0.02, 2.02), radius: 0.52 };
    }
    if (hit.kind === 'table') {
      const slot = this.diorama.tableSlots[hit.index];
      if (!slot) return null;
      const hasAction =
        this.checkouts.has(hit.index) ||
        this.customers.some(
          (c) => c.tableIndex === hit.index && (c.state === 'ready_order' || c.state === 'waiting_food')
        );
      if (hasAction) return { pos: slot.center.clone(), radius: 0.88 };
    }
    return null;
  }

  /** Direct 3D Raycast click on any interactive station or character in the diorama! */
  public handleStationHit(hit: StationHit): boolean {
    if (this.dayOver) return false;
    if (hit.kind === 'chinatown_stall') {
      return this.handleAction({ kind: 'open_chinatown_stall' });
    }
    if (hit.kind === 'farm_stall') {
      return this.handleAction({ kind: 'open_farm_stall' });
    }
    if (hit.kind === 'steamer') {
      return this.handleAction({ kind: 'pre_steam_batch' });
    }
    if (hit.kind === 'street_cart') {
      return this.handleAction({ kind: 'collect_street_cart' });
    }
    if (hit.kind === 'supply_crate') {
      return this.handleAction({ kind: 'pickup_supply_crate' });
    }
    if (hit.kind === 'chalkboard') {
      return this.handleAction({ kind: 'toggle_chalkboard' });
    }
    if (hit.kind === 'prep_board') {
      return this.handleAction({ kind: 'morning_prep' });
    }
    if (hit.kind === 'street_visitor') {
      return this.handleAction({ kind: 'open_street_event' });
    }
    if (hit.kind === 'tasting_guest') {
      return this.handleAction({ kind: 'open_tasting_lab' });
    }
    if (this.dayPhase === 'day_prep') {
      if (hit.kind === 'table' && hit.index === 0) {
        return this.handleAction({ kind: 'open_tasting_lab' });
      }
      return false;
    }

    if (hit.kind === 'sink') {
      return this.handleAction({ kind: 'wash_sink' });
    }
    if (hit.kind === 'fridge') {
      return this.handleAction({ kind: 'restock_fridge' });
    }
    if (hit.kind === 'parcel') {
      return this.handleAction({ kind: 'pickup_parcel' });
    }
    if (hit.kind === 'wok') {
      return this.handleAction({ kind: 'wok_interact', wokIndex: hit.index });
    }
    if (hit.kind === 'pass') {
      const top = this.passDishes[0];
      if (!top) return false;
      return this.handleAction(
        top.order.targetType === 'takeout'
          ? { kind: 'takeout_serve', passId: top.id }
          : { kind: 'serve_pass', passId: top.id }
      );
    }
    if (hit.kind === 'courier') {
      if (this.courierState === 'needs_accept') {
        return this.handleAction({ kind: 'takeout_accept' });
      }
      const takeoutPass = this.passDishes.find((p) => p.order.targetType === 'takeout');
      if (takeoutPass) {
        return this.handleAction({ kind: 'takeout_serve', passId: takeoutPass.id });
      }
      const takeoutTkt = this.pendingTickets.find((t) => t.targetType === 'takeout');
      if (takeoutTkt) {
        return this.handleAction({ kind: 'fire_ticket', ticketId: takeoutTkt.id });
      }
      return false;
    }
    if (hit.kind === 'table') {
      if (this.checkouts.has(hit.index)) {
        return this.handleAction({ kind: 'checkout', tableIndex: hit.index });
      }
      const ready = this.customers.find(
        (c) => c.tableIndex === hit.index && c.state === 'ready_order'
      );
      if (ready) {
        return this.handleAction({ kind: 'take_order', tableIndex: hit.index });
      }
      const passForTable = this.passDishes.find(
        (p) => p.order.targetType === 'table' && p.order.tableIndex === hit.index
      );
      if (passForTable && this.waiterState === 'idle') {
        return this.handleAction({ kind: 'serve_pass', passId: passForTable.id });
      }
      const waiting = this.customers.find(
        (c) => c.tableIndex === hit.index && c.state === 'waiting_food'
      );
      if (waiting) {
        const tkt = this.pendingTickets.find(
          (t) => t.targetType === 'table' && t.tableIndex === hit.index
        );
        if (tkt) return this.handleAction({ kind: 'fire_ticket', ticketId: tkt.id });
        if (!waiting.teaServed && waiting.patience / waiting.maxPatience < 0.65) {
          return this.handleAction({ kind: 'pour_tea', tableIndex: hit.index });
        }
      }
    }
    return false;
  }

  /** Executes a player click on any interactive station badge! */
  public handleAction(action: StationAction): boolean {
    if (this.dayOver) return false;

    if (action.kind === 'open_street_event') {
      this.onUiTrigger?.('open_event');
      sfx.orderDing();
      return true;
    }
    if (action.kind === 'open_tasting_lab') {
      this.onUiTrigger?.('open_lab');
      sfx.ingredientPlop(2);
      return true;
    }
    if (action.kind === 'open_chinatown_stall') {
      this.onUiTrigger?.('open_chinatown');
      sfx.orderDing();
      return true;
    }
    if (action.kind === 'open_farm_stall') {
      this.onUiTrigger?.('open_farm');
      sfx.orderDing();
      return true;
    }
    if (action.kind === 'pre_steam_batch') {
      if (!this.upgrades.bambooSteamer || this.steamerStock >= 3) return false;
      if (this.stock.dough <= 0) {
        sfx.warnBuzz();
        this.addPopup(new THREE.Vector3(0.86, 1.85, -3.65), '缺面点饺皮!', 'red', 'fridge');
        return false;
      }
      this.stock.dough -= 1;
      this.steamerStock = 3;
      this.diorama.setSteamerCount(3);
      this.chefTask = 'to_fridge';
      this.chefTarget.set(0.86, 0, -2.92);
      this.chefTargetRot = Math.PI;
      this.chefWorkTimer = 0.65;
      this.effects.emitBurst('tea', new THREE.Vector3(0.86, 1.48, -3.65));
      sfx.unlockPop();
      this.addPopup(new THREE.Vector3(0.86, 1.85, -3.65), '竹笼预蒸完成 · 3份点心秒出!', 'green', 'steam');
      return true;
    }
    if (action.kind === 'collect_street_cart') {
      if (!this.upgrades.streetCart || this.streetCartCash <= 0) return false;
      const amt = this.streetCartCash;
      this.streetCartCash = 0;
      this.cash += amt;
      this.dayGross += amt;
      this.localRep = Math.min(100, this.localRep + 2);
      this.effects.emitBurst('coins', new THREE.Vector3(-6.15, 1.45, 4.72));
      sfx.coinCheckout();
      this.addPopup(new THREE.Vector3(-6.15, 1.95, 4.72), `街角小摊收 +$${amt}`, 'gold', 'coin');
      return true;
    }

    // Actions allowed in BOTH day_prep & evening_service!
    const isDayAllowed =
      action.kind === 'pickup_supply_crate' ||
      action.kind === 'toggle_chalkboard' ||
      action.kind === 'morning_prep';
    if (this.dayPhase === 'day_prep' && !isDayAllowed) return false;

    if (action.kind === 'select_ticket') {
      this.selectedTicketId = action.ticketId;
      sfx.ingredientPlop(0);
      return true;
    }

    if (action.kind === 'fire_ticket') {
      const res = this.fireTicketOneTap(action.ticketId);
      return res.ok;
    }

    if (action.kind === 'take_order') {
      const c = this.customers.find((x) => x.tableIndex === action.tableIndex && x.state === 'ready_order');
      if (!c) return false;
      c.state = 'waiting_food';
      c.patience = c.maxPatience;
      const tkt: PendingTicket = {
        id: `tkt_${_orderSeq++}`,
        targetType: 'table',
        tableIndex: c.tableIndex,
        label: `${c.tableIndex + 1}号桌`,
        recipe: c.recipe,
        formulaIcons: getRecipeFormulaIcons(c.recipe),
        isCustom: c.isCustomRequest,
        customNote: c.customRequestNote,
      };
      this.pendingTickets.push(tkt);
      if (!this.selectedTicketId) this.selectedTicketId = tkt.id;
      sfx.orderDing();
      this.addPopup(
        new THREE.Vector3(c.rig.root.position.x, 1.78, c.rig.root.position.z),
        c.isCustomRequest ? `特调单 · ${c.recipe.name}` : `接单 · ${c.recipe.name}`,
        'gold',
        'order'
      );
      return true;
    }

    if (action.kind === 'takeout_accept') {
      if (this.courierState !== 'needs_accept' || !this.courierOrder) return false;
      this.courierState = 'waiting_food';
      this.courierPatience = this.upgrades.takeoutUpgraded ? 42 : 32;
      const tkt: PendingTicket = {
        id: `tkt_${_orderSeq++}`,
        targetType: 'takeout',
        tableIndex: -1,
        label: '外卖单',
        recipe: this.courierOrder,
        formulaIcons: getRecipeFormulaIcons(this.courierOrder),
      };
      this.pendingTickets.push(tkt);
      if (!this.selectedTicketId) this.selectedTicketId = tkt.id;
      sfx.orderDing();
      this.addPopup(
        new THREE.Vector3(this.courierRig.root.position.x, 1.9, this.courierRig.root.position.z),
        `接外卖 · ${this.courierOrder.name}`,
        'gold',
        'scooter'
      );
      return true;
    }

    if (action.kind === 'pour_tea') {
      const c = this.customers.find(
        (x) => x.tableIndex === action.tableIndex && (x.state === 'ready_order' || x.state === 'waiting_food')
      );
      if (!c || c.teaServed) return false;
      c.teaServed = true;
      c.patience = Math.min(c.maxPatience, c.patience + c.maxPatience * 0.48);
      this.setCustomerExpr(c, 'yum');
      this.diorama.setTableTea(action.tableIndex, true);
      const slot = this.diorama.tableSlots[action.tableIndex];
      this.effects.emitBurst('tea', new THREE.Vector3(slot.center.x, 0.92, slot.center.z));
      this.cash += 2;
      this.dayTips += 2;
      sfx.teaPour();
      this.addPopup(
        new THREE.Vector3(c.rig.root.position.x, 1.82, c.rig.root.position.z),
        '热茶回稳 +$2',
        'green',
        'tea'
      );
      return true;
    }

    if (action.kind === 'wash_sink') {
      if (this.dirtyPlates <= 0) return false;
      const washed = Math.min(2, this.dirtyPlates);
      this.dirtyPlates -= washed;
      this.cleanPlates = Math.min(this.maxPlates, this.cleanPlates + washed);
      this.hygieneScore = Math.min(100, this.hygieneScore + washed * 6);
      this.sinkWashTimer = 0.95;
      // Dispatch Chef Zhang to dash over to the 3D Sink & scrub!
      this.chefTask = 'to_sink';
      this.chefTarget.set(-2.95, 0, -2.92);
      this.chefTargetRot = Math.PI;
      this.chefWorkTimer = 0.80;
      this.diorama.setSinkDirtyCount(this.dirtyPlates);
      this.diorama.setPassCleanCount(this.cleanPlates);
      this.effects.emitBurst('suds', new THREE.Vector3(-2.95, 1.05, -3.62));
      sfx.washSplash();
      this.addPopup(new THREE.Vector3(-2.95, 1.65, -3.55), `洗净 +${washed} 盘`, 'green', 'sink');
      return true;
    }

    if (action.kind === 'restock_fridge') {
      const lowKeys = (Object.keys(this.stock) as StockKey[]).filter((k) => this.stock[k] <= 3);
      if (lowKeys.length === 0) return false;
      const cost = Math.min(this.cash, lowKeys.length * 4);
      this.cash = Math.max(0, this.cash - cost);
      this.dayStockSpent += cost;
      for (const k of lowKeys) {
        this.stock[k] += 5;
      }
      this.fridgePulseTimer = 0.55;
      // Dispatch Chef Zhang to dash over to the 3D Fridge!
      this.chefTask = 'to_fridge';
      this.chefTarget.set(-4.05, 0, -2.82);
      this.chefTargetRot = Math.PI;
      this.chefWorkTimer = 0.58;
      this.effects.emitBurst('frost', new THREE.Vector3(-4.25, 1.6, -3.25));
      sfx.fridgeRestock();
      this.addPopup(new THREE.Vector3(-4.25, 2.45, -3.4), `补料 +5 (-$${cost})`, 'gold', 'fridge');
      return true;
    }

    if (action.kind === 'wok_interact') {
      const wok = this.woks[action.wokIndex];
      if (!wok || !wok.order) return false;
      const [swStart, swEnd] = this.getSweetSpot();
      if (wok.progress < 0.30) {
        wok.progress = Math.min(swStart + 0.05, wok.progress + 0.14);
        this.effects.emitBurst('sizzle', new THREE.Vector3(wok.worldPos.x, 1.05, -3.55));
        sfx.wokStart();
        return true;
      }
      const isGolden = wok.progress >= swStart && wok.progress <= swEnd;
      const isBurnt = wok.progress > 1.04;
      this.plateFromWok(wok, isGolden, isBurnt);
      return true;
    }

    if (action.kind === 'serve_pass' || action.kind === 'takeout_serve') {
      if (this.waiterState !== 'idle') return false;
      const idx = this.passDishes.findIndex((p) => p.id === action.passId);
      if (idx === -1) return false;
      const item = this.passDishes[idx];

      if (item.order.targetType === 'table' && this.cleanPlates <= 0) {
        sfx.warnBuzz();
        this.addPopup(new THREE.Vector3(-2.95, 1.72, -3.55), '没干净盘子! 快洗碗', 'red', 'sink');
        return false;
      }

      this.passDishes.splice(idx, 1);
      this.syncPassMount();

      if (item.order.targetType === 'takeout') {
        if (this.courierState === 'waiting_food') {
          const menuPrice = this.getDishPrice(item.order.expectedRecipe);
          const basePay = item.order.matched
            ? menuPrice
            : Math.round(menuPrice * 0.5);
          const marketBonus = this.market.boostTakeout ? 4 : 0;
          const upBonus = this.upgrades.takeoutUpgraded ? Math.round(basePay * 0.3) : 0;
          const wokBonus = item.wokHei && item.order.matched ? 5 : 0;
          const total = basePay + marketBonus + upBonus + wokBonus;
          this.cash += total;
          this.dayGross += basePay;
          this.dayTips += marketBonus + upBonus + wokBonus;
          this.dayServed += 1;
          const tkName = item.order.expectedRecipe.name;
          this.dishSales.set(tkName, (this.dishSales.get(tkName) ?? 0) + 1);
          if (item.wokHei && item.order.matched) this.dayWokHei += 1;
          if (!item.order.matched) this.dayWrong += 1;
          this.localRep = Math.min(100, this.localRep + (item.order.matched ? 3 : -2));
          this.effects.emitBurst('coins', new THREE.Vector3(this.courierRig.root.position.x, 1.4, this.courierRig.root.position.z));
          sfx.coinCheckout();
          this.addPopup(
            new THREE.Vector3(this.courierRig.root.position.x, 1.85, this.courierRig.root.position.z),
            item.order.matched ? `+$${total}` : `+$${total} 错单`,
            item.order.matched ? 'green' : 'red',
            item.order.matched ? 'scooter' : 'warn'
          );
          this.courierBag.visible = true;
          this.courierPath = [V(2.35, 3.02), V(-2.65, 3.02), V(-4.45, 2.65), V(-6.15, 2.65), V(-6.15, -3.5)];
          this.courierWpIdx.value = 0;
          this.courierState = 'leaving';
        }
        return true;
      }

      this.cleanPlates = Math.max(0, this.cleanPlates - 1);
      this.diorama.setPassCleanCount(this.cleanPlates);
      this.waiterDelivery = item;
      while (this.waiterDishSlot.children.length > 0) {
        this.waiterDishSlot.remove(this.waiterDishSlot.children[0]);
      }
      this.waiterDishSlot.add(this.dishComposer.composeRecipe(item.order.cookedRecipe));
      this.waiterTray.visible = true;
      this.waiterPath = this.buildWaiterToTablePath(item.order.tableIndex);
      this.waiterWpIdx.value = 0;
      this.waiterState = 'delivering';
      sfx.orderDing();
      return true;
    }

    if (action.kind === 'checkout') {
      const ck = this.checkouts.get(action.tableIndex);
      if (!ck) return false;
      this.checkouts.delete(action.tableIndex);
      this.diorama.clearTableDish(action.tableIndex);
      this.dirtyPlates += 1;
      this.hygieneScore = Math.min(100, this.hygieneScore + 4);
      this.diorama.setSinkDirtyCount(this.dirtyPlates);
      const viralTip = this.viralRushTimer > 0 ? Math.round(ck.tip * 0.3) : 0;
      const total = ck.amount + ck.tip + viralTip;
      this.cash += total;
      this.dayGross += ck.amount;
      this.dayTips += ck.tip + viralTip;
      this.dayServed += 1;
      if (ck.dishName) {
        this.dishSales.set(ck.dishName, (this.dishSales.get(ck.dishName) ?? 0) + 1);
      }
      if (ck.wokHei) this.dayWokHei += 1;
      const slot = this.diorama.tableSlots[action.tableIndex];
      this.effects.emitBurst('coins', new THREE.Vector3(slot.center.x, 1.05, slot.center.z));
      sfx.coinCheckout();
      this.addPopup(
        new THREE.Vector3(slot.center.x, 1.35, slot.center.z),
        ck.wokHei ? `+$${total} 锅气` : `+$${total}`,
        'green',
        ck.wokHei ? 'wok' : 'coin'
      );
      return true;
    }

    if (action.kind === 'pickup_supply_crate') {
      if (!this.curbCrateReady) return false;
      this.curbCrateReady = false;
      this.diorama.setCurbCrates(false);
      // Unload fresh produce & fusion supplies from the Chinatown wholesale van!
      for (const k of Object.keys(this.stock) as StockKey[]) {
        this.stock[k] += this.stock[k] <= 3 ? 3 : 2;
      }
      this.vanState = 'leaving';
      this.fridgePulseTimer = 0.55;
      this.effects.emitBurst('frost', new THREE.Vector3(-6.12, 0.58, -0.42));
      sfx.fridgeRestock();
      this.addPopup(new THREE.Vector3(-6.12, 1.25, -0.42), '收货入库 · 全料补鲜!', 'green', 'crate');
      return true;
    }

    if (action.kind === 'pickup_parcel') {
      if (!this.curbParcelReady) return false;
      this.curbParcelReady = false;
      this.diorama.setCurbParcel(false);
      this.stock.exotic += 3;
      this.stock.dairy += 2;
      this.cash += 6;
      this.dayTips += 6;
      this.effects.emitBurst('coins', new THREE.Vector3(-5.88, 0.45, 2.02));
      sfx.unlockPop();
      this.addPopup(new THREE.Vector3(-5.88, 1.15, 2.02), '拆香料快递 · 辅料+5 +$6', 'gold', 'crate');
      return true;
    }

    if (action.kind === 'toggle_chalkboard') {
      this.streetPromo = this.streetPromo === 'trad' ? 'fusion' : 'trad';
      this.diorama.setFunnyMenu(this.streetPromo === 'fusion');
      sfx.ingredientPlop(this.streetPromo === 'fusion' ? 4 : 1);
      this.addPopup(
        new THREE.Vector3(-5.92, 1.28, 1.38),
        this.streetPromo === 'fusion' ? '黑板切换：中西融合特供' : '黑板切换：地道中餐推荐',
        'gold',
        'menu'
      );
      return true;
    }

    if (action.kind === 'morning_prep') {
      if (this.preppedDishesLeft > 0) return false;
      this.preppedDishesLeft = 5;
      // Dispatch Chef Zhang to dash right over to the 3D Cutting Board & chop prep!
      this.chefTask = 'to_fridge';
      this.chefTarget.set(0.95, 0, -2.92);
      this.chefTargetRot = Math.PI;
      this.chefWorkTimer = 0.72;
      this.effects.emitBurst('sizzle', new THREE.Vector3(1.42, 1.05, -3.55));
      sfx.ingredientPlop(4);
      this.addPopup(new THREE.Vector3(1.15, 1.72, -3.55), '备菜切配完成 · 接下来5道提速!', 'green', 'check');
      return true;
    }

    return false;
  }

  public doPreShiftPrep(): boolean {
    if (this.preppedDishesLeft >= 5 || this.cash < 4) return false;
    this.cash -= 4;
    this.dayStockSpent += 4;
    this.preppedDishesLeft = 5;
    sfx.unlockPop();
    return true;
  }

  private getSweetSpot(): [number, number] {
    return this.upgrades.kitchenUpgraded ? [0.54, 0.90] : [0.60, 0.86];
  }

  private plateFromWok(wok: WokSlot, wokHei: boolean, burnt: boolean) {
    if (!wok.order) return;
    const finished: PassDish = {
      id: `pass_${_orderSeq++}`,
      order: wok.order,
      wokHei,
      burnt,
    };
    this.passDishes.push(finished);
    this.syncPassMount();
    this.diorama.setWokContent(wok.index, null);
    this.diorama.setWokMotion(wok.index, 0, 0);

    // Chef Zhang turns & dashes over to the Pass Counter to slide the steaming plate out!
    this.chefTask = 'to_pass';
    this.chefTarget.set(-0.82, 0, -1.92);
    this.chefTargetRot = 0;
    this.chefWorkTimer = 0.42;

    const flameOrigin = new THREE.Vector3(wok.worldPos.x, 1.08, -3.55);
    if (wokHei && wok.order.matched) {
      this.wokBurstTimer = 0.65;
      this.chefHopTimer = 0.48;
      this.chefMischiefTimer = 2.4;
      this.exprBank.applyToCharacter(this.chefRig.root, 'yum');
      this.effects.emitBurst('wokhei', flameOrigin);
      sfx.wokHeiPerfect();
      this.addPopup(wok.worldPos.clone().add(new THREE.Vector3(0, 0.25, 0)), '锅气满星!', 'gold', 'wok');
    } else if (burnt) {
      this.hygieneScore = Math.max(0, this.hygieneScore - 8);
      sfx.warnBuzz();
      this.addPopup(wok.worldPos.clone().add(new THREE.Vector3(0, 0.25, 0)), '稍微炒过头', 'red', 'burn');
    } else {
      this.effects.emitBurst('sizzle', flameOrigin);
      sfx.plateReady();
      this.addPopup(wok.worldPos.clone().add(new THREE.Vector3(0, 0.25, 0)), '出锅装盘!', 'gold', 'plate');
    }

    wok.order = null;
    wok.progress = 0;
  }

  private syncPassMount() {
    if (this.passDishes.length > 0) {
      this.diorama.setPassDish(this.passDishes[0].order.cookedRecipe);
    } else {
      this.diorama.setPassDish(null);
    }
  }

  public triggerTastingReaction(
    dishId: DishId,
    overrides?: { container?: ContainerType; topping?: ToppingType; recipe?: RecipeDef }
  ) {
    const recipe =
      overrides?.recipe ??
      DISH_CATALOG.find((d) => d.id === dishId) ??
      STARTER_RECIPES[0];

    this.diorama.placeDishOnTable(2, recipe.id, { ...overrides, recipe });
    this.diorama.placeDishOnTable(3, recipe.id, { ...overrides, recipe });

    this.chefMischiefTimer = 4.0;
    this.exprBank.applyToCharacter(this.chefRig.root, 'mischief');

    for (const c of this.customers) {
      if (c.state !== 'outside' && c.state !== 'leaving' && (c.tableIndex === 2 || c.tableIndex === 3 || c.tableIndex === 0)) {
        c.recipe = recipe;
        this.applyEatingReaction(c, recipe, false, false, true);
      }
    }
  }

  private applyEatingReaction(
    c: CustomerAgent,
    recipe: RecipeDef,
    wokHei: boolean,
    burnt: boolean,
    matched: boolean
  ) {
    if (!matched) {
      if (c.prefersFusion && recipe.isFusion && !recipe.isDarkCuisine) {
        c.reactMode = 'shock';
        c.reactTimer = 2.0;
        c.reactQuote = '上错了?!';
        c.reactNextMode = 'yum';
        c.reactNextQuote = '意外挺香!';
        this.setCustomerExpr(c, 'shock');
      } else {
        c.reactMode = 'shock';
        c.reactTimer = 4.5;
        c.reactQuote = '这不是我点的!';
        c.reactNextMode = 'spicy';
        c.reactNextQuote = '扣小费了';
        this.setCustomerExpr(c, 'shock');
      }
      return;
    }

    // Neighborhood regular enjoys a well-matched fusion dish -> warm word-of-mouth tip boost!
    if (c.charId === 'customer_a' && recipe.isFusion && !burnt && !recipe.isDarkCuisine) {
      this.viralRushTimer = 15;
      this.localRep = Math.min(100, this.localRep + 3);
      const slot = this.diorama.tableSlots[c.tableIndex];
      if (slot) {
        this.effects.emitBurst('coins', new THREE.Vector3(slot.center.x, 1.35, slot.center.z));
        this.addPopup(
          new THREE.Vector3(slot.center.x, 1.85, slot.center.z),
          '熟客好评 · 小费+30%',
          'gold',
          'sparkle'
        );
      }
    }

    const isSpicy = recipe.base === 'mapo' || recipe.id === 'mapo_tofu';
    if (burnt || recipe.isDarkCuisine) {
      c.reactMode = 'shock';
      c.reactTimer = 2.4;
      c.reactQuote = burnt ? '有点糊味…' : recipe.shortShock;
      c.reactNextMode = 'spicy';
      c.reactNextQuote = burnt ? '下次轻点火' : recipe.shortYum;
      this.setCustomerExpr(c, 'shock');
      return;
    }
    if (recipe.isFusion) {
      c.reactMode = 'shock';
      c.reactTimer = 2.0;
      c.reactQuote = recipe.shortShock;
      c.reactNextMode = isSpicy ? 'spicy' : 'yum';
      c.reactNextQuote = wokHei ? `锅气·${recipe.shortYum}` : recipe.shortYum;
      this.setCustomerExpr(c, 'shock');
    } else if (isSpicy) {
      c.reactMode = 'spicy';
      c.reactTimer = 4.8;
      c.reactQuote = wokHei ? '麻香过瘾!' : recipe.shortYum;
      this.setCustomerExpr(c, 'spicy');
    } else {
      c.reactMode = 'yum';
      c.reactTimer = 4.8;
      c.reactQuote = wokHei ? '锅气绝了!' : recipe.shortYum;
      this.setCustomerExpr(c, 'yum');
    }
  }

  private setCustomerExpr(c: CustomerAgent, expr: ExpressionId) {
    if (c.expr !== expr) {
      c.expr = expr;
      this.exprBank.applyToCharacter(c.rig.root, expr);
    }
  }

  private buildEnterPath(tableIndex: number, seatIndex: number): THREE.Vector3[] {
    const seat = this.diorama.tableSlots[tableIndex].seats[seatIndex];
    // Outdoor Patio Tables (6 & 7) sit directly on the South wrap-around sidewalk!
    if (tableIndex >= 6) {
      return [V(-6.15, 2.65), V(-6.15, 4.90), V(seat.pos.x, seat.pos.z)];
    }
    const pts: THREE.Vector3[] = [V(-6.15, 2.65), V(-4.55, 2.65), V(-2.65, 2.95)];
    if (tableIndex <= 3) {
      pts.push(V(-2.65, seat.pos.z), V(seat.pos.x, seat.pos.z));
    } else {
      pts.push(V(2.15, 2.95), V(2.15, seat.pos.z), V(seat.pos.x, seat.pos.z));
    }
    return pts;
  }

  private buildExitPath(tableIndex: number): THREE.Vector3[] {
    if (tableIndex >= 6) {
      return [V(-6.15, 4.90), V(-6.20, 2.65), V(-6.20, -3.2)];
    }
    const pts: THREE.Vector3[] = [];
    if (tableIndex <= 3) {
      pts.push(V(-2.65, 2.95));
    } else {
      pts.push(V(2.15, 2.95), V(-2.65, 2.95));
    }
    pts.push(V(-4.55, 2.65), V(-6.20, 2.65), V(-6.20, -3.2));
    return pts;
  }

  private buildWaiterToTablePath(tableIndex: number): THREE.Vector3[] {
    if (tableIndex === 0) return [V(2.15, -0.82), V(2.15, 1.15), V(-2.65, 1.15), V(-2.95, -0.18)];
    if (tableIndex === 1) return [V(2.15, -0.82), V(2.15, 1.15), V(-2.65, 1.15), V(-2.95, 1.18)];
    if (tableIndex === 2) return [V(2.15, -0.82), V(2.15, 1.12), V(-0.25, 1.12), V(-0.45, 0.18)];
    if (tableIndex === 3) return [V(2.15, -0.82), V(2.15, 2.95), V(-0.45, 2.95), V(-0.45, 2.08)];
    if (tableIndex === 5) return [V(2.15, -0.82), V(2.15, 2.15), V(1.85, 2.15)];
    if (tableIndex === 6) return [V(2.15, -0.82), V(2.15, 2.95), V(-4.55, 2.65), V(-5.95, 2.65), V(-5.95, 4.90), V(-2.85, 4.35)];
    if (tableIndex === 7) return [V(2.15, -0.82), V(2.15, 2.95), V(-4.55, 2.65), V(-5.95, 2.65), V(-5.95, 4.90), V(-1.15, 4.35)];
    return [V(2.15, -0.82), V(2.15, 0.25), V(1.85, 0.25)];
  }

  public getGuestCount(): number {
    return this.customers.filter((c) => c.state !== 'outside').length;
  }

  public getHudState(): GameHudState {
    const p = this.dayPhase === 'day_prep' ? 0 : Math.min(1, this.dayTime / this.dayDuration);
    const totalMins = Math.floor(17.5 * 60 + p * 4.5 * 60); // Evening golden rush: 17:30 -> 22:00
    const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
    const mm = String(Math.floor((totalMins % 60) / 5) * 5).padStart(2, '0');
    const maxWoks = this.upgrades.kitchenUpgraded ? 2 : 1;
    const freeWoks = this.woks.slice(0, maxWoks).filter((w) => !w.order).length;
    const eveningBuffTags: string[] = [];
    if (this.eventSpicyBonus) eveningBuffTags.push('花椒辣菜+40%');
    if (this.eventTrafficBoost) eveningBuffTags.push('路口引流+25%');
    if (this.eventPatienceBoost) eveningBuffTags.push('熟客耐心+25%');
    if (this.eventMagazineTarget) eveningBuffTags.push('杂志保A奖$20');
    if (this.preppedDishesLeft > 0) eveningBuffTags.push(`备菜提速×${this.preppedDishesLeft}`);
    if (this.upgrades.bambooSteamer && this.steamerStock > 0) eveningBuffTags.push(`竹笼现蒸×${this.steamerStock}`);

    return {
      mode: this.mode,
      dayPhase: this.dayPhase,
      day: this.day,
      dayProgress: p,
      clockText: this.dayPhase === 'day_prep' ? '白天筹备' : `${hh}:${mm}`,
      cash: this.cash,
      tradRep: Math.round(this.tradRep),
      localRep: Math.round(this.localRep),
      servedToday: this.dayServed,
      wokHeiToday: this.dayWokHei,
      cleanPlates: this.cleanPlates,
      maxPlates: this.maxPlates,
      dirtyPlates: this.dirtyPlates,
      hygieneScore: Math.round(this.hygieneScore),
      healthGrade: this.healthGrade,
      inspectionActive: this.inspectionState === 'active',
      inspectionSec: Math.ceil(this.inspectionTimer),
      preppedDishesLeft: this.preppedDishesLeft,
      steamerStock: this.steamerStock,
      streetCartCash: this.streetCartCash,
      unlockedBases: Array.from(this.unlockedBases),
      unlockedTwists: Array.from(this.unlockedTwists),
      sousRole: this.sousRole,
      waiterRole: this.waiterRole,
      streetEvent: this.streetEvent,
      streetEventResolved: this.streetEventResolved,
      streetEventChoiceText: this.streetEventChoiceText,
      activeMenuCount: this.activeMenu.length,
      maxActiveMenu: this.maxActiveMenu,
      eveningBuffTags,
      regulars: this.regulars.map((r) => ({ ...r })),
      stock: { ...this.stock },
      market: this.market,
      pendingTickets: [...this.pendingTickets],
      selectedTicketId: this.selectedTicketId,
      freeWoks,
      passCount: this.passDishes.length,
      dayOver: this.dayOver,
      prepPhase: this.prepPhase,
      summary: this.lastSummary,
    };
  }

  public getSpatialBubbles(): SpatialBubbleData[] {
    const list: SpatialBubbleData[] = [];
    const maxWoks = this.upgrades.kitchenUpgraded ? 2 : 1;
    const [swStart, swEnd] = this.getSweetSpot();

    // 0. Exterior Curbside Interactive Badges (Wholesale Supply Crates, Bamboo Steamer, Street Cart & Across-the-Street Stalls!)
    if (this.curbCrateReady) {
      list.push({
        id: 'curb_crate',
        worldPos: new THREE.Vector3(-6.12, 1.05, -0.42),
        icon: 'crate',
        text: '门外收货',
        subtext: '全料补鲜',
        mood: 'gold',
        action: { kind: 'pickup_supply_crate' },
        visible: true,
      });
    }
    if (this.preppedDishesLeft <= 0 && this.mode === 'service') {
      list.push({
        id: 'station_prep',
        worldPos: new THREE.Vector3(1.38, 1.56, -3.55),
        icon: 'cook_mode',
        text: '备菜切配',
        subtext: '提速5道',
        mood: 'action',
        action: { kind: 'morning_prep' },
        visible: true,
      });
    }
    if (this.upgrades.bambooSteamer && this.steamerStock === 0 && this.mode === 'service') {
      list.push({
        id: 'station_steamer',
        worldPos: new THREE.Vector3(0.86, 1.78, -3.65),
        icon: 'steam',
        text: '竹笼预蒸',
        subtext: '3份秒出',
        mood: 'serve',
        action: { kind: 'pre_steam_batch' },
        visible: true,
      });
    }
    if (this.upgrades.streetCart && this.streetCartCash > 0) {
      list.push({
        id: 'station_cart',
        worldPos: new THREE.Vector3(-6.15, 2.05, 4.72),
        icon: 'coin',
        text: `摊车收 $${this.streetCartCash}`,
        subtext: '外带流水',
        mood: 'gold',
        action: { kind: 'collect_street_cart' },
        visible: true,
      });
    }

    // Phase 1 Daytime Prep Bubbles: Across-the-Street 3D Market Stalls + Street Visitor + Live R&D Tasting Seat!
    if (this.dayPhase === 'day_prep') {
      const lockedBases = FUSION_BASES.filter((b) => !this.unlockedBases.has(b.id)).length;
      const lockedTwists = FUSION_TWISTS.filter((t) => !this.unlockedTwists.has(t.id)).length;
      list.push({
        id: 'stall_chinatown',
        worldPos: new THREE.Vector3(-13.25, 2.48, -1.95),
        icon: 'lantern',
        text: '唐人街早市',
        subtext: lockedBases > 0 ? `${lockedBases}种新菜待解锁` : '干货半价',
        mood: 'action',
        action: { kind: 'open_chinatown_stall' },
        visible: true,
      });
      list.push({
        id: 'stall_farm',
        worldPos: new THREE.Vector3(-13.25, 2.48, 2.05),
        icon: 'cheese',
        text: '本地农夫市集',
        subtext: lockedTwists > 0 ? `${lockedTwists}种融合料` : '鲜货半价',
        mood: 'serve',
        action: { kind: 'open_farm_stall' },
        visible: true,
      });

      const visitor = this.customers.find((c) => c.state === 'street_visitor');
      if (visitor && !this.streetEventResolved) {
        list.push({
          id: 'street_event_visitor',
          worldPos: new THREE.Vector3(-5.48, 1.78, 0.72),
          icon: 'bell',
          text: '街区来客',
          subtext: '待决事件',
          mood: 'gold',
          action: { kind: 'open_street_event' },
          visible: true,
        });
      }
      const taster = this.customers.find((c) => c.state === 'day_taster');
      if (taster) {
        if (taster.reactMode !== 'none') {
          list.push({
            id: `react_${taster.id}`,
            worldPos: new THREE.Vector3(taster.rig.root.position.x, 1.72, taster.rig.root.position.z),
            icon: taster.reactMode === 'shock' ? 'shock' : taster.reactMode === 'spicy' ? 'mapo' : 'yum',
            text: taster.reactQuote,
            mood: taster.reactMode,
            visible: true,
          });
        } else {
          list.push({
            id: 'day_taster_seat',
            worldPos: new THREE.Vector3(taster.rig.root.position.x, 1.72, taster.rig.root.position.z),
            icon: 'lab',
            text: '试吃席',
            subtext: '点我研菜试吃',
            mood: 'serve',
            action: { kind: 'open_tasting_lab' },
            visible: true,
          });
        }
      }
      return list;
    }

    if (this.curbParcelReady) {
      list.push({
        id: 'curb_parcel',
        worldPos: new THREE.Vector3(-5.88, 0.92, 2.02),
        icon: 'crate',
        text: '门外快递',
        subtext: '香料包',
        mood: 'action',
        action: { kind: 'pickup_parcel' },
        visible: true,
      });
    }

    // 1. 3D Stainless Fridge Restock Station (shows when any stock is <= 2!)
    const lowStockCount = (Object.keys(this.stock) as StockKey[]).filter((k) => this.stock[k] <= 2).length;
    const emptyStock = (Object.keys(this.stock) as StockKey[]).some((k) => this.stock[k] === 0);
    if (lowStockCount > 0 && !(this.upgrades.autoRestock || this.sousRole === 'support')) {
      list.push({
        id: 'station_fridge',
        worldPos: new THREE.Vector3(-4.15, 2.48, -3.25),
        icon: 'fridge',
        text: emptyStock ? '断货! 补料' : `补料 (${lowStockCount})`,
        mood: emptyStock ? 'urgent' : 'action',
        action: { kind: 'restock_fridge' },
        visible: true,
      });
    }

    // 2. 3D Double-Basin Sink Dishwashing Station
    if ((this.dirtyPlates > 0 || this.sinkWashTimer > 0) && !this.upgrades.dishwasher) {
      const noClean = this.cleanPlates === 0;
      const washing = this.sinkWashTimer > 0;
      list.push({
        id: 'station_sink',
        worldPos: new THREE.Vector3(-2.75, 1.82, -3.35),
        icon: 'sink',
        text: washing
          ? '冲水中…'
          : noClean
          ? `快洗碗! (${this.dirtyPlates})`
          : `洗碗 (${this.dirtyPlates})`,
        mood: washing ? 'serve' : noClean ? 'urgent' : 'action',
        action: this.dirtyPlates > 0 ? { kind: 'wash_sink' } : undefined,
        progress: washing ? 1 - this.sinkWashTimer / 0.85 : undefined,
        visible: true,
      });
    }

    // 3. Wok Stove Interactive Heat Timing Bars!
    for (let i = 0; i < maxWoks; i++) {
      const w = this.woks[i];
      if (w.order) {
        const inSweet = w.progress >= swStart && w.progress <= swEnd;
        const burning = w.progress > 1.04;
        list.push({
          id: `wok_${i}`,
          worldPos: w.worldPos.clone(),
          icon: burning ? 'burn' : inSweet ? 'wok' : w.order.cookedRecipe.icon,
          text: burning
            ? '快糊! 点起锅'
            : inSweet
            ? '点我抢锅气!'
            : w.order.cookedBySous
            ? `小宝·${w.order.cookedRecipe.name}`
            : w.order.cookedRecipe.name,
          mood: burning ? 'urgent' : inSweet ? 'gold' : 'action',
          action: { kind: 'wok_interact', wokIndex: i },
          progress: Math.min(1, w.progress),
          sweetSpot: [swStart, swEnd],
          inSweetSpot: inSweet,
          visible: true,
        });
      }
    }

    // 4. Pass-Through Counter Ready Dish Badge
    if (this.passDishes.length > 0 && this.waiterState === 'idle') {
      const top = this.passDishes[0];
      const isTakeout = top.order.targetType === 'takeout';
      const blockedByPlates = !isTakeout && this.cleanPlates <= 0;
      list.push({
        id: 'pass_serve',
        worldPos: new THREE.Vector3(-0.75, 1.56, -1.25),
        icon: blockedByPlates ? 'sink' : isTakeout ? 'scooter' : 'plate',
        text: blockedByPlates
          ? '缺干净盘!'
          : isTakeout
          ? '交外卖'
          : `上菜 · ${top.order.tableIndex + 1}号桌`,
        subtext: top.wokHei && top.order.matched ? '锅气' : !top.order.matched ? '错单' : undefined,
        subIcon: top.wokHei && top.order.matched ? 'wok' : !top.order.matched ? 'warn' : undefined,
        mood: blockedByPlates ? 'urgent' : 'serve',
        action: isTakeout
          ? { kind: 'takeout_serve', passId: top.id }
          : { kind: 'serve_pass', passId: top.id },
        visible: true,
      });
    }

    // 5. Table Checkout Badges
    for (const [tIdx, ck] of this.checkouts.entries()) {
      const slot = this.diorama.tableSlots[tIdx];
      list.push({
        id: `checkout_${tIdx}`,
        worldPos: new THREE.Vector3(slot.center.x, 1.38, slot.center.z),
        icon: 'coin',
        text: `收 $${ck.amount + ck.tip}`,
        subtext: '清桌',
        mood: 'gold',
        action: { kind: 'checkout', tableIndex: tIdx },
        visible: true,
      });
    }

    // 6. Customer Orders (1-Tap Fire on Waiting!) + Hot Tea Rescue
    for (const c of this.customers) {
      if (c.state === 'ready_order') {
        const ratio = Math.max(0, c.patience / c.maxPatience);
        const formulaHtml = getRecipeFormulaIcons(c.recipe);
        const needTea = !c.teaServed && ratio < 0.62 && !this.upgrades.teaDispenser;
        const reg = this.getRegular(c.charId);
        const starPrefix = reg && reg.stars > 0 ? `${'★'.repeat(reg.stars)} ` : '';
        const orderSub = c.isCustomRequest
          ? `${c.customRequestNote ?? '客制'} +$4`
          : `${starPrefix}${c.recipe.name}`;
        list.push({
          id: `ord_${c.id}`,
          worldPos: new THREE.Vector3(c.rig.root.position.x, 1.72, c.rig.root.position.z),
          icon: 'order',
          text: c.recipe.name,
          textHtml: formulaHtml,
          subtext: orderSub,
          mood: ratio < 0.35 ? 'urgent' : c.isCustomRequest ? 'gold' : 'action',
          action: { kind: 'take_order', tableIndex: c.tableIndex },
          secondaryAction: needTea
            ? { icon: 'tea', label: '续茶', action: { kind: 'pour_tea', tableIndex: c.tableIndex } }
            : undefined,
          progress: ratio,
          visible: true,
        });
      } else if (c.state === 'waiting_food') {
        const ratio = Math.max(0, c.patience / c.maxPatience);
        const needTea = !c.teaServed && ratio < 0.62 && !this.upgrades.teaDispenser;
        const tkt = this.pendingTickets.find((t) => t.targetType === 'table' && t.tableIndex === c.tableIndex);
        list.push({
          id: `wait_${c.id}`,
          worldPos: new THREE.Vector3(c.rig.root.position.x, 1.66, c.rig.root.position.z),
          icon: tkt ? 'wok' : 'bell',
          text: tkt ? `一键下锅 · ${c.recipe.name}` : `烹制中 · ${c.recipe.name}`,
          subtext: c.isCustomRequest ? '特调 +$4' : undefined,
          mood: ratio < 0.32 ? 'urgent' : tkt && c.isCustomRequest ? 'gold' : 'normal',
          action: tkt ? { kind: 'fire_ticket', ticketId: tkt.id } : undefined,
          secondaryAction: needTea
            ? { icon: 'tea', label: '续茶', action: { kind: 'pour_tea', tableIndex: c.tableIndex } }
            : undefined,
          progress: ratio,
          visible: true,
        });
      } else if (c.state === 'eating' && c.reactMode !== 'none') {
        list.push({
          id: `react_${c.id}`,
          worldPos: new THREE.Vector3(c.rig.root.position.x, 1.66, c.rig.root.position.z),
          icon: c.reactMode === 'shock' ? 'shock' : c.reactMode === 'spicy' ? 'mapo' : 'yum',
          text: c.reactQuote,
          mood: c.reactMode,
          visible: true,
        });
      }
    }

    // 7. Delivery Courier Badge
    if (this.courierState === 'needs_accept' && this.courierOrder) {
      list.push({
        id: 'courier_accept',
        worldPos: new THREE.Vector3(this.courierRig.root.position.x, 1.95, this.courierRig.root.position.z),
        icon: 'scooter',
        text: this.courierOrder.name,
        subtext: '接外卖',
        mood: 'action',
        action: { kind: 'takeout_accept' },
        progress: Math.max(0, this.courierPatience / 30),
        visible: true,
      });
    } else if (this.courierState === 'waiting_food' && this.courierOrder) {
      const takeoutTkt = this.pendingTickets.find((t) => t.targetType === 'takeout');
      list.push({
        id: 'courier_wait',
        worldPos: new THREE.Vector3(this.courierRig.root.position.x, 1.92, this.courierRig.root.position.z),
        icon: takeoutTkt ? 'wok' : 'scooter',
        text: takeoutTkt ? `下锅 · ${this.courierOrder.name}` : `等餐 · ${this.courierOrder.name}`,
        mood: 'normal',
        action: takeoutTkt ? { kind: 'fire_ticket', ticketId: takeoutTkt.id } : undefined,
        progress: Math.max(0, this.courierPatience / 36),
        visible: true,
      });
    }

    return list;
  }

  public update(dt: number, active: boolean) {
    if (!active) return;

    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].age += dt;
      this.popups[i].worldPos.y += dt * 0.45;
      if (this.popups[i].age > 1.35) this.popups.splice(i, 1);
    }

    if (this.wokBurstTimer > 0) this.wokBurstTimer = Math.max(0, this.wokBurstTimer - dt);
    if (this.viralRushTimer > 0) this.viralRushTimer = Math.max(0, this.viralRushTimer - dt);

    // Dynamic 3D Sink running faucet & foam scrub animation
    if (this.sinkWashTimer > 0) {
      this.sinkWashTimer = Math.max(0, this.sinkWashTimer - dt);
      this.sinkWashPhase += dt;
      this.diorama.setSinkWashing(this.sinkWashTimer > 0, this.sinkWashPhase);
    } else {
      this.diorama.setSinkWashing(false, 0);
    }

    // Dynamic 3D Fridge bounce pulse animation
    if (this.fridgePulseTimer > 0) {
      this.fridgePulseTimer = Math.max(0, this.fridgePulseTimer - dt);
      const wave = Math.sin((this.fridgePulseTimer / 0.55) * Math.PI);
      this.diorama.setFridgePulse(wave);
    } else {
      this.diorama.setFridgePulse(0);
    }

    // Smooth 3D Wholesale Delivery Van movement along curb street (active in BOTH Day Prep & Evening!)
    if (this.vanState === 'arriving') {
      this.vanZ = Math.min(-0.85, this.vanZ + dt * 2.8);
      this.diorama.setDeliveryVan(true, this.vanZ);
      if (this.vanZ >= -0.85) {
        this.vanState = 'parked';
        this.curbCrateReady = true;
        this.diorama.setCurbCrates(true);
        sfx.orderDing();
        this.addPopup(new THREE.Vector3(-6.12, 1.35, -0.42), '进货车到了! 门外收生鲜', 'gold', 'crate');
      }
    } else if (this.vanState === 'leaving') {
      this.vanZ += dt * 3.2;
      this.diorama.setDeliveryVan(true, this.vanZ);
      if (this.vanZ >= 7.2) {
        this.vanState = 'hidden';
        this.diorama.setDeliveryVan(false, -6.8);
      }
    }

    // Animate Passing 3D NYC Yellow Taxi & Strolling Neighborhood Pedestrians (active in Day Prep & Evening!)
    this.updateStreetLife(dt);

    // Phase 1: Daytime Free-Prep — animate cozy sunlit 3D scene with ZERO countdown stress!
    if (this.dayPhase === 'day_prep') {
      this.updateWoksAndChef(dt);
      this.updateSousChef(dt);
      this.updateWaiter(dt);
      this.updateCustomers(dt);
      this.updateDoor(dt);
      return;
    }

    if (this.dayPhase === 'closing' || this.dayOver) {
      return;
    }

    // Phase 2: Evening Golden Rush (80s snappy service!)
    if (this.mode === 'service' && !this.dayOver) {
      this.dayTime += dt;
      if (this.dayTime >= this.dayDuration) {
        if (this.streetCartCash > 0) {
          this.cash += this.streetCartCash;
          this.dayGross += this.streetCartCash;
          this.streetCartCash = 0;
        }
        this.finishDay();
        return;
      }

      // 0. Street-Corner Dumpling Cart Passive Passerby Sales!
      if (this.upgrades.streetCart) {
        this.streetCartTimer -= dt;
        if (this.streetCartTimer <= 0) {
          this.streetCartTimer = 8.5;
          const sale = 11 + Math.floor(Math.random() * 4);
          this.streetCartCash = Math.min(60, this.streetCartCash + sale);
          this.effects.emitBurst('sizzle', new THREE.Vector3(-6.15, 1.15, 4.72));
          this.addPopup(new THREE.Vector3(-6.15, 1.78, 4.72), `街角外带 +$${sale}`, 'gold', 'dumpling');
          if (this.waiterRole === 'hospitality' && this.streetCartCash >= 22) {
            this.handleAction({ kind: 'collect_street_cart' });
          }
        }
      }

      // 1. Live Kitchen Cleanliness & Mid-Shift NYC Health Inspection!
      let hygieneDelta = 0;
      if (this.dirtyPlates >= 3) hygieneDelta -= 2.2;
      else if (this.dirtyPlates === 2) hygieneDelta -= 0.55;
      if (this.checkouts.size > 0) hygieneDelta -= this.checkouts.size * 0.9;
      if (this.upgrades.dishwasher) hygieneDelta += 1.5;
      if (hygieneDelta !== 0) {
        this.hygieneScore = THREE.MathUtils.clamp(this.hygieneScore + hygieneDelta * dt, 0, 100);
      }

      const dayP = this.dayTime / this.dayDuration;
      if (this.inspectionState === 'idle' && dayP >= 0.42) {
        this.inspectionState = 'active';
        this.inspectionTimer = 8.0;
        sfx.orderDing();
        this.addPopup(new THREE.Vector3(3.6, 2.2, -0.9), '纽约卫生巡检开始! 请清理脏盘', 'gold', 'sink');
      } else if (this.inspectionState === 'active') {
        this.inspectionTimer -= dt;
        if (this.inspectionTimer <= 0) {
          this.inspectionState = 'done';
          this.inspectionTimer = 0;
          this.finalizeInspection();
        }
      }

      // 2. Exterior Street Events: Evening Spice Parcel & Emergency Supply Van!
      if (!this.parcelSpawnedToday && dayP >= 0.28) {
        this.parcelSpawnedToday = true;
        this.curbParcelReady = true;
        this.diorama.setCurbParcel(true);
        sfx.orderDing();
        this.addPopup(new THREE.Vector3(-5.88, 1.25, 2.02), '门外送到香料快递!', 'gold', 'crate');
      }
      const anyVeryLow = (Object.keys(this.stock) as StockKey[]).some((k) => this.stock[k] <= 2);
      if (!this.midDayVanSpawned && this.vanState === 'hidden' && anyVeryLow && dayP >= 0.38) {
        this.midDayVanSpawned = true;
        this.vanState = 'arriving';
        this.vanZ = -6.8;
        this.diorama.setDeliveryVan(true, this.vanZ);
      }
    }

    this.updateAutomations(dt);
    this.updateWoksAndChef(dt);
    this.updateSousChef(dt);
    this.updateWaiter(dt);
    this.updateCourier(dt);
    this.updateCustomers(dt);
    this.updateDoor(dt);
  }

  private updateStreetLife(dt: number) {
    // NYC Yellow Taxi smoothly cruising along the far lane (X = -10.35)
    this.taxiZ += dt * 2.15;
    if (this.taxiZ > 8.2) this.taxiZ = -8.6;
    this.diorama.setTaxiZ(this.taxiZ);

    // Ambient 3D neighborhood pedestrians strolling the across-the-street market & corner sidewalk
    for (const s of this.strollers) {
      s.phase += dt;
      const pos = s.rig.root.position;
      if (s.pauseTimer > 0) {
        s.pauseTimer -= dt;
        applySkinnedPose(s.rig, 'wait', s.phase, dt);
        continue;
      }
      pos.z += s.dir * s.speed * dt;
      if (pos.z >= s.zMax) {
        pos.z = s.zMax;
        s.dir = -1;
        s.pauseTimer = 1.6;
      } else if (pos.z <= s.zMin) {
        pos.z = s.zMin;
        s.dir = 1;
        s.pauseTimer = 1.4;
      }
      s.rig.root.rotation.y = s.dir > 0 ? 0 : Math.PI;
      applySkinnedPose(s.rig, 'walk', s.phase, dt);
    }
  }

  private updateAutomations(dt: number) {
    // 1. Auto-Dishwasher upgrade OR showcase mode
    if ((this.upgrades.dishwasher || this.mode === 'showcase') && this.dirtyPlates > 0) {
      this.autoWashTimer += dt;
      if (this.autoWashTimer >= 2.0) {
        this.autoWashTimer = 0;
        this.dirtyPlates -= 1;
        this.cleanPlates = Math.min(this.maxPlates, this.cleanPlates + 1);
        this.hygieneScore = Math.min(100, this.hygieneScore + 5);
        this.sinkWashTimer = 0.55;
        this.diorama.setSinkDirtyCount(this.dirtyPlates);
        this.diorama.setPassCleanCount(this.cleanPlates);
        this.effects.emitBurst('suds', new THREE.Vector3(-2.95, 1.05, -3.62));
      }
    }

    // 2. Auto-Restock when Xiao-Bao is in 'support' role OR upgraded ('autoRestock') OR showcase
    if (this.sousRole === 'support' || this.upgrades.autoRestock || this.mode === 'showcase') {
      const threshold = this.sousRole === 'support' ? 1 : 0;
      for (const k of Object.keys(this.stock) as StockKey[]) {
        if (this.stock[k] <= threshold) {
          this.stock[k] += 5;
          this.fridgePulseTimer = 0.45;
          this.effects.emitBurst('frost', new THREE.Vector3(-4.25, 1.6, -3.25));
          if (this.sousTask === 'idle') {
            this.sousTask = 'to_fridge';
            this.sousTarget.set(-4.05, 0, -2.75);
            this.sousTargetRot = Math.PI;
            this.sousTimer = 0.7;
          }
          if (this.mode === 'service') {
            const cost = Math.min(this.cash, 4);
            this.cash -= cost;
            this.dayStockSpent += cost;
          }
        }
      }
    }

    // 3. Auto Hot-Tea Dispenser upgrade OR Event Auto-Tea
    if (this.upgrades.teaDispenser || this.eventAutoTea) {
      for (const c of this.customers) {
        if (!c.teaServed && (c.state === 'ready_order' || c.state === 'waiting_food')) {
          if (c.patience / c.maxPatience < 0.48) {
            c.teaServed = true;
            c.patience = Math.min(c.maxPatience, c.patience + c.maxPatience * 0.45);
            this.diorama.setTableTea(c.tableIndex, true);
            const slot = this.diorama.tableSlots[c.tableIndex];
            this.effects.emitBurst('tea', new THREE.Vector3(slot.center.x, 0.92, slot.center.z));
          }
        }
      }
    }

    // 4. Waiter Ming Hospitality Role: auto-clear finished tables + pour tea!
    if (this.waiterRole === 'hospitality' && this.mode === 'service') {
      this.autoHospitalityTimer += dt;
      if (this.autoHospitalityTimer >= 1.1) {
        this.autoHospitalityTimer = 0;
        const firstCk = this.checkouts.keys().next().value;
        if (typeof firstCk === 'number') {
          this.handleAction({ kind: 'checkout', tableIndex: firstCk });
        } else {
          const thirsty = this.customers.find(
            (c) =>
              !c.teaServed &&
              (c.state === 'ready_order' || c.state === 'waiting_food') &&
              c.patience / c.maxPatience < 0.58
          );
          if (thirsty) {
            this.handleAction({ kind: 'pour_tea', tableIndex: thirsty.tableIndex });
          }
        }
      }
    }

    // 5. Showcase auto-mode seamlessly fires pending tickets
    if (this.mode === 'showcase' && this.pendingTickets.length > 0) {
      const tkt = this.pendingTickets[0];
      this.cookAssembledDish(tkt.id, tkt.recipe.base, tkt.recipe.twist, tkt.recipe.method, true);
    }
  }

  private finishDay() {
    this.dayOver = true;
    this.dayPhase = 'closing';
    const rent = 35 + (this.day - 1) * 10;
    this.cash = Math.max(0, this.cash - rent);

    let eventBonusNote: string | undefined;
    if (this.eventMagazineTarget) {
      if (this.healthGrade === 'A') {
        this.cash += 20;
        this.dayTips += 20;
        this.localRep = Math.min(100, this.localRep + 9);
        eventBonusNote = '杂志采风达标(A级) · 奖金+$20 & 人气+9';
      } else {
        this.localRep = Math.max(0, this.localRep - 5);
        eventBonusNote = '杂志采风未保住A级 · 本地人气-5';
      }
    }

    let spoiled = 0;
    for (const k of Object.keys(this.stock) as StockKey[]) {
      const decay = Math.floor(this.stock[k] * 0.35);
      if (decay > 0) {
        this.stock[k] -= decay;
        spoiled += decay;
      }
    }

    let topDishName = '暂无';
    let topCount = 0;
    for (const [name, cnt] of this.dishSales.entries()) {
      if (cnt > topCount) {
        topCount = cnt;
        topDishName = `${name} (${cnt}份)`;
      }
    }

    this.lastSummary = {
      day: this.day,
      served: this.dayServed,
      wokHei: this.dayWokHei,
      wrongCount: this.dayWrong,
      missed: this.dayMissed,
      grossRevenue: this.dayGross,
      tips: this.dayTips,
      stockSpent: this.dayStockSpent,
      spoiledUnits: spoiled,
      rent,
      netProfit: this.dayGross + this.dayTips - rent - this.dayStockSpent,
      cashAfter: this.cash,
      tradRep: Math.round(this.tradRep),
      localRep: Math.round(this.localRep),
      healthGrade: this.healthGrade,
      hygieneScore: Math.round(this.hygieneScore),
      regularStarsTotal: this.regulars.reduce((acc, r) => acc + r.stars, 0),
      topDishName,
      eventBonusNote,
    };
    sfx.coinCheckout();
  }

  private moveRigToward(
    pos: THREE.Vector3,
    rotRef: { value: number },
    target: THREE.Vector3,
    speed: number,
    dt: number
  ): boolean {
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.08) {
      pos.x = target.x;
      pos.z = target.z;
      return true;
    }
    const step = Math.min(dist, speed * dt);
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;
    const desired = Math.atan2(dx, dz);
    let diff = desired - rotRef.value;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rotRef.value += diff * Math.min(1, dt * 12);
    return false;
  }

  private updateWoksAndChef(dt: number) {
    this.chefPhase += dt;
    if (this.chefMischiefTimer > 0) {
      this.chefMischiefTimer = Math.max(0, this.chefMischiefTimer - dt);
      if (this.chefMischiefTimer === 0) this.exprBank.applyToCharacter(this.chefRig.root, 'happy');
    }

    const maxWoks = this.upgrades.kitchenUpgraded ? 2 : 1;
    const [swStart] = this.getSweetSpot();
    let cookingAny = false;
    let activeWokIdx = 0;
    for (let i = 0; i < maxWoks; i++) {
      const w = this.woks[i];
      if (!w.order) {
        this.diorama.setWokMotion(i, 0, 0);
        continue;
      }
      cookingAny = true;
      activeWokIdx = i;
      w.progress += dt / w.order.cookedRecipe.cookSec;

      const toss = Math.max(0, Math.sin(this.chefPhase * 8.2 + i * 1.9)) * 0.055;
      const tilt = Math.sin(this.chefPhase * 8.2 + i * 1.9) * 0.14;
      this.diorama.setWokMotion(i, toss, tilt);

      if (this.mode === 'showcase' && w.progress >= 0.76) {
        this.plateFromWok(w, true, false);
      } else if (w.order.cookedBySous && this.sousRole === 'cook') {
        // Upgraded Xiao-Bao ('autoRestock') plates inside golden Wok-Hei window; junior Xiao-Bao plates cleanly just after!
        if (this.upgrades.autoRestock && w.progress >= swStart + 0.08) {
          this.plateFromWok(w, true, false);
        } else if (w.progress >= 0.90) {
          this.plateFromWok(w, false, false);
        }
      } else if (w.progress >= 1.32) {
        this.plateFromWok(w, false, true);
      }
    }

    // Kinetic Chef Zhang dashing between Sink / Fridge / Pass / Wok 0 & Wok 1!
    const pos = this.chefRig.root.position;
    let pose: PoseMode = cookingAny ? 'cook' : 'idle';

    if (this.chefTask === 'to_sink' || this.chefTask === 'to_fridge' || this.chefTask === 'to_pass') {
      pose = 'walk';
      const arrived = this.moveRigToward(pos, this.chefRot, this.chefTarget, 3.6, dt);
      if (arrived) {
        this.chefTask =
          this.chefTask === 'to_sink'
            ? 'scrub_sink'
            : this.chefTask === 'to_fridge'
            ? 'reach_fridge'
            : 'reach_pass';
      }
    } else if (
      this.chefTask === 'scrub_sink' ||
      this.chefTask === 'reach_fridge' ||
      this.chefTask === 'reach_pass'
    ) {
      let diff = this.chefTargetRot - this.chefRot.value;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.chefRot.value += diff * Math.min(1, dt * 12);
      pose = this.chefTask === 'scrub_sink' ? 'scrub' : 'reach';
      this.chefWorkTimer -= dt;
      if (this.chefWorkTimer <= 0) {
        this.chefTask = 'wok';
      }
    } else {
      const desiredWokX = activeWokIdx === 1 && maxWoks > 1 ? -0.55 : -1.35;
      const home = new THREE.Vector3(desiredWokX, 0, -2.68);
      const distHome = Math.hypot(home.x - pos.x, home.z - pos.z);
      if (distHome > 0.12) {
        pose = 'walk';
        this.moveRigToward(pos, this.chefRot, home, 3.4, dt);
      } else {
        pos.x = THREE.MathUtils.lerp(pos.x, home.x, Math.min(1, dt * 10));
        pos.z = THREE.MathUtils.lerp(pos.z, home.z, Math.min(1, dt * 10));
        let diff = Math.PI - this.chefRot.value;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.chefRot.value += diff * Math.min(1, dt * 10);
      }
    }

    if (this.chefHopTimer > 0) {
      this.chefHopTimer = Math.max(0, this.chefHopTimer - dt);
      pos.y = Math.sin((this.chefHopTimer / 0.48) * Math.PI) * 0.16;
    } else {
      pos.y = 0;
    }

    this.chefRig.root.rotation.y = this.chefRot.value;
    applySkinnedPose(this.chefRig, pose, this.chefPhase, dt);
  }

  /** Live 3D Sous-Chef Apprentice Xiao-Bao: Day-1 visible team member switching between Auto-Cook & Support! */
  private updateSousChef(dt: number) {
    this.sousRig.root.visible = true;
    this.sousPhase += dt;
    const pos = this.sousRig.root.position;
    let pose: PoseMode = 'idle';

    if (this.dayPhase === 'day_prep') {
      const home = new THREE.Vector3(-2.45, 0, -2.58);
      if (Math.hypot(home.x - pos.x, home.z - pos.z) > 0.12) {
        pose = 'walk';
        this.moveRigToward(pos, this.sousRot, home, 2.4, dt);
      } else {
        let diff = Math.PI - this.sousRot.value;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.sousRot.value += diff * Math.min(1, dt * 8);
      }
      this.sousRig.root.rotation.y = this.sousRot.value;
      applySkinnedPose(this.sousRig, pose, this.sousPhase, dt);
      return;
    }

    const maxWoks = this.upgrades.kitchenUpgraded ? 2 : 1;

    if (this.sousTask === 'idle') {
      if (this.sousRole === 'cook') {
        const freeWok = this.woks.slice(0, maxWoks).find((w) => !w.order);
        // Auto-pick standard menu tickets first (or custom tickets if upgraded!)
        const candidate =
          this.pendingTickets.find((t) => !t.isCustom && this.hasStockForRecipe(t.recipe)) ??
          (this.upgrades.autoRestock
            ? this.pendingTickets.find((t) => this.hasStockForRecipe(t.recipe))
            : undefined);
        if (freeWok && candidate) {
          this.sousPendingTicketId = candidate.id;
          this.sousTask = 'to_wok';
          const wokX = freeWok.index === 1 ? -0.55 : -1.78;
          this.sousTarget.set(wokX, 0, -2.65);
          this.sousTargetRot = Math.PI;
          this.sousTimer = 0.55;
        }
      } else {
        // Support mode: scrub dirty dishes for Grade A hygiene!
        if (this.dirtyPlates > 0 && !this.upgrades.dishwasher) {
          this.sousTask = 'to_sink';
          this.sousTarget.set(-2.95, 0, -2.88);
          this.sousTargetRot = Math.PI;
          this.sousTimer = 0.85;
        }
      }

      if (this.sousTask === 'idle') {
        const home = new THREE.Vector3(this.sousRole === 'cook' ? -2.02 : -2.52, 0, -2.58);
        if (Math.hypot(home.x - pos.x, home.z - pos.z) > 0.12) {
          pose = 'walk';
          this.moveRigToward(pos, this.sousRot, home, 2.6, dt);
        } else {
          let diff = Math.PI - this.sousRot.value;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.sousRot.value += diff * Math.min(1, dt * 8);
        }
      }
    } else if (this.sousTask === 'to_sink' || this.sousTask === 'to_fridge' || this.sousTask === 'to_wok') {
      pose = 'walk';
      if (this.moveRigToward(pos, this.sousRot, this.sousTarget, 3.0, dt)) {
        if (this.sousTask === 'to_wok') {
          // Drop the pending ticket straight into the free wok!
          const tkt =
            this.pendingTickets.find((t) => t.id === this.sousPendingTicketId) ??
            this.pendingTickets.find((t) => !t.isCustom && this.hasStockForRecipe(t.recipe));
          this.sousPendingTicketId = null;
          if (tkt) {
            this.cookAssembledDish(tkt.id, tkt.recipe.base, tkt.recipe.twist, tkt.recipe.method, true);
          }
          this.sousTask = 'cook_wok';
          this.sousTimer = 0.85;
        } else {
          this.sousTask = this.sousTask === 'to_sink' ? 'scrub' : 'reach';
        }
      }
    } else {
      let diff = this.sousTargetRot - this.sousRot.value;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.sousRot.value += diff * Math.min(1, dt * 10);
      pose = this.sousTask === 'scrub' ? 'scrub' : this.sousTask === 'cook_wok' ? 'cook' : 'reach';
      this.sousTimer -= dt;
      if (this.sousTimer <= 0) {
        if (this.sousTask === 'scrub' && this.dirtyPlates > 0) {
          this.dirtyPlates -= 1;
          this.cleanPlates = Math.min(this.maxPlates, this.cleanPlates + 1);
          this.hygieneScore = Math.min(100, this.hygieneScore + 6);
          this.sinkWashTimer = 0.45;
          this.diorama.setSinkDirtyCount(this.dirtyPlates);
          this.diorama.setPassCleanCount(this.cleanPlates);
          this.effects.emitBurst('suds', new THREE.Vector3(-2.95, 1.05, -3.62));
        }
        this.sousTask = 'idle';
      }
    }

    this.sousRig.root.rotation.y = this.sousRot.value;
    applySkinnedPose(this.sousRig, pose, this.sousPhase, dt);
  }

  private hasStockForRecipe(r: RecipeDef): boolean {
    const bKey = getBaseStockKey(r.base);
    const tKey = getTwistStockKey(r.twist);
    if (this.stock[bKey] <= 0) return false;
    if (tKey && this.stock[tKey] <= 0) return false;
    return true;
  }

  private updateWaiter(dt: number) {
    this.waiterPhase += dt;
    const pos = this.waiterRig.root.position;

    if (this.dayPhase === 'evening_service' && this.waiterState === 'idle' && this.passDishes.length > 0) {
      if (this.mode === 'showcase' || this.waiterRole === 'serve') {
        this.autoServeTimer += dt;
        if (this.mode === 'showcase' || this.autoServeTimer >= 0.65) {
          this.autoServeTimer = 0;
          const p = this.passDishes[0];
          const canServe = p.order.targetType === 'takeout' || this.cleanPlates > 0;
          if (canServe) {
            this.handleAction(
              p.order.targetType === 'takeout'
                ? { kind: 'takeout_serve', passId: p.id }
                : { kind: 'serve_pass', passId: p.id }
            );
          }
        }
      }
    } else {
      this.autoServeTimer = 0;
    }

    if (this.waiterState === 'idle') {
      applySkinnedPose(this.waiterRig, 'wait', this.waiterPhase, dt);
      this.waiterRig.root.rotation.y = THREE.MathUtils.lerp(
        this.waiterRig.root.rotation.y,
        -Math.PI * 0.5,
        Math.min(1, dt * 8)
      );
    } else if (this.waiterState === 'delivering') {
      applySkinnedPose(this.waiterRig, 'carry_walk', this.waiterPhase, dt);
      if (moveAlongPath(pos, this.waiterRot, this.waiterPath, this.waiterWpIdx, 2.4, dt)) {
        if (this.waiterDelivery) {
          const tIdx = this.waiterDelivery.order.tableIndex;
          const actual = this.waiterDelivery.order.cookedRecipe;
          const matched = this.waiterDelivery.order.matched;
          this.diorama.placeDishOnTable(tIdx, actual.id, { recipe: actual });
          const guest = this.customers.find((c) => c.tableIndex === tIdx && c.state === 'waiting_food');
          if (guest) {
            guest.state = 'eating';
            guest.timer = 7.0;
            guest.servedWokHei = this.waiterDelivery.wokHei;
            guest.servedBurnt = this.waiterDelivery.burnt;
            guest.servedMatched = matched;
            guest.servedActual = actual;
            if (!matched) this.dayWrong += 1;
            this.applyEatingReaction(guest, actual, this.waiterDelivery.wokHei, this.waiterDelivery.burnt, matched);
          }
        }
        this.waiterTray.visible = false;
        this.waiterDelivery = null;
        const rev = [...this.waiterPath].reverse();
        rev.push(V(1.55, -0.82));
        this.waiterPath = rev;
        this.waiterWpIdx.value = 0;
        this.waiterState = 'returning';
      }
      this.waiterRig.root.rotation.y = this.waiterRot.value;
    } else {
      applySkinnedPose(this.waiterRig, 'walk', this.waiterPhase, dt);
      if (moveAlongPath(pos, this.waiterRot, this.waiterPath, this.waiterWpIdx, 2.4, dt)) {
        this.waiterState = 'idle';
      }
      this.waiterRig.root.rotation.y = this.waiterRot.value;
    }
  }

  private updateCourier(dt: number) {
    this.courierPhase += dt;
    const pos = this.courierRig.root.position;
    pos.y = pos.x < -5.2 ? -0.04 : 0;

    if (this.courierState === 'outside') {
      this.courierTimer -= dt;
      applySkinnedPose(this.courierRig, 'idle', this.courierPhase, dt);
      if (this.courierTimer <= 0) {
        this.courierOrder = this.activeMenu[Math.floor(Math.random() * this.activeMenu.length)];
        pos.set(-6.15, -0.04, -2.8);
        this.courierPath = [V(-6.15, 2.65), V(-4.45, 2.65), V(-2.65, 3.02), V(2.35, 3.02), V(2.42, 2.38)];
        this.courierWpIdx.value = 0;
        this.courierState = 'entering';
      }
    } else if (this.courierState === 'entering') {
      applySkinnedPose(this.courierRig, 'walk', this.courierPhase, dt);
      if (moveAlongPath(pos, this.courierRot, this.courierPath, this.courierWpIdx, 1.85, dt)) {
        this.courierState = 'needs_accept';
        this.courierPatience = this.upgrades.takeoutUpgraded ? 36 : 28;
      }
      this.courierRig.root.rotation.y = this.courierRot.value;
    } else if (this.courierState === 'needs_accept' || this.courierState === 'waiting_food') {
      this.courierRot.value = THREE.MathUtils.lerp(this.courierRot.value, Math.PI / 2, Math.min(1, dt * 8));
      this.courierRig.root.rotation.y = this.courierRot.value;
      applySkinnedPose(this.courierRig, 'wait', this.courierPhase, dt);

      if (this.mode === 'showcase' && this.courierState === 'needs_accept') {
        this.handleAction({ kind: 'takeout_accept' });
      }
      if (this.mode === 'service') {
        this.courierPatience -= dt;
        if (this.courierPatience <= 0) {
          this.dayMissed += 1;
          this.localRep = Math.max(0, this.localRep - 2);
          sfx.warnBuzz();
          this.pendingTickets = this.pendingTickets.filter((t) => t.targetType !== 'takeout');
          this.courierPath = [V(2.35, 3.02), V(-2.65, 3.02), V(-4.45, 2.65), V(-6.15, 2.65), V(-6.15, -3.5)];
          this.courierWpIdx.value = 0;
          this.courierState = 'leaving';
        }
      }
    } else {
      applySkinnedPose(this.courierRig, 'walk', this.courierPhase, dt);
      if (moveAlongPath(pos, this.courierRot, this.courierPath, this.courierWpIdx, 1.85, dt)) {
        this.courierState = 'outside';
        this.courierTimer = this.market.boostTakeout ? 9.5 : 16.0;
        this.courierBag.visible = false;
      }
      this.courierRig.root.rotation.y = this.courierRot.value;
    }
  }

  private findFreeCleanTable(): number {
    const maxTables = this.upgrades.expandedTables ? 6 : 5;
    const occupied = new Set<number>();
    for (const c of this.customers) {
      if (c.state !== 'outside' && c.state !== 'leaving' && c.state !== 'street_visitor') {
        occupied.add(c.tableIndex);
      }
    }
    for (const tIdx of this.checkouts.keys()) occupied.add(tIdx);
    const candidates: number[] = [];
    for (let i = 0; i < maxTables; i++) {
      if (!occupied.has(i)) candidates.push(i);
    }
    if (this.upgrades.patioSeating) {
      for (const pIdx of [6, 7]) {
        if (!occupied.has(pIdx)) candidates.push(pIdx);
      }
    }
    if (candidates.length === 0) return -1;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  private updateCustomers(dt: number) {
    for (const c of this.customers) {
      c.phase += dt;
      const pos = c.rig.root.position;
      const isSeatedOnPatio =
        c.tableIndex >= 6 &&
        (c.state === 'ready_order' || c.state === 'waiting_food' || c.state === 'eating');
      pos.y = isSeatedOnPatio ? 0.07 : pos.x < -5.2 || pos.z > 3.65 ? -0.04 : 0;

      if (c.state === 'day_taster') {
        const seat = this.diorama.tableSlots[0].seats[0];
        c.rig.root.rotation.y = seat.chairRotY;
        if (c.reactTimer > 0) {
          c.reactTimer -= dt;
          if (c.reactTimer <= 0) {
            if (c.reactMode === 'shock') {
              c.reactMode = c.reactNextMode;
              c.reactQuote = c.reactNextQuote;
              c.reactTimer = 3.2;
              this.setCustomerExpr(c, c.reactMode === 'spicy' ? 'spicy' : 'yum');
            } else {
              c.reactMode = 'none';
              this.setCustomerExpr(c, 'happy');
            }
          }
        }
        const sitPose: PoseMode =
          c.reactMode === 'shock' ? 'sit_shock' : c.reactMode === 'yum' ? 'sit_yum' : 'sit_eat';
        applySkinnedPose(c.rig, sitPose, c.phase * 0.7, dt);
        continue;
      }

      if (c.state === 'street_visitor') {
        c.rig.root.rotation.y = Math.PI * 0.45;
        applySkinnedPose(c.rig, 'wait', c.phase * 0.8, dt);
        continue;
      }

      if (c.state === 'outside') {
        if (this.dayPhase !== 'evening_service') {
          applySkinnedPose(c.rig, 'idle', c.phase, dt);
          continue;
        }
        c.timer -= dt;
        applySkinnedPose(c.rig, 'idle', c.phase, dt);
        if (c.timer <= 0) {
          const freeTable = this.findFreeCleanTable();
          if (freeTable >= 0) {
            c.tableIndex = freeTable;
            c.seatIndex = 0;
            c.recipe = this.pickRecipeFor(c);
            c.teaServed = false;
            c.waypoints = this.buildEnterPath(freeTable, 0);
            c.wpIdx.value = 0;
            pos.set(-6.15, -0.04, 0.8 + (Math.random() - 0.5) * 1.4);
            c.state = 'entering';
            this.setCustomerExpr(c, 'happy');
          } else {
            c.timer = 2.0;
          }
        }
      } else if (c.state === 'entering') {
        applySkinnedPose(c.rig, 'walk', c.phase, dt);
        if (moveAlongPath(pos, c.rotY, c.waypoints, c.wpIdx, 1.55, dt)) {
          const seat = this.diorama.tableSlots[c.tableIndex].seats[c.seatIndex];
          pos.set(seat.pos.x, c.tableIndex >= 6 ? 0.07 : 0, seat.pos.z);
          c.rotY.value = seat.chairRotY;
          c.rig.root.rotation.y = seat.chairRotY;
          c.state = 'ready_order';
          const reg = this.getRegular(c.charId);
          const extraPatience = (reg?.stars ?? 0) * 4;
          c.maxPatience = (40 + extraPatience) * (this.eventPatienceBoost ? 1.25 : 1);
          c.patience = c.maxPatience;
          c.teaServed = false;
        }
        c.rig.root.rotation.y = c.rotY.value;
      } else if (c.state === 'ready_order') {
        const seat = this.diorama.tableSlots[c.tableIndex].seats[c.seatIndex];
        c.rig.root.rotation.y = seat.chairRotY;
        applySkinnedPose(c.rig, 'sit_wait', c.phase, dt);

        if (this.mode === 'showcase') {
          this.handleAction({ kind: 'take_order', tableIndex: c.tableIndex });
        } else {
          c.patience -= dt;
          if (c.patience <= 0) this.customerWalkout(c);
        }
      } else if (c.state === 'waiting_food') {
        const seat = this.diorama.tableSlots[c.tableIndex].seats[c.seatIndex];
        c.rig.root.rotation.y = seat.chairRotY;
        applySkinnedPose(c.rig, 'sit_eat', c.phase * 0.4, dt);

        if (this.mode === 'service') {
          c.patience -= dt;
          if (c.patience < 11) this.setCustomerExpr(c, 'shock');
          if (c.patience <= 0) this.customerWalkout(c);
        }
      } else if (c.state === 'eating') {
        c.timer -= dt;
        const seat = this.diorama.tableSlots[c.tableIndex].seats[c.seatIndex];
        c.rig.root.rotation.y = seat.chairRotY;

        if (c.reactTimer > 0) {
          c.reactTimer -= dt;
          if (c.reactTimer <= 0) {
            if (c.reactMode === 'shock') {
              c.reactMode = c.reactNextMode;
              c.reactQuote = c.reactNextQuote;
              c.reactTimer = 3.8;
              this.setCustomerExpr(c, c.reactMode === 'spicy' ? 'spicy' : 'yum');
            } else {
              c.reactMode = 'none';
              this.setCustomerExpr(c, 'happy');
            }
          }
        }

        const sitPose: PoseMode =
          c.reactMode === 'shock' ? 'sit_shock' : c.reactMode === 'yum' ? 'sit_yum' : 'sit_eat';
        applySkinnedPose(c.rig, sitPose, c.phase, dt);

        if (c.timer <= 0) {
          const actual = c.servedActual;
          const priceInfo = this.getDishPriceInfo(actual);
          let base = priceInfo.price;
          if (c.isCustomRequest && c.servedMatched) base += 4;
          if (this.market.boostFusion && actual.isFusion) base += 3;
          let tip = 2;

          const reg = this.getRegular(c.charId);
          const priceDiff = priceInfo.price - priceInfo.fair;

          if (!c.servedMatched) {
            if (c.prefersFusion && actual.isFusion && !actual.isDarkCuisine) {
              base = Math.round(base * 0.85);
              tip = 1;
            } else {
              base = Math.round(base * 0.5);
              tip = 0;
            }
          } else {
            if (c.servedWokHei) tip += Math.round(base * 0.35);
            if (this.upgrades.bistroChairs) tip += Math.round(base * 0.15);
            if (c.tableIndex >= 6) tip += Math.round(base * 0.20);
            if (this.healthGrade === 'A') tip += Math.round(base * 0.15);
            else if (this.healthGrade === 'C') tip = Math.max(0, Math.round(tip * 0.7));
            if (reg && reg.stars > 0) tip += Math.round(base * 0.15 * reg.stars);
            if (
              (this.market.boostSpicyTip || this.eventSpicyBonus) &&
              (actual.base === 'mapo' || actual.base === 'kung_pao')
            ) {
              tip += Math.round(base * (this.eventSpicyBonus ? 0.40 : 0.35));
            }
            if (priceDiff > 2.5) {
              tip = Math.round(tip * 0.45);
              this.addPopup(
                new THREE.Vector3(c.rig.root.position.x, 1.82, c.rig.root.position.z),
                '味道不错，略偏贵',
                'red',
                'coin'
              );
            }
            if (c.servedBurnt || actual.isDarkCuisine) tip = 0;
          }

          if (c.servedMatched && !c.servedBurnt && !actual.isDarkCuisine) {
            const tradGain = (this.market.boostTrad ? 4 : 2) + (this.streetPromo === 'trad' ? 1 : 0);
            if (actual.tradScore >= 4) this.tradRep = Math.min(100, this.tradRep + tradGain);
            if (actual.localScore >= 4 || c.isCustomRequest) {
              this.localRep = Math.min(100, this.localRep + (c.servedWokHei || c.isCustomRequest ? 3 : 2));
            }
            if (reg && priceDiff <= 2.5) {
              const palateMatch =
                (reg.palate === 'fusion' && (actual.isFusion || c.isCustomRequest)) ||
                (reg.palate === 'mild' && (actual.base !== 'mapo' || actual.twist === 'cheese' || actual.twist === 'pineapple')) ||
                (reg.palate === 'value' && (priceDiff <= 0.5 || actual.base === 'dumpling' || actual.base === 'bao')) ||
                (reg.palate === 'trad' && (!actual.isFusion || c.teaServed));
              const gain = (palateMatch ? 1 : 0) + (priceDiff <= -1 ? 1 : 0) + (c.servedWokHei ? 1 : 0);
              if (gain > 0) {
                reg.visits += gain;
                const nextStars = Math.min(3, Math.floor(reg.visits / 2));
                if (nextStars > reg.stars) {
                  reg.stars = nextStars;
                  this.addPopup(
                    new THREE.Vector3(c.rig.root.position.x, 1.92, c.rig.root.position.z),
                    `${reg.name} 成为 ${'★'.repeat(reg.stars)} 常客!`,
                    'gold',
                    'sparkle'
                  );
                }
              }
            }
          } else {
            this.tradRep = Math.max(0, this.tradRep - 2);
            this.localRep = Math.max(0, this.localRep - 1);
          }

          this.diorama.placeDirtyDishesOnTable(c.tableIndex);
          this.checkouts.set(c.tableIndex, {
            tableIndex: c.tableIndex,
            amount: base,
            tip,
            wokHei: c.servedWokHei && c.servedMatched,
            dishName: actual.name,
          });

          if (this.mode === 'showcase') {
            this.handleAction({ kind: 'checkout', tableIndex: c.tableIndex });
          }

          c.reactMode = 'none';
          this.setCustomerExpr(c, 'happy');
          c.waypoints = this.buildExitPath(c.tableIndex);
          c.wpIdx.value = 0;
          c.state = 'leaving';
        }
      } else if (c.state === 'leaving') {
        applySkinnedPose(c.rig, 'walk', c.phase, dt);
        if (moveAlongPath(pos, c.rotY, c.waypoints, c.wpIdx, 1.55, dt)) {
          c.state = 'outside';
          const gradeWaitMul = this.healthGrade === 'A' ? 0.85 : this.healthGrade === 'C' ? 1.35 : 1.0;
          const trafficMul = this.eventTrafficBoost ? 0.78 : 1.0;
          c.timer = (3.5 + Math.random() * 4.0) * gradeWaitMul * trafficMul;
        }
        c.rig.root.rotation.y = c.rotY.value;
      }
    }
  }

  private customerWalkout(c: CustomerAgent) {
    this.dayMissed += 1;
    this.tradRep = Math.max(0, this.tradRep - 3);
    this.localRep = Math.max(0, this.localRep - 3);
    sfx.warnBuzz();
    this.addPopup(
      new THREE.Vector3(c.rig.root.position.x, 1.75, c.rig.root.position.z),
      '等太久走了!',
      'red'
    );
    this.pendingTickets = this.pendingTickets.filter(
      (t) => !(t.targetType === 'table' && t.tableIndex === c.tableIndex)
    );
    if (this.selectedTicketId && !this.pendingTickets.some((t) => t.id === this.selectedTicketId)) {
      this.selectedTicketId = this.pendingTickets[0]?.id ?? null;
    }
    c.waypoints = this.buildExitPath(c.tableIndex);
    c.wpIdx.value = 0;
    c.state = 'leaving';
  }

  private updateDoor(dt: number) {
    let near = false;
    const check = (p: THREE.Vector3) => {
      if (Math.hypot(p.x - this.doorPos.x, p.z - this.doorPos.z) < 1.25) near = true;
    };
    check(this.courierRig.root.position);
    for (const c of this.customers) {
      if (c.state === 'entering' || c.state === 'leaving') check(c.rig.root.position);
    }
    const target = near ? -1.12 : 0;
    this.doorAngle = THREE.MathUtils.lerp(this.doorAngle, target, Math.min(1, dt * 7));
    this.diorama.setDoorAngle(this.doorAngle);
  }
}
