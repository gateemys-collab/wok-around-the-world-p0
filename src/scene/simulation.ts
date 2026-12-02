import * as THREE from 'three';
import type { AssetBank, CharacterId } from './assets';
import type { DioramaController } from './diorama';
import { DishComposer, type DishId } from './dishes';

export interface SpatialBubbleData {
  id: string;
  worldPos: THREE.Vector3;
  text: string;
  icon: string;
  spinning?: boolean;
  visible: boolean;
}

interface JointRig {
  root: THREE.Group;
  hips?: THREE.Object3D;
  chest?: THREE.Object3D;
  head?: THREE.Object3D;
  shL?: THREE.Object3D;
  shR?: THREE.Object3D;
  elL?: THREE.Object3D;
  elR?: THREE.Object3D;
  thL?: THREE.Object3D;
  thR?: THREE.Object3D;
  knL?: THREE.Object3D;
  knR?: THREE.Object3D;
  hipsRestY: number;
}

function extractRig(model: THREE.Group): JointRig {
  const rig: JointRig = { root: model, hipsRestY: 0.90 };
  model.traverse((o) => {
    switch (o.name) {
      case 'J_hips':
        rig.hips = o;
        rig.hipsRestY = o.position.y;
        break;
      case 'J_chest':
        rig.chest = o;
        break;
      case 'J_head':
        rig.head = o;
        break;
      case 'J_shoulder_L':
        rig.shL = o;
        break;
      case 'J_shoulder_R':
        rig.shR = o;
        break;
      case 'J_elbow_L':
        rig.elL = o;
        break;
      case 'J_elbow_R':
        rig.elR = o;
        break;
      case 'J_thigh_L':
        rig.thL = o;
        break;
      case 'J_thigh_R':
        rig.thR = o;
        break;
      case 'J_knee_L':
        rig.knL = o;
        break;
      case 'J_knee_R':
        rig.knR = o;
        break;
    }
  });
  return rig;
}

type PoseMode = 'idle' | 'walk' | 'sit_eat' | 'cook' | 'carry_walk' | 'wait';

function applyPose(rig: JointRig, mode: PoseMode, phase: number, dt: number) {
  const lerp = Math.min(1, dt * 10);
  const lerpRot = (obj: THREE.Object3D | undefined, rx: number, ry: number, rz: number) => {
    if (!obj) return;
    obj.rotation.x = THREE.MathUtils.lerp(obj.rotation.x, rx, lerp);
    obj.rotation.y = THREE.MathUtils.lerp(obj.rotation.y, ry, lerp);
    obj.rotation.z = THREE.MathUtils.lerp(obj.rotation.z, rz, lerp);
  };

  let hipsY = rig.hipsRestY;
  let chestX = 0;
  let chestY = 0;
  let headX = 0;
  let headY = 0;
  let shLX = 0, shRX = 0, elLX = 0, elRX = 0;
  let thLX = 0, thRX = 0, knLX = 0, knRX = 0;

  if (mode === 'walk' || mode === 'carry_walk') {
    const s = Math.sin(phase * 6.8);
    const c = Math.cos(phase * 6.8);
    hipsY = rig.hipsRestY + Math.abs(c) * 0.025;
    thLX = s * 0.52;
    thRX = -s * 0.52;
    knLX = Math.max(0, -c) * 0.55;
    knRX = Math.max(0, c) * 0.55;
    chestY = -s * 0.06;
    if (mode === 'walk') {
      shLX = -s * 0.42;
      shRX = s * 0.42;
      elLX = -0.18 - Math.max(0, s) * 0.25;
      elRX = -0.18 - Math.max(0, -s) * 0.25;
    } else {
      // Holding serving tray steady in front!
      shLX = -0.58;
      shRX = -0.58;
      elLX = -0.92;
      elRX = -0.92;
    }
  } else if (mode === 'sit_eat') {
    // Seated cleanly on 0.45m chair!
    hipsY = rig.hipsRestY - 0.36;
    thLX = -1.48;
    thRX = -1.48;
    knLX = 1.46;
    knRX = 1.46;
    const eatWave = Math.sin(phase * 2.4);
    chestX = 0.08 + Math.max(0, eatWave) * 0.05;
    headX = 0.14 + Math.max(0, eatWave) * 0.08;
    headY = Math.sin(phase * 0.85) * 0.14;
    shLX = -0.45;
    elLX = -0.78;
    shRX = -0.62 - Math.max(0, eatWave) * 0.34;
    elRX = -0.95 - Math.max(0, eatWave) * 0.38;
  } else if (mode === 'cook') {
    // Active Chinese wok stir-fry motion!
    const stir = Math.sin(phase * 5.8);
    const toss = Math.sin(phase * 2.9);
    hipsY = rig.hipsRestY - 0.02 + Math.abs(toss) * 0.015;
    chestX = 0.12;
    chestY = stir * 0.12;
    headX = 0.18;
    shLX = -0.75 + toss * 0.18;
    elLX = -0.72 + toss * 0.20;
    shRX = -0.82 - stir * 0.28;
    elRX = -0.78 + stir * 0.35;
  } else if (mode === 'wait') {
    const breath = Math.sin(phase * 2.0);
    hipsY = rig.hipsRestY + breath * 0.008;
    headY = Math.sin(phase * 0.9) * 0.22;
    shLX = -0.06;
    shRX = -0.06;
    elLX = -0.15;
    elRX = -0.15;
  } else {
    const breath = Math.sin(phase * 2.1);
    hipsY = rig.hipsRestY + breath * 0.007;
    headY = Math.sin(phase * 0.7) * 0.12;
    elLX = -0.12;
    elRX = -0.12;
  }

  if (rig.hips) {
    rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, hipsY, lerp);
  }
  lerpRot(rig.chest, chestX, chestY, 0);
  lerpRot(rig.head, headX, headY, 0);
  lerpRot(rig.shL, shLX, 0, 0.06);
  lerpRot(rig.shR, shRX, 0, -0.06);
  lerpRot(rig.elL, elLX, 0, 0);
  lerpRot(rig.elR, elRX, 0, 0);
  lerpRot(rig.thL, thLX, 0, 0);
  lerpRot(rig.thR, thRX, 0, 0);
  lerpRot(rig.knL, knLX, 0, 0);
  lerpRot(rig.knR, knRX, 0, 0);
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
  rig: JointRig;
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
}

