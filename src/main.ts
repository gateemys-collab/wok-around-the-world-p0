import * as THREE from 'three';
import './styles.css';
import { createMaterialBank } from './scene/materials';
import { loadAllAssets } from './scene/assets';
import { createLightingRig, type TimeMode } from './scene/lighting';
import { buildRestaurantDiorama, type StationHit } from './scene/diorama';
import {
  DISH_CATALOG,
  DishComposer,
  FUSION_BASES,
  FUSION_METHODS,
  FUSION_TWISTS,
  STOCK_CATALOG,
  evaluateFusionRecipe,
  getDishFlavorProfile,
  type BaseKind,
  type DishId,
  type MethodKind,
  type RecipeDef,
  type StockKey,
  type TwistKind,
} from './scene/dishes';
import { AmbientEffects } from './scene/effects';
import {
  RestaurantSimulation,
  type SousRole,
  type StationAction,
  type WaiterRole,
} from './scene/simulation';
import { DishTurntableViewer } from './ui/dishViewer';
import { renderIcon, type IconKey } from './ui/icons';
import { sfx } from './audio/sfx';

type CamPreset = 'overview' | 'kitchen' | 'dining' | 'storefront' | 'market';

interface CamTarget {
  target: THREE.Vector3;
  distance: number;
  azimuth: number;
  polar: number;
}

// Tuned overview camera: crisp unobstructed sightline to 3D Sink, Fridge, Woks, Pass & all Tables!
const CAM_PRESETS: Record<CamPreset, CamTarget> = {
  overview: {
    target: new THREE.Vector3(-0.55, 0.92, -0.55),
    distance: 15.8,
    azimuth: -0.56,
    polar: 0.87,
  },
  kitchen: {
    target: new THREE.Vector3(-1.35, 1.05, -3.25),
    distance: 6.8,
    azimuth: -0.26,
    polar: 0.82,
  },
  dining: {
    target: new THREE.Vector3(-1.35, 0.78, 0.85),
    distance: 8.6,
    azimuth: -0.62,
    polar: 0.96,
  },
  storefront: {
    target: new THREE.Vector3(-4.8, 1.35, 1.15),
    distance: 12.2,
    azimuth: -0.92,
    polar: 1.06,
  },
  market: {
    target: new THREE.Vector3(-8.4, 1.05, 0.55),
    distance: 19.6,
    azimuth: -0.68,
    polar: 0.95,
  },
};

function hydrateStaticIcons() {
  document.querySelectorAll<HTMLElement>('[data-ico]').forEach((el) => {
    const key = el.dataset.ico as IconKey;
    const size = Number(el.dataset.icoSize || '15');
    el.innerHTML = renderIcon(key, size);
  });
}

