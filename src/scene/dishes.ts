import * as THREE from 'three';
import type { AssetBank } from './assets';

export type DishId =
  | 'kung_pao'
  | 'mapo_tofu'
  | 'egg_fried_rice'
  | 'boiled_dumplings'
  | 'cheese_fried_dumplings'
  | 'pineapple_mapo_tofu';

export type ContainerType = 'plate' | 'bowl' | 'slate';
export type ToppingType = 'none' | 'cheese' | 'pineapple' | 'chili';

export interface DishSpec {
  id: DishId;
  nameZh: string;
  nameEn: string;
  category: 'traditional' | 'fusion';
  styleTag: string;
  desc: string;
  defaultContainer: ContainerType;
  defaultTopping: ToppingType;
  sauceColor: number;
  sauceOpacity: number;
  baseKind: 'kung_pao' | 'mapo' | 'rice' | 'boiled_dumpling' | 'fried_dumpling';
}

export const DISH_CATALOG: DishSpec[] = [
  {
    id: 'kung_pao',
    nameZh: '宫保鸡丁',
    nameEn: 'Kung Pao Chicken',
    category: 'traditional',
    styleTag: '经典热炒盘',
    desc: '酱色油亮鸡丁搭配脆香花生、干红辣椒段与青葱，传统川菜标准视觉结构。',
    defaultContainer: 'plate',
    defaultTopping: 'none',
    sauceColor: 0x7d2f14,
    sauceOpacity: 0.92,
    baseKind: 'kung_pao',
  },
  {
    id: 'mapo_tofu',
    nameZh: '麻婆豆腐',
    nameEn: 'Mapo Tofu',
    category: 'traditional',
    styleTag: '中式深瓷碗',
    desc: '嫩白豆腐块浸润红亮麻辣红油酱汁，点缀鲜绿葱花与辣椒段。',
    defaultContainer: 'bowl',
    defaultTopping: 'chili',
    sauceColor: 0xa42212,
    sauceOpacity: 0.96,
    baseKind: 'mapo',
  },
  {
    id: 'egg_fried_rice',
    nameZh: '蛋炒饭',
    nameEn: 'Wok Egg Fried Rice',
    category: 'traditional',
    styleTag: '家常饭碗',
    desc: '蓬松圆润米饭堆叠，表面均匀分布金黄碎蛋与翠绿葱圈，锅气十足。',
    defaultContainer: 'bowl',
    defaultTopping: 'none',
    sauceColor: 0xe3cf9a,
    sauceOpacity: 0.0,
    baseKind: 'rice',
  },
  {
    id: 'boiled_dumplings',
    nameZh: '手工水饺',
    nameEn: 'Handmade Boiled Dumplings',
    category: 'traditional',
    styleTag: '素瓷圆盘＋醋碟',
    desc: '6 枚带捏褶月牙形乳白水饺环状摆盘，配红油香醋蘸料小碟。',
    defaultContainer: 'plate',
    defaultTopping: 'none',
    sauceColor: 0x3b180e,
    sauceOpacity: 0.0,
    baseKind: 'boiled_dumpling',
  },
  {
    id: 'cheese_fried_dumplings',
    nameZh: '芝士炸饺子',
    nameEn: 'Melted Cheese Fried Jiaozi',
    category: 'fusion',
    styleTag: '海外人气融合',
    desc: '外皮酥脆金黄的炸饺子，覆盖厚实拉丝融化车打芝士层与辣油葱花——与传统水饺形成鲜明对比。',
    defaultContainer: 'plate',
    defaultTopping: 'cheese',
    sauceColor: 0xc26e1d,
    sauceOpacity: 0.0,
    baseKind: 'fried_dumpling',
  },
  {
    id: 'pineapple_mapo_tofu',
    nameZh: '菠萝麻婆豆腐',
    nameEn: 'Pineapple Mapo Tofu',
    category: 'fusion',
    styleTag: '话题创意融合',
    desc: '在传统红油麻婆豆腐基础上叠加明亮金黄菠萝角，甜酸果香与麻辣红油强烈碰撞，辨识度极高。',
    defaultContainer: 'bowl',
    defaultTopping: 'pineapple',
    sauceColor: 0xb12914,
    sauceOpacity: 0.95,
    baseKind: 'mapo',
  },
];

