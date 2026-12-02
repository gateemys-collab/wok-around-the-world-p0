import * as THREE from 'three';
import type { MaterialBank } from './materials';
import type { AssetBank } from './assets';
import { DishComposer, type ContainerType, type DishId, type ToppingType } from './dishes';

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
  isExpansion?: boolean;
}

export interface DioramaController {
  root: THREE.Group;
  tableSlots: TableSlot[];
  passDishMount: THREE.Group;
  setDoorAngle: (rad: number) => void;
  setFurnitureStyle: (style: 'classic' | 'bistro') => void;
  setExpansion: (expanded: boolean) => void;
  setKitchenTier: (tier: 'standard' | 'upgraded') => void;
  setSignboardStyle: (style: 'crimson' | 'walnut' | 'modern') => void;
  setFloorStyle: (style: 'oak' | 'terrazzo' | 'tile') => void;
  setWallStyle: (style: 'cream' | 'celadon' | 'brick') => void;
  setTakeoutUpgrade: (upgraded: boolean) => void;
  setDecorLanterns: (visible: boolean) => void;
  setFunnyMenu: (funny: boolean) => void;
  placeDishOnTable: (
    tableIndex: number,
    dishId: DishId,
    overrides?: { container?: ContainerType; topping?: ToppingType }
  ) => void;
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

  const nightEmissives: Array<{ mat: THREE.MeshStandardMaterial; day: number; night: number }> = [];
  const registerEmissive = (mat: THREE.MeshStandardMaterial, day: number, night: number) => {
    nightEmissives.push({ mat, day, night });
  };

  // =========================================================
  // 1. ARCHITECTURAL PLINTH + NYC SIDEWALK & STREET EDGE
  // =========================================================
  const baseGroup = new THREE.Group();
  root.add(baseGroup);

  // Dark walnut diorama exhibition plinth
  baseGroup.add(shadowBox(14.5, 0.44, 10.2, mats.plinthWalnut, -1.45, -0.44, -0.8));
  // Subtle recessed brass inlay trim around plinth
  baseGroup.add(shadowBox(14.56, 0.03, 10.26, mats.brassSatin, -1.45, -0.24, -0.8));

  // Asphalt street strip on far left (X = -8.6..-7.35)
  baseGroup.add(shadowBox(1.3, 0.06, 10.0, mats.asphaltRoad, -8.0, -0.22, -0.8));
  // Subtle faded crosswalk / curb paint line
  const curbLineMat = new THREE.MeshStandardMaterial({ color: 0xd9c89a, roughness: 0.88 });
  baseGroup.add(shadowBox(0.08, 0.01, 9.4, curbLineMat, -7.42, -0.185, -0.8));

  // NYC Concrete Sidewalk (X = -7.35..-5.15)
  baseGroup.add(shadowBox(2.25, 0.18, 10.0, mats.sidewalkConcrete, -6.25, -0.13, -0.8));
  // Stone curb lip
  baseGroup.add(shadowBox(0.14, 0.20, 10.0, mats.limestone, -7.34, -0.12, -0.8));

