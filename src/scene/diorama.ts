import * as THREE from 'three';
import type { MaterialBank } from './materials';
import type { AssetBank } from './assets';
import {
  DishComposer,
  type ContainerType,
  type DishId,
  type RecipeDef,
  type ToppingType,
} from './dishes';

export type StationHit =
  | { kind: 'sink' }
  | { kind: 'fridge' }
  | { kind: 'wok'; index: number }
  | { kind: 'pass' }
  | { kind: 'table'; index: number }
  | { kind: 'courier' }
  | { kind: 'supply_crate' }
  | { kind: 'parcel' }
  | { kind: 'chalkboard' }
  | { kind: 'prep_board' }
  | { kind: 'street_visitor' }
  | { kind: 'tasting_guest' }
  | { kind: 'chinatown_stall' }
  | { kind: 'farm_stall' }
  | { kind: 'street_cart' }
  | { kind: 'steamer' };

export interface TableSlot {
  id: number;
  center: THREE.Vector3;
  seats: Array<{
    pos: THREE.Vector3;
    lookAt: THREE.Vector3;
    chairRotY: number;
  }>;
  dishAnchor: THREE.Vector3;
  group: THREE.Group;
  chairAnchors: THREE.Group[];
  dishMount: THREE.Group;
  teaPot: THREE.Group;
  decorGroup: THREE.Group;
  isExpansion?: boolean;
  isPatio?: boolean;
}

export interface DioramaController {
  root: THREE.Group;
  tableSlots: TableSlot[];
  passDishMount: THREE.Group;
  interactiveTargets: THREE.Object3D[];
  setDoorAngle: (rad: number) => void;
  setFurnitureStyle: (style: 'classic' | 'bistro') => void;
  setExpansion: (expanded: boolean) => void;
  setPatioUpgrade: (owned: boolean) => void;
  setStreetCartUpgrade: (owned: boolean) => void;
  setSteamerUpgrade: (owned: boolean) => void;
  setSteamerCount: (count: number) => void;
  setTaxiZ: (zPos: number) => void;
  setKitchenTier: (tier: 'standard' | 'upgraded') => void;
  setDishwasherUpgrade: (owned: boolean) => void;
  setTeaStationUpgrade: (owned: boolean) => void;
  setHealthGrade: (grade: 'A' | 'B' | 'C') => void;
  setSignboardStyle: (style: 'crimson' | 'walnut' | 'modern') => void;
  setFloorStyle: (style: 'oak' | 'terrazzo' | 'tile') => void;
  setWallStyle: (style: 'cream' | 'celadon' | 'brick') => void;
  setTakeoutUpgrade: (upgraded: boolean) => void;
  setDecorLanterns: (visible: boolean) => void;
  setFunnyMenu: (funny: boolean) => void;
  setDeliveryVan: (visible: boolean, zPos: number) => void;
  setCurbCrates: (visible: boolean) => void;
  setCurbParcel: (visible: boolean) => void;
  placeDishOnTable: (
    tableIndex: number,
    dishId: DishId,
    overrides?: { container?: ContainerType; topping?: ToppingType; recipe?: RecipeDef }
  ) => void;
  clearTableDish: (tableIndex: number) => void;
  placeDirtyDishesOnTable: (tableIndex: number) => void;
  setTableTea: (tableIndex: number, visible: boolean) => void;
  setPassDish: (recipe: RecipeDef | null) => void;
  setPassCleanCount: (count: number) => void;
  setSinkDirtyCount: (count: number) => void;
  setSinkWashing: (active: boolean, phase: number) => void;
  setWokContent: (wokIndex: number, recipe: RecipeDef | null) => void;
  setWokMotion: (wokIndex: number, tossY: number, tiltX: number) => void;
  setFridgePulse: (amount: number) => void;
  setHoverHighlight: (pos: THREE.Vector3 | null, radius?: number) => void;
  setNightFactor: (t: number) => void;
  getActiveWok: () => THREE.Object3D;
}

function shadowBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function buildRestaurantDiorama(
  mats: MaterialBank,
  assets: AssetBank,
  dishComposer: DishComposer
): DioramaController {
  const root = new THREE.Group();
  root.name = 'FortuneWokDiorama';

  const interactiveTargets: THREE.Object3D[] = [];
  const tagStation = (obj: THREE.Object3D, hit: StationHit) => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.stationHit = hit;
      }
    });
    interactiveTargets.push(obj);
  };

  const nightEmissives: Array<{ mat: THREE.MeshStandardMaterial; day: number; night: number }> = [];
  const registerEmissive = (mat: THREE.MeshStandardMaterial, day: number, night: number) => {
    nightEmissives.push({ mat, day, night });
  };

  // =========================================================
  // 1. LIVING NYC STREET CORNER BLOCK (Two-Lane Road + Across-the-Street Market Plaza!)
  // =========================================================
  const baseGroup = new THREE.Group();
  root.add(baseGroup);

  // Expanded dark walnut exhibition plinth spanning X = -15.6..+5.8, Z = -5.9..+6.3
  baseGroup.add(shadowBox(21.4, 0.44, 12.2, mats.plinthWalnut, -4.9, -0.44, 0.2));
  baseGroup.add(shadowBox(21.48, 0.03, 12.28, mats.brassSatin, -4.9, -0.24, 0.2));

  // Wide Two-Lane NYC Asphalt Road (X = -11.45..-7.35, Z = -5.8..+6.2)
  baseGroup.add(shadowBox(4.15, 0.06, 12.0, mats.asphaltRoad, -9.4, -0.22, 0.2));
  const curbLineMat = new THREE.MeshStandardMaterial({ color: 0xd9c89a, roughness: 0.88 });
  const yellowDashMat = new THREE.MeshStandardMaterial({ color: 0xe6b53c, roughness: 0.85 });
  const crosswalkMat = new THREE.MeshStandardMaterial({ color: 0xebe5d8, roughness: 0.90 });

  // Double yellow center lane lines + white zebra crosswalk at Z = 2.4..3.5
  baseGroup.add(shadowBox(0.06, 0.01, 11.4, yellowDashMat, -9.47, -0.184, 0.2));
  baseGroup.add(shadowBox(0.06, 0.01, 11.4, yellowDashMat, -9.33, -0.184, 0.2));
  for (let cx = -11.0; cx <= -7.8; cx += 0.56) {
    baseGroup.add(shadowBox(0.28, 0.01, 1.05, crosswalkMat, cx, -0.183, 2.85));
  }
  baseGroup.add(shadowBox(0.07, 0.01, 11.4, curbLineMat, -7.42, -0.185, 0.2));

  // Restaurant Sidewalk (West: X = -7.35..-5.15, Z = -5.8..+6.2) + South Corner Wrap-Around (X = -5.15..+5.3, Z = +3.55..+6.2)
  baseGroup.add(shadowBox(2.25, 0.18, 12.0, mats.sidewalkConcrete, -6.25, -0.13, 0.2));
  baseGroup.add(shadowBox(10.55, 0.18, 2.65, mats.sidewalkConcrete, 0.08, -0.13, 4.88));
  // Stone curb lips along street & south edge
  baseGroup.add(shadowBox(0.14, 0.20, 12.0, mats.limestone, -7.34, -0.12, 0.2));
  baseGroup.add(shadowBox(12.8, 0.20, 0.14, mats.limestone, -0.95, -0.12, 6.14));

  // Sidewalk expansion joints
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x868178, roughness: 0.95 });
  for (let z = -4.6; z <= 5.4; z += 1.65) {
    baseGroup.add(shadowBox(2.1, 0.006, 0.02, jointMat, -6.25, -0.038, z));
  }
  for (let x = -4.4; x <= 4.6; x += 1.8) {
    baseGroup.add(shadowBox(0.02, 0.006, 2.5, jointMat, x, -0.038, 4.88));
  }

  // Across-the-Street Market Plaza Sidewalk (X = -15.4..-11.45, Z = -5.8..+6.2)
  baseGroup.add(shadowBox(3.98, 0.18, 12.0, mats.sidewalkConcrete, -13.42, -0.13, 0.2));
  baseGroup.add(shadowBox(0.14, 0.20, 12.0, mats.limestone, -11.46, -0.12, 0.2));

  // Across-the-street low NYC brick plaza knee-wall + cast-iron park fence + glowing streetlamp (never blocks foreground camera!)
  const acrossGroup = new THREE.Group();
  root.add(acrossGroup);
  acrossGroup.add(shadowBox(0.32, 0.54, 11.4, mats.neighborBrick, -15.16, 0.23, 0.2));
  acrossGroup.add(shadowBox(0.38, 0.08, 11.5, mats.limestone, -15.16, 0.53, 0.2));
  for (let fz = -5.2; fz <= 5.6; fz += 1.35) {
    acrossGroup.add(shadowBox(0.06, 0.44, 0.06, mats.castIron, -15.16, 0.78, fz));
  }
  acrossGroup.add(shadowBox(0.05, 0.04, 11.3, mats.castIron, -15.16, 0.98, 0.2));
  // Vintage NYC warm streetlamp beside the Chinatown market stall
  const mLampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 2.75, 10), mats.castIron);
  mLampPole.position.set(-14.65, 1.34, 0.05);
  mLampPole.castShadow = true;
  acrossGroup.add(mLampPole);
  const mLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff2cc,
    emissive: new THREE.Color(0xffbe52),
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  registerEmissive(mLampMat, 0.45, 3.0);
  const mLampGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mLampMat);
  mLampGlobe.position.set(-14.65, 2.80, 0.05);
  acrossGroup.add(mLampGlobe);

  // Leafy NYC sidewalk tree in cast-iron tree grate at (-12.2, -0.04, -4.55)
  const treeGrate = shadowBox(0.95, 0.02, 0.95, mats.castIron, -12.2, -0.03, -4.55);
  acrossGroup.add(treeGrate);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.92 });
  const leafMatA = new THREE.MeshStandardMaterial({ color: 0x4c7c48, roughness: 0.85 });
  const leafMatB = new THREE.MeshStandardMaterial({ color: 0x619652, roughness: 0.82 });
  const streetTreeTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.15, 1.65, 10), trunkMat);
  streetTreeTrunk.position.set(-12.2, 0.78, -4.55);
  streetTreeTrunk.castShadow = true;
  acrossGroup.add(streetTreeTrunk);
  for (const [ox, oy, oz, rad, mat] of [
    [0, 1.95, 0, 0.72, leafMatA],
    [-0.36, 1.72, 0.28, 0.52, leafMatB],
    [0.34, 1.76, -0.22, 0.54, leafMatB],
    [0.12, 2.38, 0.14, 0.48, leafMatA],
  ] as const) {
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), mat);
    crown.position.set(-12.2 + ox, oy, -4.55 + oz);
    crown.castShadow = true;
    acrossGroup.add(crown);
  }

  // ---------------------------------------------------------
  // 3D INTERACTIVE MARKET STALL #1: 「唐人街早市鲜货摊」 (-13.25, -0.04, -1.95)
  // ---------------------------------------------------------
  const chinatownStallGroup = new THREE.Group();
  chinatownStallGroup.position.set(-13.25, -0.04, -1.95);
  const stallWoodMat = new THREE.MeshStandardMaterial({ color: 0x8a5b38, roughness: 0.78 });
  const stallRedMat = new THREE.MeshStandardMaterial({ color: 0xb63628, roughness: 0.72 });
  const stallCreamMat = new THREE.MeshStandardMaterial({ color: 0xf6ebd8, roughness: 0.76 });
  const bambooCrateMat = new THREE.MeshStandardMaterial({ color: 0xc99c5e, roughness: 0.84 });
  const marketLanternMat = new THREE.MeshStandardMaterial({
    color: 0xd43b28,
    roughness: 0.42,
    emissive: new THREE.Color(0xff7236),
    emissiveIntensity: 0.32,
  });
  registerEmissive(marketLanternMat, 0.32, 2.2);

  // Wooden counter + back shelves + 4 corner canopy posts
  chinatownStallGroup.add(shadowBox(1.15, 0.88, 2.55, stallWoodMat, 0, 0.44, 0));
  chinatownStallGroup.add(shadowBox(1.26, 0.08, 2.66, mats.woodTableOak, 0.04, 0.90, 0));
  for (const [px, pz] of [[-0.50, -1.18], [0.50, -1.18], [-0.50, 1.18], [0.50, 1.18]]) {
    chinatownStallGroup.add(shadowBox(0.08, 2.28, 0.08, stallWoodMat, px, 1.14, pz));
  }
  // Striped red & cream pitched awning
  for (let s = 0; s < 6; s++) {
    const strip = shadowBox(1.62, 0.07, 0.44, s % 2 === 0 ? stallRedMat : stallCreamMat, 0.08, 2.34, -1.10 + s * 0.44);
    strip.rotation.z = -0.18;
    chinatownStallGroup.add(strip);
  }
  // Bamboo produce baskets (scallions, ginger, rice sacks, tofu crates)
  const produceColors = [0x4c9442, 0xdfb158, 0xf2ece0, 0xc7402c];
  for (let b = 0; b < 4; b++) {
    const bz = -0.92 + b * 0.62;
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.20, 0.22, 12), bambooCrateMat);
    basket.position.set(0.18, 1.03, bz);
    basket.castShadow = true;
    chinatownStallGroup.add(basket);
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(0.20, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: produceColors[b], roughness: 0.78 })
    );
    mound.position.set(0.18, 1.08, bz);
    chinatownStallGroup.add(mound);
  }
  // Hanging glowing red Chinatown lanterns
  for (const lz of [-0.72, 0.72]) {
    const lMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), marketLanternMat);
    lMesh.scale.set(1, 1.15, 1);
    lMesh.position.set(0.68, 2.02, lz);
    chinatownStallGroup.add(lMesh);
  }
  tagStation(chinatownStallGroup, { kind: 'chinatown_stall' });
  acrossGroup.add(chinatownStallGroup);

  // ---------------------------------------------------------
  // 3D INTERACTIVE MARKET STALL #2: 「本地农夫市集木棚」 (-13.25, -0.04, +2.05)
  // ---------------------------------------------------------
  const farmStallGroup = new THREE.Group();
  farmStallGroup.position.set(-13.25, -0.04, 2.05);
  const farmGreenMat = new THREE.MeshStandardMaterial({ color: 0x3b7654, roughness: 0.74 });
  const cheeseWheelMat = new THREE.MeshStandardMaterial({ color: 0xf0b83a, roughness: 0.55 });
  const pineFruitMat = new THREE.MeshStandardMaterial({ color: 0xe6a128, roughness: 0.68 });
  const bulbGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d0,
    roughness: 0.25,
    emissive: new THREE.Color(0xffd078),
    emissiveIntensity: 0.38,
  });
  registerEmissive(bulbGlowMat, 0.38, 2.5);

  farmStallGroup.add(shadowBox(1.15, 0.88, 2.55, mats.woodTableOak, 0, 0.44, 0));
  farmStallGroup.add(shadowBox(1.26, 0.08, 2.66, stallCreamMat, 0.04, 0.90, 0));
  for (const [px, pz] of [[-0.50, -1.18], [0.50, -1.18], [-0.50, 1.18], [0.50, 1.18]]) {
    farmStallGroup.add(shadowBox(0.08, 2.28, 0.08, stallWoodMat, px, 1.14, pz));
  }
  for (let s = 0; s < 6; s++) {
    const strip = shadowBox(1.62, 0.07, 0.44, s % 2 === 0 ? farmGreenMat : stallCreamMat, 0.08, 2.34, -1.10 + s * 0.44);
    strip.rotation.z = -0.18;
    farmStallGroup.add(strip);
  }
  // Stacked Golden Cheddar Cheese Wheels + Golden Pineapples + Wooden Berry Crate!
  for (let cw = 0; cw < 2; cw++) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16), cheeseWheelMat);
    wheel.position.set(0.18, 1.01 + cw * 0.14, -0.78);
    wheel.castShadow = true;
    farmStallGroup.add(wheel);
  }
  for (const [px, pz] of [[0.14, -0.12], [0.34, 0.08], [0.16, 0.28]]) {
    const pine = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), pineFruitMat);
    pine.scale.set(0.85, 1.25, 0.85);
    pine.position.set(px, 1.06, pz);
    farmStallGroup.add(pine);
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 6), leafMatB);
    tuft.position.set(px, 1.24, pz);
    farmStallGroup.add(tuft);
  }
  farmStallGroup.add(shadowBox(0.48, 0.24, 0.62, bambooCrateMat, 0.18, 1.06, 0.82));
  farmStallGroup.add(shadowBox(0.38, 0.14, 0.48, new THREE.MeshStandardMaterial({ color: 0xb84838, roughness: 0.72 }), 0.18, 1.20, 0.82));
  // Overhead market string bulbs
  for (let bz = -0.95; bz <= 0.96; bz += 0.48) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), bulbGlowMat);
    bulb.position.set(0.72, 2.12, bz);
    farmStallGroup.add(bulb);
  }
  tagStation(farmStallGroup, { kind: 'farm_stall' });
  acrossGroup.add(farmStallGroup);

  // ---------------------------------------------------------
  // ANIMATED 3D NYC YELLOW TAXI (cruising the far lane X = -10.35!)
  // ---------------------------------------------------------
  const taxiGroup = new THREE.Group();
  taxiGroup.position.set(-10.35, -0.19, -5.2);
  const taxiYellowMat = new THREE.MeshStandardMaterial({ color: 0xf2be28, roughness: 0.32, metalness: 0.18 });
  const taxiGlassMat = new THREE.MeshStandardMaterial({ color: 0x3b4d5e, roughness: 0.18, metalness: 0.25 });
  const taxiHeadMat = new THREE.MeshStandardMaterial({
    color: 0xfff4c8,
    emissive: new THREE.Color(0xffe194),
    emissiveIntensity: 0.35,
  });
  registerEmissive(taxiHeadMat, 0.35, 2.8);
  const taxiSignMat = new THREE.MeshStandardMaterial({
    color: 0xfff0b2,
    emissive: new THREE.Color(0xffc940),
    emissiveIntensity: 0.45,
  });
  registerEmissive(taxiSignMat, 0.45, 2.4);
  const taxiTireMat = new THREE.MeshStandardMaterial({ color: 0x222224, roughness: 0.92 });

  taxiGroup.add(shadowBox(1.36, 0.56, 2.88, taxiYellowMat, 0, 0.48, 0));
  taxiGroup.add(shadowBox(1.24, 0.48, 1.48, taxiYellowMat, 0, 0.96, -0.10));
  taxiGroup.add(shadowBox(1.26, 0.34, 1.32, taxiGlassMat, 0, 0.96, -0.10));
  // Classic black-and-white checker stripe accent
  taxiGroup.add(shadowBox(1.38, 0.08, 2.2, mats.castIron, 0, 0.50, 0));
  // Glowing roof TAXI light
  taxiGroup.add(shadowBox(0.44, 0.16, 0.20, taxiSignMat, 0, 1.28, -0.05));
  // Headlights (+Z front) & Taillights (-Z rear)
  taxiGroup.add(shadowBox(0.24, 0.14, 0.06, taxiHeadMat, -0.44, 0.52, 1.44));
  taxiGroup.add(shadowBox(0.24, 0.14, 0.06, taxiHeadMat, 0.44, 0.52, 1.44));
  taxiGroup.add(shadowBox(0.24, 0.14, 0.06, stallRedMat, -0.44, 0.52, -1.44));
  taxiGroup.add(shadowBox(0.24, 0.14, 0.06, stallRedMat, 0.44, 0.52, -1.44));
  for (const [wx, wz] of [[-0.68, -0.92], [0.68, -0.92], [-0.68, 0.92], [0.68, 0.92]]) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12), taxiTireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, 0.24, wz);
    taxiGroup.add(tire);
  }
  root.add(taxiGroup);

  // Interior Sub-Floor Base
  const diningFloor = shadowBox(10.2, 0.16, 4.85, mats.woodFloorOak, 0.0, -0.08, 1.12);
  diningFloor.castShadow = false;
  baseGroup.add(diningFloor);

  const kitchenFloor = shadowBox(10.2, 0.16, 3.15, mats.kitchenTileFloor, 0.0, -0.08, -2.85);
  kitchenFloor.castShadow = false;
  baseGroup.add(kitchenFloor);

  // Brass floor transition threshold between dining & kitchen
  baseGroup.add(shadowBox(10.1, 0.012, 0.07, mats.brassSatin, 0.0, 0.004, -1.27));

  // =========================================================
  // 2. NEIGHBORING NYC BUILDING SLICE (North-West Context)
  // =========================================================
  const neighborGroup = new THREE.Group();
  root.add(neighborGroup);
  // Crisp 1.35m deep adjacent brick building flank at Z = -5.75..-4.4
  neighborGroup.add(shadowBox(5.2, 3.85, 1.35, mats.neighborBrick, -2.6, 1.85, -5.08));
  neighborGroup.add(shadowBox(5.32, 0.18, 1.44, mats.limestone, -2.6, 3.82, -5.08));
  neighborGroup.add(shadowBox(5.26, 0.52, 1.40, mats.limestone, -2.6, 0.18, -5.08));
  // Recessed neighbor window facing street (-X)
  neighborGroup.add(shadowBox(0.14, 1.55, 0.86, mats.charcoalFrame, -5.18, 1.85, -5.08));
  const neighGlassMat = new THREE.MeshStandardMaterial({
    color: 0x3a4452,
    roughness: 0.25,
    emissive: new THREE.Color(0xffca7a),
    emissiveIntensity: 0.04,
  });
  registerEmissive(neighGlassMat, 0.04, 0.55);
  neighborGroup.add(shadowBox(0.06, 1.40, 0.72, neighGlassMat, -5.21, 1.85, -5.08));
  neighborGroup.add(shadowBox(0.22, 0.10, 0.98, mats.limestone, -5.22, 1.05, -5.08));
  neighborGroup.add(shadowBox(0.22, 0.12, 0.98, mats.limestone, -5.22, 2.66, -5.08));

  // =========================================================
  // 3. NYC STREET PROPS (Lamp, Hydrant, Trash Bin, A-Frame Menu)
  // =========================================================
  const streetProps = new THREE.Group();
  root.add(streetProps);

  // NYC Cast-Iron Street Lamp at (-7.0, -0.04, 2.55)
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-7.0, -0.04, 2.55);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.55, 12), mats.castIron);
  lampBase.position.y = 0.275;
  lampBase.castShadow = true;
  lampGroup.add(lampBase);
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.068, 3.2, 12), mats.castIron);
  lampPole.position.y = 1.95;
  lampPole.castShadow = true;
  lampGroup.add(lampPole);
  // Curved arm + frosted lantern head
  lampGroup.add(shadowBox(0.45, 0.055, 0.055, mats.castIron, 0.20, 3.52, 0));
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 12), mats.castIron);
  lanternCap.position.set(0.38, 3.46, 0);
  lampGroup.add(lanternCap);
  const streetGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xfff3dc,
    roughness: 0.22,
    emissive: new THREE.Color(0xffcb78),
    emissiveIntensity: 0.18,
  });
  registerEmissive(streetGlobeMat, 0.18, 2.6);
  const globe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.24, 12), streetGlobeMat);
  globe.position.set(0.38, 3.28, 0);
  lampGroup.add(globe);
  streetProps.add(lampGroup);

  // Classic NYC Red Fire Hydrant at (-7.0, -0.04, -2.9)
  const hyd = new THREE.Group();
  hyd.position.set(-7.0, -0.04, -2.9);
  const hBody = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.52, 12), mats.hydrantRed);
  hBody.position.y = 0.26;
  hBody.castShadow = true;
  hyd.add(hBody);
  const hDome = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 8), mats.hydrantRed);
  hDome.position.y = 0.52;
  hyd.add(hDome);
  const hNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.27, 10), mats.hydrantRed);
  hNozzle.rotation.x = Math.PI / 2;
  hNozzle.position.y = 0.38;
  hyd.add(hNozzle);
  const hTop = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 6), mats.castIron);
  hTop.position.y = 0.62;
  hyd.add(hTop);
  streetProps.add(hyd);

  // Green Slatted Sidewalk Trash Bin at (-6.95, -0.04, -1.75)
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.68, 12), mats.trashGreen);
  bin.position.set(-6.95, 0.30, -1.75);
  bin.castShadow = true;
  bin.receiveShadow = true;
  streetProps.add(bin);
  const binRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 8, 16), mats.castIron);
  binRim.rotation.x = Math.PI / 2;
  binRim.position.set(-6.95, 0.64, -1.75);
  streetProps.add(binRim);

  // Wooden Sidewalk A-Frame Menu Board at (-5.92, -0.04, 1.38) — Directly Clickable to flip Street Promo!
  const aframe = new THREE.Group();
  aframe.position.set(-5.92, -0.04, 1.38);
  aframe.rotation.y = 0.28;
  const f1 = shadowBox(0.04, 0.86, 0.54, mats.woodTableWalnut, -0.13, 0.42, 0);
  f1.rotation.z = -0.19;
  aframe.add(f1);
  const f2 = shadowBox(0.04, 0.86, 0.54, mats.woodTableWalnut, 0.13, 0.42, 0);
  f2.rotation.z = 0.19;
  aframe.add(f2);
  const chalkFace = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.72), mats.aFrameMenuMat);
  chalkFace.position.set(-0.155, 0.43, 0);
  chalkFace.rotation.y = -Math.PI / 2;
  chalkFace.rotation.x = 0;
  chalkFace.rotation.order = 'YXZ';
  chalkFace.rotation.x = -0.19;
  aframe.add(chalkFace);
  aframe.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.userData.stationHit = { kind: 'chalkboard' } as StationHit;
  });
  interactiveTargets.push(aframe);
  streetProps.add(aframe);

  // Exterior Interactive #1: Miniature 3D Chinatown Wholesale Delivery Van on the asphalt street!
  const deliveryVanGroup = new THREE.Group();
  deliveryVanGroup.position.set(-7.98, -0.07, -6.5);
  const vanCreamMat = new THREE.MeshStandardMaterial({ color: 0xf2e9d6, roughness: 0.48 });
  const vanJadeMat = new THREE.MeshStandardMaterial({ color: 0x31624a, roughness: 0.52 });
  const vanRedMat = new THREE.MeshStandardMaterial({ color: 0xa83629, roughness: 0.48 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x242322, roughness: 0.88 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.32, metalness: 0.6 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c4,
    emissive: new THREE.Color(0xffcc66),
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  nightEmissives.push({ mat: headlightMat, day: 0.45, night: 1.8 });
  // Cargo box + lower jade skirt + crimson side stripe
  deliveryVanGroup.add(shadowBox(1.18, 0.92, 2.05, vanCreamMat, 0, 0.86, -0.25));
  deliveryVanGroup.add(shadowBox(1.22, 0.34, 2.08, vanJadeMat, 0, 0.48, -0.25));
  deliveryVanGroup.add(shadowBox(1.23, 0.08, 1.98, vanRedMat, 0, 0.68, -0.25));
  // Rounded cab front + windshield + bumper
  deliveryVanGroup.add(shadowBox(1.14, 0.84, 0.72, vanCreamMat, 0, 0.78, 1.08));
  deliveryVanGroup.add(shadowBox(1.16, 0.34, 0.74, vanJadeMat, 0, 0.48, 1.08));
  deliveryVanGroup.add(shadowBox(1.02, 0.36, 0.06, mats.glassClear, 0, 0.95, 1.44));
  deliveryVanGroup.add(shadowBox(1.22, 0.12, 0.14, mats.stainlessSteel, 0, 0.30, 1.48));
  // Headlights
  for (const hx of [-0.38, 0.38]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 12), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(hx, 0.50, 1.46);
    deliveryVanGroup.add(hl);
  }
  // 4 Wheels + Hubcaps
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 16);
  const hubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.17, 12);
  for (const wx of [-0.58, 0.58]) {
    for (const wz of [-0.78, 0.96]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.24, wz);
      w.castShadow = true;
      deliveryVanGroup.add(w);
      const hub = new THREE.Mesh(hubGeo, hubMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(wx, 0.24, wz);
      deliveryVanGroup.add(hub);
    }
  }
  deliveryVanGroup.visible = false;
  streetProps.add(deliveryVanGroup);

  // Exterior Interactive #2: Clickable Curbside Fresh-Produce Supply Crates outside front window!
  const curbCrateGroup = new THREE.Group();
  curbCrateGroup.position.set(-6.12, -0.04, -0.42);
  const vegGreenMat = new THREE.MeshStandardMaterial({ color: 0x4b8744, roughness: 0.80 });
  const chiliRedMat = new THREE.MeshStandardMaterial({ color: 0xc23a29, roughness: 0.65 });
  const cheeseGoldMat = new THREE.MeshStandardMaterial({ color: 0xe6b445, roughness: 0.62 });
  curbCrateGroup.add(shadowBox(0.56, 0.32, 0.44, mats.woodTableOak, 0, 0.16, 0));
  curbCrateGroup.add(shadowBox(0.48, 0.28, 0.38, mats.cardboardBox, 0.04, 0.46, -0.04));
  // Fresh produce peeking out of the side crate
  curbCrateGroup.add(shadowBox(0.40, 0.24, 0.36, mats.woodTableOak, -0.04, 0.12, 0.44));
  for (let i = 0; i < 4; i++) {
    const veg = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 10, 8),
      i % 3 === 0 ? vegGreenMat : i % 3 === 1 ? chiliRedMat : cheeseGoldMat
    );
    veg.position.set(-0.14 + (i % 2) * 0.16, 0.27, 0.36 + Math.floor(i / 2) * 0.15);
    veg.castShadow = true;
    curbCrateGroup.add(veg);
  }
  curbCrateGroup.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.userData.stationHit = { kind: 'supply_crate' } as StationHit;
  });
  interactiveTargets.push(curbCrateGroup);
  curbCrateGroup.visible = false;
  streetProps.add(curbCrateGroup);

  // Exterior Interactive #3: Doorstep Chinatown Spice & Ingredient Express Parcel!
  const curbParcelGroup = new THREE.Group();
  curbParcelGroup.position.set(-5.88, -0.04, 2.02);
  curbParcelGroup.rotation.y = -0.22;
  curbParcelGroup.add(shadowBox(0.36, 0.24, 0.30, mats.kraftPaper, 0, 0.12, 0));
  curbParcelGroup.add(shadowBox(0.37, 0.035, 0.04, vanRedMat, 0, 0.13, 0));
  curbParcelGroup.add(shadowBox(0.04, 0.25, 0.31, vanRedMat, 0, 0.125, 0));
  curbParcelGroup.add(shadowBox(0.14, 0.01, 0.10, mats.ceramicWhite, 0.07, 0.246, 0.05));
  curbParcelGroup.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.userData.stationHit = { kind: 'parcel' } as StationHit;
  });
  interactiveTargets.push(curbParcelGroup);
  curbParcelGroup.visible = false;
  streetProps.add(curbParcelGroup);

  // =========================================================
  // 4. EXTERIOR STOREFRONT FACADE (X = -5.18) + INTERIOR WALLS
  // =========================================================
  const wallsGroup = new THREE.Group();
  root.add(wallsGroup);

  // --- Left Wall (NYC Brick Storefront, X = -5.18, Z = -4.4..+3.6) ---
  // Back-left solid brick pier (Z = -4.4..-2.75)
  wallsGroup.add(shadowBox(0.28, 3.45, 1.65, mats.nycBrick, -5.18, 1.725, -3.575));
  // Front-left corner brick pier (Z = +3.18..+3.65)
  wallsGroup.add(shadowBox(0.28, 3.45, 0.47, mats.nycBrick, -5.18, 1.725, 3.415));
  // Mid brick pier between picture window & entry door (Z = +1.55..+2.12)
  wallsGroup.add(shadowBox(0.28, 3.45, 0.57, mats.nycBrick, -5.18, 1.725, 1.835));
  // Lower brick sill beneath big picture window (Z = -2.75..+1.55, Y = 0..0.68)
  wallsGroup.add(shadowBox(0.28, 0.68, 4.30, mats.nycBrick, -5.18, 0.34, -0.60));
  wallsGroup.add(shadowBox(0.35, 0.08, 4.36, mats.limestone, -5.20, 0.70, -0.60));
  // Upper brick header above window & door (Y = 2.52..3.45)
  wallsGroup.add(shadowBox(0.28, 0.93, 6.00, mats.nycBrick, -5.18, 2.985, 0.25));
  // Architectural limestone top cornice along storefront
  wallsGroup.add(shadowBox(0.44, 0.16, 8.20, mats.limestone, -5.22, 3.50, -0.40));
  wallsGroup.add(shadowBox(0.32, 0.10, 8.12, mats.cutawayCap, -5.18, 3.60, -0.40));

  // Big Picture Window Glass + Charcoal Mullions (Z = -2.75..+1.55, Y = 0.72..2.52)
  wallsGroup.add(shadowBox(0.06, 0.06, 4.30, mats.charcoalFrame, -5.18, 2.50, -0.60));
  for (const wz of [-2.72, -1.30, 0.12, 1.52]) {
    wallsGroup.add(shadowBox(0.07, 1.80, 0.06, mats.charcoalFrame, -5.18, 1.62, wz));
  }
  // Transom bar across top of storefront glass
  wallsGroup.add(shadowBox(0.06, 0.05, 4.30, mats.charcoalFrame, -5.18, 2.15, -0.60));
  const windowGlass = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.78, 4.24), mats.glassClear);
  windowGlass.position.set(-5.18, 1.61, -0.60);
  wallsGroup.add(windowGlass);

  // Interior Window Ledge + Potted Jade Plant
  wallsGroup.add(shadowBox(0.24, 0.05, 4.24, mats.woodTableOak, -4.96, 0.71, -0.60));
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.16, 12), mats.ceramicWhite);
  pot.position.set(-4.94, 0.81, -2.15);
  pot.castShadow = true;
  wallsGroup.add(pot);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x456b46, roughness: 0.72 });
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), foliageMat);
    const a = (i / 5) * Math.PI * 2;
    leaf.position.set(-4.94 + Math.cos(a) * 0.05, 0.93 + (i % 2) * 0.05, -2.15 + Math.sin(a) * 0.05);
    leaf.scale.set(1.1, 0.75, 1.1);
    wallsGroup.add(leaf);
  }

  // Toggleable Warm Chinese Silk Window Lanterns (tasteful, restrained size!)
  const decorLanternsGroup = new THREE.Group();
  const lanternBodyMat = new THREE.MeshStandardMaterial({
    color: 0xb63b2b,
    roughness: 0.55,
    emissive: new THREE.Color(0xff7738),
    emissiveIntensity: 0.18,
  });
  registerEmissive(lanternBodyMat, 0.18, 1.45);
  for (const lz of [-2.0, -0.6, 0.8]) {
    const lg = new THREE.Group();
    lg.position.set(-4.92, 2.18, lz);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.28, 6), mats.castIron);
    cord.position.y = 0.14;
    lg.add(cord);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), lanternBodyMat);
    body.scale.set(1.0, 0.85, 1.0);
    lg.add(body);
    const capT = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 12), mats.brassSatin);
    capT.position.y = 0.11;
    lg.add(capT);
    const capB = capT.clone();
    capB.position.y = -0.11;
    lg.add(capB);
    decorLanternsGroup.add(lg);
  }
  wallsGroup.add(decorLanternsGroup);

  // Hinged Glass Entry Door (Z = 2.15..3.15, pivot at Z = 3.14)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-5.18, 0, 3.14);
  wallsGroup.add(doorPivot);
  // Door frame rails (extending from Z = 0 to -0.98 in local coords)
  doorPivot.add(shadowBox(0.06, 2.46, 0.06, mats.charcoalFrame, 0, 1.23, -0.03));
  doorPivot.add(shadowBox(0.06, 2.46, 0.06, mats.charcoalFrame, 0, 1.23, -0.97));
  doorPivot.add(shadowBox(0.06, 0.07, 1.00, mats.charcoalFrame, 0, 2.43, -0.50));
  doorPivot.add(shadowBox(0.06, 0.42, 1.00, mats.charcoalFrame, 0, 0.21, -0.50));
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.024, 1.98, 0.88), mats.glassClear);
  doorGlass.position.set(0, 1.41, -0.50);
  doorPivot.add(doorGlass);
  // Brass push/pull handles on both sides
  doorPivot.add(shadowBox(0.05, 0.34, 0.024, mats.brassSatin, -0.055, 1.06, -0.84));
  doorPivot.add(shadowBox(0.05, 0.34, 0.024, mats.brassSatin, 0.055, 1.06, -0.84));

  // Sloped Forest-Green Fabric Awning over Window & Door
  const awningGroup = new THREE.Group();
  awningGroup.position.set(-5.34, 2.55, 0.15);
  const awningSlope = shadowBox(1.18, 0.06, 6.45, mats.awningFabric, -0.52, -0.14, 0);
  awningSlope.rotation.z = 0.26;
  awningGroup.add(awningSlope);
  // Cream trim valance along front edge
  awningGroup.add(shadowBox(0.04, 0.18, 6.46, mats.awningTrim, -1.08, -0.36, 0));
  // Side iron brackets
  for (const az of [-3.1, 0.1, 3.1]) {
    awningGroup.add(shadowBox(0.95, 0.03, 0.03, mats.castIron, -0.45, -0.30, az));
  }
  wallsGroup.add(awningGroup);

  // Bilingual Signboard (Swappable styles!) + 3 Brass Gooseneck Lamps
  const signBack = shadowBox(0.14, 0.74, 4.90, mats.charcoalFrame, -5.36, 3.04, -0.10);
  wallsGroup.add(signBack);
  const signFaceMat = mats.signCrimson;
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(4.78, 0.66), signFaceMat);
  signFace.position.set(-5.435, 3.04, -0.10);
  signFace.rotation.y = -Math.PI / 2;
  wallsGroup.add(signFace);

  const gooseneckBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    roughness: 0.2,
    emissive: new THREE.Color(0xffd284),
    emissiveIntensity: 0.2,
  });
  registerEmissive(gooseneckBulbMat, 0.2, 2.4);
  for (const sz of [-1.7, -0.1, 1.5]) {
    const arm = shadowBox(0.42, 0.028, 0.028, mats.brassSatin, -5.56, 3.45, sz);
    wallsGroup.add(arm);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.09, 12), mats.charcoalFrame);
    shade.position.set(-5.76, 3.40, sz);
    wallsGroup.add(shade);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), gooseneckBulbMat);
    b.position.set(-5.76, 3.35, sz);
    wallsGroup.add(b);
  }

  // --- Back Wall (Z = -4.35, X = -5.18..+5.18) ---
  // Kitchen glazed subway tile interior wall (X = -5.05..+2.55)
  wallsGroup.add(shadowBox(7.65, 3.42, 0.22, mats.kitchenWallTile, -1.25, 1.71, -4.35));
  // Storage nook back wall (X = +2.55..+5.18)
  const storageBackWall = shadowBox(2.65, 3.42, 0.22, mats.diningWallCream, 3.88, 1.71, -4.35);
  wallsGroup.add(storageBackWall);
  // Crisp architectural cutaway top cap along back wall
  wallsGroup.add(shadowBox(10.56, 0.08, 0.26, mats.cutawayCap, 0.0, 3.46, -4.35));

  // --- Right Wall (X = +5.18, Z = -4.35..+3.55) ---
  const rightWall = shadowBox(0.22, 3.42, 7.90, mats.diningWallCream, 5.18, 1.71, -0.40);
  wallsGroup.add(rightWall);
  // Warm walnut wainscoting along dining/cashier portion of right wall
  wallsGroup.add(shadowBox(0.05, 1.05, 4.75, mats.wainscotWood, 5.05, 0.525, 1.15));
  wallsGroup.add(shadowBox(0.07, 0.05, 4.78, mats.woodTableWalnut, 5.04, 1.06, 1.15));
  // Cutaway top cap along right wall
  wallsGroup.add(shadowBox(0.26, 0.08, 8.0, mats.cutawayCap, 5.18, 3.46, -0.40));

  // --- Front Cutaway Sill (Z = +3.55, low 0.26m architectural cross-section rim!) ---
  wallsGroup.add(shadowBox(10.56, 0.26, 0.22, mats.nycBrick, 0.0, 0.13, 3.55));
  wallsGroup.add(shadowBox(10.58, 0.04, 0.25, mats.cutawayCap, 0.0, 0.27, 3.55));

  // Dining Wall Decor (Right Wall): Crown Molding, House Menu, Calligraphy Plaque, NYC Grade A, Calendar, Art Prints, Sconces & Porcelain Shelf
  // Walnut upper picture-rail molding along right wall & storage back wall
  wallsGroup.add(shadowBox(0.06, 0.06, 7.80, mats.woodTableWalnut, 5.05, 3.06, -0.40));
  wallsGroup.add(shadowBox(2.58, 0.06, 0.06, mats.woodTableWalnut, 3.88, 3.06, -4.22));

  const wallMenuFrame = shadowBox(0.05, 0.92, 1.75, mats.woodTableWalnut, 5.04, 1.98, 0.65);
  wallsGroup.add(wallMenuFrame);
  const wallMenuFace = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.83), mats.wallMenuMat);
  wallMenuFace.position.set(5.01, 1.98, 0.65);
  wallMenuFace.rotation.y = -Math.PI / 2;
  wallsGroup.add(wallMenuFace);

  // "和气生财" Gold-Leaf Walnut Calligraphy Plaque centered above House Menu
  wallsGroup.add(shadowBox(0.06, 0.42, 1.18, mats.woodTableWalnut, 5.04, 2.74, 0.65));
  const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.37), mats.plaqueMat);
  plaqueFace.position.set(5.005, 2.74, 0.65);
  plaqueFace.rotation.y = -Math.PI / 2;
  wallsGroup.add(plaqueFace);

  // Authentic NYC Health Department Grade "A" Placard & Retro Chinese Tear-Off Calendar behind Cashier!
  wallsGroup.add(shadowBox(0.04, 0.50, 0.40, mats.charcoalFrame, 5.04, 2.02, -0.96));
  const gradeAFace = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.46), mats.nycGradeAMat);
  gradeAFace.position.set(5.015, 2.02, -0.96);
  gradeAFace.rotation.y = -Math.PI / 2;
  wallsGroup.add(gradeAFace);

  wallsGroup.add(shadowBox(0.04, 0.54, 0.38, mats.woodTableWalnut, 5.04, 1.96, -0.46));
  const calFace = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.50), mats.calendarMat);
  calFace.position.set(5.015, 1.96, -0.46);
  calFace.rotation.y = -Math.PI / 2;
  wallsGroup.add(calFace);

  // Two framed minimalist prints on right wall near front-right
  const addArtFrame = (z: number, mat: THREE.Material) => {
    wallsGroup.add(shadowBox(0.04, 0.72, 0.56, mats.woodTableWalnut, 5.04, 2.12, z));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.64), mat);
    p.position.set(5.015, 2.12, z);
    p.rotation.y = -Math.PI / 2;
    wallsGroup.add(p);
  };
  addArtFrame(2.12, mats.artFramePrint1);
  addArtFrame(2.82, mats.artFramePrint2);

  // Two Warm Brass & Frosted-Glass Wall Sconces on right dining wall
  const sconceGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff2d6,
    roughness: 0.25,
    emissive: new THREE.Color(0xffbe68),
    emissiveIntensity: 0.35,
  });
  registerEmissive(sconceGlowMat, 0.35, 2.3);
  for (const sz of [1.68, 3.24]) {
    const sc = new THREE.Group();
    sc.position.set(5.04, 2.14, sz);
    sc.add(shadowBox(0.04, 0.14, 0.09, mats.brassSatin, 0, 0, 0));
    sc.add(shadowBox(0.11, 0.025, 0.025, mats.brassSatin, -0.06, -0.02, 0));
    const globeS = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), sconceGlowMat);
    globeS.position.set(-0.11, 0.04, 0);
    sc.add(globeS);
    wallsGroup.add(sc);
  }

  // Walnut Floating Display Shelf under Art Prints (Porcelain Tea Caddies, Teapot & Trailing Pothos)
  wallsGroup.add(shadowBox(0.24, 0.04, 1.28, mats.woodTableWalnut, 4.95, 1.42, 2.48));
  wallsGroup.add(shadowBox(0.18, 0.09, 0.03, mats.castIron, 4.98, 1.36, 2.04));
  wallsGroup.add(shadowBox(0.18, 0.09, 0.03, mats.castIron, 4.98, 1.36, 2.92));
  const cobaltMat = new THREE.MeshStandardMaterial({ color: 0x2f537a, roughness: 0.24 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xa65339, roughness: 0.68 });
  // Blue-and-white ceramic ginger jars
  for (const [jz, jr, jh] of [[2.02, 0.062, 0.16], [2.22, 0.052, 0.13]] as Array<[number, number, number]>) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(jr * 0.88, jr, jh, 12), mats.ceramicWhite);
    jar.position.set(4.94, 1.44 + jh / 2, jz);
    jar.castShadow = true;
    wallsGroup.add(jar);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(jr * 0.96, jr * 0.98, jh * 0.34, 12), cobaltMat);
    band.position.set(4.94, 1.44 + jh * 0.52, jz);
    wallsGroup.add(band);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(jr * 0.62, jr * 0.72, 0.025, 10), mats.brassSatin);
    lid.position.set(4.94, 1.44 + jh + 0.012, jz);
    wallsGroup.add(lid);
  }
  // Small terracotta teapot
  const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), terracottaMat);
  teapot.scale.set(1.0, 0.78, 1.0);
  teapot.position.set(4.94, 1.49, 2.52);
  wallsGroup.add(teapot);
  // Trailing shelf pothos plant
  const shelfPot = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.052, 0.11, 10), terracottaMat);
  shelfPot.position.set(4.94, 1.495, 2.86);
  wallsGroup.add(shelfPot);
  for (let i = 0; i < 6; i++) {
    const lf = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), foliageMat);
    lf.position.set(4.90 - (i > 3 ? 0.07 : 0), 1.56 - (i > 3 ? (i - 3) * 0.08 : 0), 2.82 + (i % 3) * 0.045);
    lf.scale.set(1.15, 0.65, 1.0);
    wallsGroup.add(lf);
  }

  // Cozy Woven Welcome Doormat right inside Glass Entry Door
  const doormat = shadowBox(0.68, 0.016, 0.96, mats.doormatMat, -4.58, 0.008, 2.65);
  doormat.castShadow = false;
  wallsGroup.add(doormat);

  // Entry Umbrella Stand next to Front Door Pier (X = -4.82, Z = 3.24)
  const umbStand = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.42, 12), mats.charcoalFrame);
  umbStand.position.set(-4.82, 0.21, 3.24);
  umbStand.castShadow = true;
  wallsGroup.add(umbStand);
  const umbRed = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.56, 8), mats.hydrantRed);
  umbRed.position.set(-4.84, 0.34, 3.21);
  umbRed.rotation.z = 0.12;
  wallsGroup.add(umbRed);
  const umbGreen = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.52, 8), mats.awningFabric);
  umbGreen.position.set(-4.79, 0.32, 3.27);
  umbGreen.rotation.x = -0.14;
  wallsGroup.add(umbGreen);

  // Lush Potted Indoor Ficus / Money Tree in Front-Right Floor Corner (X = 4.46, Z = 2.98)
  const floorPlant = new THREE.Group();
  floorPlant.position.set(4.46, 0, 2.98);
  const bigPot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.38, 14), terracottaMat);
  bigPot.position.y = 0.19;
  bigPot.castShadow = true;
  bigPot.receiveShadow = true;
  floorPlant.add(bigPot);
  const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.024, 8, 16), terracottaMat);
  potRim.rotation.x = Math.PI / 2;
  potRim.position.y = 0.37;
  floorPlant.add(potRim);
  const soilDisk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.02, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.96 })
  );
  soilDisk.position.y = 0.36;
  floorPlant.add(soilDisk);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.68, 8), mats.woodTableWalnut);
  trunk.position.y = 0.68;
  trunk.castShadow = true;
  floorPlant.add(trunk);
  const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x36593a, roughness: 0.72 });
  const leafClusters: Array<[number, number, number, number, boolean]> = [
    [0, 1.12, 0, 0.24, false],
    [-0.17, 0.98, 0.11, 0.19, true],
    [0.16, 1.02, -0.10, 0.18, false],
    [0.14, 0.92, 0.15, 0.16, true],
    [-0.14, 1.06, -0.13, 0.17, false],
    [0.02, 1.26, 0.04, 0.16, true],
  ];
  for (const [lx, ly, lz, lr, dark] of leafClusters) {
    const lf = new THREE.Mesh(new THREE.SphereGeometry(lr, 10, 8), dark ? leafDarkMat : foliageMat);
    lf.position.set(lx, ly, lz);
    lf.scale.set(1.15, 0.78, 1.15);
    lf.castShadow = true;
    floorPlant.add(lf);
  }
  wallsGroup.add(floorPlant);

  // =========================================================
  // 5. SEMI-OPEN CHINESE KITCHEN (Z = -4.2..-1.25)
  // =========================================================
  const kitchenGroup = new THREE.Group();
  root.add(kitchenGroup);

  // --- Pass-Through Partition & Service Counter (Z = -1.25, X = -5.0..+1.35) ---
  kitchenGroup.add(shadowBox(6.35, 1.00, 0.36, mats.wainscotWood, -1.82, 0.50, -1.25));
  // Brushed stainless pass-through shelf top + dark walnut trim apron
  kitchenGroup.add(shadowBox(6.42, 0.06, 0.52, mats.stainlessSteel, -1.82, 1.03, -1.25));
  kitchenGroup.add(shadowBox(6.42, 0.04, 0.05, mats.woodTableWalnut, -1.82, 0.99, -0.99));
  // Sleek corner wooden posts (trimmed neatly for clean cutaway sightlines into the kitchen!)
  kitchenGroup.add(shadowBox(0.12, 1.25, 0.12, mats.woodTableWalnut, -4.95, 1.65, -1.25));
  kitchenGroup.add(shadowBox(0.12, 1.25, 0.12, mats.woodTableWalnut, 1.28, 1.65, -1.25));
  // Dark-steel order ticket rail with warm printed kitchen order slips
  kitchenGroup.add(shadowBox(4.80, 0.045, 0.03, mats.darkSteel, -1.82, 2.24, -1.25));
  for (let i = 0; i < 6; i++) {
    const tk = shadowBox(0.12, 0.17, 0.008, mats.ticketSlipMat, -3.2 + i * 0.44, 2.14, -1.25);
    tk.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.05;
    kitchenGroup.add(tk);
  }
  // Stacked warm ceramic serving plates on left pass-through counter (live cleanPlates stack!)
  const passCleanPlates: THREE.Mesh[] = [];
  for (let p = 0; p < 9; p++) {
    const plt = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.10, 0.018, 16), mats.ceramicWhite);
    plt.position.set(-3.75, 1.07 + p * 0.019, -1.24);
    plt.castShadow = true;
    plt.visible = p < 5;
    kitchenGroup.add(plt);
    passCleanPlates.push(plt);
  }
  // Small brass service call bell on pass counter
  const callBell = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mats.brassSatin);
  callBell.position.set(0.35, 1.06, -1.22);
  kitchenGroup.add(callBell);

  // 3 Brass Pass-Through Heat Lamps
  const heatBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffd28a,
    roughness: 0.2,
    emissive: new THREE.Color(0xff9b3a),
    emissiveIntensity: 0.85,
  });
  registerEmissive(heatBulbMat, 0.75, 2.2);
  for (const hx of [-2.4, -1.2, 0.0]) {
    kitchenGroup.add(shadowBox(0.015, 0.58, 0.015, mats.brassSatin, hx, 2.52, -1.25));
    const hShade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.16, 14), mats.brassSatin);
    hShade.position.set(hx, 2.18, -1.25);
    hShade.castShadow = true;
    kitchenGroup.add(hShade);
    const hb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), heatBulbMat);
    hb.position.set(hx, 2.11, -1.25);
    kitchenGroup.add(hb);
  }

  // Pass-through dish mount (where finished 3D dishes sit ready for waiter!)
  const passDishMount = new THREE.Group();
  passDishMount.position.set(-0.75, 1.06, -1.25);
  kitchenGroup.add(passDishMount);
  passDishMount.add(dishComposer.compose('kung_pao'));
  // Invisible click collider over pass counter dish zone
  const passHitBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.55, 0.65),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  passHitBox.position.set(-0.75, 1.28, -1.25);
  kitchenGroup.add(passHitBox);
  tagStation(passHitBox, { kind: 'pass' });

  // Shared kitchen detail materials
  const ledGreenMat = new THREE.MeshStandardMaterial({
    color: 0x264234,
    emissive: new THREE.Color(0x4be090),
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const redCrateMat = new THREE.MeshStandardMaterial({ color: 0xa6392c, roughness: 0.68 });
  const greenCrateMat = new THREE.MeshStandardMaterial({ color: 0x3b694f, roughness: 0.72 });
  const veggieGreenMat = new THREE.MeshStandardMaterial({ color: 0x4f8a42, roughness: 0.65 });
  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xd96e28, roughness: 0.62 });
  const dishTowelMat = new THREE.MeshStandardMaterial({ color: 0xb84132, roughness: 0.92 });

  // --- Commercial Double-Door Stainless Refrigerator (X = -4.35, Z = -3.65) ---
  const fridge = new THREE.Group();
  fridge.position.set(-4.35, 0, -3.65);
  fridge.add(shadowBox(1.12, 2.18, 0.82, mats.stainlessSteel, 0, 1.09, 0));
  // Recessed dark steel frame trim + door seam + 2 vertical steel handles + upper compressor vent grille
  fridge.add(shadowBox(1.14, 0.06, 0.84, mats.darkSteel, 0, 2.18, 0));
  fridge.add(shadowBox(0.025, 1.72, 0.03, mats.castIron, 0, 0.96, 0.415));
  fridge.add(shadowBox(0.03, 0.56, 0.05, mats.castIron, -0.09, 1.25, 0.43));
  fridge.add(shadowBox(0.03, 0.56, 0.05, mats.castIron, 0.09, 1.25, 0.43));
  fridge.add(shadowBox(0.96, 0.26, 0.04, mats.charcoalFrame, 0, 1.98, 0.41));
  fridge.add(shadowBox(0.14, 0.06, 0.045, ledGreenMat, 0.34, 1.98, 0.415));
  // Colorful magnetized chef prep notes on front doors!
  const fridgeNotes = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.52), mats.fridgeNotesMat);
  fridgeNotes.position.set(0.28, 1.38, 0.422);
  fridge.add(fridgeNotes);
  // Dry-goods cardboard carton & red crate stored on top of fridge (fills blank upper-left tile wall!)
  fridge.add(shadowBox(0.48, 0.30, 0.44, mats.cardboardBox, -0.22, 2.36, -0.04));
  fridge.add(shadowBox(0.42, 0.24, 0.40, redCrateMat, 0.28, 2.33, 0.02));
  kitchenGroup.add(fridge);
  tagStation(fridge, { kind: 'fridge' });

  // --- Double-Basin Stainless Prep Sink (X = -2.95, Z = -3.68) ---
  const sink = new THREE.Group();
  sink.position.set(-2.95, 0, -3.68);
  sink.add(shadowBox(1.26, 0.06, 0.78, mats.stainlessSteel, 0, 0.88, 0));
  sink.add(shadowBox(1.26, 0.24, 0.05, mats.darkSteel, 0, 1.03, -0.37));
  // Recessed dark basins
  sink.add(shadowBox(0.48, 0.24, 0.52, mats.charcoalFrame, -0.28, 0.76, 0.02));
  sink.add(shadowBox(0.48, 0.24, 0.52, mats.charcoalFrame, 0.28, 0.76, 0.02));
  // 4 stainless tubular legs + undershelf
  for (const lx of [-0.56, 0.56]) {
    for (const lz of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.86, 10), mats.darkSteel);
      leg.position.set(lx, 0.43, lz);
      sink.add(leg);
    }
  }
  sink.add(shadowBox(1.14, 0.04, 0.66, mats.darkSteel, 0, 0.22, 0));
  // Plastic dish tub on sink undershelf
  sink.add(shadowBox(0.46, 0.18, 0.38, greenCrateMat, -0.22, 0.33, 0));
  // Gooseneck faucet + soap bottle & sponge
  sink.add(shadowBox(0.03, 0.34, 0.03, mats.stainlessSteel, 0, 1.12, -0.30));
  sink.add(shadowBox(0.03, 0.03, 0.22, mats.stainlessSteel, 0, 1.28, -0.20));
  const soapBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.15, 10), veggieGreenMat);
  soapBottle.position.set(0.48, 0.985, -0.26);
  sink.add(soapBottle);

  // Dynamic 3D Dirty Plate Stack right inside the sink basin (grows/shrinks with dirtyPlates!)
  const dirtyPlateMat = new THREE.MeshStandardMaterial({ color: 0xe9dfd0, roughness: 0.42 });
  const sinkDirtyPlates: THREE.Mesh[] = [];
  for (let dp = 0; dp < 6; dp++) {
    const pMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.115, 0.022, 16), dirtyPlateMat);
    pMesh.position.set(0.24 + (dp % 2 === 0 ? -0.02 : 0.025), 0.92 + dp * 0.028, 0.02);
    pMesh.rotation.z = (dp % 2 === 0 ? 1 : -1) * 0.08;
    pMesh.castShadow = true;
    pMesh.visible = false;
    sink.add(pMesh);
    sinkDirtyPlates.push(pMesh);
  }

  // Animated 3D Running Faucet Water Stream + Sudsy Soap Foam (visible during live dishwashing!)
  const sinkWaterStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.028, 0.36, 10),
    new THREE.MeshStandardMaterial({
      color: 0xa6e1ff,
      emissive: new THREE.Color(0x5ac4f2),
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.78,
      roughness: 0.1,
    })
  );
  sinkWaterStream.position.set(0, 1.09, -0.09);
  sinkWaterStream.visible = false;
  sink.add(sinkWaterStream);

  const sinkFoamGroup = new THREE.Group();
  const foamMat = new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.3, emissive: new THREE.Color(0x8fd6f2), emissiveIntensity: 0.2 });
  for (let f = 0; f < 6; f++) {
    const fm = new THREE.Mesh(new THREE.SphereGeometry(0.065 + (f % 3) * 0.02, 10, 8), foamMat);
    fm.position.set(0.14 + (f - 2.5) * 0.09, 0.92 + (f % 2) * 0.04, (f % 3 - 1) * 0.08);
    sinkFoamGroup.add(fm);
  }
  sinkFoamGroup.visible = false;
  sink.add(sinkFoamGroup);

  // Stacked ceramic bowls on sink drainboard
  for (let b = 0; b < 3; b++) {
    const bowl = assets.dishParts['bowl_ceramic']?.clone(true);
    if (bowl) {
      bowl.position.set(-0.50, 0.91 + b * 0.038, -0.12);
      sink.add(bowl);
    }
  }
  // Wall-mounted pot & dry-goods shelf above sink (fills bare back-left wall!)
  sink.add(shadowBox(1.32, 0.045, 0.34, mats.darkSteel, 0, 1.98, -0.44));
  sink.add(shadowBox(0.03, 0.14, 0.26, mats.castIron, -0.52, 1.90, -0.46));
  sink.add(shadowBox(0.03, 0.14, 0.26, mats.castIron, 0.52, 1.90, -0.46));
  // Two commercial brushed-steel stockpots on wall shelf
  for (const [px, pr, ph] of [[-0.36, 0.14, 0.22], [0.02, 0.11, 0.18]] as Array<[number, number, number]>) {
    const potBody = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr, ph, 14), mats.stainlessSteel);
    potBody.position.set(px, 2.005 + ph / 2, -0.42);
    potBody.castShadow = true;
    sink.add(potBody);
    const potLid = new THREE.Mesh(new THREE.CylinderGeometry(pr * 1.03, pr * 1.03, 0.02, 14), mats.darkSteel);
    potLid.position.set(px, 2.015 + ph, -0.42);
    sink.add(potLid);
  }
  // Tall Shaoxing wine & dark soy bottles beside pots
  const wineCols = [0x4c2b1c, 0x8b4a1f, 0xc98c2b];
  wineCols.forEach((wc, idx) => {
    const btl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.042, 0.24, 10),
      new THREE.MeshStandardMaterial({ color: wc, roughness: 0.26 })
    );
    btl.position.set(0.30 + idx * 0.11, 2.12, -0.42);
    sink.add(btl);
  });
  // Charcoal magnetic rail + hanging wok ladle, skimmer & spatula above sink backsplash
  sink.add(shadowBox(1.06, 0.045, 0.03, mats.charcoalFrame, 0, 1.56, -0.54));
  for (let u = 0; u < 4; u++) {
    const ux = -0.38 + u * 0.25;
    sink.add(shadowBox(0.016, 0.24, 0.012, mats.stainlessSteel, ux, 1.42, -0.53));
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.046, 0.015, 10),
      u % 2 === 0 ? mats.darkSteel : mats.brassSatin
    );
    head.rotation.x = Math.PI / 2;
    head.position.set(ux, 1.29, -0.525);
    sink.add(head);
  }
  kitchenGroup.add(sink);
  tagStation(sink, { kind: 'sink' });

  // --- Hero Chinese Wok Range (X = -0.95, Z = -3.55) ---
  const wokRange = new THREE.Group();
  wokRange.position.set(-0.95, 0, -3.55);
  // Brushed commercial steel cabinet + dark-steel front control fascia & heat backsplash!
  wokRange.add(shadowBox(1.88, 0.84, 0.96, mats.stainlessSteel, 0, 0.42, 0));
  wokRange.add(shadowBox(1.89, 0.24, 0.04, mats.darkSteel, 0, 0.70, 0.47));
  wokRange.add(shadowBox(1.86, 0.04, 0.94, mats.darkSteel, 0, 0.845, 0));
  // Dark brushed-steel heat backsplash panel rising behind woks (dramatic contrast behind white chef hat!)
  wokRange.add(shadowBox(1.88, 0.68, 0.08, mats.darkSteel, 0, 1.18, -0.44));
  wokRange.add(shadowBox(1.90, 0.05, 0.14, mats.stainlessSteel, 0, 1.52, -0.42));
  // 2 Recessed Cast-Iron Wok Burner Rings
  for (const bx of [-0.40, 0.40]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.036, 10, 22), mats.castIron);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(bx, 0.87, 0.0);
    wokRange.add(ring);
    // Water spout behind burner
    wokRange.add(shadowBox(0.025, 0.025, 0.24, mats.brassSatin, bx, 1.18, -0.30));
    // Front gas valve control handles
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 12), mats.hydrantRed);
    valve.rotation.x = Math.PI / 2;
    valve.position.set(bx, 0.70, 0.51);
    wokRange.add(valve);
  }
  // 2 Blender Cast-Iron Hero Woks seated right in the burner rings + live sizzling food mounts!
  const wokLeft = assets.props.wokHero.clone(true);
  wokLeft.position.set(-0.40, 0.88, 0.0);
  const wokFoodLeft = new THREE.Group();
  wokFoodLeft.position.set(0, 0.045, 0);
  wokLeft.add(wokFoodLeft);
  wokRange.add(wokLeft);
  tagStation(wokLeft, { kind: 'wok', index: 0 });

  const wokRight = assets.props.wokHero.clone(true);
  wokRight.position.set(0.40, 0.88, 0.0);
  wokRight.rotation.y = 0.22;
  const wokFoodRight = new THREE.Group();
  wokFoodRight.position.set(0, 0.045, 0);
  wokRight.add(wokFoodRight);
  wokRange.add(wokRight);
  tagStation(wokRight, { kind: 'wok', index: 1 });

  const wokMeshes = [wokLeft, wokRight];
  const wokFoodMounts = [wokFoodLeft, wokFoodRight];
  const wokBaseY = 0.88;

  // Small seasoning bowls & oil ladle resting on range back ledge
  for (let s = 0; s < 3; s++) {
    const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.042, 0.075, 10), mats.stainlessSteel);
    tin.position.set(-0.78, 0.90, -0.26 + s * 0.16);
    wokRange.add(tin);
  }
  // Front stainless rail & towel
  wokRange.add(shadowBox(1.86, 0.03, 0.03, mats.darkSteel, 0, 0.80, 0.54));
  kitchenGroup.add(wokRange);

  // Upgraded Kitchen Tier Add-ons (toggleable in P0!)
  const kitchenUpgradeGroup = new THREE.Group();
  kitchenUpgradeGroup.visible = false;
  // Extra 3rd compact high-heat wok station & copper pot rack + elevated warming bridge
  const extraBurner = shadowBox(0.68, 0.84, 0.92, mats.stainlessSteel, 0.32, 0.42, -3.55);
  kitchenUpgradeGroup.add(extraBurner);
  const extraWok = assets.props.wokHero.clone(true);
  extraWok.position.set(0.32, 0.87, -3.55);
  extraWok.scale.setScalar(0.88);
  kitchenUpgradeGroup.add(extraWok);
  // Stainless double-tier pass-through warming bridge
  kitchenUpgradeGroup.add(shadowBox(3.4, 0.04, 0.32, mats.stainlessSteel, -1.65, 1.54, -1.25));
  kitchenUpgradeGroup.add(shadowBox(0.04, 0.50, 0.04, mats.darkSteel, -3.3, 1.29, -1.25));
  kitchenUpgradeGroup.add(shadowBox(0.04, 0.50, 0.04, mats.darkSteel, 0.0, 1.29, -1.25));
  // Brass utensil rail with hanging copper saucepans above prep
  kitchenUpgradeGroup.add(shadowBox(1.6, 0.025, 0.025, mats.brassSatin, 1.15, 2.02, -4.18));
  for (let i = 0; i < 4; i++) {
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 14), mats.brassSatin);
    pan.rotation.x = Math.PI / 2;
    pan.position.set(0.62 + i * 0.34, 1.84, -4.16);
    kitchenUpgradeGroup.add(pan);
  }
  kitchenGroup.add(kitchenUpgradeGroup);

  // --- Commercial Overhead Stainless Exhaust Hood (above Wok Range) ---
  const hood = new THREE.Group();
  hood.position.set(-0.95, 2.38, -3.58);
  hood.add(shadowBox(2.26, 0.44, 1.16, mats.stainlessSteel, 0, 0, 0));
  // Dark-steel architectural hood trim lip & flue collar (gives real metallic silhouette!)
  hood.add(shadowBox(2.30, 0.06, 1.20, mats.darkSteel, 0, -0.20, 0));
  hood.add(shadowBox(2.30, 0.05, 1.20, mats.darkSteel, 0, 0.21, 0));
  // Sloped upper flue duct rising to cutaway top
  hood.add(shadowBox(0.86, 0.85, 0.56, mats.darkSteel, 0, 0.62, -0.22));
  // Angled baffle grease filters inside hood
  const filterMat = new THREE.MeshStandardMaterial({ color: 0x6f7880, roughness: 0.36, metalness: 0.80 });
  for (let i = -2; i <= 2; i++) {
    const flt = shadowBox(0.36, 0.30, 0.03, filterMat, i * 0.41, -0.02, -0.40);
    flt.rotation.x = 0.48;
    hood.add(flt);
  }
  // Under-hood warm-white LED work strip
  const hoodStripMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e8,
    emissive: new THREE.Color(0xfff0cc),
    emissiveIntensity: 1.0,
  });
  registerEmissive(hoodStripMat, 0.9, 2.2);
  hood.add(shadowBox(1.85, 0.03, 0.08, hoodStripMat, 0, -0.22, 0.25));
  kitchenGroup.add(hood);

  // --- Prep Table + Bamboo Steamer Stack + Ingredients + Double Spice Shelf (X = +1.15, Z = -3.65) ---
  const prep = new THREE.Group();
  prep.position.set(1.15, 0, -3.65);
  prep.add(shadowBox(1.62, 0.06, 0.86, mats.stainlessSteel, 0, 0.88, 0));
  prep.add(shadowBox(1.62, 0.14, 0.04, mats.darkSteel, 0, 0.97, -0.41));
  for (const lx of [-0.74, 0.74]) {
    for (const lz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.86, 10), mats.darkSteel);
      leg.position.set(lx, 0.43, lz);
      prep.add(leg);
    }
  }
  prep.add(shadowBox(1.52, 0.04, 0.74, mats.darkSteel, 0, 0.24, 0));
  // Lower shelf stainless mixing bowls & veggie basket
  prep.add(shadowBox(0.46, 0.22, 0.38, redCrateMat, -0.36, 0.37, 0));
  for (let mb = 0; mb < 2; mb++) {
    const mixBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.11, 14), mats.stainlessSteel);
    mixBowl.position.set(0.32 + mb * 0.28, 0.315, 0.04);
    prep.add(mixBowl);
  }
  // Red kitchen dish towel draped over right front rail
  prep.add(shadowBox(0.24, 0.22, 0.035, dishTowelMat, 0.56, 0.75, 0.44));

  // Blender 3-Tier Bamboo Steamer on left side of prep counter
  const steamer = assets.props.steamerHero.clone(true);
  steamer.position.set(-0.14, 0.91, 0.02);
  prep.add(steamer);

  // Wooden Butcher Chopping Block + Cleaver + Chopped Green Scallions & Chili Prep Bowl!
  const chopBoard = shadowBox(0.46, 0.045, 0.34, mats.woodTableOak, 0.44, 0.93, 0.06);
  prep.add(chopBoard);
  prep.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.userData.stationHit = { kind: 'prep_board' } as StationHit;
  });
  interactiveTargets.push(prep);
  const cleaverBlade = shadowBox(0.16, 0.008, 0.085, mats.stainlessSteel, 0.48, 0.96, 0.08);
  cleaverBlade.rotation.y = 0.35;
  prep.add(cleaverBlade);
  const cleaverHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.11, 8), mats.woodTableWalnut);
  cleaverHandle.rotation.z = Math.PI / 2;
  cleaverHandle.rotation.y = 0.35;
  cleaverHandle.position.set(0.36, 0.965, 0.12);
  prep.add(cleaverHandle);
  // Fresh sliced green scallions & carrot chunks on chopping board
  for (let sc = 0; sc < 4; sc++) {
    const scallion = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.11, 6), veggieGreenMat);
    scallion.rotation.z = Math.PI / 2;
    scallion.rotation.y = 0.2 + sc * 0.18;
    scallion.position.set(0.30 + sc * 0.03, 0.962, -0.02 + (sc % 2) * 0.04);
    prep.add(scallion);
  }
  // Condiment jars & chili oil jars along rear edge
  const spiceColors = [0x9c281c, 0xc78928, 0x3b261c, 0x5c7d3c, 0xd8a852];
  spiceColors.forEach((col, i) => {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
    );
    jar.position.set(-0.58 + i * 0.13, 0.97, -0.28);
    jar.castShadow = true;
    prep.add(jar);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.02, 12), mats.hydrantRed);
    lid.position.set(-0.58 + i * 0.13, 1.04, -0.28);
    prep.add(lid);
  });

  // Double-Tier Overhead Stainless Wall Shelves above prep station (completely fills bare upper-right kitchen wall!)
  prep.add(shadowBox(1.55, 0.045, 0.34, mats.darkSteel, 0, 1.82, -0.45));
  prep.add(shadowBox(1.20, 0.045, 0.30, mats.darkSteel, -0.18, 2.38, -0.46));
  for (let i = 0; i < 4; i++) {
    const bowl = assets.dishParts['bowl_ceramic']?.clone(true);
    if (bowl) {
      bowl.position.set(-0.50 + i * 0.24, 1.84, -0.44);
      prep.add(bowl);
    }
  }
  // Upper shelf stacked red spice tins + extra bamboo steamer basket + ceramic tea jar
  for (let t = 0; t < 3; t++) {
    const tin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.15, 12),
      t === 0 ? mats.hydrantRed : t === 1 ? mats.brassSatin : mats.awningFabric
    );
    tin.position.set(-0.58 + t * 0.15, 2.48, -0.44);
    prep.add(tin);
  }
  const extraSteamer = assets.props.steamerHero.clone(true);
  extraSteamer.position.set(0.14, 2.40, -0.44);
  extraSteamer.scale.setScalar(0.82);
  prep.add(extraSteamer);

  // Retro Red-Rimmed Kitchen Wall Clock at top-right of prep wall!
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.05, 20), mats.hydrantRed);
  clockRim.rotation.x = Math.PI / 2;
  clockRim.position.set(0.84, 2.66, -0.56);
  prep.add(clockRim);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.185, 20), mats.clockFaceMat);
  clockFace.position.set(0.84, 2.66, -0.53);
  prep.add(clockFace);

  kitchenGroup.add(prep);

  // =========================================================
  // 6. COMPACT STORAGE NOOK (Back-Right, X = 2.6..5.0, Z = -4.2..-1.3)
  // =========================================================
  const storageGroup = new THREE.Group();
  root.add(storageGroup);

  // Partition divider stub separating kitchen from storage nook + crisp dark walnut top cap & hanging strainer
  storageGroup.add(shadowBox(0.14, 2.35, 1.65, mats.kitchenWallTile, 2.52, 1.175, -3.45));
  storageGroup.add(shadowBox(0.18, 0.05, 1.69, mats.cutawayCap, 2.52, 2.365, -3.45));
  // Hanging stainless colander & bamboo brush on kitchen side of partition wall
  const strainerRim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.015, 8, 16), mats.darkSteel);
  strainerRim.rotation.y = Math.PI / 2;
  strainerRim.position.set(2.43, 1.68, -3.15);
  storageGroup.add(strainerRim);
  storageGroup.add(shadowBox(0.02, 0.24, 0.025, mats.woodTableOak, 2.43, 1.68, -3.46));

  // Heavy-duty stainless shelving unit along back wall (X = 3.45, Z = -3.85)
  const makeStorageRack = (x: number, z: number, rotY = 0) => {
    const rack = new THREE.Group();
    rack.position.set(x, 0, z);
    rack.rotation.y = rotY;
    for (const px of [-0.62, 0.62]) {
      for (const pz of [-0.24, 0.24]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.95, 8), mats.darkSteel);
        post.position.set(px, 0.975, pz);
        rack.add(post);
      }
    }
    for (const sy of [0.18, 0.78, 1.38, 1.92]) {
      rack.add(shadowBox(1.30, 0.035, 0.54, mats.stainlessSteel, 0, sy, 0));
    }
    return rack;
  };

  const rackBack = makeStorageRack(3.45, -3.85, 0);
  storageGroup.add(rackBack);
  // Rice sacks (printed Jasmine Rice!) on bottom shelf
  for (let i = 0; i < 2; i++) {
    const sack = shadowBox(0.46, 0.22, 0.34, mats.riceSackMat, 3.16 + i * 0.52, 0.31, -3.84);
    sack.rotation.y = (i === 0 ? 0.08 : -0.06);
    storageGroup.add(sack);
  }
  const sackTop = shadowBox(0.44, 0.20, 0.32, mats.riceSackMat, 3.42, 0.51, -3.85);
  sackTop.rotation.y = 0.05;
  storageGroup.add(sackTop);

  // Cardboard boxes & produce crates on middle/top shelves
  storageGroup.add(shadowBox(0.42, 0.32, 0.38, mats.cardboardBox, 3.10, 0.96, -3.85));
  storageGroup.add(shadowBox(0.46, 0.28, 0.38, mats.cardboardBox, 3.68, 0.94, -3.84));
  storageGroup.add(shadowBox(0.46, 0.26, 0.38, greenCrateMat, 3.16, 1.53, -3.85));
  // Cooking oil & soy sauce jugs + top shelf extra cardboard dry goods
  const oilMat = new THREE.MeshStandardMaterial({ color: 0xd9a136, roughness: 0.25 });
  for (let i = 0; i < 3; i++) {
    storageGroup.add(shadowBox(0.14, 0.28, 0.14, oilMat, 3.58 + i * 0.17, 1.54, -3.85));
  }
  storageGroup.add(shadowBox(0.52, 0.30, 0.40, mats.cardboardBox, 3.16, 2.09, -3.85));
  storageGroup.add(shadowBox(0.44, 0.24, 0.38, redCrateMat, 3.74, 2.06, -3.85));

  // Commercial Brushed-Steel Upright Chiller (replaces plain white freezer box!)
  const freezer = new THREE.Group();
  freezer.position.set(4.65, 0, -2.55);
  freezer.add(shadowBox(0.76, 1.72, 0.88, mats.stainlessSteel, 0, 0.86, 0));
  // Dark steel trim, vent louver grille, gasket seam, vertical handle & glowing temp LED
  freezer.add(shadowBox(0.78, 0.05, 0.90, mats.darkSteel, 0, 1.72, 0));
  freezer.add(shadowBox(0.04, 0.22, 0.74, mats.charcoalFrame, -0.385, 1.56, 0));
  freezer.add(shadowBox(0.05, 0.06, 0.16, ledGreenMat, -0.39, 1.56, -0.22));
  freezer.add(shadowBox(0.03, 1.38, 0.78, mats.darkSteel, -0.375, 0.74, 0));
  freezer.add(shadowBox(0.035, 1.30, 0.72, mats.stainlessSteel, -0.385, 0.74, 0));
  freezer.add(shadowBox(0.045, 0.52, 0.04, mats.castIron, -0.415, 0.92, 0.26));
  // Delivery checklist & sticky notes magnetized on chiller door
  const chillerNotes = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.46), mats.fridgeNotesMat);
  chillerNotes.position.set(-0.408, 1.06, -0.10);
  chillerNotes.rotation.y = -Math.PI / 2;
  freezer.add(chillerNotes);
  // Stacked red produce crate with peeking fresh bok choy & carrots + carton on top of chiller!
  freezer.add(shadowBox(0.48, 0.24, 0.42, redCrateMat, -0.04, 1.86, 0.16));
  for (let v = 0; v < 4; v++) {
    const greens = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), veggieGreenMat);
    greens.position.set(-0.14 + (v % 2) * 0.14, 2.00, 0.06 + Math.floor(v / 2) * 0.16);
    greens.scale.set(1.2, 0.7, 1.0);
    freezer.add(greens);
  }
  const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.16, 8), carrotMat);
  carrot.rotation.z = 1.1;
  carrot.position.set(0.08, 2.01, 0.22);
  freezer.add(carrot);
  freezer.add(shadowBox(0.42, 0.28, 0.34, mats.cardboardBox, 0.02, 1.88, -0.24));
  storageGroup.add(freezer);

  // Classic Red Commercial Fire Extinguisher mounted on right storage wall
  const fireExt = new THREE.Group();
  fireExt.position.set(4.96, 1.02, -1.68);
  const extCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.42, 12), mats.hydrantRed);
  extCyl.castShadow = true;
  fireExt.add(extCyl);
  const extTop = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.055, 0.07, 10), mats.charcoalFrame);
  extTop.position.y = 0.24;
  fireExt.add(extTop);
  storageGroup.add(fireExt);

  // Floor stacked produce box & extra Jasmine Rice sack next to rack
  storageGroup.add(shadowBox(0.48, 0.34, 0.42, mats.cardboardBox, 4.55, 0.17, -3.72));
  storageGroup.add(shadowBox(0.44, 0.22, 0.36, mats.riceSackMat, 4.55, 0.45, -3.72));

  // =========================================================
  // 7. CASHIER & TAKEOUT AREA (Front-Right, X = 2.8..5.0, Z = -0.3..3.1)
  // =========================================================
  const cashierGroup = new THREE.Group();
  root.add(cashierGroup);

  // Main L-shaped Cashier & Takeout Counter
  cashierGroup.add(shadowBox(0.72, 1.02, 2.25, mats.wainscotWood, 3.25, 0.51, 0.65));
  cashierGroup.add(shadowBox(0.80, 0.06, 2.34, mats.woodTableOak, 3.25, 1.05, 0.65));
  // Return counter wing toward right wall
  cashierGroup.add(shadowBox(1.55, 1.02, 0.62, mats.wainscotWood, 4.25, 0.51, -0.22));
  cashierGroup.add(shadowBox(1.62, 0.06, 0.68, mats.woodTableOak, 4.25, 1.05, -0.22));

  // Modern POS Touchscreen Register
  const posGroup = new THREE.Group();
  posGroup.position.set(3.25, 1.08, 0.22);
  posGroup.add(shadowBox(0.24, 0.08, 0.28, mats.charcoalFrame, 0, 0.04, 0));
  const posScreen = shadowBox(0.04, 0.24, 0.32, mats.charcoalFrame, -0.02, 0.22, 0);
  posScreen.rotation.z = -0.28;
  posGroup.add(posScreen);
  const screenGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.20),
    new THREE.MeshStandardMaterial({
      color: 0x385866,
      emissive: new THREE.Color(0x88c7d8),
      emissiveIntensity: 0.45,
      roughness: 0.2,
    })
  );
  screenGlow.position.set(-0.045, 0.22, 0);
  screenGlow.rotation.y = -Math.PI / 2;
  screenGlow.rotation.order = 'YXZ';
  screenGlow.rotation.x = 0.28;
  posGroup.add(screenGlow);
  cashierGroup.add(posGroup);

  // Blender Porcelain Lucky Cat (招财猫) on Cashier Counter!
  const luckyCat = assets.props.luckyCat.clone(true);
  luckyCat.position.set(3.16, 1.08, -0.18);
  luckyCat.rotation.y = -Math.PI * 0.45;
  luckyCat.scale.setScalar(1.05);
  cashierGroup.add(luckyCat);

  // Takeout Packaging: Classic Folded White Takeout Oyster Pails + Kraft Paper Delivery Bags
  for (let i = 0; i < 3; i++) {
    const pail = assets.dishParts['takeout_pail']?.clone(true);
    if (pail) {
      pail.position.set(3.22, 1.08, 1.08 + i * 0.14);
      pail.rotation.y = i * 0.35;
      pail.scale.setScalar(1.15);
      cashierGroup.add(pail);
    }
  }
  const makeKraftBag = (x: number, y: number, z: number, rotY = 0) => {
    const bag = new THREE.Group();
    bag.position.set(x, y, z);
    bag.rotation.y = rotY;
    bag.add(shadowBox(0.18, 0.26, 0.13, mats.kraftPaper, 0, 0.13, 0));
    // Red folded seal sticker on top
    bag.add(shadowBox(0.185, 0.035, 0.04, mats.hydrantRed, 0, 0.25, 0));
    return bag;
  };
  cashierGroup.add(makeKraftBag(3.22, 1.08, 1.56, 0.15));

  // Toggleable Upgraded Takeout Pickup Shelf (X = 3.25, Z = 2.38)
  const takeoutUpgradeGroup = new THREE.Group();
  takeoutUpgradeGroup.position.set(3.25, 0, 2.36);
  // Warm wood + charcoal steel pickup cubby rack for couriers
  for (const px of [-0.26, 0.26]) {
    for (const pz of [-0.46, 0.46]) {
      takeoutUpgradeGroup.add(shadowBox(0.035, 1.48, 0.035, mats.charcoalFrame, px, 0.74, pz));
    }
  }
  for (const sy of [0.16, 0.62, 1.08, 1.46]) {
    takeoutUpgradeGroup.add(shadowBox(0.54, 0.035, 0.94, mats.woodTableOak, 0, sy, 0));
  }
  // Small "PICKUP / 外卖自取" header sign on rack
  takeoutUpgradeGroup.add(shadowBox(0.05, 0.18, 0.86, mats.signCrimson, -0.26, 1.58, 0));
  // Ready delivery bags & takeout cartons waiting for courier
  takeoutUpgradeGroup.add(makeKraftBag(-0.02, 1.10, -0.22, 0.1));
  takeoutUpgradeGroup.add(makeKraftBag(0.02, 1.10, 0.18, -0.15));
  takeoutUpgradeGroup.add(makeKraftBag(0.0, 0.64, -0.12, 0.05));
  const extraPail = assets.dishParts['takeout_pail']?.clone(true);
  if (extraPail) {
    extraPail.position.set(0.02, 0.64, 0.24);
    extraPail.scale.setScalar(1.2);
    takeoutUpgradeGroup.add(extraPail);
  }
  cashierGroup.add(takeoutUpgradeGroup);

  // =========================================================
  // 8. DINING AREA (5 Starter Tables + 1 Toggleable Expansion Table)
  // =========================================================
  const diningGroup = new THREE.Group();
  root.add(diningGroup);

  const tableSlots: TableSlot[] = [];
  const tableTopMeshes: THREE.Mesh[] = [];
  let currentFurnitureStyle: 'classic' | 'bistro' = 'classic';

  const makeTableSet = (
    id: number,
    cx: number,
    cz: number,
    isFourTop: boolean,
    isExpansion = false,
    isPatio = false
  ): TableSlot => {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.visible = !isExpansion;

    const tw = isFourTop ? 1.18 : 0.80;
    const td = 0.78;
    const th = 0.75;

    // Beveled oak tabletop + under-apron + 4 tapered legs (never plain slabs!)
    const top = shadowBox(tw, 0.048, td, mats.woodTableOak, 0, th - 0.024, 0);
    g.add(top);
    tableTopMeshes.push(top);

    g.add(shadowBox(tw - 0.14, 0.06, td - 0.14, mats.woodTableWalnut, 0, th - 0.075, 0));
    for (const lx of [-(tw / 2 - 0.09), tw / 2 - 0.09]) {
      for (const lz of [-(td / 2 - 0.09), td / 2 - 0.09]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.020, th - 0.05, 10),
          mats.woodTableWalnut
        );
        leg.position.set(lx, (th - 0.05) / 2, lz);
        leg.castShadow = true;
        leg.receiveShadow = true;
        g.add(leg);
      }
    }

    // Table accessories: Soy sauce bottle (Blender), napkin box, teacups, chopsticks!
    const soy = assets.dishParts['soy_bottle']?.clone(true);
    if (soy) {
      soy.position.set(tw * 0.34, th, -td * 0.28);
      soy.scale.setScalar(1.05);
      g.add(soy);
    }
    // Red soy cap accent + classic red chili oil ceramic pot
    const soyCap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.022, 10), mats.hydrantRed);
    soyCap.position.set(tw * 0.34, th + 0.115, -td * 0.28);
    g.add(soyCap);

    const chiliPot = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.029, 0.052, 10), mats.hydrantRed);
    chiliPot.position.set(tw * 0.34 - 0.075, th + 0.026, -td * 0.28);
    chiliPot.castShadow = true;
    g.add(chiliPot);
    const chiliSpoon = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 6), mats.brassSatin);
    chiliSpoon.rotation.z = -0.45;
    chiliSpoon.position.set(tw * 0.34 - 0.062, th + 0.062, -td * 0.28);
    g.add(chiliSpoon);

    // Wooden napkin box
    g.add(shadowBox(0.11, 0.065, 0.08, mats.woodTableWalnut, tw * 0.30, th + 0.032, td * 0.26));
    g.add(shadowBox(0.07, 0.022, 0.02, mats.ceramicWhite, tw * 0.30, th + 0.072, td * 0.26));

    // Seat definitions & chair anchor mounts
    const seatDefs = isFourTop
      ? [
          { ox: -0.32, oz: -0.58, rotY: 0 },
          { ox: 0.32, oz: -0.58, rotY: 0 },
          { ox: -0.32, oz: 0.58, rotY: Math.PI },
          { ox: 0.32, oz: 0.58, rotY: Math.PI },
        ]
      : [
          { ox: 0, oz: -0.58, rotY: 0 },
          { ox: 0, oz: 0.58, rotY: Math.PI },
        ];

    const chairAnchors: THREE.Group[] = [];
    const seats: TableSlot['seats'] = [];

    seatDefs.forEach((sd) => {
      const anchor = new THREE.Group();
      anchor.position.set(sd.ox, 0, sd.oz);
      anchor.rotation.y = sd.rotY;
      g.add(anchor);
      chairAnchors.push(anchor);

      // Teacup + chopstick pair in front of each seat
      const cup = assets.dishParts['tea_cup']?.clone(true);
      if (cup) {
        cup.position.set(sd.ox + (sd.oz < 0 ? 0.15 : -0.15), th, sd.oz * 0.42);
        g.add(cup);
      }
      for (const cOff of [-0.01, 0.01]) {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.002, 0.18, 6), mats.woodTableWalnut);
        stick.rotation.z = Math.PI / 2;
        stick.position.set(sd.ox, th + 0.006, sd.oz * 0.50 + cOff);
        g.add(stick);
      }

      seats.push({
        pos: new THREE.Vector3(cx + sd.ox, 0, cz + sd.oz),
        lookAt: new THREE.Vector3(cx + sd.ox * 0.5, 0, cz),
        chairRotY: sd.rotY,
      });
    });

    // Dish mount on tabletop
    const dishMount = new THREE.Group();
    dishMount.position.set(0, th, 0);
    g.add(dishMount);

    // Hot Oolong Celadon Teapot on tabletop (pops in when player pours tea!)
    const teaPot = new THREE.Group();
    teaPot.position.set(-tw * 0.28, th, -td * 0.22);
    const potMat = new THREE.MeshStandardMaterial({ color: 0x5f967c, roughness: 0.28, metalness: 0.08 });
    const potBody = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), potMat);
    potBody.scale.set(1.05, 0.82, 1.05);
    potBody.position.y = 0.045;
    potBody.castShadow = true;
    teaPot.add(potBody);
    const potKnob = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), mats.brassSatin);
    potKnob.position.y = 0.095;
    teaPot.add(potKnob);
    const potSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.013, 0.06, 8), potMat);
    potSpout.rotation.z = -0.82;
    potSpout.position.set(0.055, 0.058, 0);
    teaPot.add(potSpout);
    teaPot.visible = false;
    g.add(teaPot);

    // Upscale Dining Upgrade Decor (woven cream & terracotta linen runner + warm amber glass tea-candle!)
    const decorGroup = new THREE.Group();
    const runnerMat = new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.92 });
    const runnerTrimMat = new THREE.MeshStandardMaterial({ color: 0xb24735, roughness: 0.88 });
    const runner = shadowBox(tw * 0.88, 0.006, td * 0.28, runnerMat, 0, th + 0.004, 0);
    runner.castShadow = false;
    decorGroup.add(runner);
    const trimA = shadowBox(tw * 0.88, 0.007, 0.018, runnerTrimMat, 0, th + 0.0045, td * 0.12);
    trimA.castShadow = false;
    decorGroup.add(trimA);
    const trimB = shadowBox(tw * 0.88, 0.007, 0.018, runnerTrimMat, 0, th + 0.0045, -td * 0.12);
    trimB.castShadow = false;
    decorGroup.add(trimB);
    // Warm amber tea-candle jar on table edge
    const candleJarMat = new THREE.MeshStandardMaterial({
      color: 0xf5c066,
      emissive: new THREE.Color(0xff9c38),
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    registerEmissive(candleJarMat, 0.75, 2.0);
    const candleJar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.048, 12), candleJarMat);
    candleJar.position.set(-tw * 0.34, th + 0.025, td * 0.24);
    decorGroup.add(candleJar);
    decorGroup.visible = false;
    g.add(decorGroup);

    // Sculpted Blender Pendant Lamp centered above indoor tables only (patio uses umbrellas)
    if (!isPatio) {
      const pendant = assets.props.pendantLamp.clone(true);
      pendant.position.set(0, 2.52, 0);
      pendant.scale.setScalar(1.05);
      g.add(pendant);
    }

    diningGroup.add(g);
    tagStation(g, { kind: 'table', index: id });

    return {
      id,
      center: new THREE.Vector3(cx, 0, cz),
      seats,
      dishAnchor: new THREE.Vector3(cx, th, cz),
      group: g,
      chairAnchors,
      dishMount,
      teaPot,
      decorGroup,
      isExpansion,
      isPatio,
    };
  };

  // Layout with generous >1.1m walkways so characters never clip!
  tableSlots.push(makeTableSet(0, -3.78, -0.18, false, false)); // Window 2-top A
  tableSlots.push(makeTableSet(1, -3.78, 1.18, false, false));  // Window 2-top B
  tableSlots.push(makeTableSet(2, -1.35, 0.12, true, false));   // Center 4-top A
  tableSlots.push(makeTableSet(3, -1.35, 2.08, true, false));   // Center 4-top B
  tableSlots.push(makeTableSet(4, 1.05, 0.25, false, false));   // Inner 2-top
  tableSlots.push(makeTableSet(5, 1.05, 2.15, false, true));    // Expansion 6th Table (Toggleable!)

  // Real 3D Upgrade #1: Commercial Stainless Dishwasher installed beside the Sink!
  const dishwasherUpgradeGroup = new THREE.Group();
  dishwasherUpgradeGroup.position.set(-2.32, 0, -3.68);
  dishwasherUpgradeGroup.add(shadowBox(0.58, 0.86, 0.72, mats.stainlessSteel, 0, 0.43, 0));
  dishwasherUpgradeGroup.add(shadowBox(0.54, 0.14, 0.04, mats.darkSteel, 0, 0.76, 0.36));
  dishwasherUpgradeGroup.add(shadowBox(0.36, 0.03, 0.045, mats.brassSatin, 0, 0.60, 0.37));
  dishwasherUpgradeGroup.add(shadowBox(0.10, 0.04, 0.045, ledGreenMat, 0.18, 0.76, 0.365));
  dishwasherUpgradeGroup.visible = false;
  kitchenGroup.add(dishwasherUpgradeGroup);

  // Real 3D Upgrade #2: Brass & Yixing Kung-Fu Tea Station in the Dining Hall!
  const teaStationUpgradeGroup = new THREE.Group();
  teaStationUpgradeGroup.position.set(1.85, 0, -1.62);
  teaStationUpgradeGroup.rotation.y = 0;
  teaStationUpgradeGroup.add(shadowBox(0.92, 0.84, 0.48, mats.woodTableWalnut, 0, 0.42, 0));
  teaStationUpgradeGroup.add(shadowBox(0.96, 0.05, 0.52, mats.woodTableOak, 0, 0.86, 0));
  const samovarMat = new THREE.MeshStandardMaterial({ color: 0xc99446, roughness: 0.26, metalness: 0.82 });
  const urnBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.38, 16), samovarMat);
  urnBody.position.set(-0.18, 1.08, 0);
  urnBody.castShadow = true;
  teaStationUpgradeGroup.add(urnBody);
  const urnLid = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), samovarMat);
  urnLid.position.set(-0.18, 1.26, 0);
  teaStationUpgradeGroup.add(urnLid);
  const teaCupMat = new THREE.MeshStandardMaterial({ color: 0x5f967c, roughness: 0.30 });
  for (let tc = 0; tc < 3; tc++) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.052, 12), teaCupMat);
    cup.position.set(0.14 + tc * 0.095, 0.91, 0.04);
    teaStationUpgradeGroup.add(cup);
  }
  teaStationUpgradeGroup.visible = false;
  diningGroup.add(teaStationUpgradeGroup);

  // Real 3D Upgrade #3: Outdoor Wooden Patio Seating (Streetery Deck + 2 Outdoor Café Tables + Umbrellas + String Lights!)
  const patioGroup = new THREE.Group();
  patioGroup.visible = false;
  // Cedar slatted wooden streetery deck on the South corner sidewalk (X = -3.85..-0.15, Z = +3.95..+5.85)
  patioGroup.add(shadowBox(3.75, 0.10, 1.92, mats.woodTableWalnut, -2.0, -0.01, 4.90));
  patioGroup.add(shadowBox(3.68, 0.04, 1.84, mats.woodTableOak, -2.0, 0.05, 4.90));
  // Perimeter wooden planter boxes & lush greenery framing the outdoor patio!
  for (const px of [-3.76, -0.24]) {
    patioGroup.add(shadowBox(0.24, 0.56, 1.80, mats.woodTableWalnut, px, 0.30, 4.90));
    for (let bz = 4.22; bz <= 5.58; bz += 0.44) {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.20, 1), leafMatB);
      bush.position.set(px, 0.66, bz);
      bush.castShadow = true;
      patioGroup.add(bush);
    }
  }
  // Overhead cedar string-light posts + warm glowing café string bulbs!
  for (const [lx, lz] of [[-3.72, 4.08], [-3.72, 5.72], [-0.28, 4.08], [-0.28, 5.72]]) {
    patioGroup.add(shadowBox(0.08, 2.35, 0.08, mats.woodTableWalnut, lx, 1.22, lz));
  }
  const patioBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d0,
    roughness: 0.2,
    emissive: new THREE.Color(0xffca68),
    emissiveIntensity: 0.45,
  });
  registerEmissive(patioBulbMat, 0.45, 2.8);
  for (let bx = -3.4; bx <= -0.6; bx += 0.56) {
    for (const bz of [4.08, 5.72]) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), patioBulbMat);
      bulb.position.set(bx, 2.30, bz);
      patioGroup.add(bulb);
    }
  }
  // 2 Real Interactive Outdoor Patio Tables (Indices 6 & 7!) + Cream-and-Jade Market Umbrellas!
  const patioSlotA = makeTableSet(6, -2.85, 4.90, false, true, true);
  patioSlotA.group.position.y = 0.07;
  const patioSlotB = makeTableSet(7, -1.15, 4.90, false, true, true);
  patioSlotB.group.position.y = 0.07;
  tableSlots.push(patioSlotA, patioSlotB);
  for (const ux of [-2.85, -1.15]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 2.15, 8), mats.woodTableWalnut);
    pole.position.set(ux, 1.15, 4.90);
    patioGroup.add(pole);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.34, 8), farmGreenMat);
    canopy.position.set(ux, 2.26, 4.90);
    canopy.castShadow = true;
    patioGroup.add(canopy);
  }
  root.add(patioGroup);

  // Real 3D Upgrade #4: Street-Corner Dumpling & Tea Cart (-6.15, -0.04, +4.72)
  const streetCartGroup = new THREE.Group();
  streetCartGroup.position.set(-6.15, -0.04, 4.72);
  streetCartGroup.visible = false;
  streetCartGroup.add(shadowBox(1.36, 0.84, 0.86, stallRedMat, 0, 0.56, 0));
  streetCartGroup.add(shadowBox(1.44, 0.07, 0.94, mats.stainlessSteel, 0, 1.00, 0));
  // Griddle + sizzling dumplings + bamboo steamer basket on top
  streetCartGroup.add(shadowBox(0.56, 0.05, 0.48, mats.darkSteel, -0.26, 1.05, 0));
  for (let d = 0; d < 4; d++) {
    const dump = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), cheeseWheelMat);
    dump.scale.set(1.25, 0.55, 0.85);
    dump.position.set(-0.42 + (d % 2) * 0.24, 1.09, -0.10 + Math.floor(d / 2) * 0.20);
    streetCartGroup.add(dump);
  }
  const cartSteamer = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.24, 14), bambooCrateMat);
  cartSteamer.position.set(0.36, 1.16, 0.02);
  cartSteamer.castShadow = true;
  streetCartGroup.add(cartSteamer);
  // 4 corner brass posts + striped mini awning + hanging lantern + spoked wheels!
  for (const [cx, cz] of [[-0.64, -0.38], [0.64, -0.38], [-0.64, 0.38], [0.64, 0.38]]) {
    streetCartGroup.add(shadowBox(0.045, 1.12, 0.045, mats.brassSatin, cx, 1.56, cz));
  }
  for (let s = 0; s < 5; s++) {
    streetCartGroup.add(shadowBox(0.32, 0.07, 1.08, s % 2 === 0 ? stallRedMat : stallCreamMat, -0.64 + s * 0.32, 2.15, 0));
  }
  const cartLantern = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), marketLanternMat);
  cartLantern.position.set(0.68, 1.88, 0.44);
  streetCartGroup.add(cartLantern);
  for (const wx of [-0.48, 0.48]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 14), mats.woodTableWalnut);
    wh.rotation.x = Math.PI / 2;
    wh.position.set(wx, 0.24, 0.45);
    streetCartGroup.add(wh);
  }
  tagStation(streetCartGroup, { kind: 'street_cart' });
  root.add(streetCartGroup);

  // Real 3D Upgrade #5: Multi-Tier Kitchen Bamboo Pre-Steamer Bay (+0.86, 0, -3.65, flush on prep counter!)
  const steamerUpgradeGroup = new THREE.Group();
  steamerUpgradeGroup.position.set(0.86, 0, -3.65);
  steamerUpgradeGroup.visible = false;
  steamerUpgradeGroup.add(shadowBox(0.56, 0.08, 0.56, mats.stainlessSteel, 0, 0.94, 0));
  const steamerTiers: THREE.Group[] = [];
  for (let t = 0; t < 3; t++) {
    const tier = new THREE.Group();
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16), bambooCrateMat);
    basket.position.y = 1.05 + t * 0.145;
    basket.castShadow = true;
    tier.add(basket);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.015, 8, 18), mats.woodTableWalnut);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.11 + t * 0.145;
    tier.add(rim);
    steamerTiers.push(tier);
    steamerUpgradeGroup.add(tier);
  }
  const steamerLid = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.23, 0.05, 16), bambooCrateMat);
  steamerLid.position.y = 1.12;
  steamerUpgradeGroup.add(steamerLid);
  const steamerReadyLed = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.04, 0.04), ledGreenMat);
  steamerReadyLed.position.set(0.20, 0.95, 0.285);
  steamerUpgradeGroup.add(steamerReadyLed);
  tagStation(steamerUpgradeGroup, { kind: 'steamer' });
  kitchenGroup.add(steamerUpgradeGroup);

  // Soft Glowing Floor Hover Highlight Ring (visual affordance when hovering clickable 3D customers/stations!)
  const hoverRingMat = new THREE.MeshBasicMaterial({
    color: 0xf4b942,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const hoverRing = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.56, 32), hoverRingMat);
  hoverRing.rotation.x = -Math.PI / 2;
  hoverRing.position.set(0, 0.018, 0);
  hoverRing.visible = false;
  root.add(hoverRing);

  const sageVelvetMat = new THREE.MeshStandardMaterial({ color: 0x4b745d, roughness: 0.88 });

  function rebuildChairs(style: 'classic' | 'bistro') {
    currentFurnitureStyle = style;
    const proto = style === 'classic' ? assets.props.chairClassic : assets.props.chairBistro;
    // Keep warm honey-oak tabletops in BOTH tiers (never muddy dark brown!) and add cozy linen runners + tea-candles in upgraded tier!
    tableTopMeshes.forEach((m) => (m.material = mats.woodTableOak));

    tableSlots.forEach((slot) => {
      slot.decorGroup.visible = style === 'bistro';
      slot.chairAnchors.forEach((anchor) => {
        while (anchor.children.length > 0) anchor.remove(anchor.children[0]);
        const chair = proto.clone(true);
        if (style === 'bistro') {
          // Warm sage-jade velvet seat cushions instead of harsh sterile white (GLB colors are linear RGB)!
          chair.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) {
              const mesh = o as THREE.Mesh;
              const sm = mesh.material as THREE.MeshStandardMaterial;
              if (sm && sm.color && sm.color.r > 0.42 && sm.color.g > 0.38 && sm.color.b > 0.30) {
                mesh.material = sageVelvetMat;
              }
            }
          });
        }
        anchor.add(chair);
      });
    });
  }
  rebuildChairs('classic');

  // Seed initial appetite-inducing 3D dishes across tables!
  function clearTableDish(tableIndex: number) {
    const slot = tableSlots[tableIndex];
    if (!slot) return;
    while (slot.dishMount.children.length > 0) {
      slot.dishMount.remove(slot.dishMount.children[0]);
    }
    slot.teaPot.visible = false;
  }

  function placeDishOnTable(
    tableIndex: number,
    dishId: DishId,
    overrides?: { container?: ContainerType; topping?: ToppingType; recipe?: RecipeDef }
  ) {
    const slot = tableSlots[tableIndex];
    if (!slot) return;
    while (slot.dishMount.children.length > 0) {
      slot.dishMount.remove(slot.dishMount.children[0]);
    }
    const dish = dishComposer.compose(dishId, overrides);
    dish.scale.setScalar(1.18); // slightly heightened miniature legibility
    slot.dishMount.add(dish);
  }

  function placeDirtyDishesOnTable(tableIndex: number) {
    const slot = tableSlots[tableIndex];
    if (!slot) return;
    clearTableDish(tableIndex);
    const plate = assets.dishParts['plate_ceramic']?.clone(true);
    if (plate) {
      plate.scale.setScalar(1.1);
      slot.dishMount.add(plate);
    }
    const bowl = assets.dishParts['bowl_ceramic']?.clone(true);
    if (bowl) {
      bowl.position.set(0.03, 0.024, -0.01);
      bowl.rotation.z = 0.14;
      bowl.scale.setScalar(0.88);
      slot.dishMount.add(bowl);
    }
  }

  function setTableTea(tableIndex: number, visible: boolean) {
    const slot = tableSlots[tableIndex];
    if (slot) slot.teaPot.visible = visible;
  }

  function setPassDish(recipe: RecipeDef | null) {
    while (passDishMount.children.length > 0) {
      passDishMount.remove(passDishMount.children[0]);
    }
    if (!recipe) return;
    const dish = dishComposer.composeRecipe(recipe);
    dish.scale.setScalar(1.18);
    passDishMount.add(dish);
  }

  function setPassCleanCount(count: number) {
    passCleanPlates.forEach((m, idx) => {
      m.visible = idx < count;
    });
  }

  function setSinkDirtyCount(count: number) {
    sinkDirtyPlates.forEach((m, idx) => {
      m.visible = idx < count;
    });
  }

  function setSinkWashing(active: boolean, phase: number) {
    sinkWaterStream.visible = active;
    sinkFoamGroup.visible = active;
    if (active) {
      const pulse = 0.85 + Math.sin(phase * 18) * 0.18;
      sinkWaterStream.scale.set(pulse, 1, pulse);
      sinkFoamGroup.children.forEach((c, idx) => {
        const s = 0.78 + Math.sin(phase * 12 + idx * 1.4) * 0.28;
        c.scale.setScalar(s);
        c.position.y = 0.91 + Math.abs(Math.sin(phase * 8 + idx)) * 0.07;
      });
    }
  }

  function setWokContent(wokIndex: number, recipe: RecipeDef | null) {
    const mount = wokFoodMounts[wokIndex];
    if (!mount) return;
    while (mount.children.length > 0) mount.remove(mount.children[0]);
    if (!recipe) return;
    const food = dishComposer.composeRecipe(recipe);
    food.scale.setScalar(0.68);
    mount.add(food);
  }

  function setWokMotion(wokIndex: number, tossY: number, tiltX: number) {
    const w = wokMeshes[wokIndex];
    if (!w) return;
    w.position.y = wokBaseY + tossY;
    w.rotation.x = tiltX;
  }

  function setFridgePulse(amount: number) {
    const sx = 1 + amount * 0.045;
    const sy = 1 - amount * 0.035;
    fridge.scale.set(sx, sy, sx);
  }

  function setHoverHighlight(pos: THREE.Vector3 | null, radius = 0.56) {
    if (!pos) {
      hoverRing.visible = false;
      return;
    }
    hoverRing.visible = true;
    hoverRing.position.set(pos.x, 0.022, pos.z);
    const sc = radius / 0.56;
    hoverRing.scale.set(sc, sc, 1);
  }

  placeDishOnTable(0, 'cheese_fried_dumplings');
  placeDishOnTable(2, 'kung_pao');
  placeDishOnTable(3, 'pineapple_mapo_tofu');
  placeDishOnTable(4, 'egg_fried_rice');

  return {
    root,
    tableSlots,
    passDishMount,
    interactiveTargets,
    setDoorAngle(rad: number) {
      doorPivot.rotation.y = rad;
    },
    setFurnitureStyle(style) {
      if (style !== currentFurnitureStyle) rebuildChairs(style);
    },
    setExpansion(expanded: boolean) {
      const expSlot = tableSlots[5];
      if (expSlot) {
        expSlot.group.visible = expanded;
      }
    },
    setPatioUpgrade(owned: boolean) {
      patioGroup.visible = owned;
      if (tableSlots[6]) tableSlots[6].group.visible = owned;
      if (tableSlots[7]) tableSlots[7].group.visible = owned;
    },
    setStreetCartUpgrade(owned: boolean) {
      streetCartGroup.visible = owned;
    },
    setSteamerUpgrade(owned: boolean) {
      steamerUpgradeGroup.visible = owned;
      steamer.visible = !owned;
    },
    setSteamerCount(count: number) {
      const n = Math.max(0, Math.min(3, count));
      steamerTiers.forEach((tier, idx) => {
        tier.visible = idx < Math.max(1, n);
      });
      steamerLid.position.y = 1.12 + Math.max(1, n) * 0.145;
      steamerReadyLed.visible = n > 0;
    },
    setTaxiZ(zPos: number) {
      taxiGroup.position.z = zPos;
    },
    setKitchenTier(tier) {
      kitchenUpgradeGroup.visible = tier === 'upgraded';
    },
    setDishwasherUpgrade(owned: boolean) {
      dishwasherUpgradeGroup.visible = owned;
    },
    setTeaStationUpgrade(owned: boolean) {
      teaStationUpgradeGroup.visible = owned;
    },
    setHealthGrade(grade: 'A' | 'B' | 'C') {
      gradeAFace.material = mats.nycGradeMats[grade];
    },
    setSignboardStyle(style) {
      signFace.material =
        style === 'crimson'
          ? mats.signCrimson
          : style === 'walnut'
          ? mats.signWalnut
          : mats.signModern;
    },
    setFloorStyle(style) {
      diningFloor.material =
        style === 'oak'
          ? mats.woodFloorOak
          : style === 'terrazzo'
          ? mats.terrazzoFloor
          : mats.kitchenTileFloor;
    },
    setWallStyle(style) {
      const m =
        style === 'cream'
          ? mats.diningWallCream
          : style === 'celadon'
          ? mats.diningWallCeladon
          : mats.diningWallBrick;
      rightWall.material = m;
      storageBackWall.material = m;
    },
    setTakeoutUpgrade(upgraded: boolean) {
      takeoutUpgradeGroup.visible = upgraded;
    },
    setDecorLanterns(visible: boolean) {
      decorLanternsGroup.visible = visible;
    },
    setFunnyMenu(funny: boolean) {
      chalkFace.material = funny ? mats.aFrameMenuFunnyMat : mats.aFrameMenuMat;
    },
    setDeliveryVan(visible: boolean, zPos: number) {
      deliveryVanGroup.visible = visible;
      deliveryVanGroup.position.z = zPos;
    },
    setCurbCrates(visible: boolean) {
      curbCrateGroup.visible = visible;
    },
    setCurbParcel(visible: boolean) {
      curbParcelGroup.visible = visible;
    },
    placeDishOnTable,
    clearTableDish,
    placeDirtyDishesOnTable,
    setTableTea,
    setPassDish,
    setPassCleanCount,
    setSinkDirtyCount,
    setSinkWashing,
    setWokContent,
    setWokMotion,
    setFridgePulse,
    setHoverHighlight,
    setNightFactor(t: number) {
      nightEmissives.forEach((e) => {
        e.mat.emissiveIntensity = THREE.MathUtils.lerp(e.day, e.night, t);
      });
    },
    getActiveWok: () => wokLeft,
  };
}
