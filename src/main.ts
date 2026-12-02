import * as THREE from 'three';
import './styles.css';
import { createMaterialBank } from './scene/materials';
import { loadAllAssets } from './scene/assets';
import { createLightingRig, type TimeMode } from './scene/lighting';
import { buildRestaurantDiorama } from './scene/diorama';
import { DISH_CATALOG, DishComposer, type ContainerType, type DishId, type ToppingType } from './scene/dishes';
import { AmbientEffects } from './scene/effects';
import { RestaurantSimulation } from './scene/simulation';
import { DishTurntableViewer } from './ui/dishViewer';

type CamPreset = 'overview' | 'kitchen' | 'dining' | 'storefront';

interface CamTarget {
  target: THREE.Vector3;
  distance: number;
  azimuth: number; // radians around Y (default -0.72 rad = front-left cutaway diorama view!)
  polar: number;   // elevation angle from vertical (radians)
}

const CAM_PRESETS: Record<CamPreset, CamTarget> = {
  // Shows BOTH NYC brick storefront on left AND unobstructed dining + open kitchen + cashier!
  overview: {
    target: new THREE.Vector3(-0.35, 0.95, -0.35),
    distance: 16.4,
    azimuth: -0.74,
    polar: 0.96,
  },
  // Crisp close-up into the Semi-Open Chinese Wok Kitchen & Bamboo Steamers
  kitchen: {
    target: new THREE.Vector3(-0.65, 1.05, -3.15),
    distance: 6.4,
    azimuth: -0.32,
    polar: 0.84,
  },
  // Cozy close-up across Dining Tables, Curved Chairs & 3D Served Dishes
  dining: {
    target: new THREE.Vector3(-1.35, 0.78, 0.85),
    distance: 8.6,
    azimuth: -0.62,
    polar: 0.96,
  },
  // Exterior NYC Storefront: Brick Facade, Bilingual Signboard, Awning, Sidewalk & Streetlamp
  storefront: {
    target: new THREE.Vector3(-5.1, 1.45, 0.0),
    distance: 10.6,
    azimuth: -1.16,
    polar: 1.12,
  },
};

