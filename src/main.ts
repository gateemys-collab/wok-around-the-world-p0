import * as THREE from 'three';
import './styles.css';
import { createMaterialBank } from './scene/materials';
import { loadAllAssets } from './scene/assets';
import { createLightingRig, type TimeMode } from './scene/lighting';
import { buildRestaurantDiorama } from './scene/diorama';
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
import { sfx } from './audio/sfx';

type CamPreset = 'overview' | 'kitchen' | 'dining' | 'storefront';

interface CamTarget {
  target: THREE.Vector3;
  distance: number;
  azimuth: number;
  polar: number;
}

const CAM_PRESETS: Record<CamPreset, CamTarget> = {
  overview: {
    target: new THREE.Vector3(-0.35, 0.95, -0.35),
    distance: 16.4,
    azimuth: -0.74,
    polar: 0.96,
  },
  kitchen: {
    target: new THREE.Vector3(-0.65, 1.05, -3.15),
    distance: 6.4,
    azimuth: -0.32,
    polar: 0.84,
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

async function bootstrap() {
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

  const simulation = new RestaurantSimulation(assets, diorama, dishComposer);
  scene.add(simulation.group);

  const dishCanvas = document.getElementById('dish-canvas') as HTMLCanvasElement;
  const dishViewer = new DishTurntableViewer(dishCanvas, dishComposer);

  loadFill.style.width = '100%';
  setTimeout(() => loadOverlay.classList.add('done'), 180);

  // =========================================================
  // DAMPED DIORAMA CAMERA CONTROLLER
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
    btnSfx.textContent = sfx.muted ? '🔇' : '🔊';
  });

  btnPause.addEventListener('click', () => {
    paused = !paused;
    btnPause.classList.toggle('active', paused);
    btnPause.textContent = paused ? '▶' : '⏸';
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
  // TAB 1: INTERACTIVE FUSION RECIPE LAB (Base x Twist x Method)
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
    dishNameZh.textContent = `${currentLabRecipe.icon} ${currentLabRecipe.name}`;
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
    btn.textContent = `${b.icon} ${b.label}`;
    btn.addEventListener('click', () => {
      labBase = b.id;
      syncLabRecipe();
    });
    labBaseEl.appendChild(btn);
  });

  FUSION_TWISTS.forEach((t) => {
    const btn = document.createElement('button');
    btn.className = 'seg-btn';
    btn.dataset.val = t.id;
    btn.textContent = `${t.icon} ${t.label}`;
    btn.addEventListener('click', () => {
      labTwist = t.id;
      syncLabRecipe();
    });
    labTwistEl.appendChild(btn);
  });

  FUSION_METHODS.forEach((m) => {
    const btn = document.createElement('button');
    btn.className = 'seg-btn';
    btn.dataset.val = m.id;
    btn.textContent = `${m.icon} ${m.label}`;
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
    btn.innerHTML = `<strong>${d.icon} ${d.name}</strong><span>$${d.price} · ${d.verdict}</span>`;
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
  // TAB 2: REAL ECONOMY UPGRADE SHOP + DECOR
  // =========================================================
  const shopCashLabel = document.getElementById('shop-cash-label')!;
  const shopUpgradeList = document.getElementById('shop-upgrade-list')!;
  const chkSandbox = document.getElementById('chk-sandbox') as HTMLInputElement;

  interface UpgradeSpec {
    key: keyof typeof simulation.upgrades;
    title: string;
    effect: string;
    cost: number;
    apply: () => void;
  }

  const UPGRADE_SPECS: UpgradeSpec[] = [
    {
      key: 'bistroChairs',
      title: '胡桃木布艺椅',
      effect: '顾客小费 +15%',
      cost: 45,
      apply: () => diorama.setFurnitureStyle('bistro'),
    },
    {
      key: 'takeoutUpgraded',
      title: '外卖自取货架',
      effect: '外卖单价 +30% · 更耐心',
      cost: 55,
      apply: () => diorama.setTakeoutUpgrade(true),
    },
    {
      key: 'teaDispenser',
      title: '🍵 自动保温茶桶',
      effect: '耐心偏低自动续茶 · 解放双手',
      cost: 60,
      apply: () => {},
    },
    {
      key: 'kitchenUpgraded',
      title: '三头猛火灶＋保温桥',
      effect: '双锅并行炒菜 · 更大锅气区',
      cost: 65,
      apply: () => diorama.setKitchenTier('upgraded'),
    },
    {
      key: 'dishwasher',
      title: '🫧 商用洗碗机',
      effect: '脏盘自动洗净 · 告别卡盘',
      cost: 70,
      apply: () => {},
    },
    {
      key: 'autoRestock',
      title: '🤖 帮厨自动补货',
      effect: '断货自动从冰箱补料',
      cost: 75,
      apply: () => {},
    },
    {
      key: 'expandedTables',
      title: '扩建第 6 张餐桌',
      effect: '客容 +2 · 餐盘上限 +3',
      cost: 80,
      apply: () => {
        diorama.setExpansion(true);
        simulation.maxPlates = 9;
        simulation.cleanPlates += 3;
      },
    },
  ];

  // Start with takeout rack hidden until bought (or sandboxed)
  diorama.setTakeoutUpgrade(false);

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
          <strong>${u.title}</strong>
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
  // TAB 3: ACTIVE MENU LIST
  // =========================================================
  const activeMenuList = document.getElementById('active-menu-list')!;
  const bizServed = document.getElementById('biz-served')!;
  const bizWokHei = document.getElementById('biz-wokhei')!;
  const bizQueue = document.getElementById('biz-queue')!;

  const renderActiveMenuList = () => {
    activeMenuList.innerHTML = '';
    for (const r of simulation.activeMenu) {
      const row = document.createElement('div');
      row.className = 'menu-line';
      row.innerHTML = `<span>${r.icon} ${r.name} <small style="opacity:.7">${getRecipeFormulaIcons(r)}</small>${r.isFusion ? ` <em>${r.verdict}</em>` : ''}</span><b>$${r.price}</b>`;
      activeMenuList.appendChild(row);
    }
  };
  renderActiveMenuList();

  // =========================================================
  // COMPACT TACTILE KITCHEN ASSEMBLY BAR (#kitchen-bar)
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

    const bIcon = FUSION_BASES.find((x) => x.id === kbBase)?.icon ?? '🍗';
    const tIcon = FUSION_TWISTS.find((x) => x.id === kbTwist)?.icon ?? '✨';
    const mIcon = FUSION_METHODS.find((x) => x.id === kbMethod)?.icon ?? '🔥';
    const formula = kbTwist === 'classic' ? `${bIcon}${mIcon}` : `${bIcon}+${tIcon}${mIcon}`;

    const st = simulation.getHudState();
    const selTicket =
      st.pendingTickets.find((t) => t.id === st.selectedTicketId) ?? st.pendingTickets[0] ?? null;
    const isMatch =
      !!selTicket &&
      selTicket.recipe.base === kbBase &&
      selTicket.recipe.twist === kbTwist &&
      selTicket.recipe.method === kbMethod;

    kbPreviewEl.textContent = isMatch ? `✓ ${formula}` : formula;
    kbPreviewEl.classList.toggle('match', isMatch);
    btnFireWok.disabled = st.pendingTickets.length === 0 || st.freeWoks === 0;
  };

  FUSION_BASES.forEach((b, idx) => {
    const btn = document.createElement('button');
    btn.className = 'kb-btn';
    btn.dataset.val = b.id;
    btn.title = `${b.label}（主料）`;
    const tag = document.createElement('span');
    tag.className = 'stock-tag';
    btn.append(document.createTextNode(b.icon), tag);
    btn.addEventListener('click', () => {
      kbBase = b.id;
      sfx.ingredientPlop(idx);
      refreshAssemblySelection();
    });
    kbBaseEl.appendChild(btn);
    kbStockButtons.push({ btn, tag, stockKey: getBaseStockKey(b.id) });
  });

  FUSION_TWISTS.forEach((t, idx) => {
    const btn = document.createElement('button');
    btn.className = 'kb-btn';
    btn.dataset.val = t.id;
    btn.title = `${t.label}（配料）`;
    const sk = getTwistStockKey(t.id);
    if (sk) {
      const tag = document.createElement('span');
      tag.className = 'stock-tag';
      btn.append(document.createTextNode(t.icon), tag);
      kbStockButtons.push({ btn, tag, stockKey: sk });
    } else {
      btn.textContent = t.icon;
    }
    btn.addEventListener('click', () => {
      kbTwist = t.id;
      sfx.ingredientPlop(idx + 2);
      refreshAssemblySelection();
    });
    kbTwistEl.appendChild(btn);
  });

  FUSION_METHODS.forEach((m, idx) => {
    const btn = document.createElement('button');
    btn.className = 'kb-btn';
    btn.dataset.val = m.id;
    btn.title = `${m.label}（火候）`;
    btn.textContent = m.icon;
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
  const btnPrepClose = document.getElementById('btn-prep-close')!;
  const btnLaunchDay = document.getElementById('btn-launch-day')!;

  const renderPrepModal = () => {
    const st = simulation.getHudState();
    prepTitle.textContent = st.prepPhase ? `第 ${st.day} 天 · 开市备货` : `第 ${st.day} 天 · 行情与补货`;
    prepCash.textContent = `$${st.cash}`;
    prepMktIcon.textContent = st.market.icon;
    prepMktText.textContent = st.market.badge;
    btnPrepClose.style.display = st.prepPhase ? 'none' : '';
    btnLaunchDay.textContent = st.prepPhase ? `▶ 开启第 ${st.day} 天营业` : '✓ 返回店面继续营业';

    prepStockList.innerHTML = '';
    for (const s of STOCK_CATALOG) {
      const unit = simulation.getUnitStockCost(s.key);
      const isSale = st.market.saleStock === s.key;
      const qty = st.stock[s.key];
      const row = document.createElement('div');
      row.className = 'prep-stock-row';
      row.innerHTML = `
        <div class="prep-stock-meta">
          <span>${s.icon} <b>${s.label}</b></span>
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

    // Menu curation chips (starter + unlocked/custom dishes)
    const poolMap = new Map<string, RecipeDef>();
    DISH_CATALOG.forEach((r) => poolMap.set(r.id, r));
    simulation.activeMenu.forEach((r) => poolMap.set(r.id, r));
    prepMenuChips.innerHTML = '';
    for (const r of poolMap.values()) {
      const onMenu = simulation.activeMenu.some((m) => m.id === r.id);
      const chip = document.createElement('button');
      chip.className = `prep-menu-chip${onMenu ? ' active' : ''}`;
      chip.textContent = `${r.icon} ${r.name} $${r.price}`;
      chip.addEventListener('click', () => {
        simulation.toggleRecipeOnMenu(r);
        renderPrepModal();
        renderActiveMenuList();
      });
      prepMenuChips.appendChild(chip);
    }
  };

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
  // INTERACTIVE SPATIAL ACTION BADGES + FLOATING POPUPS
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

      const teaHtml = item.secondaryAction
        ? `<button type="button" class="sb-tea-btn">${item.secondaryAction.label}</button>`
        : '';
      const html = `<div class="sb-row"><span>${item.icon}</span><span>${item.text}</span>${item.subtext ? `<span class="sb-sub">${item.subtext}</span>` : ''}${teaHtml}</div>${barHtml}`;
      if (entry.lastHtml !== html) {
        el.innerHTML = html;
        entry.lastHtml = html;
      }
    }

    for (const [id, entry] of bubbleEls.entries()) {
      if (!seen.has(id)) {
        entry.el.remove();
        bubbleEls.delete(id);
      }
    }

    // Floating +$ / Wok-Hei popups
    const pops = simulation.getPopups();
    const seenPops = new Set<string>();
    for (const p of pops) {
      seenPops.add(p.id);
      let el = popupEls.get(p.id);
      if (!el) {
        el = document.createElement('div');
        el.className = `float-popup pop-${p.color}`;
        el.textContent = p.text;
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

  const syncHudReadout = () => {
    const st = simulation.getHudState();
    hudDayLabel.textContent = `第 ${st.day} 天`;
    hudClock.textContent = st.clockText;
    hudCash.textContent = `$${st.cash}`;
    hudDayFill.style.width = `${Math.round(st.dayProgress * 100)}%`;
    hudTrad.textContent = `${st.tradRep}`;
    hudLocal.textContent = `${st.localRep}`;
    hudPlates.textContent = `${st.cleanPlates}/${st.maxPlates}`;
    hudPlatesWrap.classList.toggle('plates-low', st.cleanPlates <= 1);
    hudServed.textContent = `${st.servedToday}`;
    hudMarketIcon.textContent = st.market.icon;
    hudMarketText.textContent = st.market.badge;
    bizServed.textContent = `${st.servedToday}`;
    bizWokHei.textContent = `${st.wokHeiToday}`;
    bizQueue.textContent = `${st.pendingTickets.length} / ${st.passCount}`;

    // Sync pending ticket tabs only when changed
    const ticketSig =
      `${st.selectedTicketId ?? ''}|${st.freeWoks}|` +
      st.pendingTickets.map((t) => `${t.id}:${t.label}:${t.formulaIcons}`).join(',');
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
          btn.textContent = `${t.label} ${t.formulaIcons}`;
          btn.addEventListener('click', () => {
            simulation.handleAction({ kind: 'select_ticket', ticketId: t.id });
            refreshAssemblySelection();
          });
          kbTicketsEl.appendChild(btn);
        }
      }
      refreshAssemblySelection();
    }

    // Sync live ingredient stock badges on assembly buttons only when changed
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
      document.getElementById('rcpt-title')!.textContent = `第 ${s.day} 天 · 打烊结算`;
      document.getElementById('rcpt-served')!.textContent =
        s.wrongCount > 0 ? `${s.served} 单（错${s.wrongCount}）` : `${s.served} 单`;
      document.getElementById('rcpt-wokhei')!.textContent = `${s.wokHei} 次`;
      document.getElementById('rcpt-gross')!.textContent = `+$${s.grossRevenue}`;
      document.getElementById('rcpt-tips')!.textContent = `+$${s.tips}`;
      document.getElementById('rcpt-stock')!.textContent = `-$${s.stockSpent}`;
      document.getElementById('rcpt-spoil')!.textContent = `${s.spoiledUnits} 份`;
      document.getElementById('rcpt-rent')!.textContent = `-$${s.rent}`;
      document.getElementById('rcpt-net')!.textContent = `${s.netProfit >= 0 ? '+' : ''}$${s.netProfit}`;
      document.getElementById('rcpt-cash')!.textContent = `$${s.cashAfter}`;
      document.getElementById('rcpt-trad')!.textContent = `${s.tradRep}`;
      document.getElementById('rcpt-local')!.textContent = `${s.localRep}`;
      document.getElementById('btn-next-day')!.textContent = `📦 第 ${s.day + 1} 天进货准备 →`;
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
      refreshAssemblySelection();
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
