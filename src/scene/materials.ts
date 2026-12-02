import * as THREE from 'three';

export interface MaterialBank {
  // PBR Poly Haven CC0 Materials
  nycBrick: THREE.MeshStandardMaterial;
  neighborBrick: THREE.MeshStandardMaterial;
  woodFloorOak: THREE.MeshStandardMaterial;
  terrazzoFloor: THREE.MeshStandardMaterial;
  kitchenTileFloor: THREE.MeshStandardMaterial;
  kitchenWallTile: THREE.MeshStandardMaterial;
  diningWallCream: THREE.MeshStandardMaterial;
  diningWallCeladon: THREE.MeshStandardMaterial;
  diningWallBrick: THREE.MeshStandardMaterial;
  sidewalkConcrete: THREE.MeshStandardMaterial;
  asphaltRoad: THREE.MeshStandardMaterial;
  stainlessSteel: THREE.MeshStandardMaterial;
  woodTableOak: THREE.MeshStandardMaterial;
  woodTableWalnut: THREE.MeshStandardMaterial;
  wainscotWood: THREE.MeshStandardMaterial;
  // Architectural & Prop Materials
  plinthWalnut: THREE.MeshStandardMaterial;
  cutawayCap: THREE.MeshStandardMaterial;
  limestone: THREE.MeshStandardMaterial;
  charcoalFrame: THREE.MeshStandardMaterial;
  awningFabric: THREE.MeshStandardMaterial;
  awningTrim: THREE.MeshStandardMaterial;
  glassClear: THREE.MeshPhysicalMaterial;
  brassSatin: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  hydrantRed: THREE.MeshStandardMaterial;
  trashGreen: THREE.MeshStandardMaterial;
  kraftPaper: THREE.MeshStandardMaterial;
  cardboardBox: THREE.MeshStandardMaterial;
  ceramicWhite: THREE.MeshStandardMaterial;
  riceSackMat: THREE.MeshStandardMaterial;
  aFrameMenuMat: THREE.MeshStandardMaterial;
  aFrameMenuFunnyMat: THREE.MeshStandardMaterial;
  wallMenuMat: THREE.MeshStandardMaterial;
  artFramePrint1: THREE.MeshStandardMaterial;
  artFramePrint2: THREE.MeshStandardMaterial;
  // Swappable Signboard Materials
  signCrimson: THREE.MeshStandardMaterial;
  signWalnut: THREE.MeshStandardMaterial;
  signModern: THREE.MeshStandardMaterial;
}

const loader = new THREE.TextureLoader();

function loadPbrMap(path: string, repeatX: number, repeatY: number, isColor: boolean): THREE.Texture {
  const tex = loader.load(path);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return tex;
}

function pbrSet(
  role: string,
  rx: number,
  ry: number,
  opts: {
    color?: number;
    roughness?: number;
    metalness?: number;
    normalScale?: number;
  } = {}
): THREE.MeshStandardMaterial {
  const base = `./assets/textures/${role}`;
  return new THREE.MeshStandardMaterial({
    map: loadPbrMap(`${base}_diff.jpg`, rx, ry, true),
    normalMap: loadPbrMap(`${base}_nor.jpg`, rx, ry, false),
    normalScale: new THREE.Vector2(opts.normalScale ?? 0.65, opts.normalScale ?? 0.65),
    roughnessMap: loadPbrMap(`${base}_rough.jpg`, rx, ry, false),
    color: opts.color ?? 0xffffff,
    roughness: opts.roughness ?? 0.9,
    metalness: opts.metalness ?? 0.0,
  });
}

function makeCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createSignTexture(style: 'crimson' | 'walnut' | 'modern'): THREE.CanvasTexture {
  return makeCanvasTexture(1024, 256, (ctx, w, h) => {
    if (style === 'crimson') {
      ctx.fillStyle = '#73261f';
      ctx.fillRect(0, 0, w, h);
      // subtle wood/lacquer grain
      ctx.strokeStyle = 'rgba(255,220,175,0.06)';
      for (let i = 0; i < 24; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * 11);
        ctx.lineTo(w, i * 11 + 4);
        ctx.stroke();
      }
      ctx.strokeStyle = '#d8b26e';
      ctx.lineWidth = 8;
      ctx.strokeRect(18, 18, w - 36, h - 36);
      ctx.lineWidth = 2;
      ctx.strokeRect(30, 30, w - 60, h - 60);

      // Seal badge on left
      ctx.fillStyle = '#d8b26e';
      ctx.fillRect(62, 68, 92, 92);
      ctx.fillStyle = '#73261f';
      ctx.font = 'bold 58px "Noto Serif SC", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('福', 108, 117);

      ctx.fillStyle = '#f6e7c6';
      ctx.font = 'bold 96px "Noto Serif SC", Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText('福 临 门', 190, 114);

      ctx.fillStyle = '#e7cf9d';
      ctx.font = '600 34px Georgia, serif';
      ctx.fillText('FORTUNE WOK  ·  CHINESE KITCHEN', 194, 188);
    } else if (style === 'walnut') {
      ctx.fillStyle = '#3b281d';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,235,205,0.05)';
      for (let i = 0; i < 30; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * 9);
        ctx.lineTo(w, i * 9);
        ctx.stroke();
      }
      ctx.strokeStyle = '#c89e57';
      ctx.lineWidth = 6;
      ctx.strokeRect(16, 16, w - 32, h - 32);

      ctx.fillStyle = '#dfb870';
      ctx.font = 'bold 92px "Noto Serif SC", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('福 临 门 小 馆', w / 2, 102);

      ctx.fillStyle = '#d7c39d';
      ctx.font = '500 32px Georgia, serif';
      ctx.fillText('FORTUNE WOK  ·  EST. NYC', w / 2, 184);
    } else {
      // Warm cream backlit architectural lightbox
      ctx.fillStyle = '#f3ebd8';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#2c3034';
      ctx.lineWidth = 14;
      ctx.strokeRect(10, 10, w - 20, h - 20);

      // Red square seal
      ctx.fillStyle = '#a23225';
      ctx.fillRect(72, 66, 98, 98);
      ctx.fillStyle = '#f9f2e4';
      ctx.font = 'bold 62px "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('福', 121, 117);

      ctx.fillStyle = '#25211e';
      ctx.font = 'bold 90px "Noto Serif SC", serif';
      ctx.textAlign = 'left';
      ctx.fillText('福临门', 202, 110);

      ctx.fillStyle = '#9a3629';
      ctx.font = '700 40px "Noto Sans SC", sans-serif';
      ctx.fillText('FORTUNE WOK', 515, 112);

      ctx.fillStyle = '#5c5146';
      ctx.font = '500 26px sans-serif';
      ctx.fillText('HANDMADE DUMPLINGS · WOK CLASSICS · TAKEOUT', 204, 184);
    }
  });
}

function createChalkboardTexture(funny = false): THREE.CanvasTexture {
  return makeCanvasTexture(384, 512, (ctx, w, h) => {
    ctx.fillStyle = '#28302c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = funny ? '#e5aa52' : '#d8cbb0';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    ctx.fillStyle = '#ebd9b4';
    ctx.font = 'bold 32px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(funny ? '老板瞎翻译菜单' : '今日主厨推荐', w / 2, 72);
    ctx.font = '600 18px Georgia, serif';
    ctx.fillStyle = funny ? '#f0b85a' : '#c5b89c';
    ctx.fillText(funny ? 'LOST IN TRANSLATION' : "CHEF'S SPECIALS", w / 2, 104);

    ctx.strokeStyle = 'rgba(235,217,180,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(52, 124);
    ctx.lineTo(w - 52, 124);
    ctx.stroke();

    const items = funny
      ? [
          ['夫妻肺片', 'Husband & Wife Lung Slices', '$15'],
          ['蚂蚁上树', 'Ants Climbing a Tree', '$13'],
          ['菠萝麻婆豆腐', 'Pineapple Mapo Chaos', '$15'],
          ['芝士炸饺子', 'Illegal Cheese Jiaozi', '$13'],
          ['巧克力小笼包', 'Betrayal Soup Bao', '$14'],
        ]
      : [
          ['宫保鸡丁', 'Kung Pao Chicken', '$16'],
          ['麻婆豆腐', 'Mapo Tofu', '$14'],
          ['手包水饺', 'Pork Dumplings', '$12'],
          ['芝士炸饺子', 'Cheese Fried Jiaozi', '$13'],
          ['蛋炒饭', 'Wok Egg Fried Rice', '$12'],
        ];
    let y = 172;
    for (const [zh, en, price] of items) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f2ead8';
      ctx.font = '600 23px sans-serif';
      ctx.fillText(zh, 34, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#e4b35d';
      ctx.fillText(price, w - 34, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = funny ? '#e9c892' : '#a8b0a8';
      ctx.font = '400 15px sans-serif';
      ctx.fillText(en, 34, y + 22);
      y += 62;
    }
  });
}

function createWallMenuTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(768, 384, (ctx, w, h) => {
    ctx.fillStyle = '#efe5d1';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#7b5336';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = '#b4926c';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    ctx.fillStyle = '#8b2e23';
    ctx.font = 'bold 42px "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText('福临门菜单 · HOUSE MENU', w / 2, 78);

    const cols = [
      ['宫保鸡丁  $16', '麻婆豆腐  $14', '家常蛋炒饭  $12', '鲜肉水饺  $12'],
      ['芝士炸饺子  $13', '菠萝麻婆豆腐  $15', '小笼包  $11', '乌龙热茶  $4'],
    ];
    ctx.font = '600 26px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#332820';
    ctx.textAlign = 'left';
    cols.forEach((col, ci) => {
      const x = ci === 0 ? 64 : 412;
      col.forEach((line, li) => {
        ctx.fillText(line, x, 146 + li * 52);
      });
    });
  });
}