async function bootstrap() {
  const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
  const loadOverlay = document.getElementById('loading-overlay')!;
  const loadFill = document.getElementById('loading-fill')!;

  const params = new URLSearchParams(window.location.search);
  const initQuality = params.get('q') === 'low' ? false : true;
  const initTime: TimeMode = params.get('time') === 'night' ? 'night' : 'day';
  const initCam = (params.get('cam') as CamPreset) || 'overview';

  // Renderer setup (Physically credible ACESFilmic + PCFSoftShadowMap)
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  let highQuality = initQuality;
  const applyQuality = (high: boolean) => {
    highQuality = high;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, high ? 2 : 1.15));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  };
  applyQuality(highQuality);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();

  // Narrow-FOV telephoto architectural diorama camera (30 deg eliminates boxy distortion!)
  const camera = new THREE.PerspectiveCamera(
    30,
    window.innerWidth / window.innerHeight,
    0.2,
    80
  );

  const lighting = createLightingRig(scene, renderer);
  lighting.setShadowQuality(highQuality);

  // Load CC0 PBR Materials + Blender GLBs
  loadFill.style.width = '25%';
  const mats = createMaterialBank();
  const assets = await loadAllAssets((r) => {
    loadFill.style.width = `${Math.round(25 + r * 65)}%`;
  });

  const dishComposer = new DishComposer(assets);
  const diorama = buildRestaurantDiorama(mats, assets, dishComposer);
  scene.add(diorama.root);

  const effects = new AmbientEffects();
  scene.add(effects.group);

  const simulation = new RestaurantSimulation(assets, diorama, dishComposer);
  scene.add(simulation.group);

  // Mini 3D Dish Turntable inside drawer
  const dishCanvas = document.getElementById('dish-canvas') as HTMLCanvasElement;
  const dishViewer = new DishTurntableViewer(dishCanvas, dishComposer);

  loadFill.style.width = '100%';
  setTimeout(() => loadOverlay.classList.add('done'), 180);

  // =========================================================
  // DAMPED DIORAMA CAMERA CONTROLLER (Pan + Zoom + Gentle Tilt)
  // =========================================================
  const startPreset = CAM_PRESETS[initCam] ?? CAM_PRESETS.overview;
  const curTarget = startPreset.target.clone();
  const dstTarget = startPreset.target.clone();
  let curDist = startPreset.distance;
  let dstDist = startPreset.distance;
  let curAz = startPreset.azimuth;
  let dstAz = startPreset.azimuth;
  let curPol = startPreset.polar;
  let dstPol = startPreset.polar;

  const updateCameraImmediate = () => {
    const sinP = Math.sin(curPol);
    camera.position.set(
      curTarget.x + Math.sin(curAz) * sinP * curDist,
      curTarget.y + Math.cos(curPol) * curDist,
      curTarget.z + Math.cos(curAz) * sinP * curDist
    );
    camera.lookAt(curTarget);
  };
  updateCameraImmediate();

  const jumpToPreset = (preset: CamPreset, instant = false) => {
    const p = CAM_PRESETS[preset];
    dstTarget.copy(p.target);
    dstDist = p.distance;
    dstAz = p.azimuth;
    dstPol = p.polar;
    if (instant) {
      curTarget.copy(dstTarget);
      curDist = dstDist;
      curAz = dstAz;
      curPol = dstPol;
      updateCameraImmediate();
    }
    document.querySelectorAll<HTMLButtonElement>('[data-cam]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cam === preset);
    });
  };

  // Pointer & Multi-Touch Pan / Gentle Orbit / Pinch Zoom
  const pointers = new Map<number, { x: number; y: number; button: number }>();
  let lastPinchDist = 0;

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button });
    if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      lastPinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;

    if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastPinchDist > 0) {
        dstDist = THREE.MathUtils.clamp(dstDist * (lastPinchDist / dist), 5.6, 22.0);
      }
      lastPinchDist = dist;
      return;
    }

    if (prev.button === 2 || e.shiftKey) {
      // Gentle constrained diorama angle tweak (never reveals unfinished back walls!)
      dstAz = THREE.MathUtils.clamp(dstAz - dx * 0.0045, -1.28, -0.18);
      dstPol = THREE.MathUtils.clamp(dstPol - dy * 0.0035, 0.72, 1.18);
    } else {
      // Pan across ground plane relative to camera heading
      const panScale = curDist * 0.0012;
      const right = new THREE.Vector3(Math.cos(curAz), 0, -Math.sin(curAz));
      const forward = new THREE.Vector3(-Math.sin(curAz), 0, -Math.cos(curAz));
      dstTarget.addScaledVector(right, -dx * panScale);
      dstTarget.addScaledVector(forward, dy * panScale);
      dstTarget.x = THREE.MathUtils.clamp(dstTarget.x, -6.2, 4.5);
      dstTarget.z = THREE.MathUtils.clamp(dstTarget.z, -4.5, 3.5);
    }
  });

  const endPtr = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinchDist = 0;
  };
  canvas.addEventListener('pointerup', endPtr);
  canvas.addEventListener('pointercancel', endPtr);

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      dstDist = THREE.MathUtils.clamp(dstDist + e.deltaY * 0.008, 5.6, 22.0);
    },
    { passive: false }
  );

  // =========================================================
  // HUD STATE & INTERACTION WIRING
  // =========================================================
  let demoRunning = true;
  let paused = false;
  let showBubbles = true;
  let activeDrawerTab: 'dishes' | 'customize' | 'biz' | null = null;

  const btnDay = document.getElementById('btn-day')!;
  const btnNight = document.getElementById('btn-night')!;
  const btnDemo = document.getElementById('btn-demo')!;
  const btnPause = document.getElementById('btn-pause')!;
  const btnBubbles = document.getElementById('btn-bubbles')!;
  const btnQuality = document.getElementById('btn-quality')!;
  const btnClean = document.getElementById('btn-clean')!;
  const btnExitClean = document.getElementById('btn-exit-clean')!;
  const sideDrawer = document.getElementById('side-drawer')!;
  const spatialLayer = document.getElementById('spatial-layer')!;
  const hudTimeLabel = document.getElementById('hud-time-label')!;
  const hudStatusDot = document.getElementById('hud-status-dot')!;
  const hudStatusText = document.getElementById('hud-status-text')!;
  const hudGuestCount = document.getElementById('hud-guest-count')!;
  const hudPerfMini = document.getElementById('hud-perf-mini')!;

  const setTimeMode = (mode: TimeMode, instant = false) => {
    lighting.setMode(mode, instant);
    document.body.dataset.theme = mode;
    btnDay.classList.toggle('active', mode === 'day');
    btnNight.classList.toggle('active', mode === 'night');
    hudTimeLabel.textContent = mode === 'day' ? '纽约下东区 · 午间晴光' : '纽约下东区 · 暖灯晚市';
    if (instant) diorama.setNightFactor(mode === 'night' ? 1 : 0);
  };
  setTimeMode(initTime, true);

  btnDay.addEventListener('click', () => setTimeMode('day'));
  btnNight.addEventListener('click', () => setTimeMode('night'));

  const syncStatusBadge = () => {
    const running = demoRunning && !paused;
    hudStatusDot.classList.toggle('paused', !running);
    hudStatusText.textContent = paused ? '已暂停' : demoRunning ? '营业演示中' : '静态观景';
  };

  btnDemo.addEventListener('click', () => {
    demoRunning = !demoRunning;
    btnDemo.classList.toggle('active', demoRunning);
    btnDemo.textContent = demoRunning ? '▶ 营业' : '▷ 静止';
    syncStatusBadge();
  });

  btnPause.addEventListener('click', () => {
    paused = !paused;
    btnPause.classList.toggle('active', paused);
    btnPause.textContent = paused ? '▶ 继续' : '⏸ 暂停';
    syncStatusBadge();
  });

  btnBubbles.addEventListener('click', () => {
    showBubbles = !showBubbles;
    btnBubbles.classList.toggle('active', showBubbles);
    spatialLayer.classList.toggle('hidden-bubbles', !showBubbles);
  });

  btnQuality.addEventListener('click', () => {
    applyQuality(!highQuality);
    lighting.setShadowQuality(highQuality);
    btnQuality.classList.toggle('active', highQuality);
    btnQuality.textContent = highQuality ? '✦ 高画质' : '○ 低画质';
  });

  const setCleanMode = (clean: boolean) => {
    document.body.classList.toggle('clean-mode', clean);
    btnExitClean.classList.toggle('hidden', !clean);
  };
  btnClean.addEventListener('click', () => setCleanMode(true));
  btnExitClean.addEventListener('click', () => setCleanMode(false));

  // Camera Preset & Zoom Buttons
  document.querySelectorAll<HTMLButtonElement>('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => jumpToPreset(btn.dataset.cam as CamPreset));
  });
  document.getElementById('btn-zoom-in')!.addEventListener('click', () => {
    dstDist = THREE.MathUtils.clamp(dstDist - 2.2, 5.6, 22.0);
  });
  document.getElementById('btn-zoom-out')!.addEventListener('click', () => {
    dstDist = THREE.MathUtils.clamp(dstDist + 2.2, 5.6, 22.0);
  });
  document.getElementById('btn-cam-reset')!.addEventListener('click', () => jumpToPreset('overview'));

  // Right Floating Side Drawer Tabs
  const openDrawer = (tab: 'dishes' | 'customize' | 'biz' | null) => {
    activeDrawerTab = tab;
    sideDrawer.classList.toggle('collapsed', tab === null);
    document.querySelectorAll<HTMLButtonElement>('.dock-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    if (tab) {
      document.querySelectorAll<HTMLButtonElement>('.drawer-tab').forEach((b) => {
        b.classList.toggle('active', b.dataset.tab === tab);
      });
      document.querySelectorAll<HTMLElement>('.tab-pane').forEach((p) => {
        p.classList.toggle('active', p.id === `pane-${tab}`);
      });
    }
  };

  document.querySelectorAll<HTMLButtonElement>('.dock-btn').forEach((b) => {
    b.addEventListener('click', () => {
      const t = b.dataset.tab as 'dishes' | 'customize' | 'biz';
      openDrawer(activeDrawerTab === t ? null : t);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('.drawer-tab').forEach((b) => {
    b.addEventListener('click', () => openDrawer(b.dataset.tab as 'dishes' | 'customize' | 'biz'));
  });
  document.getElementById('btn-drawer-close')!.addEventListener('click', () => openDrawer(null));

  // --- Tab 1: Modular 3D Dish Prototyping ---
  const dishGrid = document.getElementById('dish-preset-grid')!;
  const dishBadge = document.getElementById('dish-type-badge')!;
  const dishNameZh = document.getElementById('dish-name-zh')!;
  const dishNameEn = document.getElementById('dish-name-en')!;
  const dishStyleTag = document.getElementById('dish-style-tag')!;
  const dishShockDots = document.getElementById('dish-shock-dots')!;
  const dishYumDots = document.getElementById('dish-yum-dots')!;
  const dishDesc = document.getElementById('dish-desc')!;

  const makeDots = (n: number) => '●'.repeat(n) + '○'.repeat(Math.max(0, 5 - n));

  const syncDishMeta = (id: DishId) => {
    const spec = DISH_CATALOG.find((d) => d.id === id) ?? DISH_CATALOG[0];
    dishNameZh.textContent = spec.nameZh;
    dishNameEn.textContent = spec.nameEn;
    dishStyleTag.textContent = spec.styleTag;
    dishShockDots.textContent = makeDots(spec.shockLevel);
    dishYumDots.textContent = makeDots(spec.yumLevel);
    dishDesc.textContent = spec.desc;
    dishBadge.textContent = spec.category === 'fusion' ? '创意整活融合' : '传统经典中餐';
    dishBadge.classList.toggle('fusion', spec.category === 'fusion');

    dishGrid.querySelectorAll<HTMLButtonElement>('.dish-card-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.dish === id);
    });
    document.querySelectorAll<HTMLButtonElement>('#mod-container .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.val === dishViewer.currentContainer);
    });
    document.querySelectorAll<HTMLButtonElement>('#mod-topping .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.val === dishViewer.currentTopping);
    });
  };

  DISH_CATALOG.forEach((d) => {
    const btn = document.createElement('button');
    btn.className = 'dish-card-btn';
    btn.dataset.dish = d.id;
    btn.innerHTML = `<strong>${d.nameZh}</strong><span>${d.category === 'fusion' ? '✦ 整活融合' : '经典传统'}</span>`;
    btn.addEventListener('click', () => {
      dishViewer.selectPreset(d.id);
      syncDishMeta(d.id);
    });
    dishGrid.appendChild(btn);
  });
  syncDishMeta('pineapple_mapo_tofu');
  dishViewer.selectPreset('pineapple_mapo_tofu');

  const wireSeg = (containerId: string, onSelect: (val: string) => void) => {
    const rootEl = document.getElementById(containerId)!;
    rootEl.querySelectorAll<HTMLButtonElement>('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        rootEl.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        onSelect(btn.dataset.val!);
      });
    });
  };

  wireSeg('mod-container', (val) => dishViewer.setContainer(val as ContainerType));
  wireSeg('mod-topping', (val) => dishViewer.setTopping(val as ToppingType));

  document.getElementById('btn-serve-dish')!.addEventListener('click', () => {
    simulation.triggerTastingReaction(dishViewer.currentDishId, {
      container: dishViewer.currentContainer,
      topping: dishViewer.currentTopping,
    });
    jumpToPreset('dining');
  });

  // --- Tab 2: Scene Extensibility & Slot Swapping ---
  wireSeg('opt-furniture', (val) => diorama.setFurnitureStyle(val as 'classic' | 'bistro'));
  wireSeg('opt-expansion', (val) => diorama.setExpansion(val === 'expanded'));
  wireSeg('opt-kitchen', (val) => diorama.setKitchenTier(val as 'standard' | 'upgraded'));
  wireSeg('opt-signboard', (val) => diorama.setSignboardStyle(val as 'crimson' | 'walnut' | 'modern'));
  wireSeg('opt-floor', (val) => diorama.setFloorStyle(val as 'oak' | 'terrazzo' | 'tile'));
  wireSeg('opt-wall', (val) => diorama.setWallStyle(val as 'cream' | 'celadon' | 'brick'));

  (document.getElementById('chk-takeout') as HTMLInputElement).addEventListener('change', (e) => {
    diorama.setTakeoutUpgrade((e.target as HTMLInputElement).checked);
  });
  (document.getElementById('chk-decor') as HTMLInputElement).addEventListener('change', (e) => {
    diorama.setDecorLanterns((e.target as HTMLInputElement).checked);
  });
  (document.getElementById('chk-funny-menu') as HTMLInputElement).addEventListener('change', (e) => {
    diorama.setFunnyMenu((e.target as HTMLInputElement).checked);
  });

  // --- Tab 3: Mock Management Tickets Focus Camera ---
  document.querySelectorAll<HTMLButtonElement>('.ticket-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      jumpToPreset(btn.dataset.focus as CamPreset);
    });
  });

  // Optional URL auto-open tab / clean mode
  const urlTab = params.get('tab') as 'dishes' | 'customize' | 'biz' | null;
  if (urlTab) openDrawer(urlTab);
  if (params.get('clean') === '1') setCleanMode(true);

  // =========================================================
  // SPATIAL BUBBLE PROJECTOR
  // =========================================================
  const bubbleEls = new Map<string, HTMLDivElement>();
  const projVec = new THREE.Vector3();

  const updateSpatialBubbles = () => {
    if (!showBubbles) return;
    const data = simulation.getSpatialBubbles();
    const seen = new Set<string>();
    const w = window.innerWidth;
    const h = window.innerHeight;

    for (const item of data) {
      seen.add(item.id);
      let el = bubbleEls.get(item.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'spatial-bubble';
        spatialLayer.appendChild(el);
        bubbleEls.set(item.id, el);
      }
      projVec.copy(item.worldPos).project(camera);
      if (projVec.z > 1 || projVec.z < -1) {
        el.style.opacity = '0';
        continue;
      }
      const sx = (projVec.x * 0.5 + 0.5) * w;
      const sy = (-projVec.y * 0.5 + 0.5) * h;
      el.style.left = `${sx.toFixed(1)}px`;
      el.style.top = `${sy.toFixed(1)}px`;
      el.style.opacity = '1';
      el.className = `spatial-bubble${item.mood && item.mood !== 'normal' ? ` mood-${item.mood}` : ''}`;
      el.innerHTML = `${item.spinning ? '<span class="ring-mini"></span>' : `<span>${item.icon}</span>`}<span>${item.text}</span>`;
    }
    for (const [id, el] of bubbleEls.entries()) {
      if (!seen.has(id)) {
        el.remove();
        bubbleEls.delete(id);
      }
    }
  };

  // =========================================================
  // RESIZE & MAIN LOOP + PERFORMANCE TELEMETRY
  // =========================================================
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applyQuality(highQuality);
  });

  const perfFps = document.getElementById('perf-fps')!;
  const perfCalls = document.getElementById('perf-calls')!;
  const perfTris = document.getElementById('perf-tris')!;
  const perfRes = document.getElementById('perf-res')!;

  let lastTime = performance.now();
  let frameCount = 0;
  let fpsAccum = 0;
  let measuredFps = 60;
  let manualRender = params.get('manual') === '1';

  const renderFrame = (rawDt: number) => {
    const k = manualRender ? 1 : Math.min(1, rawDt * 8.5);
    curTarget.lerp(dstTarget, k);
    curDist = THREE.MathUtils.lerp(curDist, dstDist, k);
    curAz = THREE.MathUtils.lerp(curAz, dstAz, k);
    curPol = THREE.MathUtils.lerp(curPol, dstPol, k);
    updateCameraImmediate();

    lighting.update(rawDt);
    diorama.setNightFactor(lighting.getBlend());

    const simDt = paused ? 0 : rawDt;
    effects.update(simDt, demoRunning);
    simulation.update(simDt, demoRunning);

    renderer.render(scene, camera);
    updateSpatialBubbles();
    dishViewer.render(rawDt, activeDrawerTab === 'dishes');

    const fpsStr = `${Math.round(measuredFps)} FPS`;
    hudPerfMini.textContent = fpsStr;
    hudGuestCount.textContent = `在店顾客 ${simulation.getGuestCount()}`;
    perfFps.textContent = fpsStr;
    perfCalls.textContent = `${renderer.info.render.calls}`;
    perfTris.textContent = `${renderer.info.render.triangles.toLocaleString()}`;
    perfRes.textContent = `${window.innerWidth}×${window.innerHeight} @${renderer.getPixelRatio().toFixed(1)}x`;
  };

  // Test & Screenshot Automation Hook (read-only metrics + deterministic state helpers)
  (window as unknown as Record<string, unknown>).__WOK_P0__ = {
    setTimeMode: (m: TimeMode) => setTimeMode(m, true),
    setPreset: (c: CamPreset) => jumpToPreset(c, true),
    openDrawer: (t: 'dishes' | 'customize' | 'biz' | null) => openDrawer(t),
    setCleanMode,
    setManualRender: (v: boolean) => {
      manualRender = v;
    },
    renderOnce: (dt = 0.033) => {
      renderFrame(dt);
    },
    stepSim: (steps: number, dt = 0.05) => {
      for (let i = 0; i < steps; i++) {
        effects.update(dt, demoRunning);
        simulation.update(dt, demoRunning);
      }
      renderFrame(0.016);
    },
    triggerTaste: (id: DishId) => {
      simulation.triggerTastingReaction(id);
    },
    setFunnyMenu: (v: boolean) => diorama.setFunnyMenu(v),
    benchmarkFrames: (n = 5) => {
      const times: number[] = [];
      for (let i = 0; i < n; i++) {
        const t0 = performance.now();
        renderFrame(0.033);
        const t1 = performance.now();
        times.push(t1 - t0);
      }
      const avgMs = times.reduce((a, b) => a + b, 0) / times.length;
      measuredFps = avgMs > 0 ? 1000 / avgMs : 60;
      renderFrame(0.016);
      return {
        avgFrameMs: Math.round(avgMs * 10) / 10,
        fps: Math.round(measuredFps * 10) / 10,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        width: window.innerWidth,
        height: window.innerHeight,
        pixelRatio: renderer.getPixelRatio(),
        highQuality,
      };
    },
    selectDish: (id: DishId) => {
      dishViewer.selectPreset(id);
      syncDishMeta(id);
    },
    applyUpgradeShowcase: () => {
      diorama.setFurnitureStyle('bistro');
      diorama.setExpansion(true);
      diorama.setKitchenTier('upgraded');
      diorama.setSignboardStyle('modern');
      diorama.setFloorStyle('terrazzo');
      diorama.setWallStyle('celadon');
    },
    getMetrics: () => ({
      fps: Math.round(measuredFps * 10) / 10,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      width: window.innerWidth,
      height: window.innerHeight,
      pixelRatio: renderer.getPixelRatio(),
      highQuality,
    }),
  };

  if (manualRender) {
    renderFrame(0.016);
  }

  const animate = (now: number) => {
    requestAnimationFrame(animate);
    if (manualRender) return;
    const rawDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    renderFrame(rawDt);

    frameCount += 1;
    fpsAccum += rawDt;
    if (fpsAccum >= 0.5) {
      measuredFps = frameCount / fpsAccum;
      frameCount = 0;
      fpsAccum = 0;
    }
  };

  requestAnimationFrame(animate);
}

bootstrap();
