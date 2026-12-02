import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { AssetBank, CharacterId } from './assets';
import type { DioramaController } from './diorama';
import {
  DISH_CATALOG,
  DishComposer,
  type ContainerType,
  type DishId,
  type ToppingType,
} from './dishes';
import { createExpressionBank, type ExpressionBank, type ExpressionId } from './expressions';

export interface SpatialBubbleData {
  id: string;
  worldPos: THREE.Vector3;
  text: string;
  icon: string;
  spinning?: boolean;
  mood?: 'normal' | 'shock' | 'yum' | 'spicy';
  visible: boolean;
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
  // Deterministic subtle handcrafted polymer-clay & wool micro-grain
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
      // Avoid frustum culling flicker on animated SkinnedMeshes
      mesh.frustumCulled = false;

      // Apply subtle stop-motion clay / textile micro-grain shading to character materials
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m || m.name.startsWith('mat_face')) return;
        const sm = m as THREE.MeshStandardMaterial;
        if (sm.isMeshStandardMaterial && !sm.userData._clayEnhanced) {
          sm.userData._clayEnhanced = true;
          const isShoeOrLeather = /shoe|sole|leather|boot|glasses|strap/i.test(sm.name);
          const isSkin = /skin/i.test(sm.name);
          sm.bumpMap = clayBump;
          sm.bumpScale = isSkin ? 0.0022 : isShoeOrLeather ? 0.0028 : 0.0042;
          sm.envMapIntensity = isShoeOrLeather ? 0.95 : 0.65;
          // Soften overly stark white chef coat/shirt so clay folds stay rich under daylight
          if (sm.color.r > 0.92 && sm.color.g > 0.92 && sm.color.b > 0.92) {
            sm.color.setRGB(0.92, 0.89, 0.84);
          }
          sm.needsUpdate = true;
        }
      });
    }
  });

  // Soft radial floor contact AO shadow beneath character feet so shoes feel firmly planted!
  const contactShadow = new THREE.Mesh(_contactShadowGeo, getContactShadowMaterial());
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.006, 0.02);
  contactShadow.scale.set(0.56, 0.44, 1);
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

type PoseMode = 'idle' | 'walk' | 'sit_eat' | 'sit_shock' | 'sit_yum' | 'cook' | 'carry_walk' | 'wait';

