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

function createSoftSteamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 252, 245, 0.55)');
  grad.addColorStop(0.55, 'rgba(248, 244, 236, 0.22)');
  grad.addColorStop(1, 'rgba(248, 244, 236, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AmbientEffects {
  public group = new THREE.Group();
  private puffs: SteamPuff[] = [];
  private flameMeshes: THREE.Mesh[] = [];
  private flameLight: THREE.PointLight;
  private steamTex: THREE.CanvasTexture;
  private time = 0;

  constructor() {
    this.group.name = 'AmbientEffects';
    this.steamTex = createSoftSteamTexture();

    // Subtle warm-amber wok flame glow light (restrained, realistic cooking feel)
    this.flameLight = new THREE.PointLight(0xff8e36, 1.35, 3.2, 1.8);
    this.flameLight.position.set(-1.35, 1.02, -3.55);
    this.group.add(this.flameLight);

    // Burner flame rings (inner blue jet + soft amber rim)
    this.addBurnerFlame(new THREE.Vector3(-1.35, 0.90, -3.55), 0.14);
    this.addBurnerFlame(new THREE.Vector3(-0.55, 0.90, -3.55), 0.12);

    // Restrained steam emitters: active left wok + bamboo steamer stack
    this.addSteamEmitter(new THREE.Vector3(-1.35, 1.08, -3.55), 6, 0.26, 0.24);
    this.addSteamEmitter(new THREE.Vector3(1.05, 1.24, -3.65), 5, 0.22, 0.20);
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

    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.022, 8, 20),
      outerMat
    );
    outer.rotation.x = Math.PI / 2;
    outer.position.copy(pos);
    this.group.add(outer);
    this.flameMeshes.push(outer);

    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.72, 0.015, 8, 18),
      innerMat
    );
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
        driftX: ((i % 2 === 0 ? 1 : -1) * 0.045) + (i * 0.008),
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

    if (active) {
      // Gentle realistic burner flicker
      const flick = 0.88 + 0.14 * Math.sin(this.time * 17.3) + 0.08 * Math.cos(this.time * 29.1);
      this.flameLight.intensity = 1.25 * flick;
      this.flameMeshes.forEach((m, i) => {
        const s = 0.94 + 0.09 * Math.sin(this.time * (14 + i * 3.7) + i);
        m.scale.set(s, s, 1 + 0.25 * Math.sin(this.time * 19 + i));
      });
    }

    // Soft rising steam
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
  }
}
