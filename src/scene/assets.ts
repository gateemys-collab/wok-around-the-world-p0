import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type CharacterId =
  | 'chef'
  | 'sous_chef'
  | 'waiter'
  | 'courier'
  | 'customer_a'
  | 'customer_b'
  | 'customer_c'
  | 'customer_d';

export interface AssetBank {
  chars: Record<CharacterId, THREE.Group>;
  charSprites: Record<CharacterId, THREE.Texture>;
  props: {
    chairClassic: THREE.Group;
    chairBistro: THREE.Group;
    wokHero: THREE.Group;
    steamerHero: THREE.Group;
    pendantLamp: THREE.Group;
    luckyCat: THREE.Group;
  };
  dishParts: Record<string, THREE.Object3D>;
}

function prepShadows(root: THREE.Object3D) {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
}

export async function loadAllAssets(onProgress?: (ratio: number) => void): Promise<AssetBank> {
  const loader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();
  const charIds: CharacterId[] = [
    'chef',
    'sous_chef',
    'waiter',
    'courier',
    'customer_a',
    'customer_b',
    'customer_c',
    'customer_d',
  ];
  const propKeys = [
    ['chairClassic', './assets/models/props/chair_classic.glb'],
    ['chairBistro', './assets/models/props/chair_bistro.glb'],
    ['wokHero', './assets/models/props/wok_hero.glb'],
    ['steamerHero', './assets/models/props/steamer_hero.glb'],
    ['pendantLamp', './assets/models/props/pendant_lamp.glb'],
    ['luckyCat', './assets/models/props/lucky_cat.glb'],
  ] as const;

  const total = charIds.length * 2 + propKeys.length + 1;
  let loaded = 0;
  const tick = () => {
    loaded += 1;
    onProgress?.(loaded / total);
  };

  const loadGlb = (url: string) =>
    new Promise<THREE.Group>((resolve, reject) => {
      loader.load(
        url,
        (gltf) => {
          prepShadows(gltf.scene);
          tick();
          resolve(gltf.scene);
        },
        undefined,
        reject
      );
    });

  const loadSprite = (url: string) =>
    new Promise<THREE.Texture>((resolve, reject) => {
      texLoader.load(
        url,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          tex.generateMipmaps = true;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tick();
          resolve(tex);
        },
        undefined,
        reject
      );
    });

  const [charScenes, spriteTextures, propScenes, dishPartsScene] = await Promise.all([
    Promise.all(charIds.map((id) => loadGlb(`./assets/models/chars/${id}.glb`))),
    Promise.all(charIds.map((id) => loadSprite(`./assets/sprites/chars/${id}.png`))),
    Promise.all(propKeys.map(([, url]) => loadGlb(url))),
    loadGlb('./assets/models/props/dish_parts.glb'),
  ]);

  const chars = {} as Record<CharacterId, THREE.Group>;
  const charSprites = {} as Record<CharacterId, THREE.Texture>;
  charIds.forEach((id, i) => {
    chars[id] = charScenes[i];
    charSprites[id] = spriteTextures[i];
  });

  const props = {
    chairClassic: propScenes[0],
    chairBistro: propScenes[1],
    wokHero: propScenes[2],
    steamerHero: propScenes[3],
    pendantLamp: propScenes[4],
    luckyCat: propScenes[5],
  };

  const dishParts: Record<string, THREE.Object3D> = {};
  dishPartsScene.children.forEach((child) => {
    const cleanName = child.name.replace(/\.\d+$/, '');
    dishParts[cleanName] = child;
  });

  return { chars, charSprites, props, dishParts };
}
