import * as THREE from 'three';
import type { CharacterId } from './assets';

export type CastStyle = '25d' | '3d';

export type StandeePose =
  | 'idle'
  | 'walk'
  | 'sit_wait'
  | 'sit_eat'
  | 'sit_shock'
  | 'sit_yum'
  | 'cook'
  | 'scrub'
  | 'reach'
  | 'carry_walk'
  | 'wait';

export interface Standee25D {
  group: THREE.Group;
  tiltPivot: THREE.Group;
  card: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  height: number;
  curFlip: number;
  targetFlip: number;
  curScaleX: number;
  curScaleY: number;
  curHop: number;
  curLean: number;
}

const CHAR_HEIGHTS: Record<CharacterId, number> = {
  chef: 1.66,
  sous_chef: 1.56,
  waiter: 1.60,
  courier: 1.64,
  customer_a: 1.56,
  customer_b: 1.70,
  customer_c: 1.52,
  customer_d: 1.62,
};

const SPRITE_ASPECT = 512 / 768;

/**
 * Creates a real 3D lit, directional-shadow-casting 2.5D illustrated character standee
 * (inspired by Paper Mario / Cult of the Lamb / Octopath Traveler).
 * Pivot sits strictly at y=0 (soles of shoes) for grounded squash-and-stretch hops & paper-flips.
 */
export function createStandee25D(charId: CharacterId, tex: THREE.Texture): Standee25D {
  const height = CHAR_HEIGHTS[charId] ?? 1.60;
  const width = height * SPRITE_ASPECT;

  const geo = new THREE.PlaneGeometry(width, height);
  // Shift geometry upward so pivot is cleanly grounded at the character's shoes (y=0)
  geo.translate(0, height * 0.5, 0);

  // Use alphaTest (depthWrite=true, transparent=false) so characters NEVER z-sort glitch behind 3D tables/chairs!
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.44,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
    // Balanced self-lit storybook gouache + real scene lighting response (vibrant by day, warm candle-lit by night)
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 0.36,
  });

  const card = new THREE.Mesh(geo, mat);
  card.name = `Standee25D_${charId}`;
  card.castShadow = true;
  card.receiveShadow = false;

  // Custom depth material so directional sunlight casts the character's EXACT illustrated silhouette shadow!
  card.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex,
    alphaTest: 0.44,
  });

  const tiltPivot = new THREE.Group();
  // Slight ergonomic tilt back toward isometric overhead camera so faces read clearly without foreshortening
  tiltPivot.rotation.x = -0.15;
  tiltPivot.add(card);

  const group = new THREE.Group();
  group.name = `StandeeGroup_${charId}`;
  group.add(tiltPivot);

  return {
    group,
    tiltPivot,
    card,
    mat,
    height,
    curFlip: 1,
    targetFlip: 1,
    curScaleX: 1,
    curScaleY: 1,
    curHop: 0,
    curLean: 0,
  };
}

/**
 * Updates 2.5D character Y-billboarding, smooth paper-card facing flip, seated framing,
 * and lively squash-and-stretch animation driven by gameplay pose.
 */
