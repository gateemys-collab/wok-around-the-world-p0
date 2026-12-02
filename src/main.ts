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
  getBaseStockKey,
  getRecipeFormulaIcons,
  getTwistStockKey,
  renderFormulaHtml,
  type BaseKind,
  type DishId,
  type MethodKind,
  type RecipeDef,
  type StockKey,
  type TwistKind,
} from './scene/dishes';
import { AmbientEffects } from './scene/effects';
import { RestaurantSimulation, type StationAction } from './scene/simulation';
import { DishTurntableViewer } from './ui/dishViewer';
import { renderIcon, type IconKey } from './ui/icons';
import { sfx } from './audio/sfx';

type CamPreset = 'overview' | 'kitchen' | 'dining' | 'storefront';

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
    target: new THREE.Vector3(-5.1, 1.45, 0.0),
    distance: 10.6,
    azimuth: -1.16,
    polar: 1.12,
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
        dstDist = THREE.MathUtils.clamp(dstDist * (lastPinchDist / dist), 5.6, 22.0);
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
      dstTarget.x = THREE.MathUtils.clamp(dstTarget.x, -6.2, 4.5);
      dstTarget.z = THREE.MathUtils.clamp(dstTarget.z, -4.5, 3.5);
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
      dstDist = THREE.MathUtils.clamp(dstDist + e.deltaY * 0.008, 5.6, 22.0);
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
    dstDist = THREE.MathUtils.clamp(dstDist - 2.2, 5.6, 22.0);
  });
  document.getElementById('btn-zoom-out')!.addEventListener('click', () => {
    dstDist = THREE.MathUtils.clamp(dstDist + 2.2, 5.6, 22.0);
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
  // TAB 1: INTERACTIVE FUSION RECIPE LAB (Optional Toggleable Twist!)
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
  const labBaseEl = document.getElementById('lab-base')!;
  const labTwistEl = document.getElementById('lab-twist')!;
  const labMethodEl = document.getElementById('lab-method')!;
  const btnAddMenu = document.getElementById('btn-add-menu')!;
  const dishGrid = document.getElementById('dish-preset-grid')!;

  const makeDots = (n: number) => '●'.repeat(n) + '○'.repeat(Math.max(0, 5 - n));

  const syncLabRecipe = (customRecipe?: RecipeDef) => {
    currentLabRecipe = customRecipe ?? evaluateFusionRecipe(labBase, labTwist, labMethod);
    dishViewer.setRecipe(currentLabRecipe);
    dishNameZh.innerHTML = `${renderIcon(currentLabRecipe.icon, 18)} ${currentLabRecipe.name}`;
    dishPriceTag.textContent = `$${currentLabRecipe.price}`;
    dishTradDots.textContent = makeDots(currentLabRecipe.tradScore);
    dishLocalDots.textContent = makeDots(currentLabRecipe.localScore);
    dishBadge.textContent = currentLabRecipe.verdict;
    dishBadge.classList.toggle('fusion', currentLabRecipe.isFusion);

    const onMenu = simulation.activeMenu.some((r) => r.id === currentLabRecipe.id);
    btnAddMenu.textContent = onMenu ? '✓ 已在今日菜单' : `＋ 加入菜单 ($${currentLabRecipe.price})`;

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

  FUSION_BASES.forEach((b) => {
    const btn = document.createElement('button');
    btn.className = 'seg-btn';
    btn.dataset.val = b.id;
    btn.innerHTML = `${renderIcon(b.icon, 15)} ${b.label}`;
    btn.addEventListener('click', () => {
      labBase = b.id;
      syncLabRecipe();
    });
    labBaseEl.appendChild(btn);
  });

  // Optional toggleable twists in Recipe Lab (click again to cancel to classic!)
  FUSION_TWISTS.filter((t) => t.id !== 'classic').forEach((t) => {
    const btn = document.createElement('button');
    btn.className = 'seg-btn';
    btn.dataset.val = t.id;
    btn.innerHTML = `${renderIcon(t.icon, 15)} ${t.label}`;
    btn.addEventListener('click', () => {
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

  DISH_CATALOG.forEach((d) => {
    const btn = document.createElement('button');
    btn.className = 'dish-card-btn';
    btn.dataset.dish = d.id;
    btn.innerHTML = `<strong>${renderIcon(d.icon, 14)} ${d.name}</strong><span>$${d.price} · ${d.verdict}</span>`;
    btn.addEventListener('click', () => {
      labBase = d.base;
      labTwist = d.twist;
      labMethod = d.method;
      syncLabRecipe(d);
    });
    dishGrid.appendChild(btn);
  });

  btnAddMenu.addEventListener('click', () => {
    simulation.addRecipeToMenu(currentLabRecipe);
    syncLabRecipe(currentLabRecipe);
    renderActiveMenuList();
  });

  document.getElementById('btn-serve-dish')!.addEventListener('click', () => {
    simulation.triggerTastingReaction(currentLabRecipe.id, { recipe: currentLabRecipe });
    jumpToPreset('dining');
  });

  syncLabRecipe();

  // =========================================================
  // TAB 2: REAL ECONOMY UPGRADE SHOP + AUTOMATION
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
      effect: '水槽旁3D洗碗机 · 脏盘自动洗净',
      cost: 70,
      apply: () => diorama.setDishwasherUpgrade(true),
    },
    {
      key: 'autoRestock',
      icon: 'bot_auto',
      title: '雇佣帮厨小徒弟',
      effect: '真3D帮厨小宝 · 忙前忙后补料洗碗',
      cost: 75,
      apply: () => {},
    },
    {
      key: 'expandedTables',
      icon: 'shop',
      title: '扩建第 6 张雅座',
      effect: '客容 +2 · 餐盘上限 +3',
      cost: 80,
      apply: () => {
        diorama.setExpansion(true);
        simulation.maxPlates = 9;
        simulation.cleanPlates += 3;
        diorama.setPassCleanCount(simulation.cleanPlates);
      },
    },
  ];

  diorama.setTakeoutUpgrade(false);
  diorama.setDishwasherUpgrade(false);
  diorama.setTeaStationUpgrade(false);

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
  // TAB 3: ACTIVE MENU PRICING & NEIGHBORHOOD REGULARS ARCHIVE
  // =========================================================
  const activeMenuList = document.getElementById('active-menu-list')!;
  const regularsList = document.getElementById('regulars-list')!;
  const bizServed = document.getElementById('biz-served')!;
  const bizHygiene = document.getElementById('biz-hygiene')!;
  const bizPrep = document.getElementById('biz-prep')!;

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
  // COMPACT TACTILE KITCHEN ASSEMBLY BAR (#kitchen-bar)
  // Optional Toggleable Twist: Click to Add, Click Again to Cancel!
  // =========================================================
  let kbBase: BaseKind = 'kung_pao';
  let kbTwist: TwistKind = 'classic';
  let kbMethod: MethodKind = 'wok';

  const kbTicketsEl = document.getElementById('kb-tickets')!;
  const kbPreviewEl = document.getElementById('kb-preview')!;
  const kbBaseEl = document.getElementById('kb-base')!;
  const kbTwistEl = document.getElementById('kb-twist')!;
  const kbMethodEl = document.getElementById('kb-method')!;
  const btnFireWok = document.getElementById('btn-fire-wok') as HTMLButtonElement;

  const kbStockButtons: Array<{ btn: HTMLButtonElement; tag: HTMLSpanElement; stockKey: StockKey }> = [];

  const refreshAssemblySelection = () => {
    kbBaseEl.querySelectorAll<HTMLButtonElement>('.kb-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.val === kbBase);
    });
    kbTwistEl.querySelectorAll<HTMLButtonElement>('.kb-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.val === kbTwist);
    });
    kbMethodEl.querySelectorAll<HTMLButtonElement>('.kb-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.val === kbMethod);
    });

    const st = simulation.getHudState();
    const selTicket =
      st.pendingTickets.find((t) => t.id === st.selectedTicketId) ?? st.pendingTickets[0] ?? null;
    const isMatch =
      !!selTicket &&
      selTicket.recipe.base === kbBase &&
      selTicket.recipe.twist === kbTwist &&
      selTicket.recipe.method === kbMethod;

    // Live interactive slot preview: shows [Base] + ([Twist ×]) + [Method]
    const bHtml = renderIcon(kbBase, 18);
    const mHtml = renderIcon(kbMethod, 18);
    const checkHtml = isMatch ? renderIcon('check', 15) : '';
    if (kbTwist === 'classic') {
      kbPreviewEl.innerHTML = `${checkHtml}<span class="formula-icons">${bHtml}<span class="f-plus">+</span>${mHtml}</span>`;
    } else {
      kbPreviewEl.innerHTML = `${checkHtml}<span class="formula-icons">${bHtml}<span class="f-plus">+</span><button type="button" class="kb-twist-clear" title="点击取消加料">${renderIcon(kbTwist, 17)}<span>×</span></button><span class="f-plus">+</span>${mHtml}</span>`;
      const clr = kbPreviewEl.querySelector<HTMLButtonElement>('.kb-twist-clear');
      clr?.addEventListener('click', () => {
        kbTwist = 'classic';
        sfx.ingredientPlop(0);
        refreshAssemblySelection();
      });
    }
    kbPreviewEl.classList.toggle('match', isMatch);
    btnFireWok.disabled = st.pendingTickets.length === 0 || st.freeWoks === 0;
    btnFireWok.classList.toggle('matched', isMatch);
  };

  const BASE_SHORT: Record<BaseKind, string> = {
    dumpling: '饺子',
    mapo: '麻婆',
    kung_pao: '鸡丁',
    rice: '炒饭',
    bao: '小笼',
    mantou: '馒头',
  };
  const TWIST_SHORT: Record<TwistKind, string> = {
    classic: '本味',
    cheese: '芝士',
    pineapple: '菠萝',
    choco: '黑巧',
    icecream: '冰球',
    bacon: '培根',
  };
  const METHOD_SHORT: Record<MethodKind, string> = {
    wok: '猛炒',
    fry: '油炸',
    steam: '清蒸',
  };

  FUSION_BASES.forEach((b, idx) => {
    const btn = document.createElement('button');
    btn.className = 'kb-btn';
    btn.dataset.val = b.id;
    btn.title = `${b.label}（主料）`;
    btn.innerHTML = `${renderIcon(b.icon, 24)}<span class="kb-lbl">${BASE_SHORT[b.id]}</span><span class="stock-tag"></span>`;
    const tag = btn.querySelector('.stock-tag') as HTMLSpanElement;
    btn.addEventListener('click', () => {
      kbBase = b.id;
      sfx.ingredientPlop(idx);
      refreshAssemblySelection();
    });
    kbBaseEl.appendChild(btn);
    kbStockButtons.push({ btn, tag, stockKey: getBaseStockKey(b.id) });
  });

  // 5 Optional Twists ONLY — clicking an active twist toggles it OFF back to 'classic'!
  FUSION_TWISTS.filter((t) => t.id !== 'classic').forEach((t, idx) => {
    const btn = document.createElement('button');
    btn.className = 'kb-btn';
    btn.dataset.val = t.id;
    btn.title = `${t.label}（可选加料，再点一次取消）`;
    btn.innerHTML = `${renderIcon(t.icon, 24)}<span class="kb-lbl">${TWIST_SHORT[t.id]}</span><span class="stock-tag"></span>`;
    const tag = btn.querySelector('.stock-tag') as HTMLSpanElement;
    const sk = getTwistStockKey(t.id)!;
    btn.addEventListener('click', () => {
      kbTwist = kbTwist === t.id ? 'classic' : t.id;
      sfx.ingredientPlop(kbTwist === 'classic' ? 0 : idx + 2);
      refreshAssemblySelection();
    });
    kbTwistEl.appendChild(btn);
    kbStockButtons.push({ btn, tag, stockKey: sk });
  });

  FUSION_METHODS.forEach((m, idx) => {
    const btn = document.createElement('button');
    btn.className = 'kb-btn';
    btn.dataset.val = m.id;
    btn.title = `${m.label}（火候）`;
    btn.innerHTML = `${renderIcon(m.icon, 24)}<span class="kb-lbl">${METHOD_SHORT[m.id]}</span>`;
    btn.addEventListener('click', () => {
      kbMethod = m.id;
      sfx.ingredientPlop(idx + 4);
      refreshAssemblySelection();
    });
    kbMethodEl.appendChild(btn);
  });

  const fireCurrentAssembly = () => {
    const st = simulation.getHudState();
    const res = simulation.cookAssembledDish(st.selectedTicketId, kbBase, kbTwist, kbMethod);
    if (res.ok) {
      // Auto-clear optional twist after firing so the next 2-item classic dish is clean!
      kbTwist = 'classic';
      refreshAssemblySelection();
      if (activeDrawerTab === 'customize') renderUpgradeShop();
    }
  };

  btnFireWok.addEventListener('click', fireCurrentAssembly);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && prepModal.classList.contains('hidden') && dayModal.classList.contains('hidden')) {
      const st = simulation.getHudState();
      if (simulation.mode === 'service' && st.pendingTickets.length > 0 && st.freeWoks > 0) {
        e.preventDefault();
        fireCurrentAssembly();
      }
    }
  });

  refreshAssemblySelection();

  // =========================================================
  // PRE-SHIFT NYC MARKET & INVENTORY STOCKING MODAL (#prep-modal)
  // =========================================================
  const prepModal = document.getElementById('prep-modal')!;
  const prepTitle = document.getElementById('prep-title')!;
  const prepCash = document.getElementById('prep-cash')!;
  const prepMktIcon = document.getElementById('prep-mkt-icon')!;
  const prepMktText = document.getElementById('prep-mkt-text')!;
  const prepStockList = document.getElementById('prep-stock-list')!;
  const prepMenuChips = document.getElementById('prep-menu-chips')!;
  const btnMorningChop = document.getElementById('btn-morning-chop') as HTMLButtonElement;
  const btnPrepClose = document.getElementById('btn-prep-close')!;
  const btnLaunchDay = document.getElementById('btn-launch-day')!;

  const renderPrepModal = () => {
    const st = simulation.getHudState();
    prepTitle.textContent = st.prepPhase ? `第 ${st.day} 天 · 晨间备餐与进货` : `第 ${st.day} 天 · 行情与备货`;
    prepCash.textContent = `$${st.cash}`;
    prepMktIcon.innerHTML = renderIcon(st.market.icon, 20);
    prepMktText.textContent = st.market.badge;
    btnPrepClose.style.display = st.prepPhase ? 'none' : '';
    btnLaunchDay.textContent = st.prepPhase ? `开启第 ${st.day} 天营业` : '返回店面继续营业';

    const alreadyPrepped = st.preppedDishesLeft >= 5;
    btnMorningChop.textContent = alreadyPrepped ? '✓ 已备好 5 道' : '切配 -$4';
    btnMorningChop.classList.toggle('owned', alreadyPrepped);
    btnMorningChop.disabled = alreadyPrepped || st.cash < 4;

    prepStockList.innerHTML = '';
    for (const s of STOCK_CATALOG) {
      const unit = simulation.getUnitStockCost(s.key);
      const isSale = st.market.saleStock === s.key;
      const qty = st.stock[s.key];
      const row = document.createElement('div');
      row.className = 'prep-stock-row';
      row.innerHTML = `
        <div class="prep-stock-meta">
          <span class="stat-pill">${renderIcon(s.icon, 16)} <b>${s.label}</b></span>
          <span class="${isSale ? 'prep-sale-tag' : ''}">${isSale ? `5折 $${unit}` : `$${unit}/份`}</span>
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
            if (activeDrawerTab === 'customize') renderUpgradeShop();
          }
        });
      });
      prepStockList.appendChild(row);
    }

    const poolMap = new Map<string, RecipeDef>();
    DISH_CATALOG.forEach((r) => poolMap.set(r.id, r));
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
  hudMarket.addEventListener('click', openPrepModal);
  btnPrepClose.addEventListener('click', closePrepModal);
  btnLaunchDay.addEventListener('click', () => {
    if (simulation.prepPhase) {
      simulation.launchPreparedDay();
      setTimeMode('day', false);
    }
    closePrepModal();
  });

  // =========================================================
  // END-OF-DAY RECEIPT MODAL
  // =========================================================
  const dayModal = document.getElementById('day-modal')!;
  document.getElementById('btn-next-day')!.addEventListener('click', () => {
    dayModal.classList.add('hidden');
    simulation.openPrepForNextDay();
    openPrepModal();
  });
  document.getElementById('btn-rcpt-lab')!.addEventListener('click', () => {
    dayModal.classList.add('hidden');
    openDrawer('dishes');
  });
  document.getElementById('btn-rcpt-shop')!.addEventListener('click', () => {
    dayModal.classList.add('hidden');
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
  let lastStockSig = '';
  let lastMarketId = '';

  const syncHudReadout = () => {
    const st = simulation.getHudState();
    hudDayLabel.textContent = `第 ${st.day} 天`;
    hudClock.textContent = st.clockText;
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

    const ticketSig =
      `${st.selectedTicketId ?? ''}|${st.freeWoks}|` +
      st.pendingTickets.map((t) => `${t.id}:${t.label}:${t.recipe.id}`).join(',');
    if (ticketSig !== lastTicketSig) {
      lastTicketSig = ticketSig;
      kbTicketsEl.innerHTML = '';
      if (st.pendingTickets.length === 0) {
        const empty = document.createElement('span');
        empty.className = 'kb-ticket-empty';
        empty.textContent = '点餐桌接单后，按图标配料下锅';
        kbTicketsEl.appendChild(empty);
      } else {
        for (const t of st.pendingTickets) {
          const btn = document.createElement('button');
          btn.className = `kb-ticket${t.id === st.selectedTicketId ? ' active' : ''}`;
          btn.innerHTML = `<span>${t.label}</span>${renderFormulaHtml(t.recipe.base, t.recipe.twist, t.recipe.method, 17)}`;
          btn.addEventListener('click', () => {
            simulation.handleAction({ kind: 'select_ticket', ticketId: t.id });
            refreshAssemblySelection();
          });
          kbTicketsEl.appendChild(btn);
        }
      }
      refreshAssemblySelection();
    }

    const stockSig = STOCK_CATALOG.map((s) => `${s.key}:${st.stock[s.key]}`).join(',');
    if (stockSig !== lastStockSig) {
      lastStockSig = stockSig;
      for (const entry of kbStockButtons) {
        const qty = st.stock[entry.stockKey];
        entry.tag.textContent = `${qty}`;
        entry.btn.classList.toggle('stock-empty', qty <= 0);
      }
    }

    if (st.dayOver && st.summary && shownModalDay !== st.day) {
      shownModalDay = st.day;
      const s = st.summary;
      document.getElementById('rcpt-title')!.textContent = `第 ${s.day} 天 · 打烊核算`;
      document.getElementById('rcpt-served')!.textContent =
        s.wrongCount > 0 ? `${s.served} 单（错${s.wrongCount}）` : `${s.served} 单`;
      document.getElementById('rcpt-wokhei')!.textContent = `${s.wokHei} 次`;
      document.getElementById('rcpt-grade')!.textContent = `${s.healthGrade} 级 (${s.hygieneScore}分)`;
      document.getElementById('rcpt-stars')!.textContent = `${s.regularStarsTotal} ★`;
      document.getElementById('rcpt-gross')!.textContent = `+$${s.grossRevenue}`;
      document.getElementById('rcpt-tips')!.textContent = `+$${s.tips}`;
      document.getElementById('rcpt-stock')!.textContent = `-$${s.stockSpent}`;
      document.getElementById('rcpt-spoil')!.textContent = `${s.spoiledUnits} 份`;
      document.getElementById('rcpt-rent')!.textContent = `-$${s.rent}`;
      document.getElementById('rcpt-net')!.textContent = `${s.netProfit >= 0 ? '+' : ''}$${s.netProfit}`;
      document.getElementById('rcpt-cash')!.textContent = `$${s.cashAfter}`;
      document.getElementById('rcpt-trad')!.textContent = `${s.tradRep}`;
      document.getElementById('rcpt-local')!.textContent = `${s.localRep}`;
      document.getElementById('btn-next-day')!.textContent = `核算完毕 · 第 ${s.day + 1} 天备餐与进货 →`;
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
      kbBase = base;
      kbTwist = twist;
      kbMethod = method;
      const res = simulation.cookAssembledDish(ticketId, base, twist, method);
      if (res.ok) kbTwist = 'classic';
      refreshAssemblySelection();
      renderFrame(0.016);
      return res;
    },
    getAssemblyState: () => ({ base: kbBase, twist: kbTwist, method: kbMethod }),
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
      simulation.triggerTastingReaction(id);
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
    applyUpgradeShowcase: () => {
      simulation.upgrades.bistroChairs = true;
      simulation.upgrades.expandedTables = true;
      simulation.upgrades.kitchenUpgraded = true;
      simulation.upgrades.takeoutUpgraded = true;
      simulation.upgrades.dishwasher = true;
      simulation.upgrades.teaDispenser = true;
      simulation.upgrades.autoRestock = true;
      diorama.setFurnitureStyle('bistro');
      diorama.setExpansion(true);
      diorama.setKitchenTier('upgraded');
      diorama.setTakeoutUpgrade(true);
      diorama.setDishwasherUpgrade(true);
      diorama.setTeaStationUpgrade(true);
      diorama.setSignboardStyle('modern');
      diorama.setFloorStyle('terrazzo');
      diorama.setWallStyle('celadon');
      renderUpgradeShop();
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