  // Sidewalk expansion joints
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x868178, roughness: 0.95 });
  for (let z = -4.6; z <= 3.6; z += 1.65) {
    baseGroup.add(shadowBox(2.1, 0.006, 0.02, jointMat, -6.25, -0.038, z));
  }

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

  // Wooden Sidewalk A-Frame Menu Board at (-5.92, -0.04, 1.38)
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
  streetProps.add(aframe);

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

  // Dining Wall Decor (Right Wall & Pass-Through Header): House Menu + Framed Art + Warm Wall Sconces
  const wallMenuFrame = shadowBox(0.05, 0.92, 1.75, mats.woodTableWalnut, 5.04, 2.02, 0.65);
  wallsGroup.add(wallMenuFrame);
  const wallMenuFace = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.83), mats.wallMenuMat);
  wallMenuFace.position.set(5.01, 2.02, 0.65);
  wallMenuFace.rotation.y = -Math.PI / 2;
  wallsGroup.add(wallMenuFace);

  // Two framed minimalist prints on right wall near front-right
  const addArtFrame = (z: number, mat: THREE.Material) => {
    wallsGroup.add(shadowBox(0.04, 0.72, 0.56, mats.woodTableWalnut, 5.04, 2.02, z));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.64), mat);
    p.position.set(5.015, 2.02, z);
    p.rotation.y = -Math.PI / 2;
    wallsGroup.add(p);
  };
  addArtFrame(2.05, mats.artFramePrint1);
  addArtFrame(2.78, mats.artFramePrint2);

  // =========================================================
  // 5. SEMI-OPEN CHINESE KITCHEN (Z = -4.2..-1.25)
  // =========================================================
  const kitchenGroup = new THREE.Group();
  root.add(kitchenGroup);

  // --- Pass-Through Partition & Service Counter (Z = -1.25, X = -5.0..+1.35) ---
  kitchenGroup.add(shadowBox(6.35, 1.00, 0.36, mats.wainscotWood, -1.82, 0.50, -1.25));
  // Brushed stainless pass-through shelf top
  kitchenGroup.add(shadowBox(6.42, 0.06, 0.52, mats.stainlessSteel, -1.82, 1.03, -1.25));
  // Sleek corner wooden posts (trimmed neatly for clean cutaway sightlines into the kitchen!)
  kitchenGroup.add(shadowBox(0.12, 1.25, 0.12, mats.woodTableWalnut, -4.95, 1.65, -1.25));
  kitchenGroup.add(shadowBox(0.12, 1.25, 0.12, mats.woodTableWalnut, 1.28, 1.65, -1.25));
  // Slim stainless order ticket rail with paper order slips
  kitchenGroup.add(shadowBox(4.80, 0.04, 0.025, mats.stainlessSteel, -1.82, 2.24, -1.25));
  const ticketMat = new THREE.MeshStandardMaterial({ color: 0xf7f1e1, roughness: 0.85 });
  for (let i = 0; i < 6; i++) {
    const tk = shadowBox(0.11, 0.15, 0.008, ticketMat, -3.2 + i * 0.42, 2.15, -1.25);
    tk.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.05;
    kitchenGroup.add(tk);
  }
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

  // --- Commercial Double-Door Stainless Refrigerator (X = -4.35, Z = -3.65) ---
  const fridge = new THREE.Group();
  fridge.position.set(-4.35, 0, -3.65);
  fridge.add(shadowBox(1.12, 2.18, 0.82, mats.stainlessSteel, 0, 1.09, 0));
  // Door seam + 2 vertical steel handles + upper compressor vent grille
  fridge.add(shadowBox(0.02, 1.65, 0.03, mats.castIron, 0, 0.96, 0.415));
  fridge.add(shadowBox(0.03, 0.56, 0.05, mats.castIron, -0.09, 1.25, 0.43));
  fridge.add(shadowBox(0.03, 0.56, 0.05, mats.castIron, 0.09, 1.25, 0.43));
  fridge.add(shadowBox(0.96, 0.24, 0.04, mats.charcoalFrame, 0, 1.98, 0.41));
  kitchenGroup.add(fridge);

  // --- Double-Basin Stainless Prep Sink (X = -2.95, Z = -3.68) ---
  const sink = new THREE.Group();
  sink.position.set(-2.95, 0, -3.68);
  sink.add(shadowBox(1.26, 0.06, 0.78, mats.stainlessSteel, 0, 0.88, 0));
  sink.add(shadowBox(1.26, 0.22, 0.05, mats.stainlessSteel, 0, 1.02, -0.37));
  // Recessed dark basins
  sink.add(shadowBox(0.48, 0.24, 0.52, mats.charcoalFrame, -0.28, 0.76, 0.02));
  sink.add(shadowBox(0.48, 0.24, 0.52, mats.charcoalFrame, 0.28, 0.76, 0.02));
  // 4 stainless tubular legs + undershelf
  for (const lx of [-0.56, 0.56]) {
    for (const lz of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.86, 10), mats.stainlessSteel);
      leg.position.set(lx, 0.43, lz);
      sink.add(leg);
    }
  }
  sink.add(shadowBox(1.14, 0.04, 0.66, mats.stainlessSteel, 0, 0.22, 0));
  // Gooseneck faucet
  sink.add(shadowBox(0.03, 0.34, 0.03, mats.stainlessSteel, 0, 1.12, -0.30));
  sink.add(shadowBox(0.03, 0.03, 0.22, mats.stainlessSteel, 0, 1.28, -0.20));
  // Stacked ceramic bowls on sink drainboard
  for (let b = 0; b < 3; b++) {
    const bowl = assets.dishParts['bowl_ceramic']?.clone(true);
    if (bowl) {
      bowl.position.set(-0.50, 0.91 + b * 0.038, -0.12);
      sink.add(bowl);
    }
  }
  kitchenGroup.add(sink);

  // --- Hero Chinese Wok Range (X = -0.95, Z = -3.55) ---
  const wokRange = new THREE.Group();
  wokRange.position.set(-0.95, 0, -3.55);
  wokRange.add(shadowBox(1.88, 0.84, 0.96, mats.stainlessSteel, 0, 0.42, 0));
  // Rear backsplash wall with brass water-cooling faucets
  wokRange.add(shadowBox(1.88, 0.52, 0.08, mats.stainlessSteel, 0, 1.08, -0.44));
  // 2 Recessed Cast-Iron Wok Burner Rings
  for (const bx of [-0.40, 0.40]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.036, 10, 22), mats.castIron);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(bx, 0.86, 0.0);
    wokRange.add(ring);
    // Water spout behind burner
    wokRange.add(shadowBox(0.025, 0.025, 0.24, mats.brassSatin, bx, 1.18, -0.30));
    // Front gas valve control handles
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 12), mats.hydrantRed);
    valve.rotation.x = Math.PI / 2;
    valve.position.set(bx, 0.70, 0.50);
    wokRange.add(valve);
  }
  // 2 Blender Cast-Iron Hero Woks seated right in the burner rings!
  const wokLeft = assets.props.wokHero.clone(true);
  wokLeft.position.set(-0.40, 0.87, 0.0);
  wokRange.add(wokLeft);

  const wokRight = assets.props.wokHero.clone(true);
  wokRight.position.set(0.40, 0.87, 0.0);
  wokRight.rotation.y = 0.22;
  wokRange.add(wokRight);

  // Front stainless rail & condiment tray
  wokRange.add(shadowBox(1.86, 0.03, 0.03, mats.stainlessSteel, 0, 0.80, 0.54));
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
  kitchenUpgradeGroup.add(shadowBox(0.04, 0.50, 0.04, mats.stainlessSteel, -3.3, 1.29, -1.25));
  kitchenUpgradeGroup.add(shadowBox(0.04, 0.50, 0.04, mats.stainlessSteel, 0.0, 1.29, -1.25));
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
  // Sloped upper flue duct rising to cutaway top
  hood.add(shadowBox(0.86, 0.85, 0.56, mats.stainlessSteel, 0, 0.62, -0.22));
  // Angled baffle grease filters inside hood
  const filterMat = new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.38, metalness: 0.78 });
  for (let i = -2; i <= 2; i++) {
    const flt = shadowBox(0.36, 0.30, 0.03, filterMat, i * 0.41, -0.02, -0.40);
    flt.rotation.x = 0.48;
    hood.add(flt);
  }
  // Under-hood warm-white LED work strip
  const hoodStripMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e8,
    emissive: new THREE.Color(0xfff0cc),
    emissiveIntensity: 1.2,
  });
  registerEmissive(hoodStripMat, 1.1, 2.2);
  hood.add(shadowBox(1.85, 0.03, 0.08, hoodStripMat, 0, -0.21, 0.25));
  kitchenGroup.add(hood);

  // --- Prep Table + Bamboo Steamer Stack + Ingredients (X = +1.15, Z = -3.65) ---
  const prep = new THREE.Group();
  prep.position.set(1.15, 0, -3.65);
  prep.add(shadowBox(1.62, 0.06, 0.86, mats.stainlessSteel, 0, 0.88, 0));
  for (const lx of [-0.74, 0.74]) {
    for (const lz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.86, 10), mats.stainlessSteel);
      leg.position.set(lx, 0.43, lz);
      prep.add(leg);
    }
  }
  prep.add(shadowBox(1.52, 0.04, 0.74, mats.stainlessSteel, 0, 0.24, 0));

  // Blender 3-Tier Bamboo Steamer on left side of prep counter
  const steamer = assets.props.steamerHero.clone(true);
  steamer.position.set(-0.10, 0.91, 0.0);
  prep.add(steamer);

  // Wooden Butcher Chopping Block + Cleaver + Fresh Veggies
  prep.add(shadowBox(0.46, 0.045, 0.34, mats.woodTableOak, 0.44, 0.93, 0.06));
  const cleaverBlade = shadowBox(0.16, 0.008, 0.085, mats.stainlessSteel, 0.48, 0.96, 0.08);
  cleaverBlade.rotation.y = 0.35;
  prep.add(cleaverBlade);
  const cleaverHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.11, 8), mats.woodTableWalnut);
  cleaverHandle.rotation.z = Math.PI / 2;
  cleaverHandle.rotation.y = 0.35;
  cleaverHandle.position.set(0.36, 0.965, 0.12);
  prep.add(cleaverHandle);
  // Condiment jars & spice rack along rear edge
  const spiceColors = [0x9c281c, 0xc78928, 0x3b261c, 0x5c7d3c, 0xe8d9b8];
  spiceColors.forEach((col, i) => {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
    );
    jar.position.set(-0.55 + i * 0.13, 0.97, -0.30);
    jar.castShadow = true;
    prep.add(jar);
  });
  // Overhead stainless wall shelf above prep station
  prep.add(shadowBox(1.55, 0.04, 0.34, mats.stainlessSteel, 0, 1.88, -0.45));
  for (let i = 0; i < 4; i++) {
    const bowl = assets.dishParts['bowl_ceramic']?.clone(true);
    if (bowl) {
      bowl.position.set(-0.48 + i * 0.24, 1.90, -0.45);
      prep.add(bowl);
    }
  }
  kitchenGroup.add(prep);

  // =========================================================
  // 6. COMPACT STORAGE NOOK (Back-Right, X = 2.6..5.0, Z = -4.2..-1.3)
  // =========================================================
  const storageGroup = new THREE.Group();
  root.add(storageGroup);

  // Partition divider stub separating kitchen from storage nook
  storageGroup.add(shadowBox(0.14, 2.35, 1.65, mats.kitchenWallTile, 2.52, 1.175, -3.45));

  // Heavy-duty stainless shelving unit along back wall (X = 3.55, Z = -3.88)
  const makeStorageRack = (x: number, z: number, rotY = 0) => {
    const rack = new THREE.Group();
    rack.position.set(x, 0, z);
    rack.rotation.y = rotY;
    for (const px of [-0.62, 0.62]) {
      for (const pz of [-0.24, 0.24]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.95, 8), mats.stainlessSteel);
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
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x3b694f, roughness: 0.72 });
  storageGroup.add(shadowBox(0.46, 0.26, 0.38, crateMat, 3.16, 1.53, -3.85));
  // Cooking oil & soy sauce jugs
  const oilMat = new THREE.MeshStandardMaterial({ color: 0xd9a136, roughness: 0.25 });
  for (let i = 0; i < 3; i++) {
    storageGroup.add(shadowBox(0.14, 0.28, 0.14, oilMat, 3.58 + i * 0.17, 1.54, -3.85));
  }

  // Compact white upright storage freezer against right wall (X = 4.65, Z = -2.45)
  const freezer = new THREE.Group();
  freezer.position.set(4.65, 0, -2.55);
  freezer.add(shadowBox(0.76, 1.62, 0.86, mats.ceramicWhite, 0, 0.81, 0));
  freezer.add(shadowBox(0.04, 0.46, 0.03, mats.stainlessSteel, -0.40, 1.02, 0.26));
  storageGroup.add(freezer);

  // Floor stacked produce box next to rack
  storageGroup.add(shadowBox(0.48, 0.34, 0.42, mats.cardboardBox, 4.55, 0.17, -3.72));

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
    isExpansion = false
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
    // Red soy cap accent
    const soyCap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.022, 10), mats.hydrantRed);
    soyCap.position.set(tw * 0.34, th + 0.115, -td * 0.28);
    g.add(soyCap);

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

    // Sculpted Blender Pendant Lamp centered above the table
    const pendant = assets.props.pendantLamp.clone(true);
    pendant.position.set(0, 2.52, 0);
    pendant.scale.setScalar(1.05);
    g.add(pendant);

    diningGroup.add(g);

    return {
      id,
      center: new THREE.Vector3(cx, 0, cz),
      seats,
      dishAnchor: new THREE.Vector3(cx, th, cz),
      group: g,
      chairAnchors,
      dishMount,
      isExpansion,
    };
  };

  // Layout with generous >1.1m walkways so characters never clip!
  tableSlots.push(makeTableSet(0, -3.78, -0.18, false, false)); // Window 2-top A
  tableSlots.push(makeTableSet(1, -3.78, 1.18, false, false));  // Window 2-top B
  tableSlots.push(makeTableSet(2, -1.35, 0.12, true, false));   // Center 4-top A
  tableSlots.push(makeTableSet(3, -1.35, 2.08, true, false));   // Center 4-top B
  tableSlots.push(makeTableSet(4, 1.05, 0.25, false, false));   // Inner 2-top
  tableSlots.push(makeTableSet(5, 1.05, 2.15, false, true));    // Expansion 6th Table (Toggleable!)

  function rebuildChairs(style: 'classic' | 'bistro') {
    currentFurnitureStyle = style;
    const proto = style === 'classic' ? assets.props.chairClassic : assets.props.chairBistro;
    const topMat = style === 'classic' ? mats.woodTableOak : mats.woodTableWalnut;
    tableTopMeshes.forEach((m) => (m.material = topMat));

    tableSlots.forEach((slot) => {
      slot.chairAnchors.forEach((anchor) => {
        while (anchor.children.length > 0) anchor.remove(anchor.children[0]);
        const chair = proto.clone(true);
        anchor.add(chair);
      });
    });
  }
  rebuildChairs('classic');

  // Seed initial appetite-inducing 3D dishes across tables!
  function placeDishOnTable(
    tableIndex: number,
    dishId: DishId,
    overrides?: { container?: ContainerType; topping?: ToppingType }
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

  placeDishOnTable(0, 'cheese_fried_dumplings');
  placeDishOnTable(2, 'kung_pao');
  placeDishOnTable(3, 'pineapple_mapo_tofu');
  placeDishOnTable(4, 'egg_fried_rice');

  return {
    root,
    tableSlots,
    passDishMount,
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
        if (expanded && expSlot.dishMount.children.length === 0) {
          placeDishOnTable(5, 'boiled_dumplings');
        }
      }
    },
    setKitchenTier(tier) {
      kitchenUpgradeGroup.visible = tier === 'upgraded';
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
    placeDishOnTable,
    setNightFactor(t: number) {
      nightEmissives.forEach((e) => {
        e.mat.emissiveIntensity = THREE.MathUtils.lerp(e.day, e.night, t);
      });
    },
    getActiveWok: () => wokLeft,
  };
}
