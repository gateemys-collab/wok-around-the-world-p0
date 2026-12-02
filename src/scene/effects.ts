import * as THREE from 'three';

interface SteamPuff {
  sprite: THREE.Sprite;
  origin: THREE.Vector3;
  age: number;
  life: number;
  speed: number;
  driftX: number;
  driftZ: number;
  baseScale: number;
}

export type BurstKind = 'suds' | 'wokhei' | 'sizzle' | 'tea' | 'frost' | 'coins';

interface BurstParticle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  gravity: number;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
}

function createRadialTexture(inner: string, mid: string, edge: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1, edge);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBubbleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(24, 24, 2, 32, 32, 28);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.55, 'rgba(170, 228, 252, 0.55)');
  grad.addColorStop(0.85, 'rgba(120, 200, 242, 0.78)');
  grad.addColorStop(1, 'rgba(120, 200, 242, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(32, 32, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(22, 21, 5.5, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AmbientEffects {
  public group = new THREE.Group();
  private puffs: SteamPuff[] = [];
  private bursts: BurstParticle[] = [];
  private flameMeshes: THREE.Mesh[] = [];
  private flameLight: THREE.PointLight;
  private steamTex: THREE.CanvasTexture;
  private bubbleTex: THREE.CanvasTexture;
  private flameTex: THREE.CanvasTexture;
  private coinTex: THREE.CanvasTexture;
  private frostTex: THREE.CanvasTexture;
  private time = 0;
  private wokFlash = 0;

  constructor() {
    this.group.name = 'AmbientEffects';
    this.steamTex = createRadialTexture(
      'rgba(255, 252, 245, 0.58)',
      'rgba(248, 244, 236, 0.24)',
      'rgba(248, 244, 236, 0.0)'
    );
    this.bubbleTex = createBubbleTexture();
    this.flameTex = createRadialTexture(
      'rgba(255, 252, 210, 0.95)',
      'rgba(255, 148, 42, 0.78)',
      'rgba(230, 56, 20, 0.0)'
    );
    this.coinTex = createRadialTexture(
      'rgba(255, 248, 190, 1.0)',
      'rgba(242, 184, 52, 0.85)',
      'rgba(242, 184, 52, 0.0)'
    );
    this.frostTex = createRadialTexture(
      'rgba(235, 250, 255, 0.85)',
      'rgba(155, 220, 246, 0.45)',
      'rgba(155, 220, 246, 0.0)'
    );

    // Subtle warm-amber wok flame glow light
    this.flameLight = new THREE.PointLight(0xff8e36, 1.35, 3.6, 1.7);
    this.flameLight.position.set(-1.35, 1.06, -3.55);
    this.group.add(this.flameLight);

    // Burner flame rings (inner blue jet + soft amber rim)
    this.addBurnerFlame(new THREE.Vector3(-1.35, 0.90, -3.55), 0.14);
    this.addBurnerFlame(new THREE.Vector3(-0.55, 0.90, -3.55), 0.12);

    // Restrained steam emitters: active left wok + bamboo steamer stack
    this.addSteamEmitter(new THREE.Vector3(-1.35, 1.08, -3.55), 6, 0.26, 0.24);
    this.addSteamEmitter(new THREE.Vector3(1.05, 1.24, -3.65), 5, 0.22, 0.20);
  }

  public emitBurst(kind: BurstKind, origin: THREE.Vector3) {
    if (kind === 'wokhei') this.wokFlash = 1.0;
    else if (kind === 'sizzle') this.wokFlash = Math.max(this.wokFlash, 0.5);

    const cfg: Record<
      BurstKind,
      {
        tex: THREE.CanvasTexture;
        count: number;
        spread: number;
        vyMin: number;
        vyMax: number;
        grav: number;
        life: number;
        s0: number;
        s1: number;
        add?: boolean;
      }
    > = {
      suds: { tex: this.bubbleTex, count: 14, spread: 0.72, vyMin: 0.65, vyMax: 1.45, grav: -0.35, life: 0.95, s0: 0.12, s1: 0.26 },
      wokhei: { tex: this.flameTex, count: 18, spread: 0.85, vyMin: 1.2, vyMax: 2.5, grav: -0.6, life: 0.72, s0: 0.22, s1: 0.56, add: true },
      sizzle: { tex: this.flameTex, count: 10, spread: 0.75, vyMin: 0.9, vyMax: 1.85, grav: -2.4, life: 0.55, s0: 0.14, s1: 0.24, add: true },
      tea: { tex: this.steamTex, count: 10, spread: 0.32, vyMin: 0.45, vyMax: 0.95, grav: 0.1, life: 1.15, s0: 0.16, s1: 0.42 },
      frost: { tex: this.frostTex, count: 12, spread: 0.65, vyMin: 0.35, vyMax: 1.05, grav: -0.25, life: 0.9, s0: 0.18, s1: 0.48 },
      coins: { tex: this.coinTex, count: 12, spread: 1.1, vyMin: 1.4, vyMax: 2.4, grav: -3.8, life: 0.78, s0: 0.16, s1: 0.1, add: true },
    };

    const c = cfg[kind];
    for (let i = 0; i < c.count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: c.tex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: c.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const sp = new THREE.Sprite(mat);
      const ang = (i / c.count) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
      const spd = (0.25 + Math.random() * 0.75) * c.spread;
      sp.position.set(
        origin.x + (Math.random() - 0.5) * 0.22,
        origin.y + (Math.random() - 0.5) * 0.1,
        origin.z + (Math.random() - 0.5) * 0.22
      );
      sp.scale.set(c.s0, c.s0, 1);
      this.group.add(sp);
      this.bursts.push({
        sprite: sp,
        vel: new THREE.Vector3(
          Math.cos(ang) * spd,
          c.vyMin + Math.random() * (c.vyMax - c.vyMin),
          Math.sin(ang) * spd
        ),
        gravity: c.grav,
        age: 0,
        life: c.life * (0.78 + Math.random() * 0.44),
        startScale: c.s0,
        endScale: c.s1,
      });
    }
  }

  private addBurnerFlame(pos: THREE.Vector3, radius: number) {
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff9d3b,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x5db6ff,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const outer = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.022, 8, 20), outerMat);
    outer.rotation.x = Math.PI / 2;
    outer.position.copy(pos);
    this.group.add(outer);
    this.flameMeshes.push(outer);

    const inner = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.72, 0.015, 8, 18), innerMat);
    inner.rotation.x = Math.PI / 2;
    inner.position.copy(pos).add(new THREE.Vector3(0, -0.005, 0));
    this.group.add(inner);
    this.flameMeshes.push(inner);
  }

  private addSteamEmitter(
    origin: THREE.Vector3,
    count: number,
    baseScale: number,
    speed: number
  ) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.steamTex,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      this.group.add(sp);
      const life = 2.0 + (i % 3) * 0.45;
      this.puffs.push({
        sprite: sp,
        origin: origin.clone(),
        age: (i / count) * life,
        life,
        speed,
        driftX: (i % 2 === 0 ? 1 : -1) * 0.045 + i * 0.008,
        driftZ: 0.025,
        baseScale,
      });
    }
  }

  public setCookingActive(active: boolean) {
    this.flameLight.visible = active;
    this.flameMeshes.forEach((m) => (m.visible = active));
  }

  public update(dt: number, active: boolean) {
    this.time += dt;
    this.setCookingActive(active);

    if (this.wokFlash > 0) this.wokFlash = Math.max(0, this.wokFlash - dt * 1.8);

    if (active) {
      const flick = 0.88 + 0.14 * Math.sin(this.time * 17.3) + 0.08 * Math.cos(this.time * 29.1);
      this.flameLight.intensity = (1.25 + this.wokFlash * 2.8) * flick;
      this.flameMeshes.forEach((m, i) => {
        const boost = 1 + this.wokFlash * 0.55;
        const s = (0.94 + 0.09 * Math.sin(this.time * (14 + i * 3.7) + i)) * boost;
        m.scale.set(s, s, (1 + 0.25 * Math.sin(this.time * 19 + i)) * boost);
      });
    }

    // Soft rising ambient steam
    for (const p of this.puffs) {
      p.age += dt;
      if (p.age >= p.life) p.age -= p.life;
      const t = p.age / p.life;
      const alpha = active ? Math.sin(t * Math.PI) * 0.34 : 0.0;
      (p.sprite.material as THREE.SpriteMaterial).opacity = alpha;
      p.sprite.position.set(
        p.origin.x + Math.sin(this.time * 1.4 + t * 4.0) * 0.03 + p.driftX * t,
        p.origin.y + t * p.speed * 2.2,
        p.origin.z + p.driftZ * t
      );
      const sc = p.baseScale * (0.55 + t * 1.15);
      p.sprite.scale.set(sc, sc, 1);
    }

    // Dynamic interactive particle bursts (suds, wok-hei flames, tea steam, frost, coins)
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      if (b.age >= b.life) {
        this.group.remove(b.sprite);
        (b.sprite.material as THREE.SpriteMaterial).dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      const t = b.age / b.life;
      b.vel.y += b.gravity * dt;
      b.sprite.position.addScaledVector(b.vel, dt);
      const sc = THREE.MathUtils.lerp(b.startScale, b.endScale, t);
      b.sprite.scale.set(sc, sc, 1);
      (b.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * (1 - t);
    }
  }
}
