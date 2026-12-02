import * as THREE from 'three';

export type ExpressionId = 'happy' | 'mischief' | 'shock' | 'yum' | 'spicy';

export interface ExpressionBank {
  textures: Record<ExpressionId, THREE.CanvasTexture>;
  applyToCharacter: (root: THREE.Object3D, expr: ExpressionId) => void;
}

/**
 * Refined hand-painted miniature figurine facial expressions (semi-realistic scale,
 * soft feathered shading, subtle iris catchlights — zero thick cartoon sticker outlines!).
 */
function drawFace(expr: ExpressionId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Subtle warm watercolor cheek & under-eye shading
  const cheekAlpha = expr === 'spicy' ? 0.36 : expr === 'yum' ? 0.24 : 0.14;
  const drawSoftBlush = (cx: number, cy: number, rx: number, ry: number, col: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(218, 118, 96, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawSoftBlush(150, 292, 52, 34, `rgba(214, 108, 90, ${cheekAlpha})`);
  drawSoftBlush(362, 292, 52, 34, `rgba(214, 108, 90, ${cheekAlpha})`);
  // Subtle warm brow-bridge / eye-socket ambient depth
  drawSoftBlush(184, 232, 38, 22, 'rgba(110, 68, 48, 0.10)');
  drawSoftBlush(328, 232, 38, 22, 'rgba(110, 68, 48, 0.10)');

  const ink = '#2d211b';
  const browCol = '#3b2b22';
  const irisCol = '#3d281c';
  const lipCol = '#a85a4c';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const lx = 186;
  const rx = 326;
  const ey = 236;

  const drawRefinedEye = (ex: number, openH: number, pupilDx = 0, pupilR = 11.5, lidDrop = 0) => {
    // Soft ivory sclera (no heavy bottom border!)
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, 22, openH, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#faf6ee';
    ctx.fill();
    ctx.clip();

    // Rich dark chestnut iris + darker pupil
    ctx.fillStyle = irisCol;
    ctx.beginPath();
    ctx.arc(ex + pupilDx, ey + 1, pupilR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#18110d';
    ctx.beginPath();
    ctx.arc(ex + pupilDx, ey + 1, pupilR * 0.54, 0, Math.PI * 2);
    ctx.fill();

    // Subtle upper eyelid cast shadow across sclera
    if (lidDrop > 0) {
      ctx.fillStyle = 'rgba(72, 48, 36, 0.28)';
      ctx.fillRect(ex - 26, ey - openH - 2, 52, openH * lidDrop);
    }

    // Crisp miniature catchlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + pupilDx - 4.2, ey - 3.6, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Delicate tapered upper lash line ONLY (realistic figurine look)
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(ex - 23, ey + 2);
    ctx.quadraticCurveTo(ex, ey - openH - 4 + lidDrop * 12, ex + 23, ey + 2);
    ctx.stroke();

    // Faint crease fold above eye
    ctx.strokeStyle = 'rgba(78, 52, 38, 0.34)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ex - 16, ey - openH - 7);
    ctx.quadraticCurveTo(ex, ey - openH - 13, ex + 16, ey - openH - 7);
    ctx.stroke();
  };

  if (expr === 'happy') {
    drawRefinedEye(lx, 15, 0, 11.2, 0.15);
    drawRefinedEye(rx, 15, 0, 11.2, 0.15);

    // Soft feathered natural brows
    ctx.strokeStyle = browCol;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(lx - 24, ey - 32);
    ctx.quadraticCurveTo(lx + 2, ey - 41, lx + 22, ey - 33);
    ctx.moveTo(rx - 22, ey - 33);
    ctx.quadraticCurveTo(rx - 2, ey - 41, rx + 24, ey - 32);
    ctx.stroke();

    // Natural warm closed smile with subtle lower lip shadow
    ctx.strokeStyle = lipCol;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(226, 352);
    ctx.quadraticCurveTo(256, 370, 286, 352);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(130, 68, 56, 0.30)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(242, 369);
    ctx.quadraticCurveTo(256, 374, 270, 369);
    ctx.stroke();
  } else if (expr === 'mischief') {
    drawRefinedEye(lx, 11, 5, 10.2, 0.42);
    drawRefinedEye(rx, 11, 5, 10.2, 0.42);

    ctx.strokeStyle = browCol;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(lx - 22, ey - 28);
    ctx.quadraticCurveTo(lx, ey - 44, lx + 22, ey - 32);
    ctx.moveTo(rx - 22, ey - 24);
    ctx.lineTo(rx + 24, ey - 32);
    ctx.stroke();

    // Subtle wry smirk
    ctx.strokeStyle = lipCol;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(224, 356);
    ctx.quadraticCurveTo(260, 368, 292, 344);
    ctx.stroke();
  } else if (expr === 'shock') {
    drawRefinedEye(lx, 21, 0, 8.2, 0.0);
    drawRefinedEye(rx, 21, 0, 8.2, 0.0);

    // Lifted surprised brows
    ctx.strokeStyle = browCol;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(lx - 22, ey - 44);
    ctx.quadraticCurveTo(lx, ey - 58, lx + 22, ey - 44);
    ctx.moveTo(rx - 22, ey - 44);
    ctx.quadraticCurveTo(rx, ey - 58, rx + 22, ey - 44);
    ctx.stroke();

    // Compact surprised open mouth
    ctx.fillStyle = '#7c342b';
    ctx.beginPath();
    ctx.ellipse(256, 362, 16, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = lipCol;
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (expr === 'yum') {
    // Delighted curved smiling eyes (refined, warm, no comic stars!)
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6.2;
    for (const ex of [lx, rx]) {
      ctx.beginPath();
      ctx.moveTo(ex - 22, ey + 4);
      ctx.quadraticCurveTo(ex, ey - 16, ex + 22, ey + 4);
      ctx.stroke();
    }

    ctx.strokeStyle = browCol;
    ctx.lineWidth = 5.8;
    ctx.beginPath();
    ctx.moveTo(lx - 20, ey - 34);
    ctx.quadraticCurveTo(lx, ey - 44, lx + 20, ey - 34);
    ctx.moveTo(rx - 20, ey - 34);
    ctx.quadraticCurveTo(rx, ey - 44, rx + 20, ey - 34);
    ctx.stroke();

    // Warm beaming smile
    ctx.fillStyle = '#993f34';
    ctx.beginPath();
    ctx.moveTo(222, 350);
    ctx.quadraticCurveTo(256, 384, 290, 350);
    ctx.quadraticCurveTo(256, 356, 222, 350);
    ctx.fill();
    ctx.strokeStyle = lipCol;
    ctx.lineWidth = 4;
    ctx.stroke();
  } else {
    // SPICY: squinted wincing eyes + warm flushed cheeks + small puffing mouth
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6.4;
    ctx.beginPath();
    ctx.moveTo(lx - 20, ey - 10);
    ctx.lineTo(lx + 14, ey + 1);
    ctx.lineTo(lx - 18, ey + 12);
    ctx.moveTo(rx + 20, ey - 10);
    ctx.lineTo(rx - 14, ey + 1);
    ctx.lineTo(rx + 18, ey + 12);
    ctx.stroke();

    ctx.strokeStyle = browCol;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(lx - 22, ey - 36);
    ctx.lineTo(lx + 18, ey - 24);
    ctx.moveTo(rx + 22, ey - 36);
    ctx.lineTo(rx - 18, ey - 24);
    ctx.stroke();

    ctx.fillStyle = '#9b3528';
    ctx.beginPath();
    ctx.ellipse(256, 362, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = lipCol;
    ctx.lineWidth = 4;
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
              if (!m.userData._clonedFace) {
                const cloned = (m as THREE.MeshStandardMaterial).clone();
                cloned.userData._clonedFace = true;
                cloned.transparent = true;
                cloned.opacity = 1.0;
                cloned.alphaTest = 0.04;
                cloned.depthWrite = false;
                cloned.polygonOffset = true;
                cloned.polygonOffsetFactor = -2;
                cloned.roughness = 0.62;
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