function applySkinnedPose(rig: SkinnedRig, mode: PoseMode, phase: number, dt: number) {
  const lerp = Math.min(1, dt * 11);
  const B = rig.bones;

  // Keep floor contact shadow smoothly anchored under shoes whether standing or seated!
  const isSeated = mode === 'sit_eat' || mode === 'sit_shock' || mode === 'sit_yum';
  rig.contactShadow.position.z = THREE.MathUtils.lerp(rig.contactShadow.position.z, isSeated ? 0.24 : 0.02, lerp);
  rig.contactShadow.scale.x = THREE.MathUtils.lerp(rig.contactShadow.scale.x, isSeated ? 0.44 : 0.56, lerp);
  rig.contactShadow.scale.y = THREE.MathUtils.lerp(rig.contactShadow.scale.y, isSeated ? 0.34 : 0.44, lerp);

  let hipsDrop = 0;
  let spineX = 0, spineY = 0, spineZ = 0;
  let headX = 0, headY = 0, headZ = 0;
  let uaLX = 0, uaLZ = 0.10, laLX = 0;
  let uaRX = 0, uaRZ = -0.10, laRX = 0;
  let thLX = 0, thRX = 0, shLX = 0, shRX = 0;

  if (mode === 'walk' || mode === 'carry_walk') {
    const s = Math.sin(phase * 7.2);
    const c = Math.cos(phase * 7.2);
    // Jaunty stop-motion walk bounce!
    hipsDrop = -Math.abs(c) * 0.032;
    spineY = -s * 0.10;
    spineZ = s * 0.05;
    headZ = -s * 0.04;
    thLX = -s * 0.56;
    thRX = s * 0.56;
    shLX = Math.max(0, -c) * 0.62;
    shRX = Math.max(0, c) * 0.62;

    if (mode === 'walk') {
      uaLX = s * 0.48;
      uaRX = -s * 0.48;
      laLX = -0.22 - Math.max(0, -s) * 0.25;
      laRX = -0.22 - Math.max(0, s) * 0.25;
    } else {
      // Holding serving tray carefully in front!
      uaLX = -0.62;
      uaRX = -0.62;
      laLX = -0.88;
      laRX = -0.88;
    }
  } else if (mode === 'sit_eat' || mode === 'sit_shock' || mode === 'sit_yum') {
    // Cozy seated posture matching 0.45m wooden chairs
    hipsDrop = 0.20;
    thLX = -1.42;
    thRX = -1.42;
    shLX = 1.40;
    shRX = 1.40;

    if (mode === 'sit_shock') {
      // Startled comedic jolt backward with hands raised near cheeks!
      const tremble = Math.sin(phase * 26.0) * 0.07;
      spineX = -0.15;
      headX = -0.10;
      headY = tremble;
      headZ = Math.sin(phase * 16.0) * 0.08;
      uaLX = -1.28;
      uaRX = -1.28;
      uaLZ = 0.14;
      uaRZ = -0.14;
      laLX = -1.18;
      laRX = -1.18;
    } else if (mode === 'sit_yum') {
      // Delighted bouncy happy "真香" celebration!
      const bounce = Math.abs(Math.sin(phase * 6.5));
      hipsDrop = 0.20 - bounce * 0.035;
      spineX = 0.06;
      headZ = Math.sin(phase * 6.5) * 0.15;
      headX = -0.06;
      uaLX = -0.78 - bounce * 0.22;
      uaRX = -0.78 - bounce * 0.22;
      uaLZ = 0.24;
      uaRZ = -0.24;
      laLX = -0.85;
      laRX = -0.85;
    } else {
      const eatWave = Math.sin(phase * 2.5);
      spineX = 0.10 + Math.max(0, eatWave) * 0.06;
      headX = 0.16 + Math.max(0, eatWave) * 0.10;
      headY = Math.sin(phase * 0.9) * 0.16;
      uaLX = -0.45;
      laLX = -0.65;
      uaRX = -0.65 - Math.max(0, eatWave) * 0.35;
      laRX = -0.78 - Math.max(0, eatWave) * 0.35;
    }
  } else if (mode === 'cook') {
    // Jolly Chef Zhang lively wok tossing!
    const stir = Math.sin(phase * 6.2);
    const toss = Math.sin(phase * 3.1);
    hipsDrop = 0.02 - Math.abs(toss) * 0.025;
    spineX = 0.14;
    spineY = stir * 0.14;
    headX = 0.16;
    headZ = stir * 0.06;
    uaLX = -0.78 + toss * 0.20;
    laLX = -0.68 + toss * 0.22;
    uaRX = -0.84 - stir * 0.28;
    laRX = -0.72 + stir * 0.34;
  } else if (mode === 'wait') {
    const breath = Math.sin(phase * 2.2);
    hipsDrop = -breath * 0.010;
    headY = Math.sin(phase * 1.1) * 0.24;
    uaLX = -0.06;
    uaRX = -0.06;
    laLX = -0.18;
    laRX = -0.18;
  } else {
    const breath = Math.sin(phase * 2.1);
    hipsDrop = -breath * 0.008;
    headY = Math.sin(phase * 0.8) * 0.14;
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

interface CustomerAgent {
  id: string;
  charId: CharacterId;
  rig: SkinnedRig;
  tableIndex: number;
  seatIndex: number;
  dishId: DishId;
  dishLabel: string;
  state: 'entering' | 'seated' | 'paying' | 'leaving' | 'outside';
  timer: number;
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
}

export class RestaurantSimulation {
  public group = new THREE.Group();
  private diorama: DioramaController;
  private dishComposer: DishComposer;
  private exprBank: ExpressionBank;

  private chefRig: SkinnedRig;
  private chefState: 'wok' | 'to_steamer' | 'steamer' | 'to_pass' | 'plate' | 'to_wok' = 'wok';
  private chefTimer = 7.0;
  private chefPhase = 0;
  private chefRot = { value: Math.PI };
  private chefWpIdx = { value: 0 };
  private chefPath: THREE.Vector3[] = [];
  private currentCookDishIndex = 0;
  private chefMischiefTimer = 0;

  private waiterRig: SkinnedRig;
  private waiterTray: THREE.Group;
  private waiterDishSlot: THREE.Group;
  private waiterState: 'at_pass' | 'to_table' | 'serving' | 'to_pass' = 'at_pass';
  private waiterTimer = 2.6;
  private waiterPhase = 0;
  private waiterRot = { value: Math.PI };
  private waiterWpIdx = { value: 0 };
  private waiterPath: THREE.Vector3[] = [];
  private waiterTargetTable = 0;

  private courierRig: SkinnedRig;
  private courierBag: THREE.Group;
  private courierState: 'outside' | 'entering' | 'waiting' | 'leaving' = 'entering';
  private courierTimer = 0;
  private courierPhase = 0;
  private courierRot = { value: 0 };
  private courierWpIdx = { value: 0 };
  private courierPath: THREE.Vector3[] = [];

  private customers: CustomerAgent[] = [];
  private doorAngle = 0;
  private doorPos = new THREE.Vector3(-5.18, 0, 2.65);

  private cookCycleDishes: Array<{ id: DishId; label: string }> = [
    { id: 'kung_pao', label: '宫保鸡丁 翻炒中' },
    { id: 'cheese_fried_dumplings', label: '芝士炸饺子 淋芝士中' },
    { id: 'pineapple_mapo_tofu', label: '菠萝麻婆豆腐 整活中' },
    { id: 'choco_xiaolongbao', label: '巧克力小笼包 出笼中' },
  ];

  constructor(
    assets: AssetBank,
    diorama: DioramaController,
    dishComposer: DishComposer
  ) {
    this.group.name = 'LivingSimulation';
    this.diorama = diorama;
    this.dishComposer = dishComposer;
    this.exprBank = createExpressionBank();

    // 1. Plump Mischievous Master Chef Zhang
    const chefModel = SkeletonUtils.clone(assets.chars.chef);
    chefModel.position.set(-1.35, 0, -2.68);
    chefModel.rotation.y = Math.PI;
    this.group.add(chefModel);
    this.chefRig = extractSkinnedRig(chefModel);
    this.exprBank.applyToCharacter(chefModel, 'mischief');

    // 2. Lanky Earnest Waiter + Walnut Serving Tray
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
    this.waiterTray.position.set(0, 0.92, 0.36);
    this.waiterTray.visible = false;
    waiterModel.add(this.waiterTray);

    // 3. Energetic NYC Delivery Courier
    const courierModel = SkeletonUtils.clone(assets.chars.courier);
    courierModel.position.set(-6.15, -0.04, -0.8);
    this.group.add(courierModel);
    this.courierRig = extractSkinnedRig(courierModel);
    this.exprBank.applyToCharacter(courierModel, 'happy');

    this.courierBag = new THREE.Group();
    const bagMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.13),
      new THREE.MeshStandardMaterial({ color: 0xc49c6e, roughness: 0.85 })
    );
    bagMesh.castShadow = true;
    this.courierBag.add(bagMesh);
    this.courierBag.position.set(-0.26, 0.64, 0.12);
    this.courierBag.visible = false;
    courierModel.add(this.courierBag);
    this.courierPath = [
      V(-6.15, 2.65),
      V(-4.45, 2.65),
      V(-2.65, 3.02),
      V(2.35, 3.02),
      V(2.42, 2.38),
    ];

    // 4. Four Distinct Stop-Motion Neighborhood Customers
    const custSpecs: Array<{
      id: string;
      charId: CharacterId;
      tableIndex: number;
      seatIndex: number;
      dishId: DishId;
      dishLabel: string;
      initExpr: ExpressionId;
      startSeated: boolean;
      eatTime: number;
    }> = [
      {
        id: 'cust_a',
        charId: 'customer_a',
        tableIndex: 0,
        seatIndex: 0,
        dishId: 'cheese_fried_dumplings',
        dishLabel: '芝士炸饺子 真香！',
        initExpr: 'yum',
        startSeated: true,
        eatTime: 22,
      },
      {
        id: 'cust_b',
        charId: 'customer_b',
        tableIndex: 2,
        seatIndex: 0,
        dishId: 'kung_pao',
        dishLabel: '宫保鸡丁 续命午饭',
        initExpr: 'happy',
        startSeated: true,
        eatTime: 28,
      },
      {
        id: 'cust_c',
        charId: 'customer_c',
        tableIndex: 3,
        seatIndex: 1,
        dishId: 'pineapple_mapo_tofu',
        dishLabel: '菠萝麻婆豆腐？！居然有点香…',
        initExpr: 'shock',
        startSeated: true,
        eatTime: 34,
      },
      {
        id: 'cust_d',
        charId: 'customer_d',
        tableIndex: 4,
        seatIndex: 0,
        dishId: 'egg_fried_rice',
        dishLabel: '老板，整点新鲜玩意！',
        initExpr: 'happy',
        startSeated: false,
        eatTime: 26,
      },
    ];

    custSpecs.forEach((sp, i) => {
      const m = SkeletonUtils.clone(assets.chars[sp.charId]);
      this.group.add(m);
      const rig = extractSkinnedRig(m);
      this.exprBank.applyToCharacter(m, sp.initExpr);
      const slot = this.diorama.tableSlots[sp.tableIndex];
      const seat = slot.seats[sp.seatIndex];

      const agent: CustomerAgent = {
        id: sp.id,
        charId: sp.charId,
        rig,
        tableIndex: sp.tableIndex,
        seatIndex: sp.seatIndex,
        dishId: sp.dishId,
        dishLabel: sp.dishLabel,
        state: sp.startSeated ? 'seated' : 'entering',
        timer: sp.eatTime,
        phase: i * 1.7,
        waypoints: [],
        wpIdx: { value: 0 },
        rotY: { value: seat.chairRotY },
        expr: sp.initExpr,
        reactMode: 'none',
        reactTimer: 0,
        reactQuote: '',
        reactNextMode: 'yum',
        reactNextQuote: '',
      };

      if (sp.startSeated) {
        m.position.set(seat.pos.x, 0, seat.pos.z);
        m.rotation.y = seat.chairRotY;
        applySkinnedPose(rig, 'sit_eat', agent.phase, 1.0);
      } else {
        m.position.set(-6.20, -0.04, 1.2);
        agent.waypoints = this.buildEnterPath(sp.tableIndex, sp.seatIndex);
      }
      this.customers.push(agent);
    });
  }

  /**
   * Triggers a hilarious 3-beat stop-motion tasting reaction on seated dining customers!
   */
  public triggerTastingReaction(
    dishId: DishId,
    overrides?: { container?: ContainerType; topping?: ToppingType }
  ) {
    const spec = DISH_CATALOG.find((d) => d.id === dishId) ?? DISH_CATALOG[0];
    const topping = overrides?.topping ?? spec.defaultTopping;

    // Serve the exact modular 3D dish onto the two central tables!
    this.diorama.placeDishOnTable(2, dishId, overrides);
    this.diorama.placeDishOnTable(3, dishId, overrides);

    const isSpicyOutcome = topping === 'chili' || dishId === 'mapo_tofu';
    const isShockFirst = spec.shockLevel >= 3 || topping === 'pineapple' || topping === 'cheese';

    // Chef flashes proud mischievous grin in kitchen!
    this.chefMischiefTimer = 8.0;
    this.exprBank.applyToCharacter(this.chefRig.root, 'mischief');

    for (const c of this.customers) {
      if (c.state === 'seated' && (c.tableIndex === 2 || c.tableIndex === 3 || c.tableIndex === 0)) {
        c.dishId = dishId;
        c.timer = Math.max(c.timer, 14);
        const altShock =
          c.charId === 'customer_a'
            ? '等等！快拿手机拍下来！这菜太离谱了！'
            : c.charId === 'customer_c'
            ? '老板你是懂整活的……我先替大家尝一口！'
            : spec.shockQuote;
        const altYum =
          c.charId === 'customer_a'
            ? '天呐真香！这条探店视频必爆 100 万播放！'
            : c.charId === 'customer_c'
            ? '嘶哈——离谱但好吃，明天带室友来！'
            : spec.yumQuote;
        if (isShockFirst) {
          c.reactMode = 'shock';
          c.reactTimer = 2.6;
          c.reactQuote = altShock;
          c.reactNextMode = isSpicyOutcome ? 'spicy' : 'yum';
          c.reactNextQuote = isSpicyOutcome ? '嘶哈——辣到冒烟！冰茶救命！' : altYum;
          this.setCustomerExpr(c, 'shock');
        } else if (isSpicyOutcome) {
          c.reactMode = 'spicy';
          c.reactTimer = 6.0;
          c.reactQuote = '嘶哈——太麻太辣了！但我还想吃！';
          this.setCustomerExpr(c, 'spicy');
        } else {
          c.reactMode = 'yum';
          c.reactTimer = 6.0;
          c.reactQuote = altYum;
          this.setCustomerExpr(c, 'yum');
        }
      }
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
    const pts: THREE.Vector3[] = [V(-6.15, 2.65), V(-4.55, 2.65), V(-2.65, 2.95)];
    if (tableIndex <= 3) {
      pts.push(V(-2.65, seat.pos.z), V(seat.pos.x, seat.pos.z));
    } else {
      pts.push(V(2.15, 2.95), V(2.15, seat.pos.z), V(seat.pos.x, seat.pos.z));
    }
    return pts;
  }

  private buildPayAndLeavePath(tableIndex: number): THREE.Vector3[] {
    if (tableIndex <= 3) {
      return [V(-2.65, 1.12), V(-2.65, 2.95), V(2.15, 2.95), V(2.38, 0.55)];
    }
    return [V(2.15, 0.55), V(2.38, 0.55)];
  }

  private buildExitPath(): THREE.Vector3[] {
    return [V(2.15, 2.95), V(-2.65, 2.95), V(-4.55, 2.65), V(-6.20, 2.65), V(-6.20, -2.5)];
  }

  private buildWaiterToTablePath(tableIndex: number): THREE.Vector3[] {
    if (tableIndex === 0) return [V(2.15, -0.82), V(2.15, 1.15), V(-2.65, 1.15), V(-2.95, -0.18)];
    if (tableIndex === 1) return [V(2.15, -0.82), V(2.15, 1.15), V(-2.65, 1.15), V(-2.95, 1.18)];
    if (tableIndex === 2) return [V(2.15, -0.82), V(2.15, 1.12), V(-0.25, 1.12), V(-0.45, 0.18)];
    if (tableIndex === 3) return [V(2.15, -0.82), V(2.15, 2.95), V(-0.45, 2.95), V(-0.45, 2.08)];
    return [V(2.15, -0.82), V(2.15, 0.25), V(1.85, 0.25)];
  }

  public getGuestCount(): number {
    return this.customers.filter((c) => c.state !== 'outside').length;
  }

  public getSpatialBubbles(): SpatialBubbleData[] {
    const list: SpatialBubbleData[] = [];
    const curCook = this.cookCycleDishes[this.currentCookDishIndex % this.cookCycleDishes.length];

    list.push({
      id: 'kitchen_wok',
      worldPos: new THREE.Vector3(-1.35, 1.98, -3.10),
      text: this.chefMischiefTimer > 0 ? '嘿嘿，看老外怎么接招~' : curCook.label,
      icon: this.chefMischiefTimer > 0 ? '😏' : '🔥',
      spinning: this.chefState === 'wok' && this.chefMischiefTimer <= 0,
      visible: true,
    });

    let shown = 0;
    for (const c of this.customers) {
      if (c.state === 'seated' && shown < 2) {
        shown += 1;
        const text = c.reactMode !== 'none' ? c.reactQuote : c.dishLabel;
        const icon =
          c.reactMode === 'shock'
            ? '😱'
            : c.reactMode === 'spicy'
            ? '🥵'
            : c.reactMode === 'yum'
            ? '🤩'
            : c.dishId.includes('cheese') || c.dishId.includes('pineapple')
            ? '✨'
            : '🥢';
        list.push({
          id: c.id,
          worldPos: new THREE.Vector3(c.rig.root.position.x, 1.62, c.rig.root.position.z),
          text,
          icon,
          mood: c.reactMode === 'none' ? 'normal' : c.reactMode,
          visible: true,
        });
      }
    }

    if (this.courierState === 'waiting') {
      list.push({
        id: 'courier',
        worldPos: new THREE.Vector3(
          this.courierRig.root.position.x,
          1.95,
          this.courierRig.root.position.z
        ),
        text: '外卖取餐中',
        icon: '🛍',
        visible: true,
      });
    }

    return list;
  }

  public update(dt: number, active: boolean) {
    if (!active) return;

    this.updateChef(dt);
    this.updateWaiter(dt);
    this.updateCourier(dt);
    this.updateCustomers(dt);
    this.updateDoor(dt);
  }

  private updateChef(dt: number) {
    this.chefPhase += dt;
    if (this.chefMischiefTimer > 0) this.chefMischiefTimer = Math.max(0, this.chefMischiefTimer - dt);
    const pos = this.chefRig.root.position;
    const wok = this.diorama.getActiveWok();

    if (this.chefState === 'wok') {
      this.chefTimer -= dt;
      this.chefRot.value = THREE.MathUtils.lerp(this.chefRot.value, Math.PI, Math.min(1, dt * 8));
      this.chefRig.root.rotation.y = this.chefRot.value;
      applySkinnedPose(this.chefRig, 'cook', this.chefPhase, dt);
      wok.rotation.x = Math.sin(this.chefPhase * 6.2) * 0.08;
      if (this.chefTimer <= 0) {
        wok.rotation.x = 0;
        this.chefState = 'to_steamer';
        this.chefPath = [V(0.95, -2.68)];
        this.chefWpIdx.value = 0;
      }
    } else if (this.chefState === 'to_steamer') {
      applySkinnedPose(this.chefRig, 'walk', this.chefPhase, dt);
      if (moveAlongPath(pos, this.chefRot, this.chefPath, this.chefWpIdx, 1.25, dt)) {
        this.chefState = 'steamer';
        this.chefTimer = 2.6;
      }
      this.chefRig.root.rotation.y = this.chefRot.value;
    } else if (this.chefState === 'steamer') {
      this.chefTimer -= dt;
      this.chefRot.value = THREE.MathUtils.lerp(this.chefRot.value, Math.PI, Math.min(1, dt * 8));
      this.chefRig.root.rotation.y = this.chefRot.value;
      applySkinnedPose(this.chefRig, 'idle', this.chefPhase, dt);
      if (this.chefTimer <= 0) {
        this.chefState = 'to_pass';
        this.chefPath = [V(-0.75, -2.05)];
        this.chefWpIdx.value = 0;
      }
    } else if (this.chefState === 'to_pass') {
      applySkinnedPose(this.chefRig, 'walk', this.chefPhase, dt);
      if (moveAlongPath(pos, this.chefRot, this.chefPath, this.chefWpIdx, 1.25, dt)) {
        this.chefState = 'plate';
        this.chefTimer = 2.2;
        this.currentCookDishIndex = (this.currentCookDishIndex + 1) % this.cookCycleDishes.length;
        const dishId = this.cookCycleDishes[this.currentCookDishIndex].id;
        while (this.diorama.passDishMount.children.length > 0) {
          this.diorama.passDishMount.remove(this.diorama.passDishMount.children[0]);
        }
        this.diorama.passDishMount.add(this.dishComposer.compose(dishId));
      }
      this.chefRig.root.rotation.y = this.chefRot.value;
    } else if (this.chefState === 'plate') {
      this.chefTimer -= dt;
      this.chefRot.value = THREE.MathUtils.lerp(this.chefRot.value, 0, Math.min(1, dt * 8));
      this.chefRig.root.rotation.y = this.chefRot.value;
      applySkinnedPose(this.chefRig, 'idle', this.chefPhase, dt);
      if (this.chefTimer <= 0) {
        this.chefState = 'to_wok';
        this.chefPath = [V(-1.35, -2.68)];
        this.chefWpIdx.value = 0;
      }
    } else {
      applySkinnedPose(this.chefRig, 'walk', this.chefPhase, dt);
      if (moveAlongPath(pos, this.chefRot, this.chefPath, this.chefWpIdx, 1.25, dt)) {
        this.chefState = 'wok';
        this.chefTimer = 7.5;
      }
      this.chefRig.root.rotation.y = this.chefRot.value;
    }
  }

  private updateWaiter(dt: number) {
    this.waiterPhase += dt;
    const pos = this.waiterRig.root.position;

    if (this.waiterState === 'at_pass') {
      this.waiterTimer -= dt;
      applySkinnedPose(this.waiterRig, 'wait', this.waiterPhase, dt);
      this.waiterRig.root.rotation.y = THREE.MathUtils.lerp(
        this.waiterRig.root.rotation.y,
        -Math.PI * 0.5,
        Math.min(1, dt * 8)
      );
      if (this.waiterTimer <= 0) {
        const dishIds: DishId[] = [
          'kung_pao',
          'cheese_fried_dumplings',
          'pineapple_mapo_tofu',
          'choco_xiaolongbao',
          'icecream_mantou',
        ];
        const nextDish = dishIds[this.waiterTargetTable % dishIds.length];
        while (this.waiterDishSlot.children.length > 0) {
          this.waiterDishSlot.remove(this.waiterDishSlot.children[0]);
        }
        this.waiterDishSlot.add(this.dishComposer.compose(nextDish));
        this.waiterTray.visible = true;
        this.waiterPath = this.buildWaiterToTablePath(this.waiterTargetTable);
        this.waiterWpIdx.value = 0;
        this.waiterState = 'to_table';
      }
    } else if (this.waiterState === 'to_table') {
      applySkinnedPose(this.waiterRig, 'carry_walk', this.waiterPhase, dt);
      if (moveAlongPath(pos, this.waiterRot, this.waiterPath, this.waiterWpIdx, 1.45, dt)) {
        this.waiterState = 'serving';
        this.waiterTimer = 1.6;
      }
      this.waiterRig.root.rotation.y = this.waiterRot.value;
    } else if (this.waiterState === 'serving') {
      this.waiterTimer -= dt;
      applySkinnedPose(this.waiterRig, 'idle', this.waiterPhase, dt);
      if (this.waiterTimer <= 0.6) this.waiterTray.visible = false;
      if (this.waiterTimer <= 0) {
        const rev = [...this.waiterPath].reverse();
        rev.push(V(1.55, -0.82));
        this.waiterPath = rev;
        this.waiterWpIdx.value = 0;
        this.waiterState = 'to_pass';
        this.waiterTargetTable = (this.waiterTargetTable + 1) % 5;
      }
    } else {
      applySkinnedPose(this.waiterRig, 'walk', this.waiterPhase, dt);
      if (moveAlongPath(pos, this.waiterRot, this.waiterPath, this.waiterWpIdx, 1.45, dt)) {
        this.waiterState = 'at_pass';
        this.waiterTimer = 3.2;
      }
      this.waiterRig.root.rotation.y = this.waiterRot.value;
    }
  }

  private updateCourier(dt: number) {
    this.courierPhase += dt;
    const pos = this.courierRig.root.position;
    pos.y = pos.x < -5.2 ? -0.04 : 0;

    if (this.courierState === 'entering') {
      applySkinnedPose(this.courierRig, 'walk', this.courierPhase, dt);
      if (moveAlongPath(pos, this.courierRot, this.courierPath, this.courierWpIdx, 1.55, dt)) {
        this.courierState = 'waiting';
        this.courierTimer = 3.6;
      }
      this.courierRig.root.rotation.y = this.courierRot.value;
    } else if (this.courierState === 'waiting') {
      this.courierTimer -= dt;
      this.courierRot.value = THREE.MathUtils.lerp(this.courierRot.value, Math.PI / 2, Math.min(1, dt * 8));
      this.courierRig.root.rotation.y = this.courierRot.value;
      applySkinnedPose(this.courierRig, 'wait', this.courierPhase, dt);
      if (this.courierTimer <= 1.2) this.courierBag.visible = true;
      if (this.courierTimer <= 0) {
        this.courierPath = [V(2.35, 3.02), V(-2.65, 3.02), V(-4.45, 2.65), V(-6.15, 2.65), V(-6.15, -3.5)];
        this.courierWpIdx.value = 0;
        this.courierState = 'leaving';
      }
    } else if (this.courierState === 'leaving') {
      applySkinnedPose(this.courierRig, 'walk', this.courierPhase, dt);
      if (moveAlongPath(pos, this.courierRot, this.courierPath, this.courierWpIdx, 1.55, dt)) {
        this.courierState = 'outside';
        this.courierTimer = 8.0;
        this.courierBag.visible = false;
      }
      this.courierRig.root.rotation.y = this.courierRot.value;
    } else {
      this.courierTimer -= dt;
      applySkinnedPose(this.courierRig, 'idle', this.courierPhase, dt);
      if (this.courierTimer <= 0) {
        pos.set(-6.15, -0.04, -3.4);
        this.courierPath = [V(-6.15, 2.65), V(-4.45, 2.65), V(-2.65, 3.02), V(2.35, 3.02), V(2.42, 2.38)];
        this.courierWpIdx.value = 0;
        this.courierState = 'entering';
      }
    }
  }

  private updateCustomers(dt: number) {
    for (const c of this.customers) {
      c.phase += dt;
      const pos = c.rig.root.position;
      pos.y = pos.x < -5.2 ? -0.04 : 0;

      if (c.state === 'entering') {
        this.setCustomerExpr(c, 'happy');
        applySkinnedPose(c.rig, 'walk', c.phase, dt);
        if (moveAlongPath(pos, c.rotY, c.waypoints, c.wpIdx, 1.32, dt)) {
          const seat = this.diorama.tableSlots[c.tableIndex].seats[c.seatIndex];
          pos.set(seat.pos.x, 0, seat.pos.z);
          c.rotY.value = seat.chairRotY;
          c.state = 'seated';
          c.timer = 20 + (c.tableIndex % 3) * 6;
        }
        c.rig.root.rotation.y = c.rotY.value;
      } else if (c.state === 'seated') {
        c.timer -= dt;
        const seat = this.diorama.tableSlots[c.tableIndex].seats[c.seatIndex];
        c.rig.root.rotation.y = THREE.MathUtils.lerp(c.rig.root.rotation.y, seat.chairRotY, Math.min(1, dt * 8));

        // Handle 3-beat stop-motion comedy reaction!
        let pose: PoseMode = 'sit_eat';
        if (c.reactMode !== 'none') {
          c.reactTimer -= dt;
          if (c.reactMode === 'shock') {
            pose = 'sit_shock';
            if (c.reactTimer <= 0) {
              c.reactMode = c.reactNextMode;
              c.reactQuote = c.reactNextQuote;
              c.reactTimer = 5.5;
              this.setCustomerExpr(c, c.reactMode);
            }
          } else if (c.reactMode === 'yum') {
            pose = 'sit_yum';
            if (c.reactTimer <= 0) {
              c.reactMode = 'none';
              this.setCustomerExpr(c, 'happy');
            }
          } else if (c.reactMode === 'spicy') {
            pose = 'sit_shock';
            if (c.reactTimer <= 0) {
              c.reactMode = 'none';
              this.setCustomerExpr(c, 'happy');
            }
          }
        }
        applySkinnedPose(c.rig, pose, c.phase, dt);

        if (c.timer <= 0) {
          c.reactMode = 'none';
          this.setCustomerExpr(c, 'happy');
          c.waypoints = this.buildPayAndLeavePath(c.tableIndex);
          c.wpIdx.value = 0;
          c.state = 'paying';
        }
      } else if (c.state === 'paying') {
        if (c.wpIdx.value < c.waypoints.length) {
          applySkinnedPose(c.rig, 'walk', c.phase, dt);
          if (moveAlongPath(pos, c.rotY, c.waypoints, c.wpIdx, 1.32, dt)) {
            c.timer = 2.4;
          }
          c.rig.root.rotation.y = c.rotY.value;
        } else {
          c.timer -= dt;
          c.rig.root.rotation.y = THREE.MathUtils.lerp(c.rig.root.rotation.y, Math.PI / 2, Math.min(1, dt * 8));
          applySkinnedPose(c.rig, 'wait', c.phase, dt);
          if (c.timer <= 0) {
            c.waypoints = this.buildExitPath();
            c.wpIdx.value = 0;
            c.state = 'leaving';
          }
        }
      } else if (c.state === 'leaving') {
        applySkinnedPose(c.rig, 'walk', c.phase, dt);
        if (moveAlongPath(pos, c.rotY, c.waypoints, c.wpIdx, 1.35, dt)) {
          c.state = 'outside';
          c.timer = 5.0;
        }
        c.rig.root.rotation.y = c.rotY.value;
      } else {
        c.timer -= dt;
        applySkinnedPose(c.rig, 'idle', c.phase, dt);
        if (c.timer <= 0) {
          pos.set(-6.20, -0.04, -3.1);
          c.waypoints = this.buildEnterPath(c.tableIndex, c.seatIndex);
          c.wpIdx.value = 0;
          c.state = 'entering';
        }
      }
    }
  }

  private updateDoor(dt: number) {
    let someoneNear = false;
    const actors = [...this.customers.map((c) => c.rig.root.position), this.courierRig.root.position];
    for (const p of actors) {
      if (Math.hypot(p.x - this.doorPos.x, p.z - this.doorPos.z) < 0.95) {
        someoneNear = true;
        break;
      }
    }
    const target = someoneNear ? -1.12 : 0.0;
    this.doorAngle = THREE.MathUtils.lerp(this.doorAngle, target, Math.min(1, dt * 6.5));
    this.diorama.setDoorAngle(this.doorAngle);
  }
}
