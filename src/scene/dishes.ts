import * as THREE from 'three';
import type { AssetBank } from './assets';

export type DishId =
  | 'kung_pao'
  | 'mapo_tofu'
  | 'egg_fried_rice'
  | 'boiled_dumplings'
  | 'cheese_fried_dumplings'
  | 'pineapple_mapo_tofu'
  | 'choco_xiaolongbao'
  | 'icecream_mantou';

export type ContainerType = 'plate' | 'bowl' | 'slate';
export type ToppingType = 'none' | 'cheese' | 'pineapple' | 'chili';

export interface DishSpec {
  id: DishId;
  nameZh: string;
  nameEn: string;
  category: 'traditional' | 'fusion';
  styleTag: string;
  desc: string;
  shockLevel: number; // 1-5 文化冲击度
  yumLevel: number;   // 1-5 真香上头度
  shockQuote: string;
  yumQuote: string;
  defaultContainer: ContainerType;
  defaultTopping: ToppingType;
  sauceColor: number;
  sauceOpacity: number;
  baseKind:
    | 'kung_pao'
    | 'mapo'
    | 'rice'
    | 'boiled_dumpling'
    | 'fried_dumpling'
    | 'choco_bao'
    | 'icecream_mantou';
}

export const DISH_CATALOG: DishSpec[] = [
  {
    id: 'kung_pao',
    nameZh: '宫保鸡丁',
    nameEn: 'Kung Pao Chicken',
    category: 'traditional',
    styleTag: '经典热炒盘',
    desc: '酱色油亮鸡丁搭配脆香花生、干红辣椒段与青葱，稳住海外街区口碑的王牌川菜。',
    shockLevel: 1,
    yumLevel: 5,
    shockQuote: '哇，这锅气直接飘到门口了！',
    yumQuote: '花生配嫩鸡丁太下饭了！',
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
    shockLevel: 2,
    yumLevel: 5,
    shockQuote: '看起来红彤彤的…应该不算太辣吧？',
    yumQuote: '嘶哈——麻得嘴唇跳舞，但停不下来！',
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
    shockLevel: 1,
    yumLevel: 4,
    shockQuote: '简单一碗蛋炒饭，居然这么香？',
    yumQuote: '粒粒分明，像外婆在灶台炒的味道！',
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
    shockLevel: 1,
    yumLevel: 5,
    shockQuote: '白白胖胖的月牙饺子！',
    yumQuote: '皮薄馅大，蘸醋绝了！',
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
    styleTag: '海外人气邪修',
    desc: '外皮酥脆金黄的炸饺子，豪横浇上厚实拉丝车打芝士与葱花——传统派摇头，老外抢着拍照！',
    shockLevel: 4,
    yumLevel: 5,
    shockQuote: '往饺子上浇厚芝士？！老板你认真的？',
    yumQuote: '可恶…拉丝配脆皮怎么这么上头？！',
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
    styleTag: '整活反击料理',
    desc: '在传统麻辣红油豆腐上狠狠叠加明亮金黄菠萝角，甜酸爆汁碰撞花椒麻香，意大利人与四川人同时陷入沉思。',
    shockLevel: 5,
    yumLevel: 4,
    shockQuote: '等等！麻婆豆腐里那是菠萝？！我奶奶要气醒了！',
    yumQuote: '救命…甜酸解辣，居然莫名其妙有点真香？！',
    defaultContainer: 'bowl',
    defaultTopping: 'pineapple',
    sauceColor: 0xb12914,
    sauceOpacity: 0.95,
    baseKind: 'mapo',
  },
  {
    id: 'choco_xiaolongbao',
    nameZh: '巧克力流心小笼包',
    nameEn: 'Molten Chocolate Xiaolongbao',
    category: 'fusion',
    styleTag: '甜品界叛徒',
    desc: '中式捏褶小笼包顶着爆浆黑巧熔岩与薄荷点缀，咬开瞬间颠覆纽约客对点心的认知。',
    shockLevel: 5,
    yumLevel: 5,
    shockQuote: '小笼包里流出来的不是肉汤，是黑巧克力？！',
    yumQuote: '热乎乎的爆浆可可！立刻发视频上热搜！',
    defaultContainer: 'slate',
    defaultTopping: 'none',
    sauceColor: 0x3b1e14,
    sauceOpacity: 0.0,
    baseKind: 'choco_bao',
  },
  {
    id: 'icecream_mantou',
    nameZh: '冰激凌炸馒头配辣焦糖',
    nameEn: 'Ice Cream Fried Mantou w/ Chili Caramel',
    category: 'fusion',
    styleTag: '冰火整活王',
    desc: '滚烫金黄炸馒头顶着一大球香草冰激凌，再偷偷淋一圈微辣焦糖老干妈酱——冰火两重天！',
    shockLevel: 5,
    yumLevel: 5,
    shockQuote: '炸馒头夹冰激凌还淋辣椒焦糖？！这是黑暗料理吧！',
    yumQuote: '冰火甜辣三重暴击……老板，打包两份带走！',
    defaultContainer: 'slate',
    defaultTopping: 'none',
    sauceColor: 0xc2541c,
    sauceOpacity: 0.0,
    baseKind: 'icecream_mantou',
  },
];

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
  private caramelChiliMat: THREE.MeshStandardMaterial;

  constructor(assets: AssetBank) {
    this.assets = assets;
    this.vinegarDipMat = new THREE.MeshStandardMaterial({ color: 0x3a140d, roughness: 0.12, metalness: 0.05 });
    this.chiliOilMat = new THREE.MeshStandardMaterial({ color: 0xb82412, roughness: 0.14, metalness: 0.06 });
    this.honeyGlazeMat = new THREE.MeshStandardMaterial({ color: 0xd98a22, roughness: 0.16, metalness: 0.04 });
    this.caramelChiliMat = new THREE.MeshStandardMaterial({ color: 0xb84618, roughness: 0.14, metalness: 0.06 });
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

    // 2. Sauce Puddle Layer
    if (spec.sauceOpacity > 0 || topping === 'chili') {
      const sColor = topping === 'chili' ? 0xb52211 : spec.sauceColor;
      const sauceMat = new THREE.MeshStandardMaterial({ color: sColor, roughness: 0.15, metalness: 0.06 });
      const puddleR = container === 'bowl' ? 0.074 : 0.076;
      const puddle = new THREE.Mesh(new THREE.CylinderGeometry(puddleR, puddleR * 0.92, 0.006, 22), sauceMat);
      puddle.position.y = baseY + (container === 'bowl' ? 0.014 : 0.002);
      group.add(puddle);
    }

    // 3. Core Dish Ingredient Layer
    if (spec.baseKind === 'kung_pao') {
      for (let i = 0; i < 16; i++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * spreadR * 0.85;
        const p = this.clonePart('chicken_chunk');
        p.position.set(Math.cos(a) * r, baseY + 0.006 + (1 - r / spreadR) * 0.020, Math.sin(a) * r);
        p.rotation.set((rand() - 0.5) * 0.7, rand() * Math.PI * 2, (rand() - 0.5) * 0.7);
        p.scale.setScalar(0.95 + rand() * 0.35);
        group.add(p);
      }
      for (let i = 0; i < 11; i++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * spreadR * 0.9;
        const n = this.clonePart('peanut_piece');
        n.position.set(Math.cos(a) * r, baseY + 0.016 + (1 - r / spreadR) * 0.018, Math.sin(a) * r);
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
      this.scatterPart(group, 'scallion_ring', 9, baseY + 0.029, spreadR * 0.68, rand);
    } else if (spec.baseKind === 'mapo') {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + rand() * 0.35;
        const r = i < 4 ? 0.016 : 0.036 + rand() * 0.024;
        const tf = this.clonePart('tofu_cube');
        tf.position.set(Math.cos(a) * r, baseY + 0.013 + (i < 4 ? 0.010 : 0.002), Math.sin(a) * r);
        tf.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI, (rand() - 0.5) * 0.35);
        tf.scale.setScalar(0.9 + rand() * 0.25);
        group.add(tf);
      }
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
      const mound = this.clonePart('rice_mound');
      mound.position.y = baseY + (container === 'bowl' ? 0.006 : 0.0);
      mound.scale.setScalar(container === 'bowl' ? 1.05 : 1.12);
      group.add(mound);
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
        const centerD = this.clonePart(partKey);
        centerD.position.set(0, baseY + 0.012, 0);
        centerD.rotation.set(0.15, 0.5, 0.08);
        centerD.scale.setScalar(1.06);
        group.add(centerD);
      }
    } else if (spec.baseKind === 'choco_bao') {
      // 5 Pleated Xiaolongbao buns with glossy molten dark chocolate oozing out the top!
      const positions = [
        [0, 0],
        [-0.056, -0.026],
        [0.056, -0.026],
        [-0.048, 0.036],
        [0.048, 0.036],
      ];
      positions.forEach(([bx, bz], i) => {
        const bun = this.clonePart('bao_bun');
        bun.position.set(bx, baseY, bz);
        bun.scale.setScalar(1.12);
        group.add(bun);

        const choco = this.clonePart('choco_drop');
        choco.position.set(bx, baseY + 0.034, bz);
        choco.scale.set(1.15, 1.0, 1.15);
        group.add(choco);
        if (i === 0) {
          // Tiny mint/scallion green leaf pop on center bao!
          const leaf = this.clonePart('scallion_ring');
          leaf.position.set(bx + 0.008, baseY + 0.044, bz);
          leaf.scale.setScalar(1.4);
          group.add(leaf);
        }
      });
    } else if (spec.baseKind === 'icecream_mantou') {
      // 2 Golden crispy fried mantou buns topped with creamy vanilla ice cream scoops & glossy spicy caramel!
      for (const mx of [-0.048, 0.048]) {
        const bun = this.clonePart('mantou_bun');
        bun.position.set(mx, baseY, 0);
        bun.rotation.y = mx < 0 ? 0.14 : -0.16;
        group.add(bun);

        const scoop = this.clonePart('icecream_scoop');
        scoop.position.set(mx, baseY + 0.036, 0);
        scoop.scale.setScalar(0.95);
        group.add(scoop);

        // Glossy spicy-caramel ring drizzle over ice cream!
        const drizzle = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0038, 8, 18), this.caramelChiliMat);
        drizzle.rotation.x = Math.PI / 2;
        drizzle.position.set(mx, baseY + 0.068, 0);
        group.add(drizzle);

        const chili = this.clonePart('chili_piece');
        chili.position.set(mx + 0.005, baseY + 0.084, 0.003);
        chili.scale.setScalar(0.75);
        group.add(chili);
      }
    }

    // 4. Specialty Creative Topping Layer
    const topY = baseY + (spec.baseKind === 'rice' ? 0.048 : spec.baseKind === 'icecream_mantou' ? 0.056 : 0.024);
    if (topping === 'cheese') {
      const melt = this.clonePart('cheese_melt');
      melt.position.set(0, topY - 0.001, 0);
      melt.scale.set(0.84, 0.62, 0.84);
      group.add(melt);
      const drizzle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0032, 8, 22), this.honeyGlazeMat);
      drizzle.rotation.x = Math.PI / 2;
      drizzle.position.y = topY + 0.008;
      group.add(drizzle);
      this.scatterPart(group, 'scallion_ring', 7, topY + 0.011, 0.046, rand);
    } else if (topping === 'pineapple') {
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