function createArtPrintTexture(variant: 1 | 2): THREE.CanvasTexture {
  return makeCanvasTexture(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#f0e6d2';
    ctx.fillRect(0, 0, w, h);
    if (variant === 1) {
      // Minimalist ink mountains & sun
      ctx.fillStyle = '#b54636';
      ctx.beginPath();
      ctx.arc(178, 92, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c6a63';
      ctx.beginPath();
      ctx.moveTo(20, 250);
      ctx.lineTo(95, 130);
      ctx.lineTo(160, 215);
      ctx.lineTo(210, 155);
      ctx.lineTo(240, 250);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3c4540';
      ctx.beginPath();
      ctx.moveTo(15, 275);
      ctx.lineTo(125, 175);
      ctx.lineTo(242, 275);
      ctx.closePath();
      ctx.fill();
    } else {
      // Cozy stylized steam bowl poster
      ctx.fillStyle = '#38574c';
      ctx.beginPath();
      ctx.arc(128, 190, 62, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#d79e4b';
      ctx.fillRect(66, 176, 124, 14);
      ctx.strokeStyle = '#735a44';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(150, 170);
      ctx.lineTo(210, 118);
      ctx.moveTo(160, 174);
      ctx.lineTo(222, 134);
      ctx.stroke();
      ctx.fillStyle = '#9c3629';
      ctx.font = 'bold 28px "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.fillText('烟火人间', 128, 86);
    }
  });
}

function createRiceSackTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#dfd4be';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9c3428';
    ctx.fillRect(0, 28, w, 26);
    ctx.fillRect(0, h - 42, w, 18);
    ctx.fillStyle = '#395d47';
    ctx.font = 'bold 34px "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText('香 米', w / 2, 128);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('JASMINE RICE', w / 2, 166);
    ctx.fillStyle = '#6f614d';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('25 LB / 11.3 KG', w / 2, 198);
  });
}

function createSubwayTileTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#c2bcb0';
    ctx.fillRect(0, 0, w, h);
    const rows = 12;
    const cols = 6;
    const th = h / rows;
    const tw = w / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (tw / 2);
      for (let c = -1; c <= cols; c++) {
        const shade = 240 + ((r * 7 + c * 13) % 9) - 4;
        ctx.fillStyle = `rgb(${shade}, ${shade - 2}, ${shade - 8})`;
        ctx.fillRect(c * tw + offset + 3, r * th + 3, tw - 6, th - 6);
      }
    }
  });
}

