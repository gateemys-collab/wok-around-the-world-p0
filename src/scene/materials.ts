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
  darkSteel: THREE.MeshStandardMaterial;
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
  nycGradeAMat: THREE.MeshStandardMaterial;
  nycGradeMats: Record<'A' | 'B' | 'C', THREE.MeshStandardMaterial>;
  calendarMat: THREE.MeshStandardMaterial;
  plaqueMat: THREE.MeshStandardMaterial;
  clockFaceMat: THREE.MeshStandardMaterial;
  fridgeNotesMat: THREE.MeshStandardMaterial;
  doormatMat: THREE.MeshStandardMaterial;
  ticketSlipMat: THREE.MeshStandardMaterial;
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

function createChalkboardTexture(fusion = false): THREE.CanvasTexture {
  return makeCanvasTexture(384, 512, (ctx, w, h) => {
    ctx.fillStyle = '#28302c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = fusion ? '#e5aa52' : '#d8cbb0';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    ctx.fillStyle = '#ebd9b4';
    ctx.font = 'bold 32px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(fusion ? '本周特供融合' : '今日主厨推荐', w / 2, 72);
    ctx.font = '600 18px Georgia, serif';
    ctx.fillStyle = fusion ? '#f0b85a' : '#c5b89c';
    ctx.fillText(fusion ? 'NYC FUSION SPECIALS' : "CHEF'S SPECIALS", w / 2, 104);

    ctx.strokeStyle = 'rgba(235,217,180,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(52, 124);
    ctx.lineTo(w - 52, 124);
    ctx.stroke();

    const items = fusion
      ? [
          ['芝士脆饺', 'Crispy Cheddar Jiaozi', '$17'],
          ['菠萝麻婆', 'Pineapple Mapo Tofu', '$18'],
          ['黑巧小笼包', 'Dark Choco Soup Bao', '$19'],
          ['冰火炸馒头', 'Ice Cream Fried Bun', '$18'],
          ['培根枫糖饭', 'Maple Bacon Fried Rice', '$18'],
        ]
      : [
          ['宫保鸡丁', 'Kung Pao Chicken', '$16'],
          ['麻婆豆腐', 'Mapo Tofu', '$14'],
          ['鲜肉水饺', 'Handmade Dumplings', '$13'],
          ['芝士脆饺', 'Crispy Cheddar Jiaozi', '$17'],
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
      ctx.fillStyle = fusion ? '#e9c892' : '#a8b0a8';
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
    // Rich warm taupe-charcoal grout so handmade tiles never read as flat white
    ctx.fillStyle = '#8b877d';
    ctx.fillRect(0, 0, w, h);
    const rows = 12;
    const cols = 6;
    const th = h / rows;
    const tw = w / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (tw / 2);
      // Authentic retro NYC diner/Chinatown kitchen sage-green accent band on row 7!
      const isAccentBand = r === 7;
      for (let c = -1; c <= cols; c++) {
        const x = c * tw + offset + 2.5;
        const y = r * th + 2.5;
        const bw = tw - 5;
        const bh = th - 5;
        const jitter = ((r * 11 + c * 17) % 11) - 5;
        if (isAccentBand) {
          ctx.fillStyle = `rgb(${84 + jitter}, ${112 + jitter}, ${98 + jitter})`;
        } else {
          // Warm handmade celadon-oatmeal ceramic glaze (far richer than sterile white!)
          ctx.fillStyle = `rgb(${208 + jitter}, ${205 + jitter}, ${193 + jitter})`;
        }
        ctx.fillRect(x, y, bw, bh);

        // Subtle kiln-glazed top highlight & bottom bevel shadow
        ctx.fillStyle = 'rgba(255, 250, 238, 0.22)';
        ctx.fillRect(x + 1, y + 1, bw - 2, 4);
        ctx.fillStyle = 'rgba(72, 65, 55, 0.14)';
        ctx.fillRect(x + 1, y + bh - 4, bw - 2, 3);
      }
    }
  });
}

function createNycGradeTexture(grade: 'A' | 'B' | 'C'): THREE.CanvasTexture {
  const accent = grade === 'A' ? '#1e5b96' : grade === 'B' ? '#2c7848' : '#c4791d';
  return makeCanvasTexture(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#f6f2e8';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(14, 14, w - 28, 76);
    ctx.fillStyle = '#f6f2e8';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NYC HEALTH', w / 2, 46);
    ctx.font = '600 13px sans-serif';
    ctx.fillText('SANITARY INSPECTION GRADE', w / 2, 72);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    ctx.fillStyle = accent;
    ctx.font = 'bold 170px Georgia, serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(grade, w / 2, 198);

    ctx.fillStyle = '#5c554c';
    ctx.font = '600 13px sans-serif';
    ctx.fillText('FORTUNE WOK · LOWER EAST SIDE', w / 2, 288);
  });
}

function createCalendarTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 360, (ctx, w, h) => {
    // Classic Chinese red & gold top header + tear-off date pad
    ctx.fillStyle = '#992c21';
    ctx.fillRect(0, 0, w, 130);
    ctx.strokeStyle = '#e0b865';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 10, w - 20, 110);
    ctx.fillStyle = '#f2d38a';
    ctx.font = 'bold 46px "Noto Serif SC", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('大 吉', w / 2, 72);
    ctx.font = '600 16px sans-serif';
    ctx.fillText('招财进宝 · 岁岁平安', w / 2, 104);

    // Tear-off cream calendar page
    ctx.fillStyle = '#f4ebd6';
    ctx.fillRect(10, 134, w - 20, h - 144);
    ctx.strokeStyle = '#b6392a';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 142, w - 36, h - 160);
    ctx.fillStyle = '#a32e22';
    ctx.font = 'bold 104px Georgia, serif';
    ctx.fillText('18', w / 2, 266);
    ctx.fillStyle = '#3c3028';
    ctx.font = '600 20px sans-serif';
    ctx.fillText('宜：爆炒 整活 开张', w / 2, 318);
  });
}

function createPlaqueTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 192, (ctx, w, h) => {
    ctx.fillStyle = '#3a251b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#cda358';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    ctx.fillStyle = '#e8c477';
    ctx.font = 'bold 74px "Noto Serif SC", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('和 气 生 财', w / 2, h / 2 + 4);
    // Tiny red artist chop seal on left
    ctx.fillStyle = '#a83124';
    ctx.fillRect(38, 66, 30, 52);
    ctx.fillStyle = '#f3e5c7';
    ctx.font = 'bold 20px serif';
    ctx.fillText('福', 53, 94);
  });
}

function createClockFaceTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.fillStyle = '#a63427';
    ctx.beginPath();
    ctx.arc(cx, cy, 124, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3ead6';
    ctx.beginPath();
    ctx.arc(cx, cy, 102, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a3028';
    ctx.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r1 = i % 3 === 0 ? 74 : 84;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * 94, cy + Math.sin(a) * 94);
      ctx.stroke();
    }
    // Hands at 12:20 (busy lunch rush!)
    ctx.lineCap = 'round';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 12, cy - 54);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 62, cy + 36);
    ctx.stroke();
    ctx.fillStyle = '#a63427';
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
  });
}

function createFridgeNotesTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 320, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const notes = [
      { x: 16, y: 20, w: 98, h: 98, col: '#f2da78', rot: -0.05, t1: 'PREP LIST', t2: '豆腐x6 菠萝x3' },
      { x: 132, y: 28, w: 96, h: 88, col: '#f0b8a8', rot: 0.06, t1: 'DON\'T FORGET', t2: '芝士拉丝!' },
      { x: 24, y: 148, w: 196, h: 136, col: '#f6f0e2', rot: -0.02, t1: 'TODAY SPECIALS', t2: '1.宫保鸡丁\n2.芝士炸饺\n3.菠萝麻婆' },
    ];
    for (const n of notes) {
      ctx.save();
      ctx.translate(n.x + n.w / 2, n.y + n.h / 2);
      ctx.rotate(n.rot);
      ctx.fillStyle = 'rgba(30,24,18,0.18)';
      ctx.fillRect(-n.w / 2 + 4, -n.h / 2 + 4, n.w, n.h);
      ctx.fillStyle = n.col;
      ctx.fillRect(-n.w / 2, -n.h / 2, n.w, n.h);
      // Magnet pin
      ctx.fillStyle = '#a63427';
      ctx.beginPath();
      ctx.arc(0, -n.h / 2 + 10, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#332820';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(n.t1, 0, -n.h / 2 + 34);
      ctx.font = '600 13px sans-serif';
      n.t2.split('\n').forEach((line, idx) => {
        ctx.fillText(line, 0, -n.h / 2 + 56 + idx * 20);
      });
      ctx.restore();
    }
  });
}

function createDoormatTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(384, 256, (ctx, w, h) => {
    ctx.fillStyle = '#73563c';
    ctx.fillRect(0, 0, w, h);
    // Coir woven texture lines
    ctx.strokeStyle = 'rgba(42, 28, 16, 0.25)';
    ctx.lineWidth = 3;
    for (let y = 6; y < h; y += 8) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#3b281c';
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = '#2c1e15';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('WELCOME', w / 2, 118);
    ctx.fillStyle = '#8b2b20';
    ctx.font = 'bold 34px "Noto Serif SC", serif';
    ctx.fillText('欢 迎 光 临', w / 2, 174);
  });
}

function createTicketSlipTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(128, 192, (ctx, w, h) => {
    ctx.fillStyle = '#f6e6b8';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b23628';
    ctx.fillRect(0, 0, w, 26);
    ctx.fillStyle = '#3c3127';
    for (let y = 44; y < h - 18; y += 22) {
      ctx.fillRect(14, y, w - 28 - ((y * 7) % 34), 7);
    }
  });
}

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const tex = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      const v = 112 + ((y * 37) % 32);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, w, 1);
      // Subtle horizontal brushed sheen streaks
      if (y % 3 === 0) {
        const sx = (y * 53) % w;
        ctx.fillStyle = 'rgba(215, 222, 228, 0.25)';
        ctx.fillRect(sx, y, 72, 1);
      }
    }
  });
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

