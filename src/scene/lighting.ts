import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type TimeMode = 'day' | 'night';

export interface LightingRig {
  sunLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  diningLightA: THREE.PointLight;
  diningLightB: THREE.PointLight;
  kitchenLight: THREE.PointLight;
  passLight: THREE.PointLight;
  streetLight: THREE.PointLight;
  signLight: THREE.PointLight;
  setMode: (mode: TimeMode, instant?: boolean) => void;
  setShadowQuality: (high: boolean) => void;
  update: (dt: number) => void;
  getMode: () => TimeMode;
  getBlend: () => number; // 0 = day, 1 = night
}

const DAY_BG = new THREE.Color(0xc2b7a6);
const NIGHT_BG = new THREE.Color(0x181c28);

export function createLightingRig(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer
): LightingRig {
  // Subtle prefiltered IBL so stainless steel, glass, ceramics and wood read with real depth
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.55;
  scene.background = DAY_BG.clone();
  scene.fog = new THREE.FogExp2(DAY_BG.getHex(), 0.011);

  // Main Sun / Moonlight (angled to shine softly through left storefront window & across dining room)
  const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.0);
  sunLight.position.set(-12, 16, 10);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 40;
  sunLight.shadow.camera.left = -11;
  sunLight.shadow.camera.right = 11;
  sunLight.shadow.camera.top = 10;
  sunLight.shadow.camera.bottom = -10;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);

  // Soft cool-sky fill from opposite cutaway side so interior kitchen stays crisp
  const fillLight = new THREE.DirectionalLight(0xdce6f2, 0.58);
  fillLight.position.set(11, 10, 9);
  scene.add(fillLight);

  // Sky / warm-floor bounce hemisphere
  const hemiLight = new THREE.HemisphereLight(0xf6efe2, 0x7e6249, 0.72);
  scene.add(hemiLight);

  // Interior Warm Practical Lights (subtle in day, cozy luminous hero in night!)
  const diningLightA = new THREE.PointLight(0xffcb85, 1.0, 9.5, 1.5);
  diningLightA.position.set(-2.6, 2.35, 0.6);
  scene.add(diningLightA);

  const diningLightB = new THREE.PointLight(0xffcb85, 0.9, 9.0, 1.5);
  diningLightB.position.set(0.6, 2.35, 1.4);
  scene.add(diningLightB);

  // Crisp warm-white kitchen work light under exhaust hood
  const kitchenLight = new THREE.PointLight(0xffebc8, 0.95, 9.5, 1.5);
  kitchenLight.position.set(-0.9, 2.25, -2.85);
  scene.add(kitchenLight);

  // Golden pass-through heat lamps
  const passLight = new THREE.PointLight(0xffb45a, 1.1, 6.0, 1.6);
  passLight.position.set(-1.1, 1.95, -1.25);
  scene.add(passLight);

  // NYC street lamp warm glow on sidewalk
  const streetLight = new THREE.PointLight(0xffcf88, 0.15, 9.0, 1.5);
  streetLight.position.set(-6.9, 3.25, 2.45);
  scene.add(streetLight);

  // Exterior signboard warm wash
  const signLight = new THREE.PointLight(0xffd79b, 0.25, 7.5, 1.5);
  signLight.position.set(-5.95, 3.15, -0.5);
  scene.add(signLight);

  let mode: TimeMode = 'day';
  let currentBlend = 0; // 0 = day, 1 = night
  let targetBlend = 0;

  const daySunColor = new THREE.Color(0xfff0d6);
  const nightMoonColor = new THREE.Color(0x7c97c4);
  const dayHemiSky = new THREE.Color(0xf4ead8);
  const nightHemiSky = new THREE.Color(0x3a486b);
  const dayHemiGround = new THREE.Color(0x7d6148);
  const nightHemiGround = new THREE.Color(0x3b2c22);
  const tmpColor = new THREE.Color();

  function applyBlend(t: number) {
    tmpColor.copy(DAY_BG).lerp(NIGHT_BG, t);
    (scene.background as THREE.Color).copy(tmpColor);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(tmpColor);
      scene.fog.density = THREE.MathUtils.lerp(0.010, 0.014, t);
    }

    scene.environmentIntensity = THREE.MathUtils.lerp(0.62, 0.34, t);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(1.02, 1.14, t);

    sunLight.color.copy(daySunColor).lerp(nightMoonColor, t);
    sunLight.intensity = THREE.MathUtils.lerp(1.98, 0.56, t);
    sunLight.position.set(
      THREE.MathUtils.lerp(-12, -9, t),
      THREE.MathUtils.lerp(16, 14, t),
      THREE.MathUtils.lerp(10, 11, t)
    );

    fillLight.intensity = THREE.MathUtils.lerp(0.56, 0.38, t);
    hemiLight.color.copy(dayHemiSky).lerp(nightHemiSky, t);
    hemiLight.groundColor.copy(dayHemiGround).lerp(nightHemiGround, t);
    hemiLight.intensity = THREE.MathUtils.lerp(0.72, 0.44, t);

    // Night: warm inviting interior + clear kitchen readability (never too dark to play!)
    diningLightA.intensity = THREE.MathUtils.lerp(0.95, 6.2, t);
    diningLightB.intensity = THREE.MathUtils.lerp(0.85, 5.4, t);
    kitchenLight.intensity = THREE.MathUtils.lerp(0.90, 5.8, t);
    passLight.intensity = THREE.MathUtils.lerp(0.95, 4.2, t);
    streetLight.intensity = THREE.MathUtils.lerp(0.05, 6.0, t);
    signLight.intensity = THREE.MathUtils.lerp(0.15, 4.4, t);
  }

  applyBlend(0);

  return {
    sunLight,
    fillLight,
    hemiLight,
    diningLightA,
    diningLightB,
    kitchenLight,
    passLight,
    streetLight,
    signLight,
    setMode(newMode: TimeMode, instant = false) {
      mode = newMode;
      targetBlend = newMode === 'night' ? 1 : 0;
      if (instant) {
        currentBlend = targetBlend;
        applyBlend(currentBlend);
      }
    },
    setShadowQuality(high: boolean) {
      const sz = high ? 2048 : 1024;
      if (sunLight.shadow.mapSize.x !== sz) {
        sunLight.shadow.mapSize.set(sz, sz);
        sunLight.shadow.map?.dispose();
        sunLight.shadow.map = null;
      }
    },
    update(dt: number) {
      if (Math.abs(currentBlend - targetBlend) > 0.001) {
        currentBlend = THREE.MathUtils.lerp(currentBlend, targetBlend, Math.min(1, dt * 4.5));
        if (Math.abs(currentBlend - targetBlend) < 0.002) currentBlend = targetBlend;
        applyBlend(currentBlend);
      }
    },
    getMode: () => mode,
    getBlend: () => currentBlend,
  };
}