export class RestaurantSimulation {
  public group = new THREE.Group();
  private diorama: DioramaController;
  private dishComposer: DishComposer;

  private chefRig: JointRig;
  private chefState: 'wok' | 'to_steamer' | 'steamer' | 'to_pass' | 'plate' | 'to_wok' = 'wok';
  private chefTimer = 7.0;
  private chefPhase = 0;
  private chefRot = { value: Math.PI };
  private chefWpIdx = { value: 0 };
  private chefPath: THREE.Vector3[] = [];
  private currentCookDishIndex = 0;

  private waiterRig: JointRig;
  private waiterTray: THREE.Group;
  private waiterDishSlot: THREE.Group;
  private waiterState: 'at_pass' | 'to_table' | 'serving' | 'to_pass' = 'at_pass';
  private waiterTimer = 2.6;
  private waiterPhase = 0;
  private waiterRot = { value: Math.PI };
  private waiterWpIdx = { value: 0 };
  private waiterPath: THREE.Vector3[] = [];
  private waiterTargetTable = 0;

  private courierRig: JointRig;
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
    { id: 'cheese_fried_dumplings', label: '芝士炸饺子 出锅中' },
    { id: 'pineapple_mapo_tofu', label: '菠萝麻婆豆腐 调味中' },
    { id: 'egg_fried_rice', label: '大火蛋炒饭 颠勺中' },
  ];

  constructor(
    assets: AssetBank,
    diorama: DioramaController,
    dishComposer: DishComposer
  ) {
    this.group.name = 'LivingSimulation';
    this.diorama = diorama;
    this.dishComposer = dishComposer;

    // 1. Chef in Semi-Open Kitchen
    const chefModel = assets.chars.chef.clone(true);
    chefModel.position.set(-1.35, 0, -2.68);
    chefModel.rotation.y = Math.PI; // facing -Z (toward wok!)
    this.group.add(chefModel);
    this.chefRig = extractRig(chefModel);

    // 2. Waiter + Walnut Serving Tray
    const waiterModel = assets.chars.waiter.clone(true);
    waiterModel.position.set(1.55, 0, -0.82);
    waiterModel.rotation.y = -Math.PI * 0.5;
    this.group.add(waiterModel);
    this.waiterRig = extractRig(waiterModel);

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
    this.waiterTray.position.set(0, 1.04, 0.34);
    this.waiterTray.visible = false;
    waiterModel.add(this.waiterTray);

    // 3. Delivery Courier + Thermal Takeout Bag Prop
    const courierModel = assets.chars.courier.clone(true);
    courierModel.position.set(-6.15, -0.04, -0.8);
    this.group.add(courierModel);
    this.courierRig = extractRig(courierModel);
    this.courierBag = new THREE.Group();
    const bagMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.13),
      new THREE.MeshStandardMaterial({ color: 0xc49c6e, roughness: 0.85 })
    );
    bagMesh.castShadow = true;
    this.courierBag.add(bagMesh);
    this.courierBag.position.set(-0.22, 0.72, 0.10);
    this.courierBag.visible = false;
    courierModel.add(this.courierBag);
    this.courierPath = [
      V(-6.15, 2.65),
      V(-4.45, 2.65),
      V(-2.65, 3.02),
      V(2.35, 3.02),
      V(2.42, 2.38),
    ];

    // 4. Four Distinct Neighborhood Customers (3 already cozily seated + 1 arriving!)
    const custSpecs: Array<{
      id: string;
      charId: CharacterId;
      tableIndex: number;
      seatIndex: number;
      dishId: DishId;
      dishLabel: string;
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
        startSeated: true,
        eatTime: 18,
      },
      {
        id: 'cust_b',
        charId: 'customer_b',
        tableIndex: 2,
        seatIndex: 0,
        dishId: 'kung_pao',
        dishLabel: '宫保鸡丁 经典味道',
        startSeated: true,
        eatTime: 25,
      },
      {
        id: 'cust_c',
        charId: 'customer_c',
        tableIndex: 3,
        seatIndex: 1,
        dishId: 'pineapple_mapo_tofu',
        dishLabel: '菠萝麻婆豆腐 有意思！',
        startSeated: true,
        eatTime: 32,
      },
      {
        id: 'cust_d',
        charId: 'customer_d',
        tableIndex: 4,
        seatIndex: 0,
        dishId: 'egg_fried_rice',
        dishLabel: '点一份蛋炒饭',
        startSeated: false,
        eatTime: 22,
      },
    ];

    custSpecs.forEach((sp, i) => {
      const m = assets.chars[sp.charId].clone(true);
      this.group.add(m);
      const rig = extractRig(m);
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
      };

      if (sp.startSeated) {
        m.position.set(seat.pos.x, 0, seat.pos.z);
        m.rotation.y = seat.chairRotY;
        applyPose(rig, 'sit_eat', agent.phase, 1.0);
      } else {
        m.position.set(-6.20, -0.04, 1.2);
        agent.waypoints = this.buildEnterPath(sp.tableIndex, sp.seatIndex);
      }
      this.customers.push(agent);
    });
  }

  private buildEnterPath(tableIndex: number, seatIndex: number): THREE.Vector3[] {
    const seat = this.diorama.tableSlots[tableIndex].seats[seatIndex];
    const pts: THREE.Vector3[] = [V(-6.15, 2.65), V(-4.55, 2.65), V(-2.65, 2.95)];
    if (tableIndex <= 1) {
      pts.push(V(-2.65, seat.pos.z), V(seat.pos.x, seat.pos.z));
    } else if (tableIndex === 2 || tableIndex === 3) {
      pts.push(V(-2.65, seat.pos.z), V(seat.pos.x, seat.pos.z));
    } else {
      pts.push(V(2.15, 2.95), V(2.15, seat.pos.z), V(seat.pos.x, seat.pos.z));
    }
    return pts;
  }

  private buildPayAndLeavePath(tableIndex: number): THREE.Vector3[] {
    const pts: THREE.Vector3[] = [];
    if (tableIndex <= 3) {
      pts.push(V(-2.65, 1.12), V(-2.65, 2.95), V(2.15, 2.95), V(2.38, 0.55));
    } else {
      pts.push(V(2.15, 0.55), V(2.38, 0.55));
    }
    return pts;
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

    // Kitchen stove live cooking indicator
    list.push({
      id: 'kitchen_wok',
      worldPos: new THREE.Vector3(-1.35, 2.02, -3.15),
      text: curCook.label,
      icon: '🔥',
      spinning: this.chefState === 'wok',
      visible: true,
    });

    // Seated customer reactions (show at most 2 subtle bubbles to keep scene uncluttered)
    let shown = 0;
    for (const c of this.customers) {
      if (c.state === 'seated' && shown < 2) {
        shown += 1;
        list.push({
          id: c.id,
          worldPos: new THREE.Vector3(c.rig.root.position.x, 1.62, c.rig.root.position.z),
          text: c.dishLabel,
          icon: c.dishId.includes('cheese') || c.dishId.includes('pineapple') ? '✨' : '🥢',
          visible: true,
        });
      }
    }

    // Courier pickup badge when inside
    if (this.courierState === 'waiting') {
      list.push({
        id: 'courier',
        worldPos: new THREE.Vector3(
          this.courierRig.root.position.x,
          2.05,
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
    const pos = this.chefRig.root.position;
    const wok = this.diorama.getActiveWok();

    if (this.chefState === 'wok') {
      this.chefTimer -= dt;
      this.chefRot.value = THREE.MathUtils.lerp(this.chefRot.value, Math.PI, Math.min(1, dt * 8));
      this.chefRig.root.rotation.y = this.chefRot.value;
      applyPose(this.chefRig, 'cook', this.chefPhase, dt);
      // Subtle realistic wok tilt while stir-frying
      wok.rotation.x = Math.sin(this.chefPhase * 5.8) * 0.08;
      if (this.chefTimer <= 0) {
        wok.rotation.x = 0;
        this.chefState = 'to_steamer';
        this.chefPath = [V(0.95, -2.68)];
        this.chefWpIdx.value = 0;
      }
    } else if (this.chefState === 'to_steamer') {
      applyPose(this.chefRig, 'walk', this.chefPhase, dt);
      if (moveAlongPath(pos, this.chefRot, this.chefPath, this.chefWpIdx, 1.25, dt)) {
        this.chefState = 'steamer';
        this.chefTimer = 2.6;
      }
      this.chefRig.root.rotation.y = this.chefRot.value;
    } else if (this.chefState === 'steamer') {
      this.chefTimer -= dt;
      this.chefRot.value = THREE.MathUtils.lerp(this.chefRot.value, Math.PI, Math.min(1, dt * 8));
      this.chefRig.root.rotation.y = this.chefRot.value;
      applyPose(this.chefRig, 'idle', this.chefPhase, dt);
      if (this.chefTimer <= 0) {
        this.chefState = 'to_pass';
        this.chefPath = [V(-0.75, -2.05)];
        this.chefWpIdx.value = 0;
      }
    } else if (this.chefState === 'to_pass') {
      applyPose(this.chefRig, 'walk', this.chefPhase, dt);
      if (moveAlongPath(pos, this.chefRot, this.chefPath, this.chefWpIdx, 1.25, dt)) {
        this.chefState = 'plate';
        this.chefTimer = 2.2;
        // Refresh dish at pass-through window!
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
      applyPose(this.chefRig, 'idle', this.chefPhase, dt);
      if (this.chefTimer <= 0) {
        this.chefState = 'to_wok';
        this.chefPath = [V(-1.35, -2.68)];
        this.chefWpIdx.value = 0;
      }
    } else {
      applyPose(this.chefRig, 'walk', this.chefPhase, dt);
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
      applyPose(this.waiterRig, 'wait', this.waiterPhase, dt);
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
          'egg_fried_rice',
          'boiled_dumplings',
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
      applyPose(this.waiterRig, 'carry_walk', this.waiterPhase, dt);
      if (moveAlongPath(pos, this.waiterRot, this.waiterPath, this.waiterWpIdx, 1.45, dt)) {
        this.waiterState = 'serving';
        this.waiterTimer = 1.6;
      }
      this.waiterRig.root.rotation.y = this.waiterRot.value;
    } else if (this.waiterState === 'serving') {
      this.waiterTimer -= dt;
      applyPose(this.waiterRig, 'idle', this.waiterPhase, dt);
      if (this.waiterTimer <= 0.6) {
        this.waiterTray.visible = false;
      }
      if (this.waiterTimer <= 0) {
        const rev = [...this.waiterPath].reverse();
        rev.push(V(1.55, -0.82));
        this.waiterPath = rev;
        this.waiterWpIdx.value = 0;
        this.waiterState = 'to_pass';
        this.waiterTargetTable = (this.waiterTargetTable + 1) % 5;
      }
    } else {
      applyPose(this.waiterRig, 'walk', this.waiterPhase, dt);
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
    // Match floor height smoothly (sidewalk is -0.04, interior is 0)
    pos.y = pos.x < -5.2 ? -0.04 : 0;

    if (this.courierState === 'entering') {
      applyPose(this.courierRig, 'walk', this.courierPhase, dt);
      if (moveAlongPath(pos, this.courierRot, this.courierPath, this.courierWpIdx, 1.55, dt)) {
        this.courierState = 'waiting';
        this.courierTimer = 3.6;
      }
      this.courierRig.root.rotation.y = this.courierRot.value;
    } else if (this.courierState === 'waiting') {
      this.courierTimer -= dt;
      this.courierRot.value = THREE.MathUtils.lerp(this.courierRot.value, Math.PI / 2, Math.min(1, dt * 8));
      this.courierRig.root.rotation.y = this.courierRot.value;
      applyPose(this.courierRig, 'wait', this.courierPhase, dt);
      if (this.courierTimer <= 1.2) {
        this.courierBag.visible = true;
      }
      if (this.courierTimer <= 0) {
        this.courierPath = [V(2.35, 3.02), V(-2.65, 3.02), V(-4.45, 2.65), V(-6.15, 2.65), V(-6.15, -3.5)];
        this.courierWpIdx.value = 0;
        this.courierState = 'leaving';
      }
    } else if (this.courierState === 'leaving') {
      applyPose(this.courierRig, 'walk', this.courierPhase, dt);
      if (moveAlongPath(pos, this.courierRot, this.courierPath, this.courierWpIdx, 1.55, dt)) {
        this.courierState = 'outside';
        this.courierTimer = 8.0;
        this.courierBag.visible = false;
      }
      this.courierRig.root.rotation.y = this.courierRot.value;
    } else {
      this.courierTimer -= dt;
      applyPose(this.courierRig, 'idle', this.courierPhase, dt);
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
        applyPose(c.rig, 'walk', c.phase, dt);
        if (moveAlongPath(pos, c.rotY, c.waypoints, c.wpIdx, 1.32, dt)) {
          const seat = this.diorama.tableSlots[c.tableIndex].seats[c.seatIndex];
          pos.set(seat.pos.x, 0, seat.pos.z);
          c.rotY.value = seat.chairRotY;
          c.state = 'seated';
          c.timer = 18 + (c.tableIndex % 3) * 6;
        }
        c.rig.root.rotation.y = c.rotY.value;
      } else if (c.state === 'seated') {
        c.timer -= dt;
        const seat = this.diorama.tableSlots[c.tableIndex].seats[c.seatIndex];
        c.rig.root.rotation.y = THREE.MathUtils.lerp(c.rig.root.rotation.y, seat.chairRotY, Math.min(1, dt * 8));
        applyPose(c.rig, 'sit_eat', c.phase, dt);
        if (c.timer <= 0) {
          c.waypoints = this.buildPayAndLeavePath(c.tableIndex);
          c.wpIdx.value = 0;
          c.state = 'paying';
        }
      } else if (c.state === 'paying') {
        if (c.wpIdx.value < c.waypoints.length) {
          applyPose(c.rig, 'walk', c.phase, dt);
          if (moveAlongPath(pos, c.rotY, c.waypoints, c.wpIdx, 1.32, dt)) {
            c.timer = 2.4;
          }
          c.rig.root.rotation.y = c.rotY.value;
        } else {
          c.timer -= dt;
          c.rig.root.rotation.y = THREE.MathUtils.lerp(c.rig.root.rotation.y, Math.PI / 2, Math.min(1, dt * 8));
          applyPose(c.rig, 'wait', c.phase, dt);
          if (c.timer <= 0) {
            c.waypoints = this.buildExitPath();
            c.wpIdx.value = 0;
            c.state = 'leaving';
          }
        }
      } else if (c.state === 'leaving') {
        applyPose(c.rig, 'walk', c.phase, dt);
        if (moveAlongPath(pos, c.rotY, c.waypoints, c.wpIdx, 1.35, dt)) {
          c.state = 'outside';
          c.timer = 5.0;
        }
        c.rig.root.rotation.y = c.rotY.value;
      } else {
        c.timer -= dt;
        applyPose(c.rig, 'idle', c.phase, dt);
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
    // Check if any customer or courier is crossing the glass doorway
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
