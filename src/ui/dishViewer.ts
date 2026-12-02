import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  DISH_CATALOG,
  DishComposer,
  type ContainerType,
  type DishId,
  type RecipeDef,
  type ToppingType,
} from '../scene/dishes';

export class DishTurntableViewer {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private turntable: THREE.Group;
  private composer: DishComposer;
  private canvas: HTMLCanvasElement;

  private yaw = 0.45;
  private pitch = 0.56;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  public currentRecipe: RecipeDef = DISH_CATALOG[0];
  public currentContainer: ContainerType = 'plate';
  public currentTopping: ToppingType = 'none';

  constructor(canvas: HTMLCanvasElement, composer: DishComposer) {
    this.canvas = canvas;
    this.composer = composer;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.68;

    this.camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.05, 10);
    this.camera.position.set(0, 0.25, 0.44);
    this.camera.lookAt(0, 0.03, 0);

    // Warm food-photography key + soft fill + rim light
    const key = new THREE.DirectionalLight(0xfff3de, 2.3);
    key.position.set(1.2, 2.0, 1.4);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xdce6f5, 0.9);
    fill.position.set(-1.5, 1.0, 0.8);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffd8a4, 1.15);
    rim.position.set(0, 1.2, -1.6);
    this.scene.add(rim);

    // Subtle walnut coaster plinth under the dish
    const coaster = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.15, 0.012, 32),
      new THREE.MeshStandardMaterial({ color: 0x5c3e29, roughness: 0.48 })
    );
    coaster.position.y = -0.006;
    this.scene.add(coaster);

    this.turntable = new THREE.Group();
    this.scene.add(this.turntable);

    this.bindInput();
    this.setRecipe(DISH_CATALOG[0]);
  }

  private bindInput() {
    const onDown = (x: number, y: number) => {
      this.dragging = true;
      this.lastX = x;
      this.lastY = y;
    };
    const onMove = (x: number, y: number) => {
      if (!this.dragging) return;
      this.yaw += (x - this.lastX) * 0.012;
      this.pitch = THREE.MathUtils.clamp(this.pitch + (y - this.lastY) * 0.008, 0.28, 1.15);
      this.lastX = x;
      this.lastY = y;
    };
    const onUp = () => {
      this.dragging = false;
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      onDown(e.clientX, e.clientY);
    });
    this.canvas.addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);
  }

  public setRecipe(recipe: RecipeDef) {
    this.currentRecipe = recipe;
    this.currentContainer = recipe.container;
    this.currentTopping = 'none';
    this.rebuildDish();
  }

  public selectPreset(id: DishId) {
    const spec = DISH_CATALOG.find((d) => d.id === id) ?? DISH_CATALOG[0];
    this.setRecipe(spec);
  }

  public setContainer(c: ContainerType) {
    this.currentContainer = c;
    this.rebuildDish();
  }

  public setTopping(t: ToppingType) {
    this.currentTopping = t;
    this.rebuildDish();
  }

  private rebuildDish() {
    while (this.turntable.children.length > 0) {
      this.turntable.remove(this.turntable.children[0]);
    }
    const dish = this.composer.composeRecipe(
      this.currentRecipe,
      this.currentContainer,
      this.currentTopping === 'none' ? undefined : this.currentTopping
    );
    this.turntable.add(dish);
  }

  public render(dt: number, active: boolean) {
    if (!active) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    if (this.canvas.width !== w * this.renderer.getPixelRatio() || this.canvas.height !== h * this.renderer.getPixelRatio()) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    if (!this.dragging) {
      this.yaw += dt * 0.42;
    }

    const r = 0.44;
    this.camera.position.set(
      Math.sin(this.yaw) * Math.cos(this.pitch) * r,
      Math.sin(this.pitch) * r + 0.04,
      Math.cos(this.yaw) * Math.cos(this.pitch) * r
    );
    this.camera.lookAt(0, 0.032, 0);
    this.renderer.render(this.scene, this.camera);
  }
}