export function createMaterialBank(): MaterialBank {
  const subwayTex = createSubwayTileTexture();
  subwayTex.wrapS = THREE.RepeatWrapping;
  subwayTex.wrapT = THREE.RepeatWrapping;
  subwayTex.repeat.set(3.2, 1.5);

  const brushedTex = createBrushedMetalTexture();
  const stainlessRough = loadPbrMap('./assets/textures/stainless_rough.jpg', 1.8, 1.8, false);

  return {
    nycBrick: pbrSet('nyc_brick', 3.4, 1.5, { color: 0xc28f7c, roughness: 0.90, normalScale: 0.85 }),
    neighborBrick: pbrSet('nyc_brick', 1.8, 1.7, { color: 0x8a7568, roughness: 0.94, normalScale: 0.72 }),
    woodFloorOak: pbrSet('wood_furniture', 3.8, 3.0, { color: 0xcfa97e, roughness: 0.62, normalScale: 0.38 }),
    terrazzoFloor: pbrSet('dining_terrazzo', 3.8, 3.2, { color: 0xd6c4ad, roughness: 0.56, normalScale: 0.45 }),
    // Authentic warm terracotta-slate NYC commercial kitchen quarry tile!
    kitchenTileFloor: pbrSet('kitchen_tile', 4.2, 2.4, { color: 0xb5a391, roughness: 0.54, normalScale: 0.52 }),
    kitchenWallTile: new THREE.MeshStandardMaterial({
      map: subwayTex,
      roughness: 0.34,
      metalness: 0.05,
    }),
    // Cozy warm toasted-linen plaster wall (no more sterile pale grey!)
    diningWallCream: pbrSet('plaster_wall', 2.4, 1.4, { color: 0xddccb4, roughness: 0.88, normalScale: 0.36 }),
    diningWallCeladon: pbrSet('plaster_wall', 2.4, 1.4, { color: 0xb7c8b6, roughness: 0.86, normalScale: 0.36 }),
    diningWallBrick: pbrSet('nyc_brick', 2.8, 1.4, { color: 0xbc8c79, roughness: 0.90, normalScale: 0.78 }),
    sidewalkConcrete: pbrSet('sidewalk', 2.5, 4.5, { color: 0xbfb9af, roughness: 0.92, normalScale: 0.58 }),
    asphaltRoad: pbrSet('sidewalk', 2.0, 4.0, { color: 0x484b52, roughness: 0.95, normalScale: 0.52 }),
    // Real gunmetal-tinted brushed commercial stainless steel (silky horizontal grain!)
    stainlessSteel: new THREE.MeshStandardMaterial({
      color: 0x9aa4ad,
      bumpMap: brushedTex,
      bumpScale: 0.004,
      roughnessMap: stainlessRough,
      roughness: 0.30,
      metalness: 0.72,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: 0x626c75,
      bumpMap: brushedTex,
      bumpScale: 0.005,
      roughnessMap: stainlessRough,
      roughness: 0.34,
      metalness: 0.76,
    }),
    woodTableOak: pbrSet('wood_furniture', 1.4, 1.4, { color: 0xc29362, roughness: 0.46, normalScale: 0.34 }),
    woodTableWalnut: pbrSet('wood_furniture', 1.4, 1.4, { color: 0x6b4831, roughness: 0.42, normalScale: 0.34 }),
    wainscotWood: pbrSet('wood_furniture', 2.5, 1.0, { color: 0x7e5538, roughness: 0.52, normalScale: 0.34 }),

    plinthWalnut: new THREE.MeshStandardMaterial({ color: 0x35261d, roughness: 0.64, metalness: 0.05 }),
    // Rich dark espresso walnut architectural cross-section cap (frames diorama like a museum miniature!)
    cutawayCap: new THREE.MeshStandardMaterial({ color: 0x3d2f26, roughness: 0.68 }),
    limestone: new THREE.MeshStandardMaterial({ color: 0xbcb09e, roughness: 0.84 }),
    charcoalFrame: new THREE.MeshStandardMaterial({ color: 0x2a2f34, roughness: 0.42, metalness: 0.50 }),
    awningFabric: new THREE.MeshStandardMaterial({ color: 0x2b4b3d, roughness: 0.88 }),
    awningTrim: new THREE.MeshStandardMaterial({ color: 0xe6dcc5, roughness: 0.85 }),
    glassClear: new THREE.MeshPhysicalMaterial({
      color: 0xdff0f5,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      metalness: 0.05,
      reflectivity: 0.85,
      depthWrite: false,
    }),
    brassSatin: new THREE.MeshStandardMaterial({ color: 0xc69d52, roughness: 0.30, metalness: 0.84 }),
    castIron: new THREE.MeshStandardMaterial({ color: 0x282b2f, roughness: 0.48, metalness: 0.74 }),
    hydrantRed: new THREE.MeshStandardMaterial({ color: 0x9b3126, roughness: 0.44, metalness: 0.28 }),
    trashGreen: new THREE.MeshStandardMaterial({ color: 0x354d40, roughness: 0.58, metalness: 0.35 }),
    kraftPaper: new THREE.MeshStandardMaterial({ color: 0xbf9565, roughness: 0.88 }),
    cardboardBox: new THREE.MeshStandardMaterial({ color: 0xb08657, roughness: 0.90 }),
    ceramicWhite: new THREE.MeshStandardMaterial({ color: 0xebe3d4, roughness: 0.24 }),

    riceSackMat: new THREE.MeshStandardMaterial({ map: createRiceSackTexture(), roughness: 0.90 }),
    aFrameMenuMat: new THREE.MeshStandardMaterial({ map: createChalkboardTexture(false), roughness: 0.78 }),
    aFrameMenuFunnyMat: new THREE.MeshStandardMaterial({ map: createChalkboardTexture(true), roughness: 0.78 }),
    wallMenuMat: new THREE.MeshStandardMaterial({ map: createWallMenuTexture(), roughness: 0.65 }),
    artFramePrint1: new THREE.MeshStandardMaterial({ map: createArtPrintTexture(1), roughness: 0.70 }),
    artFramePrint2: new THREE.MeshStandardMaterial({ map: createArtPrintTexture(2), roughness: 0.70 }),
    nycGradeAMat: new THREE.MeshStandardMaterial({ map: createNycGradeTexture('A'), roughness: 0.45 }),
    nycGradeMats: {
      A: new THREE.MeshStandardMaterial({ map: createNycGradeTexture('A'), roughness: 0.45 }),
      B: new THREE.MeshStandardMaterial({ map: createNycGradeTexture('B'), roughness: 0.45 }),
      C: new THREE.MeshStandardMaterial({ map: createNycGradeTexture('C'), roughness: 0.45 }),
    },
    calendarMat: new THREE.MeshStandardMaterial({ map: createCalendarTexture(), roughness: 0.72 }),
    plaqueMat: new THREE.MeshStandardMaterial({ map: createPlaqueTexture(), roughness: 0.42, metalness: 0.14 }),
    clockFaceMat: new THREE.MeshStandardMaterial({ map: createClockFaceTexture(), roughness: 0.35 }),
    fridgeNotesMat: new THREE.MeshStandardMaterial({
      map: createFridgeNotesTexture(),
      transparent: true,
      alphaTest: 0.1,
      roughness: 0.82,
    }),
    doormatMat: new THREE.MeshStandardMaterial({ map: createDoormatTexture(), roughness: 0.96 }),
    ticketSlipMat: new THREE.MeshStandardMaterial({ map: createTicketSlipTexture(), roughness: 0.84 }),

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