export function createMaterialBank(): MaterialBank {
  const subwayTex = createSubwayTileTexture();
  subwayTex.wrapS = THREE.RepeatWrapping;
  subwayTex.wrapT = THREE.RepeatWrapping;
  subwayTex.repeat.set(3, 1.6);

  return {
    nycBrick: pbrSet('nyc_brick', 3.4, 1.5, { color: 0xc89a87, roughness: 0.90, normalScale: 0.80 }),
    neighborBrick: pbrSet('nyc_brick', 1.8, 1.7, { color: 0x948073, roughness: 0.94, normalScale: 0.7 }),
    woodFloorOak: pbrSet('wood_furniture', 3.8, 3.0, { color: 0xd6b58f, roughness: 0.62, normalScale: 0.35 }),
    terrazzoFloor: pbrSet('dining_terrazzo', 3.8, 3.2, { color: 0xe0d2be, roughness: 0.56, normalScale: 0.45 }),
    kitchenTileFloor: pbrSet('kitchen_tile', 4.0, 2.2, { color: 0xe6e3dc, roughness: 0.48, normalScale: 0.45 }),
    kitchenWallTile: new THREE.MeshStandardMaterial({
      map: subwayTex,
      roughness: 0.28,
      metalness: 0.04,
    }),
    diningWallCream: pbrSet('plaster_wall', 2.4, 1.4, { color: 0xf0e7d8, roughness: 0.88, normalScale: 0.32 }),
    diningWallCeladon: pbrSet('plaster_wall', 2.4, 1.4, { color: 0xc5d3c5, roughness: 0.86, normalScale: 0.32 }),
    diningWallBrick: pbrSet('nyc_brick', 2.8, 1.4, { color: 0xc29583, roughness: 0.90, normalScale: 0.75 }),
    sidewalkConcrete: pbrSet('sidewalk', 2.5, 4.5, { color: 0xcbc6bd, roughness: 0.92, normalScale: 0.55 }),
    asphaltRoad: pbrSet('sidewalk', 2.0, 4.0, { color: 0x4f5258, roughness: 0.95, normalScale: 0.5 }),
    stainlessSteel: new THREE.MeshStandardMaterial({
      color: 0xd8dfe4,
      normalMap: loadPbrMap('./assets/textures/stainless_nor.jpg', 1.6, 1.6, false),
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughnessMap: loadPbrMap('./assets/textures/stainless_rough.jpg', 1.6, 1.6, false),
      roughness: 0.34,
      metalness: 0.46,
    }),
    woodTableOak: pbrSet('wood_furniture', 1.4, 1.4, { color: 0xc99c6e, roughness: 0.46, normalScale: 0.32 }),
    woodTableWalnut: pbrSet('wood_furniture', 1.4, 1.4, { color: 0x735038, roughness: 0.42, normalScale: 0.32 }),
    wainscotWood: pbrSet('wood_furniture', 2.5, 1.0, { color: 0x8b6244, roughness: 0.52, normalScale: 0.32 }),

    plinthWalnut: new THREE.MeshStandardMaterial({ color: 0x3b2c23, roughness: 0.64, metalness: 0.05 }),
    cutawayCap: new THREE.MeshStandardMaterial({ color: 0xd9cfc0, roughness: 0.78 }),
    limestone: new THREE.MeshStandardMaterial({ color: 0xc7bdad, roughness: 0.84 }),
    charcoalFrame: new THREE.MeshStandardMaterial({ color: 0x2c3135, roughness: 0.42, metalness: 0.48 }),
    awningFabric: new THREE.MeshStandardMaterial({ color: 0x2d4e40, roughness: 0.88 }),
    awningTrim: new THREE.MeshStandardMaterial({ color: 0xece3d0, roughness: 0.85 }),
    glassClear: new THREE.MeshPhysicalMaterial({
      color: 0xdff0f5,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      metalness: 0.05,
      reflectivity: 0.85,
      depthWrite: false,
    }),
    brassSatin: new THREE.MeshStandardMaterial({ color: 0xc8a258, roughness: 0.32, metalness: 0.82 }),
    castIron: new THREE.MeshStandardMaterial({ color: 0x2b2e32, roughness: 0.50, metalness: 0.72 }),
    hydrantRed: new THREE.MeshStandardMaterial({ color: 0x9b3126, roughness: 0.44, metalness: 0.28 }),
    trashGreen: new THREE.MeshStandardMaterial({ color: 0x354d40, roughness: 0.58, metalness: 0.35 }),
    kraftPaper: new THREE.MeshStandardMaterial({ color: 0xc39c6e, roughness: 0.88 }),
    cardboardBox: new THREE.MeshStandardMaterial({ color: 0xb78f60, roughness: 0.90 }),
    ceramicWhite: new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.22 }),

    riceSackMat: new THREE.MeshStandardMaterial({ map: createRiceSackTexture(), roughness: 0.90 }),
    aFrameMenuMat: new THREE.MeshStandardMaterial({ map: createChalkboardTexture(false), roughness: 0.78 }),
    aFrameMenuFunnyMat: new THREE.MeshStandardMaterial({ map: createChalkboardTexture(true), roughness: 0.78 }),
    wallMenuMat: new THREE.MeshStandardMaterial({ map: createWallMenuTexture(), roughness: 0.65 }),
    artFramePrint1: new THREE.MeshStandardMaterial({ map: createArtPrintTexture(1), roughness: 0.70 }),
    artFramePrint2: new THREE.MeshStandardMaterial({ map: createArtPrintTexture(2), roughness: 0.70 }),

    signCrimson: new THREE.MeshStandardMaterial({
      map: createSignTexture('crimson'),
      roughness: 0.38,
      metalness: 0.12,
    }),
    signWalnut: new THREE.MeshStandardMaterial({
      map: createSignTexture('walnut'),
      roughness: 0.44,
      metalness: 0.15,
    }),
    signModern: new THREE.MeshStandardMaterial({
      map: createSignTexture('modern'),
      roughness: 0.32,
      emissive: new THREE.Color(0xfff1d2),
      emissiveIntensity: 0.18,
    }),
  };
}