// Deterministic pseudo-random helper so modular dishes always look appetizing & reproducible
function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class DishComposer {
  private assets: AssetBank;
  private vinegarDipMat: THREE.MeshStandardMaterial;
  private chiliOilMat: THREE.MeshStandardMaterial;
  private honeyGlazeMat: THREE.MeshStandardMaterial;

  constructor(assets: AssetBank) {
    this.assets = assets;
    this.vinegarDipMat = new THREE.MeshStandardMaterial({
      color: 0x3a140d,
      roughness: 0.12,
      metalness: 0.05,
    });
    this.chiliOilMat = new THREE.MeshStandardMaterial({
      color: 0xb82412,
      roughness: 0.14,
      metalness: 0.06,
    });
    this.honeyGlazeMat = new THREE.MeshStandardMaterial({
      color: 0xd98a22,
      roughness: 0.16,
      metalness: 0.04,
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

  public compose(
    dishId: DishId,
    overrides?: { container?: ContainerType; topping?: ToppingType }
  ): THREE.Group {
    const spec = DISH_CATALOG.find((d) => d.id === dishId) ?? DISH_CATALOG[0];
    const container = overrides?.container ?? spec.defaultContainer;
    const topping = overrides?.topping ?? spec.defaultTopping;
    const rand = seeded(dishId.length * 97 + container.length * 13 + topping.length * 7);

    const group = new THREE.Group();
    group.name = `Dish_${dishId}`;

    // 1. Container Layer
    let baseY = 0.015;
    let spreadR = 0.068;
    if (container === 'bowl') {
      group.add(this.clonePart('bowl_ceramic'));
      baseY = 0.036;
      spreadR = 0.058;
    } else if (container === 'slate') {
      group.add(this.clonePart('plate_slate'));
      baseY = 0.016;
      spreadR = 0.072;
    } else {
      group.add(this.clonePart('plate_ceramic'));
      baseY = 0.014;
      spreadR = 0.070;
    }

    // 2. Sauce Puddle Layer (when applicable)
    if (spec.sauceOpacity > 0 || topping === 'chili') {
      const sColor = topping === 'chili' ? 0xb52211 : spec.sauceColor;
      const sauceMat = new THREE.MeshStandardMaterial({
        color: sColor,
        roughness: 0.15,
        metalness: 0.06,
      });
      const puddleR = container === 'bowl' ? 0.074 : 0.076;
      const puddle = new THREE.Mesh(new THREE.CylinderGeometry(puddleR, puddleR * 0.92, 0.006, 22), sauceMat);
      puddle.position.y = baseY + (container === 'bowl' ? 0.014 : 0.002);
      puddle.receiveShadow = true;
      group.add(puddle);
    }

    // 3. Core Dish Ingredient Layer
    if (spec.baseKind === 'kung_pao') {
      // Glazed chicken chunks mound
      for (let i = 0; i < 16; i++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * spreadR * 0.85;
        const p = this.clonePart('chicken_chunk');
        p.position.set(Math.cos(a) * r, baseY + 0.006 + (1 - r / spreadR) * 0.020, Math.sin(a) * r);
        p.rotation.set((rand() - 0.5) * 0.7, rand() * Math.PI * 2, (rand() - 0.5) * 0.7);
        p.scale.setScalar(0.95 + rand() * 0.35);
        group.add(p);
      }
      // Roasted peanuts
      for (let i = 0; i < 11; i++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * spreadR * 0.9;
        const n = this.clonePart('peanut_piece');
        n.position.set(Math.cos(a) * r, baseY + 0.016 + (1 - r / spreadR) * 0.018, Math.sin(a) * r);
        n.rotation.set(rand(), rand() * 6, rand());
        group.add(n);
      }
      // Dried red chilies
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rand() * 0.5;
        const r = 0.02 + rand() * spreadR * 0.65;
        const ch = this.clonePart('chili_piece');
        ch.position.set(Math.cos(a) * r, baseY + 0.024, Math.sin(a) * r);
        ch.rotation.set(0.2, rand() * Math.PI * 2, 0.2);
        group.add(ch);
      }
      // Scallion garnish
      this.scatterPart(group, 'scallion_ring', 9, baseY + 0.029, spreadR * 0.68, rand);
    } else if (spec.baseKind === 'mapo') {
      // Silky white tofu cubes nestled in chili oil
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + rand() * 0.35;
        const r = (i < 4 ? 0.016 : 0.036 + rand() * 0.024);
        const tf = this.clonePart('tofu_cube');
        tf.position.set(Math.cos(a) * r, baseY + 0.013 + (i < 4 ? 0.010 : 0.002), Math.sin(a) * r);
        tf.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI, (rand() - 0.5) * 0.35);
        tf.scale.setScalar(0.9 + rand() * 0.25);
        group.add(tf);
      }
      // Minced pork & chili flakes accents
      for (let i = 0; i < 5; i++) {
        const a = rand() * Math.PI * 2;
        const r = rand() * 0.048;
        const ch = this.clonePart('chili_piece');
        ch.position.set(Math.cos(a) * r, baseY + 0.028, Math.sin(a) * r);
        ch.rotation.y = rand() * Math.PI * 2;
        ch.scale.setScalar(0.8);
        group.add(ch);
      }
      this.scatterPart(group, 'scallion_ring', 12, baseY + 0.032, 0.052, rand);
    } else if (spec.baseKind === 'rice') {
      // Fluffy rice mound
      const mound = this.clonePart('rice_mound');
      mound.position.y = baseY + (container === 'bowl' ? 0.006 : 0.0);
      mound.scale.setScalar(container === 'bowl' ? 1.05 : 1.12);
      group.add(mound);

      // Golden egg flakes across dome surface
      for (let i = 0; i < 18; i++) {
        const phi = rand() * Math.PI * 0.44;
        const theta = rand() * Math.PI * 2;
        const rad = 0.068;
        const eg = this.clonePart('egg_bit');
        eg.position.set(
          Math.sin(phi) * Math.cos(theta) * rad,
          baseY + 0.010 + Math.cos(phi) * 0.052,
          Math.sin(phi) * Math.sin(theta) * rad
        );
        eg.rotation.set(rand(), rand() * 6, rand());
        group.add(eg);
      }
      // Fresh green scallions on dome
      for (let i = 0; i < 14; i++) {
        const phi = rand() * Math.PI * 0.40;
        const theta = rand() * Math.PI * 2;
        const rad = 0.068;
        const sc = this.clonePart('scallion_ring');
        sc.position.set(
          Math.sin(phi) * Math.cos(theta) * rad,
          baseY + 0.012 + Math.cos(phi) * 0.053,
          Math.sin(phi) * Math.sin(theta) * rad
        );
        sc.rotation.set((rand() - 0.5) * 0.5, rand() * 6, (rand() - 0.5) * 0.5);
        group.add(sc);
      }
    } else if (spec.baseKind === 'boiled_dumpling' || spec.baseKind === 'fried_dumpling') {
      const partKey = spec.baseKind === 'boiled_dumpling' ? 'dumpling_boiled' : 'dumpling_fried';
      const count = 6;
      const ringR = container === 'bowl' ? 0.042 : 0.062;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + 0.25;
        const d = this.clonePart(partKey);
        d.position.set(Math.cos(a) * ringR, baseY + 0.004, Math.sin(a) * ringR);
        d.rotation.set(0.10, -a + Math.PI / 2, 0);
        d.scale.setScalar(1.08);
        group.add(d);
      }
      // Center dipping saucer for boiled dumplings (unless cheese covers center!)
      if (spec.baseKind === 'boiled_dumpling' && topping !== 'cheese') {
        const saucer = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.018, 0.012, 16),
          new THREE.MeshStandardMaterial({ color: 0xf4efe5, roughness: 0.22 })
        );
        saucer.position.y = baseY + 0.008;
        group.add(saucer);
        const dip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.017, 0.004, 16), this.vinegarDipMat);
        dip.position.y = baseY + 0.013;
        group.add(dip);
      } else {
        // Extra center crispy dumpling for visual fullness
        const centerD = this.clonePart(partKey);
        centerD.position.set(0, baseY + 0.012, 0);
        centerD.rotation.set(0.15, 0.5, 0.08);
        centerD.scale.setScalar(1.06);
        group.add(centerD);
      }
    }

    // 4. Specialty Creative Topping Layer (Visually transforms traditional -> fusion!)
    const topY = baseY + (spec.baseKind === 'rice' ? 0.048 : 0.024);
    if (topping === 'cheese') {
      const melt = this.clonePart('cheese_melt');
      melt.position.set(0, topY - 0.001, 0);
      melt.scale.set(0.84, 0.62, 0.84);
      group.add(melt);
      // Warm honey-butter sheen + scallion flecks on melted cheese
      const drizzle = new THREE.Mesh(
        new THREE.TorusGeometry(0.032, 0.0032, 8, 22),
        this.honeyGlazeMat
      );
      drizzle.rotation.x = Math.PI / 2;
      drizzle.position.y = topY + 0.008;
      group.add(drizzle);
      this.scatterPart(group, 'scallion_ring', 7, topY + 0.011, 0.046, rand);
    } else if (topping === 'pineapple') {
      // Bright golden pineapple wedges crowning the dish!
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const r = i === 0 ? 0.008 : 0.038 + rand() * 0.014;
        const pin = this.clonePart('pineapple_chunk');
        pin.position.set(Math.cos(a) * r, topY + 0.005 + (i === 0 ? 0.007 : 0), Math.sin(a) * r);
        pin.rotation.set((rand() - 0.5) * 0.5, a + 0.6, (rand() - 0.5) * 0.4);
        pin.scale.setScalar(1.15);
        group.add(pin);
      }
    } else if (topping === 'chili') {
      // Extra glowing red chili oil pools + dried chilies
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
        // Strip mismatched attributes so merge succeeds cleanly
        const keep = new Set(['position', 'normal']);
        for (const attr of Object.keys(g.attributes)) {
          if (!keep.has(attr)) g.deleteAttribute(attr);
        }
        if (!g.attributes.normal) g.computeVertexNormals();
        const arr = buckets.get(mat) ?? [];
        arr.push(g);
        buckets.set(mat, arr);
      }
    });
    const merged = new THREE.Group();
    merged.name = group.name;
    for (const [mat, geos] of buckets.entries()) {
      let totalVerts = 0;
      for (const g of geos) totalVerts += g.attributes.position.count;
      const pos = new Float32Array(totalVerts * 3);
      const nor = new Float32Array(totalVerts * 3);
      let off = 0;
      for (const g of geos) {
        const p = g.attributes.position.array as Float32Array;
        const n = g.attributes.normal.array as Float32Array;
        pos.set(p, off);
        nor.set(n, off);
        off += p.length;
        g.dispose();
      }
      const outGeo = new THREE.BufferGeometry();
      outGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      outGeo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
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