async function bootstrap() {
  hydrateStaticIcons();

  const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
  const loadOverlay = document.getElementById('loading-overlay')!;
  const loadFill = document.getElementById('loading-fill')!;

  const params = new URLSearchParams(window.location.search);
  const initQuality = params.get('q') === 'low' ? false : true;
  const initTime: TimeMode = params.get('time') === 'night' ? 'night' : 'day';
  const initCam = (params.get('cam') as CamPreset) || 'overview';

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
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.2, 80);

  const lighting = createLightingRig(scene, renderer);
  lighting.setShadowQuality(highQuality);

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

  const simulation = new RestaurantSimulation(assets, diorama, dishComposer, effects);
  scene.add(simulation.group);

  const dishCanvas = document.getElementById('dish-canvas') as HTMLCanvasElement;
  const dishViewer = new DishTurntableViewer(dishCanvas, dishComposer);

  loadFill.style.width = '100%';
  setTimeout(() => loadOverlay.classList.add('done'), 180);

  // =========================================================
  // DAMPED DIORAMA CAMERA CONTROLLER + DIRECT 3D RAYCAST CLICKING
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

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pick3DStation = (clientX: number, clientY: number): StationHit | null => {
    ndc.x = (clientX / window.innerWidth) * 2 - 1;
    ndc.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const targets = [...diorama.interactiveTargets, ...simulation.getCharacterHitTargets()];
    const hits = raycaster.intersectObjects(targets, true);
    for (const h of hits) {
      if (!h.object.visible) continue;
      let cur: THREE.Object3D | null = h.object;
      let hidden = false;
      while (cur) {
        if (!cur.visible) {
          hidden = true;
          break;
        }
        cur = cur.parent;
      }
      if (hidden) continue;
      const hit = h.object.userData.stationHit as StationHit | undefined;
      if (hit) return hit;
    }
    return null;
  };

  const pointers = new Map<
    number,
    { x: number; y: number; startX: number; startY: number; moved: number; button: number }
  >();
  let lastPinchDist = 0;
  let lastHoverCheck = 0;

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerleave', () => {
    diorama.setHoverHighlight(null);
    canvas.style.cursor = 'grab';
  });
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    diorama.setHoverHighlight(null);
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      moved: 0,
      button: e.button,
    });
    if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      lastPinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) {
      // Hover feedback: highlight interactive 3D tables, customers, courier, sink, fridge, woks!
      if (pointers.size === 0 && simulation.mode === 'service') {
        const now = performance.now();
        if (now - lastHoverCheck > 45) {
          lastHoverCheck = now;
          const hit = pick3DStation(e.clientX, e.clientY);
          const info = hit ? simulation.getHitHoverInfo(hit) : null;
          diorama.setHoverHighlight(info?.pos ?? null, info?.radius);
          canvas.style.cursor = info ? 'pointer' : 'grab';
        }
      }
      return;
    }
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;
    prev.moved += Math.hypot(dx, dy);

    if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastPinchDist > 0) {
        dstDist = THREE.MathUtils.clamp(dstDist * (lastPinchDist / dist), 5.6, 27.5);
      }
      lastPinchDist = dist;
      return;
    }

    if (prev.moved < 4) return;

    if (prev.button === 2 || e.shiftKey) {
      dstAz = THREE.MathUtils.clamp(dstAz - dx * 0.0045, -1.28, -0.18);
      dstPol = THREE.MathUtils.clamp(dstPol - dy * 0.0035, 0.72, 1.18);
    } else {
      const panScale = curDist * 0.0012;
      const right = new THREE.Vector3(Math.cos(curAz), 0, -Math.sin(curAz));
      const forward = new THREE.Vector3(-Math.sin(curAz), 0, -Math.cos(curAz));
      dstTarget.addScaledVector(right, -dx * panScale);
      dstTarget.addScaledVector(forward, dy * panScale);
      dstTarget.x = THREE.MathUtils.clamp(dstTarget.x, -13.8, 4.5);
      dstTarget.z = THREE.MathUtils.clamp(dstTarget.z, -4.8, 5.6);
    }
  });

  const endPtr = (e: PointerEvent) => {
    const prev = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinchDist = 0;

    // Clean short tap directly on a 3D station, customer, or courier!
    if (prev && prev.button === 0 && prev.moved < 8) {
      const hit = pick3DStation(e.clientX, e.clientY);
      if (hit) {
        simulation.handleStationHit(hit);
        if (activeDrawerTab === 'customize') renderUpgradeShop();
      }
    }
  };
  canvas.addEventListener('pointerup', endPtr);
  canvas.addEventListener('pointercancel', endPtr);

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      dstDist = THREE.MathUtils.clamp(dstDist + e.deltaY * 0.008, 5.6, 27.5);
    },
    { passive: false }
  );

  // =========================================================
  // HUD STATE, MODE TOGGLES & DRAWERS
  // =========================================================
  let paused = false;
  let activeDrawerTab: 'dishes' | 'customize' | 'biz' | null = null;
  let sandboxFree = false;
  let shownModalDay = 0;

  const btnDay = document.getElementById('btn-day')!;
  const btnNight = document.getElementById('btn-night')!;
  const btnModeService = document.getElementById('btn-mode-service')!;
  const btnModeShowcase = document.getElementById('btn-mode-showcase')!;
  const btnSfx = document.getElementById('btn-sfx')!;
  const btnPause = document.getElementById('btn-pause')!;
  const btnQuality = document.getElementById('btn-quality')!;
  const btnClean = document.getElementById('btn-clean')!;
  const btnExitClean = document.getElementById('btn-exit-clean')!;
  const sideDrawer = document.getElementById('side-drawer')!;
  const spatialLayer = document.getElementById('spatial-layer')!;

  const hudDayLabel = document.getElementById('hud-day-label')!;
  const hudClock = document.getElementById('hud-clock')!;
  const hudCash = document.getElementById('hud-cash')!;
  const hudDayFill = document.getElementById('hud-day-fill')!;
  const hudTrad = document.getElementById('hud-trad')!;
  const hudLocal = document.getElementById('hud-local')!;
  const hudPlates = document.getElementById('hud-plates')!;
  const hudPlatesWrap = document.getElementById('hud-plates-wrap')!;
  const hudServed = document.getElementById('hud-served')!;
  const hudPerfMini = document.getElementById('hud-perf-mini')!;
  const hudMarket = document.getElementById('hud-market')!;
  const hudMarketIcon = document.getElementById('hud-market-icon')!;
  const hudMarketText = document.getElementById('hud-market-text')!;
  const hudGrade = document.getElementById('hud-grade')!;
  const hudInspect = document.getElementById('hud-inspect')!;
  const btnOpenPrep = document.getElementById('btn-open-prep')!;

  const setTimeMode = (mode: TimeMode, instant = false) => {
    lighting.setMode(mode, instant);
    document.body.dataset.theme = mode;
    btnDay.classList.toggle('active', mode === 'day');
    btnNight.classList.toggle('active', mode === 'night');
    if (instant) diorama.setNightFactor(mode === 'night' ? 1 : 0);
  };
  setTimeMode(initTime, true);

  btnDay.addEventListener('click', () => setTimeMode('day'));
  btnNight.addEventListener('click', () => setTimeMode('night'));

  const setPlayMode = (m: 'service' | 'showcase') => {
    simulation.mode = m;
    document.body.classList.toggle('showcase-mode', m === 'showcase');
    btnModeService.classList.toggle('active', m === 'service');
    btnModeShowcase.classList.toggle('active', m === 'showcase');
  };
  btnModeService.addEventListener('click', () => setPlayMode('service'));
  btnModeShowcase.addEventListener('click', () => setPlayMode('showcase'));

  btnSfx.addEventListener('click', () => {
    sfx.muted = !sfx.muted;
    btnSfx.classList.toggle('active', !sfx.muted);
    btnSfx.innerHTML = renderIcon(sfx.muted ? 'sound_off' : 'sound_on', 15);
  });

  btnPause.addEventListener('click', () => {
    paused = !paused;
    btnPause.classList.toggle('active', paused);
    btnPause.innerHTML = renderIcon(paused ? 'play' : 'pause', 14);
  });

  btnQuality.addEventListener('click', () => {
    applyQuality(!highQuality);
    lighting.setShadowQuality(highQuality);
    btnQuality.classList.toggle('active', highQuality);
  });

  const setCleanMode = (clean: boolean) => {
    document.body.classList.toggle('clean-mode', clean);
    btnExitClean.classList.toggle('hidden', !clean);
  };
  btnClean.addEventListener('click', () => setCleanMode(true));
  btnExitClean.addEventListener('click', () => setCleanMode(false));

  document.querySelectorAll<HTMLButtonElement>('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => jumpToPreset(btn.dataset.cam as CamPreset));
  });
  document.getElementById('btn-zoom-in')!.addEventListener('click', () => {
    dstDist = THREE.MathUtils.clamp(dstDist - 2.2, 5.6, 27.5);
  });
  document.getElementById('btn-zoom-out')!.addEventListener('click', () => {
    dstDist = THREE.MathUtils.clamp(dstDist + 2.2, 5.6, 27.5);
  });
  document.getElementById('btn-cam-reset')!.addEventListener('click', () => jumpToPreset('overview'));

  const openDrawer = (tab: 'dishes' | 'customize' | 'biz' | null) => {
    activeDrawerTab = tab;
    sideDrawer.classList.toggle('collapsed', tab === null);
    document.body.classList.toggle('drawer-open', tab !== null);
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
      if (tab === 'customize') renderUpgradeShop();
      if (tab === 'biz') renderActiveMenuList();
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

  // =========================================================
  // TAB 1: INTERACTIVE FUSION RECIPE LAB + 4-DIM FLAVOR + LIVE TASTING
  // =========================================================
  let labBase: BaseKind = 'dumpling';
  let labTwist: TwistKind = 'cheese';
  let labMethod: MethodKind = 'fry';
  let currentLabRecipe: RecipeDef = evaluateFusionRecipe(labBase, labTwist, labMethod);

  const dishBadge = document.getElementById('dish-type-badge')!;
  const dishNameZh = document.getElementById('dish-name-zh')!;
  const dishPriceTag = document.getElementById('dish-price-tag')!;
  const dishTradDots = document.getElementById('dish-trad-dots')!;
  const dishLocalDots = document.getElementById('dish-local-dots')!;
  const labFlavorGrid = document.getElementById('lab-flavor-grid')!;
  const labTastingCard = document.getElementById('lab-tasting-card')!;
  const labBaseEl = document.getElementById('lab-base')!;
  const labTwistEl = document.getElementById('lab-twist')!;
  const labMethodEl = document.getElementById('lab-method')!;
  const btnAddMenu = document.getElementById('btn-add-menu')!;
  const dishGrid = document.getElementById('dish-preset-grid')!;

  const makeDots = (n: number) => '●'.repeat(n) + '○'.repeat(Math.max(0, 5 - n));
  let openStallModalRef: (tab: 'chinatown' | 'farm') => void = () => {};

  const renderPresetGrid = () => {
    dishGrid.innerHTML = '';
    const seen = new Set<string>();
    const unlockedPresets = DISH_CATALOG.filter(
      (d) => simulation.unlockedBases.has(d.base) && simulation.unlockedTwists.has(d.twist)
    );
    const list = [...simulation.recipeBook, ...unlockedPresets].filter((d) => {
      if (seen.has(d.id)) return false;
      seen.add(d.id);
      return true;
    });
    list.forEach((d) => {
      const btn = document.createElement('button');
      btn.className = `dish-card-btn${d.id === currentLabRecipe.id ? ' active' : ''}`;
      btn.dataset.dish = d.id;
      btn.innerHTML = `<strong>${renderIcon(d.icon, 14)} ${d.name}</strong><span>$${simulation.getDishPrice(d)} · ${d.verdict}</span>`;
      btn.addEventListener('click', () => {
        labBase = d.base;
        labTwist = d.twist;
        labMethod = d.method;
        syncLabRecipe(d);
      });
      dishGrid.appendChild(btn);
    });
  };

  const refreshLabLocks = () => {
    labBaseEl.querySelectorAll<HTMLButtonElement>('.seg-btn').forEach((btn) => {
      const val = btn.dataset.val as BaseKind;
      const spec = FUSION_BASES.find((x) => x.id === val);
      const unlocked = simulation.unlockedBases.has(val);
      btn.classList.toggle('locked', !unlocked);
      btn.title = unlocked
        ? spec?.label ?? ''
        : `在对街「唐人街早市」解锁 ($${spec?.unlockCost ?? 0})`;
      if (spec) {
        btn.innerHTML = unlocked
          ? `${renderIcon(spec.icon, 15)} ${spec.label}`
          : `<span class="lock-dot">锁</span> ${spec.label} $${spec.unlockCost}`;
      }
    });
    labTwistEl.querySelectorAll<HTMLButtonElement>('.seg-btn').forEach((btn) => {
      const val = btn.dataset.val as TwistKind;
      const spec = FUSION_TWISTS.find((x) => x.id === val);
      const unlocked = simulation.unlockedTwists.has(val);
      btn.classList.toggle('locked', !unlocked);
      btn.title = unlocked
        ? spec?.label ?? ''
        : `在对街「本地农夫市集」解锁 ($${spec?.unlockCost ?? 0})`;
      if (spec) {
        btn.innerHTML = unlocked
          ? `${renderIcon(spec.icon, 15)} ${spec.label}`
          : `<span class="lock-dot">锁</span> ${spec.label} $${spec.unlockCost}`;
      }
    });
  };

  const syncLabRecipe = (customRecipe?: RecipeDef) => {
    currentLabRecipe = customRecipe ?? evaluateFusionRecipe(labBase, labTwist, labMethod);
    dishViewer.setRecipe(currentLabRecipe);
    dishNameZh.innerHTML = `${renderIcon(currentLabRecipe.icon, 18)} ${currentLabRecipe.name}`;
    dishPriceTag.textContent = `$${simulation.getDishPrice(currentLabRecipe)}`;
    dishTradDots.textContent = makeDots(currentLabRecipe.tradScore);
    dishLocalDots.textContent = makeDots(currentLabRecipe.localScore);
    dishBadge.textContent = currentLabRecipe.verdict;
    dishBadge.classList.toggle('fusion', currentLabRecipe.isFusion);

    const fl = getDishFlavorProfile(currentLabRecipe);
    labFlavorGrid.innerHTML = `
      <div class="flv-chip"><span>麻辣</span><div class="flv-bar"><i style="width:${fl.spicy * 20}%"></i></div></div>
      <div class="flv-chip"><span>锅气</span><div class="flv-bar"><i style="width:${fl.wokHei * 20}%"></i></div></div>
      <div class="flv-chip"><span>酸甜</span><div class="flv-bar"><i style="width:${fl.sweetSour * 20}%"></i></div></div>
      <div class="flv-chip"><span>奶香</span><div class="flv-bar"><i style="width:${fl.creamy * 20}%"></i></div></div>
    `;

    const onMenu = simulation.activeMenu.some((r) => r.id === currentLabRecipe.id);
    btnAddMenu.textContent = onMenu
      ? '✓ 已挂今晚黑板'
      : `＋ 挂上今晚黑板 ($${simulation.getDishPrice(currentLabRecipe)})`;

    refreshLabLocks();

    labBaseEl.querySelectorAll<HTMLButtonElement>('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.val === labBase);
    });
    labTwistEl.querySelectorAll<HTMLButtonElement>('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.val === labTwist);
    });
    labMethodEl.querySelectorAll<HTMLButtonElement>('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.val === labMethod);
    });
    dishGrid.querySelectorAll<HTMLButtonElement>('.dish-card-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.dish === currentLabRecipe.id);
    });
  };

  const renderTastingReport = (r: RecipeDef) => {
    const rep = simulation.tasteLabRecipe(r);
    labTastingCard.classList.remove('hidden');
    labTastingCard.innerHTML = `
      <div class="taste-head">
        <strong>街坊试吃反馈</strong>
        <span class="taste-tag">${rep.bridgeTag}</span>
      </div>
      <div class="taste-quote"><b>${rep.localTaster}：</b>${rep.localQuote}</div>
      <div class="taste-quote"><b>${rep.tradTaster}：</b>${rep.tradQuote}</div>
    `;
    renderPresetGrid();
    syncLabRecipe(r);
  };

  FUSION_BASES.forEach((b) => {
    const btn = document.createElement('button');
    btn.className = 'seg-btn';
    btn.dataset.val = b.id;
    btn.innerHTML = `${renderIcon(b.icon, 15)} ${b.label}`;
    btn.addEventListener('click', () => {
      if (!simulation.unlockedBases.has(b.id)) {
        openDrawer(null);
        jumpToPreset('market');
        openStallModalRef('chinatown');
        return;
      }
      labBase = b.id;
      syncLabRecipe();
    });
    labBaseEl.appendChild(btn);
  });

  FUSION_TWISTS.filter((t) => t.id !== 'classic').forEach((t) => {
    const btn = document.createElement('button');
    btn.className = 'seg-btn';
    btn.dataset.val = t.id;
    btn.innerHTML = `${renderIcon(t.icon, 15)} ${t.label}`;
    btn.addEventListener('click', () => {
      if (!simulation.unlockedTwists.has(t.id)) {
        openDrawer(null);
        jumpToPreset('market');
        openStallModalRef('farm');
        return;
      }
      labTwist = labTwist === t.id ? 'classic' : t.id;
      syncLabRecipe();
    });
    labTwistEl.appendChild(btn);
  });

  FUSION_METHODS.forEach((m) => {
    const btn = document.createElement('button');
    btn.className = 'seg-btn';
    btn.dataset.val = m.id;
    btn.innerHTML = `${renderIcon(m.icon, 15)} ${m.label}`;
    btn.addEventListener('click', () => {
      labMethod = m.id;
      syncLabRecipe();
    });
    labMethodEl.appendChild(btn);
  });

  btnAddMenu.addEventListener('click', () => {
    simulation.addRecipeToMenu(currentLabRecipe);
    renderPresetGrid();
    syncLabRecipe(currentLabRecipe);
    renderActiveMenuList();
  });

  document.getElementById('btn-serve-dish')!.addEventListener('click', () => {
    renderTastingReport(currentLabRecipe);
    jumpToPreset('dining');
  });

  renderPresetGrid();
  syncLabRecipe();

  // =========================================================
  // TAB 2: REAL ECONOMY UPGRADE SHOP + 3D PHYSICAL EXPANSIONS
  // =========================================================
  const shopCashLabel = document.getElementById('shop-cash-label')!;
  const shopUpgradeList = document.getElementById('shop-upgrade-list')!;
  const chkSandbox = document.getElementById('chk-sandbox') as HTMLInputElement;

  interface UpgradeSpec {
    key: keyof typeof simulation.upgrades;
    icon: IconKey;
    title: string;
    effect: string;
    cost: number;
    apply: () => void;
  }

  const UPGRADE_SPECS: UpgradeSpec[] = [
    {
      key: 'bistroChairs',
      icon: 'chair',
      title: '暖木桌布＋烛光雅座',
      effect: '亚麻桌旗·烛光·丝绒椅 · 小费+15%',
      cost: 45,
      apply: () => diorama.setFurnitureStyle('bistro'),
    },
    {
      key: 'autoRestock',
      icon: 'bot_auto',
      title: '小宝进修 · 独当一面',
      effect: '小宝掌勺自带锅气·提速25% · 顺手补料',
      cost: 55,
      apply: () => {},
    },
    {
      key: 'takeoutUpgraded',
      icon: 'scooter',
      title: '外卖保温自取货架',
      effect: '外卖单价 +30% · 骑手更耐心',
      cost: 55,
      apply: () => diorama.setTakeoutUpgrade(true),
    },
    {
      key: 'teaDispenser',
      icon: 'tea',
      title: '紫砂功夫茶台',
      effect: '大堂3D茶台 · 自动续热茶稳情绪',
      cost: 60,
      apply: () => diorama.setTeaStationUpgrade(true),
    },
    {
      key: 'kitchenUpgraded',
      icon: 'wok',
      title: '三头猛火灶＋保温桥',
      effect: '双锅并行猛炒 · 更大锅气黄金区',
      cost: 65,
      apply: () => diorama.setKitchenTier('upgraded'),
    },
    {
      key: 'dishwasher',
      icon: 'dish_auto',
      title: '商用高温洗碗机',
      effect: '水槽旁3D洗碗机 · 脏盘自动洗净保A级',
      cost: 70,
      apply: () => diorama.setDishwasherUpgrade(true),
    },
    {
      key: 'expandedTables',
      icon: 'shop',
      title: '室内扩建第 6 张雅座',
      effect: '堂食客容 +2 · 餐盘上限 +3',
      cost: 80,
      apply: () => {
        diorama.setExpansion(true);
        simulation.maxPlates += 3;
        simulation.cleanPlates += 3;
        diorama.setPassCleanCount(simulation.cleanPlates);
      },
    },
    {
      key: 'bambooSteamer',
      icon: 'steam',
      title: '后厨多层竹笼预蒸台',
      effect: '点3D蒸笼预蒸3份点心/水饺 · 晚高峰不占铁锅秒出餐',
      cost: 85,
      apply: () => {
        diorama.setSteamerUpgrade(true);
        diorama.setSteamerCount(simulation.steamerStock);
      },
    },
    {
      key: 'patioSeating',
      icon: 'lantern',
      title: '店外露天木平台雅座',
      effect: '街角实搭2张户外圆桌+遮阳伞+串灯 · 户外小费+20%',
      cost: 95,
      apply: () => {
        diorama.setPatioUpgrade(true);
        simulation.maxPlates += 2;
        simulation.cleanPlates += 2;
        diorama.setPassCleanCount(simulation.cleanPlates);
        jumpToPreset('storefront');
      },
    },
    {
      key: 'streetCart',
      icon: 'dumpling',
      title: '街角煎饺外带小摊车',
      effect: '路边摆起现煎小摊车 · 晚市过路行人现买现走赚持续流水',
      cost: 125,
      apply: () => {
        diorama.setStreetCartUpgrade(true);
        jumpToPreset('market');
      },
    },
  ];

  diorama.setTakeoutUpgrade(false);
  diorama.setDishwasherUpgrade(false);
  diorama.setTeaStationUpgrade(false);
  diorama.setPatioUpgrade(false);
  diorama.setStreetCartUpgrade(false);
  diorama.setSteamerUpgrade(false);

  const renderUpgradeShop = () => {
    shopCashLabel.textContent = `$${simulation.cash}`;
    shopUpgradeList.innerHTML = '';
    for (const u of UPGRADE_SPECS) {
      const owned = simulation.upgrades[u.key];
      const canAfford = sandboxFree || simulation.cash >= u.cost;
      const card = document.createElement('div');
      card.className = 'upgrade-card';
      card.innerHTML = `
        <div class="upgrade-info">
          <strong>${renderIcon(u.icon, 15)} ${u.title}</strong>
          <span>${u.effect}</span>
        </div>
        <button class="upgrade-buy-btn ${owned ? 'owned' : ''}" ${owned || !canAfford ? 'disabled' : ''}>
          ${owned ? '已拥有' : sandboxFree ? '免费启用' : `$${u.cost}`}
        </button>
      `;
      const btn = card.querySelector('button')!;
      btn.addEventListener('click', () => {
        if (simulation.upgrades[u.key]) return;
        if (!sandboxFree) {
          if (simulation.cash < u.cost) return;
          simulation.cash -= u.cost;
        }
        simulation.upgrades[u.key] = true;
        u.apply();
        sfx.unlockPop();
        renderUpgradeShop();
      });
      shopUpgradeList.appendChild(card);
    }
  };

  chkSandbox.addEventListener('change', () => {
    sandboxFree = chkSandbox.checked;
    renderUpgradeShop();
  });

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

  wireSeg('opt-signboard', (val) => diorama.setSignboardStyle(val as 'crimson' | 'walnut' | 'modern'));
  wireSeg('opt-floor', (val) => diorama.setFloorStyle(val as 'oak' | 'terrazzo' | 'tile'));
  wireSeg('opt-wall', (val) => diorama.setWallStyle(val as 'cream' | 'celadon' | 'brick'));

  (document.getElementById('chk-decor') as HTMLInputElement).addEventListener('change', (e) => {
    diorama.setDecorLanterns((e.target as HTMLInputElement).checked);
  });
  (document.getElementById('chk-funny-menu') as HTMLInputElement).addEventListener('change', (e) => {
    diorama.setFunnyMenu((e.target as HTMLInputElement).checked);
  });

  // =========================================================
  // TAB 3: STAFF ROLES, ACTIVE MENU PRICING & REGULARS ARCHIVE
  // =========================================================
  const activeMenuList = document.getElementById('active-menu-list')!;
  const regularsList = document.getElementById('regulars-list')!;
  const bizServed = document.getElementById('biz-served')!;
  const bizHygiene = document.getElementById('biz-hygiene')!;
  const bizPrep = document.getElementById('biz-prep')!;

  const btnBarSous = document.getElementById('btn-bar-sous')!;
  const btnBarWaiter = document.getElementById('btn-bar-waiter')!;
  const btnEveSous = document.getElementById('btn-eve-sous')!;
  const btnEveWaiter = document.getElementById('btn-eve-waiter')!;

  const syncStaffRoleButtons = () => {
    const sLabel = simulation.sousRole === 'cook' ? '小宝：自动掌勺' : '小宝：洗碗补料';
    const wLabel = simulation.waiterRole === 'serve' ? '阿林：主动传菜' : '阿林：收桌沏茶';
    btnBarSous.textContent = sLabel;
    btnEveSous.textContent = sLabel;
    btnBarWaiter.textContent = wLabel;
    btnEveWaiter.textContent = wLabel;
    btnBarSous.classList.toggle('alt', simulation.sousRole === 'support');
    btnEveSous.classList.toggle('alt', simulation.sousRole === 'support');
    btnBarWaiter.classList.toggle('alt', simulation.waiterRole === 'hospitality');
    btnEveWaiter.classList.toggle('alt', simulation.waiterRole === 'hospitality');

    document.querySelectorAll<HTMLButtonElement>('[data-sous]').forEach((b) => {
      b.classList.toggle('active', b.dataset.sous === simulation.sousRole);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-waiter]').forEach((b) => {
      b.classList.toggle('active', b.dataset.waiter === simulation.waiterRole);
    });
  };

  const toggleSousRole = () => {
    simulation.setSousRole(simulation.sousRole === 'cook' ? 'support' : 'cook');
    syncStaffRoleButtons();
  };
  const toggleWaiterRole = () => {
    simulation.setWaiterRole(simulation.waiterRole === 'serve' ? 'hospitality' : 'serve');
    syncStaffRoleButtons();
  };

  btnBarSous.addEventListener('click', toggleSousRole);
  btnEveSous.addEventListener('click', toggleSousRole);
  btnBarWaiter.addEventListener('click', toggleWaiterRole);
  btnEveWaiter.addEventListener('click', toggleWaiterRole);

  document.querySelectorAll<HTMLButtonElement>('[data-sous]').forEach((b) => {
    b.addEventListener('click', () => {
      simulation.setSousRole(b.dataset.sous as SousRole);
      syncStaffRoleButtons();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-waiter]').forEach((b) => {
    b.addEventListener('click', () => {
      simulation.setWaiterRole(b.dataset.waiter as WaiterRole);
      syncStaffRoleButtons();
    });
  });
  syncStaffRoleButtons();

  const renderRegularsList = () => {
    regularsList.innerHTML = '';
    for (const reg of simulation.regulars) {
      const card = document.createElement('div');
      card.className = 'regular-card';
      const starsStr = '★'.repeat(reg.stars) + '☆'.repeat(Math.max(0, 3 - reg.stars));
      card.innerHTML = `
        <div class="regular-info">
          <strong>${reg.name} · ${reg.role}</strong>
          <span>${reg.palateLabel}</span>
        </div>
        <span class="regular-stars" title="常客星级：每星小费+15%、耐心+4秒">${starsStr}</span>
      `;
      regularsList.appendChild(card);
    }
  };

  const renderActiveMenuList = () => {
    activeMenuList.innerHTML = '';
    for (const r of simulation.activeMenu) {
      const info = simulation.getDishPriceInfo(r);
      const tagCls =
        info.tag === '超值'
          ? 'tag-value'
          : info.tag === '合理'
          ? 'tag-fair'
          : info.tag === '溢价'
          ? 'tag-premium'
          : 'tag-high';
      const row = document.createElement('div');
      row.className = 'menu-price-line';
      row.innerHTML = `
        <div class="menu-price-meta">
          <span class="menu-price-title">${renderIcon(r.icon, 15)} ${r.name} <span class="price-tag ${tagCls}">${info.tag}</span></span>
        </div>
        <div class="menu-price-ctrl">
          <button type="button" class="price-step-btn" data-d="-1">−</button>
          <span class="price-val">$${info.price}</span>
          <button type="button" class="price-step-btn" data-d="1">+</button>
        </div>
      `;
      row.querySelectorAll<HTMLButtonElement>('.price-step-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          simulation.adjustDishPrice(r.id, Number(btn.dataset.d));
          renderActiveMenuList();
        });
      });
      activeMenuList.appendChild(row);
    }
    renderRegularsList();
  };
  renderActiveMenuList();

  // =========================================================
  // ADAPTIVE BOSS COMMAND BAR (Daytime Free-Prep <-> Evening 1-Tap Dispatch)
  // =========================================================
  const bossPrepStrip = document.getElementById('boss-prep-strip')!;
  const bossServiceStrip = document.getElementById('boss-service-strip')!;
  const bossPrepBuffs = document.getElementById('boss-prep-buffs')!;
  const bossEveBuffs = document.getElementById('boss-eve-buffs')!;
  const btnDayEvent = document.getElementById('btn-day-event')!;
  const btnDayEventTxt = document.getElementById('btn-day-event-txt')!;
  const btnDayStock = document.getElementById('btn-day-stock')!;
  const btnDayStockTxt = document.getElementById('btn-day-stock-txt')!;
  const btnDayLab = document.getElementById('btn-day-lab')!;
  const btnStartEvening = document.getElementById('btn-start-evening')!;
  const kbTicketsEl = document.getElementById('kb-tickets')!;
  const btnFireWok = document.getElementById('btn-fire-wok') as HTMLButtonElement;

  const launchEveningShift = () => {
    closePrepModal();
    closeEventModal();
    closeStallModal();
    openDrawer(null);
    simulation.launchEveningService();
    setTimeMode('night', false);
    jumpToPreset('overview');
  };

  btnStartEvening.addEventListener('click', launchEveningShift);

  btnFireWok.addEventListener('click', () => {
    const res = simulation.fireTicketOneTap();
    if (res.ok && activeDrawerTab === 'customize') renderUpgradeShop();
  });

  window.addEventListener('keydown', (e) => {
    if (
      e.key === 'Enter' &&
      prepModal.classList.contains('hidden') &&
      eventModal.classList.contains('hidden') &&
      stallModal.classList.contains('hidden') &&
      dayModal.classList.contains('hidden')
    ) {
      const st = simulation.getHudState();
      if (simulation.mode === 'service' && st.dayPhase === 'evening_service' && st.pendingTickets.length > 0 && st.freeWoks > 0) {
        e.preventDefault();
        simulation.fireTicketOneTap();
      }
    }
  });

  // =========================================================
  // DAILY STREET EVENT DECISION MODAL (#event-modal)
  // =========================================================
  const eventModal = document.getElementById('event-modal')!;
  const evTitle = document.getElementById('ev-title')!;
  const evSpeaker = document.getElementById('ev-speaker')!;
  const evDesc = document.getElementById('ev-desc')!;
  const evALabel = document.getElementById('ev-a-label')!;
  const evADetail = document.getElementById('ev-a-detail')!;
  const evBLabel = document.getElementById('ev-b-label')!;
  const evBDetail = document.getElementById('ev-b-detail')!;
  const btnEvA = document.getElementById('btn-ev-a')!;
  const btnEvB = document.getElementById('btn-ev-b')!;

  const openEventModal = () => {
    const ev = simulation.streetEvent;
    if (!ev || simulation.streetEventResolved) return;
    evTitle.textContent = ev.title;
    evSpeaker.textContent = ev.speaker;
    evDesc.textContent = ev.desc;
    evALabel.textContent = ev.optA.label;
    evADetail.textContent = ev.optA.detail;
    evBLabel.textContent = ev.optB.label;
    evBDetail.textContent = ev.optB.detail;
    eventModal.classList.remove('hidden');
  };
  const closeEventModal = () => eventModal.classList.add('hidden');

  document.getElementById('btn-event-close')!.addEventListener('click', closeEventModal);
  btnEvA.addEventListener('click', () => {
    if (simulation.resolveStreetEvent('A')) {
      closeEventModal();
      renderPrepModal();
    }
  });
  btnEvB.addEventListener('click', () => {
    if (simulation.resolveStreetEvent('B')) {
      closeEventModal();
      renderPrepModal();
    }
  });

  btnDayEvent.addEventListener('click', () => {
    if (!simulation.streetEventResolved) {
      openEventModal();
      jumpToPreset('storefront');
    }
  });
  btnDayLab.addEventListener('click', () => {
    openDrawer('dishes');
    jumpToPreset('dining');
  });

  // =========================================================
  // ACROSS-THE-STREET 3D MARKET STALL MODAL (#stall-modal)
  // =========================================================
  const stallModal = document.getElementById('stall-modal')!;
  const stallSeal = document.getElementById('stall-seal')!;
  const stallTitle = document.getElementById('stall-title')!;
  const stallSub = document.getElementById('stall-sub')!;
  const stallCash = document.getElementById('stall-cash')!;
  const stallUnlockList = document.getElementById('stall-unlock-list')!;
  const stallStockList = document.getElementById('stall-stock-list')!;
  let activeStallTab: 'chinatown' | 'farm' = 'chinatown';

  const renderStallModal = () => {
    const st = simulation.getHudState();
    stallCash.textContent = `$${st.cash}`;
    const isChina = activeStallTab === 'chinatown';
    stallSeal.textContent = isChina ? '唐' : '农';
    stallTitle.textContent = isChina ? '唐人街早市鲜货摊' : '本地农夫市集木棚';
    stallSub.textContent = isChina
      ? 'CHINATOWN MORNING STALL · 解锁新中式底料与干货'
      : 'LOCAL FARMERS MARKET · 解锁本地农夫鲜果芝士配料';

    stallModal.querySelectorAll<HTMLButtonElement>('.stall-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.stall === activeStallTab);
    });

    stallUnlockList.innerHTML = '';
    if (isChina) {
      for (const b of FUSION_BASES) {
        const owned = simulation.unlockedBases.has(b.id);
        const canAfford = sandboxFree || simulation.cash >= b.unlockCost;
        const card = document.createElement('div');
        card.className = `stall-unlock-card${owned ? ' owned' : ''}`;
        card.innerHTML = `
          <div class="stall-unlock-info">
            <strong>${renderIcon(b.icon, 16)} ${b.label}</strong>
            <span>${b.unlockNote}</span>
          </div>
          <button type="button" class="upgrade-buy-btn ${owned ? 'owned' : ''}" ${owned || !canAfford ? 'disabled' : ''}>
            ${owned ? '✓ 已有渠道' : sandboxFree ? '免费解锁' : `解锁 $${b.unlockCost}`}
          </button>
        `;
        const btn = card.querySelector('button')!;
        btn.addEventListener('click', () => {
          if (simulation.unlockedBases.has(b.id)) return;
          if (sandboxFree) {
            simulation.unlockedBases.add(b.id);
            sfx.unlockPop();
          } else if (!simulation.unlockBase(b.id)) {
            return;
          }
          renderStallModal();
          renderPresetGrid();
          syncLabRecipe(currentLabRecipe);
          if (activeDrawerTab === 'customize') renderUpgradeShop();
        });
        stallUnlockList.appendChild(card);
      }
    } else {
      for (const t of FUSION_TWISTS.filter((x) => x.id !== 'classic')) {
        const owned = simulation.unlockedTwists.has(t.id);
        const canAfford = sandboxFree || simulation.cash >= t.unlockCost;
        const card = document.createElement('div');
        card.className = `stall-unlock-card${owned ? ' owned' : ''}`;
        card.innerHTML = `
          <div class="stall-unlock-info">
            <strong>${renderIcon(t.icon, 16)} ${t.label}</strong>
            <span>${t.unlockNote}</span>
          </div>
          <button type="button" class="upgrade-buy-btn ${owned ? 'owned' : ''}" ${owned || !canAfford ? 'disabled' : ''}>
            ${owned ? '✓ 已有渠道' : sandboxFree ? '免费解锁' : `解锁 $${t.unlockCost}`}
          </button>
        `;
        const btn = card.querySelector('button')!;
        btn.addEventListener('click', () => {
          if (simulation.unlockedTwists.has(t.id)) return;
          if (sandboxFree) {
            simulation.unlockedTwists.add(t.id);
            sfx.unlockPop();
          } else if (!simulation.unlockTwist(t.id)) {
            return;
          }
          renderStallModal();
          renderPresetGrid();
          syncLabRecipe(currentLabRecipe);
          if (activeDrawerTab === 'customize') renderUpgradeShop();
        });
        stallUnlockList.appendChild(card);
      }
    }

    renderSupplierRows(stallStockList, activeStallTab, () => renderStallModal());
  };

  const openStallModal = (tab: 'chinatown' | 'farm') => {
    activeStallTab = tab;
    closePrepModal();
    closeEventModal();
    renderStallModal();
    stallModal.classList.remove('hidden');
  };
  const closeStallModal = () => stallModal.classList.add('hidden');
  openStallModalRef = openStallModal;

  stallModal.querySelectorAll<HTMLButtonElement>('.stall-tab').forEach((b) => {
    b.addEventListener('click', () => {
      activeStallTab = b.dataset.stall as 'chinatown' | 'farm';
      renderStallModal();
    });
  });
  document.getElementById('btn-stall-close')!.addEventListener('click', closeStallModal);
  document.getElementById('btn-stall-to-lab')!.addEventListener('click', () => {
    closeStallModal();
    openDrawer('dishes');
    jumpToPreset('dining');
  });
  document.getElementById('btn-bar-market')!.addEventListener('click', () => {
    jumpToPreset('market');
    openStallModal('chinatown');
  });
  document.getElementById('btn-prep-to-stall')!.addEventListener('click', () => {
    jumpToPreset('market');
    openStallModal('chinatown');
  });

  simulation.onUiTrigger = (trigger) => {
    if (trigger === 'open_event') openEventModal();
    else if (trigger === 'open_lab') openDrawer('dishes');
    else if (trigger === 'open_chinatown') {
      jumpToPreset('market');
      openStallModal('chinatown');
    } else if (trigger === 'open_farm') {
      jumpToPreset('market');
      openStallModal('farm');
    }
  };

  // =========================================================
  // DUAL-SUPPLIER WHOLESALE STOCKING & 4-DISH CHALKBOARD MODAL (#prep-modal)
  // =========================================================
  const prepModal = document.getElementById('prep-modal')!;
  const prepTitle = document.getElementById('prep-title')!;
  const prepCash = document.getElementById('prep-cash')!;
  const prepMktIcon = document.getElementById('prep-mkt-icon')!;
  const prepMktText = document.getElementById('prep-mkt-text')!;
  const prepStockChinatown = document.getElementById('prep-stock-chinatown')!;
  const prepStockFarm = document.getElementById('prep-stock-farm')!;
  const prepMenuTitle = document.getElementById('prep-menu-title')!;
  const prepMenuChips = document.getElementById('prep-menu-chips')!;
  const btnMorningChop = document.getElementById('btn-morning-chop') as HTMLButtonElement;
  const btnPrepClose = document.getElementById('btn-prep-close')!;
  const btnLaunchDay = document.getElementById('btn-launch-day')!;

  const renderSupplierRows = (
    container: HTMLElement,
    supplier: 'chinatown' | 'farm',
    onChanged?: () => void
  ) => {
    const st = simulation.getHudState();
    container.innerHTML = '';
    for (const s of STOCK_CATALOG.filter((x) => x.supplier === supplier)) {
      const unit = simulation.getUnitStockCost(s.key);
      const isSale = st.market.saleStock === s.key || st.market.farmSale === s.key;
      const qty = st.stock[s.key];
      const row = document.createElement('div');
      row.className = 'prep-stock-row';
      row.innerHTML = `
        <div class="prep-stock-meta">
          <span class="stat-pill">${renderIcon(s.icon, 16)} <b>${s.label}</b></span>
          <span class="${isSale ? 'prep-sale-tag' : ''}">${isSale ? `今日半价 $${unit}` : `$${unit}/份`}</span>
        </div>
        <div class="prep-qty-ctrl">
          <button class="prep-qty-btn" data-d="-1" ${qty <= 0 ? 'disabled' : ''}>−</button>
          <span class="prep-qty-val">${qty}</span>
          <button class="prep-qty-btn" data-d="1" ${st.cash < unit ? 'disabled' : ''}>+</button>
        </div>
      `;
      row.querySelectorAll<HTMLButtonElement>('.prep-qty-btn').forEach((b) => {
        b.addEventListener('click', () => {
          const d = Number(b.dataset.d);
          if (simulation.adjustPreShiftStock(s.key, d)) {
            renderPrepModal();
            if (onChanged) onChanged();
            if (activeDrawerTab === 'customize') renderUpgradeShop();
          }
        });
      });
      container.appendChild(row);
    }
  };

  const renderPrepModal = () => {
    const st = simulation.getHudState();
    prepTitle.textContent = `第 ${st.day} 天 · 双车采买与黑板菜单`;
    prepCash.textContent = `$${st.cash}`;
    prepMktIcon.innerHTML = renderIcon(st.market.icon, 20);
    prepMktText.textContent = st.market.badge;
    btnPrepClose.style.display = '';
    btnLaunchDay.textContent =
      st.dayPhase === 'day_prep' ? `完成采买 · 挂牌第 ${st.day} 天晚市 →` : '返回晚市现场';

    const alreadyPrepped = st.preppedDishesLeft >= 5;
    btnMorningChop.textContent = alreadyPrepped ? '✓ 已备好 5 道' : '切配 -$4';
    btnMorningChop.classList.toggle('owned', alreadyPrepped);
    btnMorningChop.disabled = alreadyPrepped || st.cash < 4;

    renderSupplierRows(prepStockChinatown, 'chinatown');
    renderSupplierRows(prepStockFarm, 'farm');

    prepMenuTitle.textContent = `今日黑板菜单（已精选 ${simulation.activeMenu.length}/${simulation.maxActiveMenu} 道）`;
    const poolMap = new Map<string, RecipeDef>();
    simulation.recipeBook.forEach((r) => poolMap.set(r.id, r));
    simulation.activeMenu.forEach((r) => poolMap.set(r.id, r));
    prepMenuChips.innerHTML = '';
    for (const r of poolMap.values()) {
      const onMenu = simulation.activeMenu.some((m) => m.id === r.id);
      const livePrice = simulation.getDishPrice(r);
      const chip = document.createElement('button');
      chip.className = `prep-menu-chip${onMenu ? ' active' : ''}`;
      chip.innerHTML = `${renderIcon(r.icon, 14)} ${r.name} $${livePrice}`;
      chip.addEventListener('click', () => {
        simulation.toggleRecipeOnMenu(r);
        renderPrepModal();
        renderActiveMenuList();
        syncLabRecipe(currentLabRecipe);
      });
      prepMenuChips.appendChild(chip);
    }
  };

  btnMorningChop.addEventListener('click', () => {
    if (simulation.doPreShiftPrep()) {
      renderPrepModal();
    }
  });

  const openPrepModal = () => {
    renderPrepModal();
    prepModal.classList.remove('hidden');
  };

  const closePrepModal = () => {
    prepModal.classList.add('hidden');
  };

  btnOpenPrep.addEventListener('click', openPrepModal);
  btnDayStock.addEventListener('click', openPrepModal);
  hudMarket.addEventListener('click', openPrepModal);
  btnPrepClose.addEventListener('click', closePrepModal);
  btnLaunchDay.addEventListener('click', () => {
    if (simulation.dayPhase === 'day_prep') {
      launchEveningShift();
    } else {
      closePrepModal();
    }
  });

  // =========================================================
  // END-OF-DAY RECEIPT MODAL
  // =========================================================
  const dayModal = document.getElementById('day-modal')!;
  document.getElementById('btn-next-day')!.addEventListener('click', () => {
    dayModal.classList.add('hidden');
    simulation.openPrepForNextDay();
    setTimeMode('day', false);
    jumpToPreset('overview');
  });
  document.getElementById('btn-rcpt-lab')!.addEventListener('click', () => {
    dayModal.classList.add('hidden');
    simulation.openPrepForNextDay();
    setTimeMode('day', false);
    openDrawer('dishes');
  });
  document.getElementById('btn-rcpt-shop')!.addEventListener('click', () => {
    dayModal.classList.add('hidden');
    simulation.openPrepForNextDay();
    setTimeMode('day', false);
    openDrawer('customize');
  });

  const urlTab = params.get('tab') as 'dishes' | 'customize' | 'biz' | null;
  if (urlTab) openDrawer(urlTab);
  if (params.get('clean') === '1') setCleanMode(true);

  // =========================================================
  // INTERACTIVE SPATIAL ACTION BADGES + 2D ANTI-OVERLAP + POPUPS
  // =========================================================
  const bubbleEls = new Map<
    string,
    {
      el: HTMLDivElement;
      action?: StationAction;
      secondaryAction?: StationAction;
      lastHtml: string;
    }
  >();
  const popupEls = new Map<string, HTMLDivElement>();
  const projVec = new THREE.Vector3();

  const updateSpatialUI = () => {
    const data = simulation.getSpatialBubbles();
    const seen = new Set<string>();
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isCompact = w <= 860;
    const safeTop = isCompact ? 82 : 96;
    const safeBottom = isCompact ? h - 126 : h - 124;
    const safeLeft = isCompact ? 62 : 78;
    const safeRight = activeDrawerTab !== null && w > 900 ? w - 375 : w - (isCompact ? 62 : 78);

    interface PlacedBubble {
      id: string;
      el: HTMLDivElement;
      x: number;
      y: number;
      bw: number;
      bh: number;
    }
    const placed: PlacedBubble[] = [];

    for (const item of data) {
      seen.add(item.id);
      let entry = bubbleEls.get(item.id);
      if (!entry) {
        const el = document.createElement('div');
        el.className = 'spatial-bubble';
        el.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          const cur = bubbleEls.get(item.id);
          if (!cur) return;
          const target = e.target as HTMLElement;
          if (target.closest('.sb-tea-btn') && cur.secondaryAction) {
            simulation.handleAction(cur.secondaryAction);
            return;
          }
          if (cur.action) {
            simulation.handleAction(cur.action);
            if (activeDrawerTab === 'customize') renderUpgradeShop();
          }
        });
        spatialLayer.appendChild(el);
        entry = {
          el,
          action: item.action,
          secondaryAction: item.secondaryAction?.action,
          lastHtml: '',
        };
        bubbleEls.set(item.id, entry);
      }
      entry.action = item.action;
      entry.secondaryAction = item.secondaryAction?.action;
      const el = entry.el;

      const clickableCls = item.action || item.secondaryAction ? ' clickable' : '';
      const moodCls = item.mood && item.mood !== 'normal' ? ` mood-${item.mood}` : '';
      const nextCls = `spatial-bubble${clickableCls}${moodCls}`;
      if (el.className !== nextCls) el.className = nextCls;

      let barHtml = '';
      if (typeof item.progress === 'number') {
        const pct = Math.max(0, Math.min(100, Math.round(item.progress * 100)));
        if (item.sweetSpot) {
          const s0 = Math.round(item.sweetSpot[0] * 100);
          const sw = Math.round((item.sweetSpot[1] - item.sweetSpot[0]) * 100);
          barHtml = `<div class="sb-bar"><div class="sb-bar-sweet" style="left:${s0}%;width:${sw}%"></div><div class="sb-bar-fill wok" style="width:${pct}%"></div></div>`;
        } else {
          const warnCls = item.progress < 0.32 ? ' warn' : '';
          barHtml = `<div class="sb-bar"><div class="sb-bar-fill${warnCls}" style="width:${pct}%"></div></div>`;
        }
      }

      const subHtml = item.subtext
        ? `<span class="sb-sub">${item.subIcon ? renderIcon(item.subIcon, 11) : ''}${item.subtext}</span>`
        : '';
      const teaHtml = item.secondaryAction
        ? `<button type="button" class="sb-tea-btn">${renderIcon(item.secondaryAction.icon, 12)}${item.secondaryAction.label}</button>`
        : '';
      const contentHtml = item.textHtml ?? `<span>${item.text}</span>`;
      const html = `<div class="sb-row">${renderIcon(item.icon, 18)}${contentHtml}${subHtml}${teaHtml}</div>${barHtml}`;
      if (entry.lastHtml !== html) {
        el.innerHTML = html;
        entry.lastHtml = html;
      }

      projVec.copy(item.worldPos).project(camera);
      if (projVec.z > 1 || projVec.z < -1) {
        el.style.opacity = '0';
        continue;
      }
      const sx = THREE.MathUtils.clamp((projVec.x * 0.5 + 0.5) * w, safeLeft, Math.max(safeLeft, safeRight));
      const sy = THREE.MathUtils.clamp((-projVec.y * 0.5 + 0.5) * h, safeTop, Math.max(safeTop, safeBottom));
      const bw = Math.max(76, el.offsetWidth || 104);
      const bh = Math.max(28, el.offsetHeight || 36);
      placed.push({ id: item.id, el, x: sx, y: sy, bw, bh });
    }

    // 4 fast iterations of 2D pairwise repulsion so spatial bubbles NEVER overlap!
    const padX = 8;
    const padY = 6;
    for (let iter = 0; iter < 4; iter++) {
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const a = placed[i];
          const b = placed[j];
          const minDx = (a.bw + b.bw) * 0.5 + padX;
          const minDy = (a.bh + b.bh) * 0.5 + padY;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
            const ox = minDx - Math.abs(dx);
            const oy = minDy - Math.abs(dy);
            if (oy <= ox) {
              const shift = oy * 0.52 * (dy >= 0 ? 1 : -1);
              a.y -= shift;
              b.y += shift;
            } else {
              const shift = ox * 0.52 * (dx >= 0 ? 1 : -1);
              a.x -= shift;
              b.x += shift;
            }
          }
        }
      }
      for (const p of placed) {
        p.x = THREE.MathUtils.clamp(p.x, safeLeft, Math.max(safeLeft, safeRight));
        p.y = THREE.MathUtils.clamp(p.y, safeTop, Math.max(safeTop, safeBottom));
      }
    }

    for (const p of placed) {
      p.el.style.left = `${p.x.toFixed(1)}px`;
      p.el.style.top = `${p.y.toFixed(1)}px`;
      p.el.style.opacity = '1';
    }

    for (const [id, entry] of bubbleEls.entries()) {
      if (!seen.has(id)) {
        entry.el.remove();
        bubbleEls.delete(id);
      }
    }

    // Floating +$ / Wok-Hei popups (with original icons!)
    const pops = simulation.getPopups();
    const seenPops = new Set<string>();
    for (const p of pops) {
      seenPops.add(p.id);
      let el = popupEls.get(p.id);
      if (!el) {
        el = document.createElement('div');
        el.className = `float-popup pop-${p.color}`;
        el.innerHTML = `${p.icon ? renderIcon(p.icon, 14) : ''}<span>${p.text}</span>`;
        spatialLayer.appendChild(el);
        popupEls.set(p.id, el);
      }
      projVec.copy(p.worldPos).project(camera);
      const sx = (projVec.x * 0.5 + 0.5) * w;
      const sy = (-projVec.y * 0.5 + 0.5) * h;
      el.style.left = `${sx.toFixed(1)}px`;
      el.style.top = `${sy.toFixed(1)}px`;
      el.style.opacity = `${Math.max(0, 1 - p.age / 1.35)}`;
    }
    for (const [id, el] of popupEls.entries()) {
      if (!seenPops.has(id)) {
        el.remove();
        popupEls.delete(id);
      }
    }
  };

  // =========================================================
  // RESIZE & MAIN LOOP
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
  const manualRender = params.get('manual') === '1';

  let lastTicketSig = '';
  let lastMarketId = '';
  let lastBuffSig = '';

  const syncHudReadout = () => {
    const st = simulation.getHudState();
    hudDayLabel.textContent = `第 ${st.day} 天`;
    hudClock.textContent = st.clockText;
    hudClock.classList.toggle('phase-prep', st.dayPhase === 'day_prep');
    hudCash.textContent = `$${st.cash}`;
    hudGrade.textContent = `${st.healthGrade} 级`;
    hudGrade.className = `grade-chip grade-${st.healthGrade}`;
    hudInspect.classList.toggle('hidden', !st.inspectionActive);
    if (st.inspectionActive) {
      hudInspect.textContent = `卫生巡检中 · ${st.inspectionSec}s`;
    }
    hudDayFill.style.width = `${Math.round(st.dayProgress * 100)}%`;
    hudTrad.textContent = `${st.tradRep}`;
    hudLocal.textContent = `${st.localRep}`;
    hudPlates.textContent = `${st.cleanPlates}/${st.maxPlates}`;
    hudPlatesWrap.classList.toggle('plates-low', st.cleanPlates <= 1);
    hudServed.textContent = `${st.servedToday}`;
    if (st.market.id !== lastMarketId) {
      lastMarketId = st.market.id;
      hudMarketIcon.innerHTML = renderIcon(st.market.icon, 14);
      hudMarketText.textContent = st.market.badge;
    }
    bizServed.textContent = `${st.servedToday}`;
    bizHygiene.textContent = `${st.healthGrade} · ${st.hygieneScore}`;
    bizPrep.textContent = `${st.preppedDishesLeft} / 5`;

    // Adaptive Bottom Boss Bar: Daytime Free-Prep vs Snappy Evening 1-Tap Dispatch
    const isPrep = st.dayPhase === 'day_prep';
    bossPrepStrip.classList.toggle('hidden', !isPrep);
    bossServiceStrip.classList.toggle('hidden', isPrep);
    btnDayEvent.classList.toggle('highlight', !st.streetEventResolved);
    btnDayEvent.classList.toggle('resolved', st.streetEventResolved);
    btnDayEventTxt.textContent = st.streetEventResolved
      ? `✓ ${st.streetEventChoiceText ?? '事件已决'}`
      : `街区来客 · ${st.streetEvent?.title.slice(0, 8) ?? '待决'}`;
    btnDayStockTxt.textContent = `双车采买 · ${st.activeMenuCount}/${st.maxActiveMenu}菜`;

    const buffSig = st.eveningBuffTags.join('|');
    if (buffSig !== lastBuffSig) {
      lastBuffSig = buffSig;
      const html = st.eveningBuffTags.map((b) => `<span class="buff-tag">${b}</span>`).join('');
      bossPrepBuffs.innerHTML = html;
      bossEveBuffs.innerHTML = html;
    }

    const ticketSig =
      `${st.dayPhase}|${st.selectedTicketId ?? ''}|${st.freeWoks}|${st.sousRole}|` +
      st.pendingTickets.map((t) => `${t.id}:${t.label}:${t.recipe.id}:${t.isCustom ? 1 : 0}`).join(',');
    if (ticketSig !== lastTicketSig) {
      lastTicketSig = ticketSig;
      kbTicketsEl.innerHTML = '';
      if (st.pendingTickets.length === 0) {
        const empty = document.createElement('span');
        empty.className = 'kb-ticket-empty';
        empty.textContent =
          st.sousRole === 'cook'
            ? '小宝自动掌勺常规单 · 你专注接单、抢锅气与特调单'
            : '点餐桌接单后，点此处客单即可一键下锅';
        kbTicketsEl.appendChild(empty);
      } else {
        for (const t of st.pendingTickets) {
          const btn = document.createElement('button');
          btn.className = `kb-ticket${t.id === st.selectedTicketId ? ' active' : ''}${t.isCustom ? ' custom-tkt' : ''}`;
          btn.title = '点击立即一键下锅';
          btn.innerHTML = `
            <span class="tkt-lbl">${t.label}</span>
            ${renderIcon(t.recipe.icon, 16)}
            <span class="tkt-name">${t.recipe.name}</span>
            ${t.isCustom ? `<span class="tkt-custom-pill">${t.customNote ?? '特调'} +$4</span>` : ''}
          `;
          btn.addEventListener('click', () => {
            simulation.fireTicketOneTap(t.id);
          });
          kbTicketsEl.appendChild(btn);
        }
      }
      btnFireWok.disabled = st.pendingTickets.length === 0 || st.freeWoks === 0;
      btnFireWok.classList.toggle('matched', st.pendingTickets.length > 0 && st.freeWoks > 0);
    }

    if (st.dayOver && st.summary && shownModalDay !== st.day) {
      shownModalDay = st.day;
      const s = st.summary;
      document.getElementById('rcpt-title')!.textContent = `第 ${s.day} 天 · 打烊核算`;
      document.getElementById('rcpt-served')!.textContent =
        s.wrongCount > 0 ? `${s.served} 单（错${s.wrongCount}）` : `${s.served} 单`;
      document.getElementById('rcpt-topdish')!.textContent = s.topDishName;
      document.getElementById('rcpt-wokhei')!.textContent = `${s.wokHei} 次`;
      document.getElementById('rcpt-grade')!.textContent = `${s.healthGrade} 级 (${s.hygieneScore}分)`;
      document.getElementById('rcpt-stars')!.textContent = `${s.regularStarsTotal} ★`;
      document.getElementById('rcpt-gross')!.textContent = `+$${s.grossRevenue}`;
      document.getElementById('rcpt-tips')!.textContent = `+$${s.tips}`;
      document.getElementById('rcpt-stock')!.textContent = `-$${s.stockSpent}`;
      document.getElementById('rcpt-spoil')!.textContent = `${s.spoiledUnits} 份`;
      document.getElementById('rcpt-rent')!.textContent = `-$${s.rent}`;
      const evNoteEl = document.getElementById('rcpt-event-note')!;
      if (s.eventBonusNote) {
        evNoteEl.textContent = s.eventBonusNote;
        evNoteEl.classList.remove('hidden');
      } else {
        evNoteEl.classList.add('hidden');
      }
      document.getElementById('rcpt-net')!.textContent = `${s.netProfit >= 0 ? '+' : ''}$${s.netProfit}`;
      document.getElementById('rcpt-cash')!.textContent = `$${s.cashAfter}`;
      document.getElementById('rcpt-trad')!.textContent = `${s.tradRep}`;
      document.getElementById('rcpt-local')!.textContent = `${s.localRep}`;
      document.getElementById('btn-next-day')!.textContent = `进入第 ${s.day + 1} 天 · 白天自由筹备 →`;
      dayModal.classList.remove('hidden');
    }
  };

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
    effects.update(simDt, true);
    simulation.update(simDt, true);

    renderer.render(scene, camera);
    updateSpatialUI();
    dishViewer.render(rawDt, activeDrawerTab === 'dishes');
    syncHudReadout();

    const fpsStr = `${Math.round(measuredFps)} FPS`;
    hudPerfMini.textContent = fpsStr;
    perfFps.textContent = fpsStr;
    perfCalls.textContent = `${renderer.info.render.calls}`;
    perfTris.textContent = `${renderer.info.render.triangles.toLocaleString()}`;
    perfRes.textContent = `${window.innerWidth}×${window.innerHeight} @${renderer.getPixelRatio().toFixed(1)}x`;
  };

  // Automation & Verification Hook
  (window as unknown as Record<string, unknown>).__WOK_P0__ = {
    setTimeMode: (m: TimeMode) => setTimeMode(m, true),
    setMode: (m: 'service' | 'showcase') => {
      setPlayMode(m);
      renderFrame(0.016);
    },
    setPreset: (c: CamPreset) => jumpToPreset(c, true),
    openDrawer: (t: 'dishes' | 'customize' | 'biz' | null) => openDrawer(t),
    openPrepModal: () => {
      openPrepModal();
      renderFrame(0.016);
    },
    closePrepModal: () => {
      closePrepModal();
      renderFrame(0.016);
    },
    openEventModal: () => {
      openEventModal();
      renderFrame(0.016);
    },
    resolveStreetEvent: (choice: 'A' | 'B') => {
      const ok = simulation.resolveStreetEvent(choice);
      closeEventModal();
      renderFrame(0.016);
      return ok;
    },
    startEveningService: () => {
      launchEveningShift();
      renderFrame(0.016);
    },
    setStaffRole: (sous?: SousRole, waiter?: WaiterRole) => {
      if (sous) simulation.setSousRole(sous);
      if (waiter) simulation.setWaiterRole(waiter);
      syncStaffRoleButtons();
      renderFrame(0.016);
    },
    tasteLabRecipe: () => {
      renderTastingReport(currentLabRecipe);
      renderFrame(0.016);
      return currentLabRecipe.name;
    },
    fireTicketOneTap: (ticketId?: string) => {
      const res = simulation.fireTicketOneTap(ticketId);
      renderFrame(0.016);
      return res;
    },
    adjustStock: (key: StockKey, delta: number) => {
      const ok = simulation.adjustPreShiftStock(key, delta);
      renderPrepModal();
      renderFrame(0.016);
      return ok;
    },
    setCleanMode,
    renderOnce: (dt = 0.033) => renderFrame(dt),
    stepSim: (steps: number, dt = 0.05) => {
      for (let i = 0; i < steps; i++) {
        effects.update(dt, true);
        simulation.update(dt, true);
      }
      renderFrame(0.016);
    },
    handleAction: (a: StationAction) => {
      const ok = simulation.handleAction(a);
      renderFrame(0.016);
      return ok;
    },
    cookAssembledDish: (
      ticketId: string | null,
      base: BaseKind,
      twist: TwistKind,
      method: MethodKind
    ) => {
      const res = simulation.cookAssembledDish(ticketId, base, twist, method);
      renderFrame(0.016);
      return res;
    },
    getHudState: () => simulation.getHudState(),
    getBubbleSnapshot: () =>
      simulation.getSpatialBubbles().map((b) => ({
        id: b.id,
        text: b.text,
        action: b.action ?? null,
        secondaryAction: b.secondaryAction?.action ?? null,
        inSweetSpot: !!b.inSweetSpot,
      })),
    triggerTaste: (id: DishId) => {
      const found = DISH_CATALOG.find((d) => d.id === id) ?? currentLabRecipe;
      renderTastingReport(found);
    },
    setFunnyMenu: (v: boolean) => diorama.setFunnyMenu(v),
    selectDish: (id: DishId) => {
      const found = DISH_CATALOG.find((d) => d.id === id) ?? DISH_CATALOG[0];
      labBase = found.base;
      labTwist = found.twist;
      labMethod = found.method;
      syncLabRecipe(found);
    },
    getChefDebug: () => simulation.getChefDebug(),
    adjustDishPrice: (recipeId: string, delta: number) => {
      const p = simulation.adjustDishPrice(recipeId, delta);
      renderActiveMenuList();
      renderFrame(0.016);
      return p;
    },
    triggerInspectionNow: () => {
      const g = simulation.triggerInspectionNow();
      renderFrame(0.016);
      return g;
    },
    openStallModal: (tab: 'chinatown' | 'farm') => {
      openStallModal(tab);
      renderFrame(0.016);
    },
    closeStallModal: () => {
      closeStallModal();
      renderFrame(0.016);
    },
    unlockBase: (b: BaseKind) => {
      const ok = simulation.unlockBase(b);
      renderStallModal();
      renderPresetGrid();
      syncLabRecipe(currentLabRecipe);
      renderFrame(0.016);
      return ok;
    },
    unlockTwist: (t: TwistKind) => {
      const ok = simulation.unlockTwist(t);
      renderStallModal();
      renderPresetGrid();
      syncLabRecipe(currentLabRecipe);
      renderFrame(0.016);
      return ok;
    },
    addCash: (amt: number) => {
      simulation.cash += amt;
      renderFrame(0.016);
      return simulation.cash;
    },
    applyUpgradeShowcase: () => {
      simulation.upgrades.bistroChairs = true;
      simulation.upgrades.expandedTables = true;
      simulation.upgrades.kitchenUpgraded = true;
      simulation.upgrades.takeoutUpgraded = true;
      simulation.upgrades.dishwasher = true;
      simulation.upgrades.teaDispenser = true;
      simulation.upgrades.autoRestock = true;
      simulation.upgrades.bambooSteamer = true;
      simulation.upgrades.patioSeating = true;
      simulation.upgrades.streetCart = true;
      diorama.setFurnitureStyle('bistro');
      diorama.setExpansion(true);
      diorama.setKitchenTier('upgraded');
      diorama.setTakeoutUpgrade(true);
      diorama.setDishwasherUpgrade(true);
      diorama.setTeaStationUpgrade(true);
      diorama.setSteamerUpgrade(true);
      diorama.setSteamerCount(3);
      simulation.steamerStock = 3;
      diorama.setPatioUpgrade(true);
      diorama.setStreetCartUpgrade(true);
      diorama.setSignboardStyle('modern');
      diorama.setFloorStyle('terrazzo');
      diorama.setWallStyle('celadon');
      renderUpgradeShop();
      renderFrame(0.016);
    },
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
