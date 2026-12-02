# 第三方素材、工具、依赖与 Skills 许可证清单

本项目（《中餐馆开到海外了》P0 场景美术试制原型 — **福临门 · Fortune Wok**）严格遵守商业化可用、零付费订阅原则，所有运行时依赖、外部 PBR 材质及开发期工具均经过许可证审核并记录完整来源。

---

## 1. 外部 PBR 材质贴图（Poly Haven · CC0 1.0）

所有 PBR 贴图（漫反射 `diff`、法线 `nor_gl`、粗糙度 `rough`）均来自 [Poly Haven](https://polyhaven.com/textures)，授权协议为 **CC0 1.0 Universal（公有领域）**，允许免费修改、分发与商业使用，无署名强制义务（仍在此完整致谢原作者）。项目内已压缩为 512×512 JPEG 以保证 Web 加载速度，原始下载溯源见 `public/assets/textures/provenance.json`。

| 场景用途 | Poly Haven 资产 ID | 名称 | 原作者 | 许可证 | 原链接 |
|---|---|---|---|---|---|
| 纽约街边红砖外墙 / 裸砖内墙 | `red_brick_03` | Red Brick 03 | Rob Tuytel | **CC0 1.0** | https://polyhaven.com/a/red_brick_03 |
| 用餐区温润木地板 | `wood_floor_deck` | Wood Floor Deck | Dimitrios Savva | **CC0 1.0** | https://polyhaven.com/a/wood_floor_deck |
| 实木餐桌 / 护墙板 | `oak_veneer_01` | Oak Veneer 01 | Jenelle van Heerden | **CC0 1.0** | https://polyhaven.com/a/oak_veneer_01 |
| 厨房防滑地砖 / 浅灰砖面 | `floor_tiles_04` | Floor Tiles 04 | Rob Tuytel | **CC0 1.0** | https://polyhaven.com/a/floor_tiles_04 |
| 可替换暖棕瓷砖地面 | `brown_floor_tiles` | Brown Floor Tiles | Rob Tuytel | **CC0 1.0** | https://polyhaven.com/a/brown_floor_tiles |
| 纽约人行道水泥 / 柏油路基 | `concrete_pavement` | Concrete Pavement | Charlotte Baglioni | **CC0 1.0** | https://polyhaven.com/a/concrete_pavement |
| 室内灰泥墙面（米白 / 青瓷） | `painted_plaster_wall` | Painted Plaster Wall | Amal Kumar | **CC0 1.0** | https://polyhaven.com/a/painted_plaster_wall |
| 不锈钢厨具 / 操作台 / 排烟罩 | `metal_plate` | Metal Plate | Rob Tuytel | **CC0 1.0** | https://polyhaven.com/a/metal_plate |

> 注：调研阶段同步评估了 KayKit Restaurant Bits（CC0）与 Kenney Furniture/Food Kits（CC0），因两者均为圆润低多边形玩具风格，与本项目「精致微缩景观 / Cozy Realism」美术方向存在风格冲突，故未采用；转而采用 **Blender 4.0.2 原创建模 + Poly Haven CC0 真实 PBR 贴图** 以保证整体质感高度统一。

---

## 2. 项目自研 3D 资产与建模工具

| 资产 / 工具 | 说明 | 许可证 / 权属 |
|---|---|---|
| **Blender 4.0.2** | 仅作为开发期离线建模与 GLB 导出工具使用（GPLv3 工具本身不打包进游戏）；其输出的 `.glb` 模型及建模脚本归项目方所有，可自由商用。 | GNU GPLv3（仅构建期工具） |
| `tools/blender/build_characters.py` → `public/assets/models/chars/*.glb` | 7 名原创微缩比例分层关节人物模型（厨师、服务员、外卖员、4 名不同服饰街区顾客） | 项目方自有原创 |
| `tools/blender/build_props.py` → `public/assets/models/props/*.glb` | 暖橡木曲背餐椅、胡桃木布艺餐椅、圆底铁炒锅、三层竹蒸笼、陶瓷吊灯、招财猫、16 个模块化 3D 菜品/餐具组件 | 项目方自有原创 |
| 程序化 Canvas 贴图（`src/scene/materials.ts`） | 中英文三套招牌（福临门 · Fortune Wok）、门口黑板菜单、墙面菜单、装饰画、香米米袋、地铁墙砖 | 项目方自有原创 |

---

## 3. 运行时与构建期开源依赖（NPM）

| 包名 | 版本 | 许可证 | 用途 | 商用兼容性 |
|---|---|---|---|---|
| [three](https://github.com/mrdoob/three.js) | ^0.172.0 | **MIT** | WebGL 3D 渲染、PBR 光照、PMREM 环境反射与 GLTF 加载 | 允许商用，保留版权声明 |
| [typescript](https://github.com/microsoft/TypeScript) | ^5.8.2 | **Apache-2.0** | 强类型工程开发（仅构建期） | 允许商用 |
| [vite](https://github.com/vitejs/vite) | ^6.2.3 | **MIT** | 本地开发与静态资源打包（仅构建期） | 允许商用 |
| [Playwright](https://playwright.dev/) | 系统预装 | **Apache-2.0** | 无头浏览器实拍截图与性能验收测试（仅开发测试期） | 允许商用 |

---

## 4. 开发期参考的 Agent Skills（不打入游戏运行包）

| Skill 名称 | 上游来源 | 锁定 Commit / 归属 | 许可证 | 作用 |
|---|---|---|---|---|
| `threejs-haussmann-pbr` | `CloudAI-X/threejs-skills` | `0e181866f095b5f06d005133876e926515390d95` | **MIT** | Three.js PBR 灯光、PMREM、阴影调优与 Draw Call 控制规范 |
| `frontend-design` | Anthropic | 环境内置审计版 | **Apache-2.0** | 避免模板化后台 UI，指导暖餐单轻磨砂 HUD 视觉设计 |
| `webapp-testing` | Anthropic | 环境内置审计版 | **Apache-2.0** | Playwright 自动化浏览器验收与截图验证规范 |