export function updateStandee25D(
  st: Standee25D,
  rootRotY: number,
  camAzimuth: number,
  mode: StandeePose,
  phase: number,
  dt: number
) {
  const lerp = Math.min(1, dt * 13);

  // 1. Cancel parent Y rotation and face the camera horizontally (true Y-axis billboard)
  st.group.rotation.y = camAzimuth - rootRotY;

  // 2. Smooth Paper-Mario flip based on whether character faces camera-left or camera-right
  const fwdX = Math.sin(rootRotY);
  const fwdZ = Math.cos(rootRotY);
  const camRightX = Math.cos(camAzimuth);
  const camRightZ = -Math.sin(camAzimuth);
  const sideDot = fwdX * camRightX + fwdZ * camRightZ;
  if (sideDot > 0.16) st.targetFlip = 1;
  else if (sideDot < -0.16) st.targetFlip = -1;

  st.curFlip = THREE.MathUtils.lerp(st.curFlip, st.targetFlip, Math.min(1, dt * 15));
  const safeFlip = Math.abs(st.curFlip) < 0.06 ? (st.curFlip >= 0 ? 0.06 : -0.06) : st.curFlip;

  // 3. Expressive pose-driven squash/stretch, jaunty walk hop, cooking bounce & seated framing
  const isSeated =
    mode === 'sit_wait' || mode === 'sit_eat' || mode === 'sit_shock' || mode === 'sit_yum';

  let dstScaleX = 1.0;
  let dstScaleY = 1.0;
  let dstHop = 0.0;
  let dstLean = 0.0;

  if (mode === 'walk' || mode === 'carry_walk') {
    const stride = Math.sin(phase);
    const bounce = Math.abs(stride);
    dstHop = bounce * 0.095;
    dstLean = stride * 0.09;
    const sq = Math.cos(phase * 2) * 0.048;
    dstScaleX = 1.0 + sq;
    dstScaleY = 1.0 - sq;
  } else if (mode === 'cook') {
    const beat = Math.sin(phase * 1.5);
    dstHop = Math.abs(beat) * 0.055;
    dstLean = beat * 0.075;
    dstScaleX = 1.0 + Math.cos(phase * 3.0) * 0.04;
    dstScaleY = 1.0 - Math.cos(phase * 3.0) * 0.04;
  } else if (mode === 'scrub') {
    const scrub = Math.sin(phase * 2.2);
    dstHop = Math.abs(scrub) * 0.035;
    dstLean = scrub * 0.12;
    dstScaleX = 1.03;
    dstScaleY = 0.96;
  } else if (mode === 'reach') {
    dstHop = 0.03;
    dstLean = 0.08 * st.targetFlip;
    dstScaleX = 0.96;
    dstScaleY = 1.05;
  } else if (mode === 'sit_shock') {
    const shiv = Math.sin(phase * 3.2);
    dstScaleX = 0.88;
    dstScaleY = 0.89 + Math.abs(shiv) * 0.04;
    dstHop = 0.09 + Math.abs(shiv) * 0.03;
    dstLean = shiv * 0.11;
  } else if (mode === 'sit_yum') {
    const joy = Math.sin(phase * 1.3);
    dstScaleX = 0.93;
    dstScaleY = 0.84 + Math.abs(joy) * 0.05;
    dstHop = Math.abs(joy) * 0.07;
    dstLean = joy * 0.08;
  } else if (mode === 'sit_eat') {
    const chew = Math.sin(phase * 1.4);
    dstScaleX = 0.93;
    dstScaleY = 0.82 + chew * 0.022;
    dstHop = 0.0;
    dstLean = chew * 0.045;
  } else if (isSeated) {
    const breath = Math.sin(phase);
    dstScaleX = 0.93 - breath * 0.012;
    dstScaleY = 0.83 + breath * 0.016;
    dstHop = 0.0;
    dstLean = Math.sin(phase * 0.6) * 0.02;
  } else {
    // idle / wait: gentle living breathing rhythm
    const breath = Math.sin(phase);
    dstScaleX = 1.0 - breath * 0.014;
    dstScaleY = 1.0 + breath * 0.018;
    dstHop = 0.0;
    dstLean = 0.0;
  }

  st.curScaleX = THREE.MathUtils.lerp(st.curScaleX, dstScaleX, lerp);
  st.curScaleY = THREE.MathUtils.lerp(st.curScaleY, dstScaleY, lerp);
  st.curHop = THREE.MathUtils.lerp(st.curHop, dstHop, lerp);
  st.curLean = THREE.MathUtils.lerp(st.curLean, dstLean, lerp);

  st.card.position.y = st.curHop;
  st.card.rotation.z = st.curLean;
  st.card.scale.set(safeFlip * st.curScaleX, st.curScaleY, 1);
}
