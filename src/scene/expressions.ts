import * as THREE from 'three';

export type ExpressionId = 'happy' | 'mischief' | 'shock' | 'yum' | 'spicy';

export interface ExpressionBank {
  textures: Record<ExpressionId, THREE.CanvasTexture>;
  applyToCharacter: (root: THREE.Object3D, expr: ExpressionId) => void;
}

function drawFace(expr: ExpressionId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Remember UV layout on FacePatch:
  // u = 0..1 goes left -> right across the front of the face
  // v = 0..1 goes chin -> forehead (Canvas y = 0 is top/forehead, y = 512 is chin)
  // Soft warm rosy stop-motion clay cheeks
  const cheekColor =
    expr === 'spicy'
      ? 'rgba(220, 52, 34, 0.56)'
      : expr === 'yum'
      ? 'rgba(236, 112, 92, 0.44)'
      : 'rgba(232, 128, 108, 0.28)';

  const drawCheek = (cx: number, cy: number, rx: number, ry: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
    g.addColorStop(0, cheekColor);
    g.addColorStop(1, 'rgba(232, 128, 108, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawCheek(126, 306, 56, 38);
  drawCheek(386, 306, 56, 38);

  const ink = '#271e1a';
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const lx = 172;
  const rx = 340;
  const ey = 236;

  if (expr === 'happy') {
    // Expressive big clay eyes with warm catchlights
    for (const ex of [lx, rx]) {
      ctx.fillStyle = '#fffdf8';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 34, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = ink;
      ctx.stroke();

      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(ex, ey + 2, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 7, ey - 8, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Gentle arched eyebrows
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(lx - 34, ey - 58);
    ctx.quadraticCurveTo(lx, ey - 76, lx + 34, ey - 58);
    ctx.moveTo(rx - 34, ey - 58);
    ctx.quadraticCurveTo(rx, ey - 76, rx + 34, ey - 58);
    ctx.stroke();

    // Warm friendly smile below sculpted nose
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(256, 346, 42, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  } else if (expr === 'mischief') {
    // Playful half-lidded side-glancing eyes (cheeky chef!)
    for (const ex of [lx, rx]) {
      ctx.fillStyle = '#fffdf8';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 6, 34, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = ink;
      ctx.stroke();

      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(ex + 9, ey + 7, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + 4, ey + 1, 5, 0, Math.PI * 2);
      ctx.fill();

      // Heavy mischievous upper eyelid line
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(ex - 38, ey - 6);
      ctx.lineTo(ex + 38, ey - 10);
      ctx.stroke();
    }
    // One raised cheeky brow, one slanted brow
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(lx - 34, ey - 50);
    ctx.quadraticCurveTo(lx, ey - 84, lx + 34, ey - 56);
    ctx.moveTo(rx - 34, ey - 44);
    ctx.lineTo(rx + 36, ey - 58);
    ctx.stroke();

    // Sly crooked smirk!
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(212, 366);
    ctx.quadraticCurveTo(266, 390, 314, 346);
    ctx.stroke();
  } else if (expr === 'shock') {
    // Giant wide stop-motion eyes with tiny trembling pinprick pupils!
    for (const ex of [lx, rx]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 44, 50, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = ink;
      ctx.stroke();

      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(ex, ey, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    // High surprised brows
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(lx - 34, ey - 78);
    ctx.quadraticCurveTo(lx, ey - 104, lx + 34, ey - 76);
    ctx.moveTo(rx - 34, ey - 76);
    ctx.quadraticCurveTo(rx, ey - 104, rx + 34, ey - 78);
    ctx.stroke();

    // Gasping "O" mouth
    ctx.fillStyle = '#7d2922';
    ctx.beginPath();
    ctx.ellipse(256, 376, 28, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Little comic sweat drop on temple
    ctx.fillStyle = '#79bee8';
    ctx.beginPath();
    ctx.moveTo(418, 124);
    ctx.quadraticCurveTo(442, 166, 418, 180);
    ctx.quadraticCurveTo(394, 166, 418, 124);
    ctx.fill();
  } else if (expr === 'yum') {
    // Sparkling golden stars + delighted laughing grin!
    const drawStar = (cx: number, cy: number, outerR: number, innerR: number) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerR;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#f2b738';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = ink;
      ctx.stroke();
    };
    drawStar(lx, ey, 40, 17);
    drawStar(rx, ey, 40, 17);

    // Happy lifted brows
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(lx - 30, ey - 66);
    ctx.quadraticCurveTo(lx, ey - 84, lx + 30, ey - 66);
    ctx.moveTo(rx - 30, ey - 66);
    ctx.quadraticCurveTo(rx, ey - 84, rx + 30, ey - 66);
    ctx.stroke();

    // Big joyful open grin
    ctx.fillStyle = '#a4382c';
    ctx.beginPath();
    ctx.arc(256, 354, 48, 0.04 * Math.PI, 0.96 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = ink;
    ctx.stroke();
    // Little happy tongue
    ctx.fillStyle = '#e88276';
    ctx.beginPath();
    ctx.ellipse(256, 384, 24, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // SPICY! Squeezed > < eyes + flushed wavy mouth!
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(lx - 34, ey - 28);
    ctx.lineTo(lx + 26, ey);
    ctx.lineTo(lx - 34, ey + 28);
    ctx.moveTo(rx + 34, ey - 28);
    ctx.lineTo(rx - 26, ey);
    ctx.lineTo(rx + 34, ey + 28);
    ctx.stroke();

    // Furrowed spicy brows
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(lx - 34, ey - 66);
    ctx.lineTo(lx + 30, ey - 46);
    ctx.moveTo(rx + 34, ey - 66);
    ctx.lineTo(rx - 30, ey - 46);
    ctx.stroke();

    // Wavy panting mouth + tongue out!
    ctx.fillStyle = '#b63122';
    ctx.beginPath();
    ctx.ellipse(256, 376, 40, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.fillStyle = '#f07b72';
    ctx.beginPath();
    ctx.ellipse(270, 396, 20, 24, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createExpressionBank(): ExpressionBank {
  const textures: Record<ExpressionId, THREE.CanvasTexture> = {
    happy: drawFace('happy'),
    mischief: drawFace('mischief'),
    shock: drawFace('shock'),
    yum: drawFace('yum'),
    spicy: drawFace('spicy'),
  };

  return {
    textures,
    applyToCharacter(root: THREE.Object3D, expr: ExpressionId) {
      const tex = textures[expr];
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m, idx) => {
            if (m && m.name.startsWith('mat_face')) {
              // Clone face material once per character instance so each actor has independent expressions!
              if (!m.userData._clonedFace) {
                const cloned = (m as THREE.MeshStandardMaterial).clone();
                cloned.userData._clonedFace = true;
                cloned.transparent = true;
                cloned.opacity = 1.0;
                cloned.alphaTest = 0.05;
                cloned.depthWrite = false;
                cloned.polygonOffset = true;
                cloned.polygonOffsetFactor = -2;
                cloned.roughness = 0.72;
                if (Array.isArray(mesh.material)) {
                  mesh.material[idx] = cloned;
                } else {
                  mesh.material = cloned;
                }
                cloned.map = tex;
                cloned.needsUpdate = true;
              } else {
                const sm = m as THREE.MeshStandardMaterial;
                if (sm.map !== tex) {
                  sm.map = tex;
                  sm.needsUpdate = true;
                }
              }
            }
          });
        }
      });
    },
  };
}
