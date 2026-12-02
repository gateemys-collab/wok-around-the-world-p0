# 福临门 · Fortune Wok — 《中餐馆开到海外了》P0 场景美术试制原型

> **在线直接预览**：https://gateemys-collab.github.io/wok-around-the-world-p0/  
> **英文暂定名**：Wok Around the World · P0 Scene & Visual Prototype  
> **开发阶段**：P0（仅验证微缩场景美术质感、空间结构、动态表现、菜品组件化与扩展能力，不含正式经营数值系统）

![白天全景](screenshots/01-day-overview.jpg)

---

## 一、P0 核心试制成果一览

1. **精致微缩景观 3D 场景（Detailed Miniature Diorama / Cozy Realism）**
   - 选址设定为**纽约下东区红砖街边小店「福临门 · Fortune Wok」**，采用「双面完整背墙 + 临街透视橱窗 + 干净剖切底座」微缩建筑方案，在单一 30° 低畸变镜头下同时看清**街边砖墙立面**与**室内明厨 / 用餐区 / 收银外卖区 / 储物角**。
   - 建筑与家具全面结合 **Poly Haven CC0 真实 PBR 贴图（漫反射 / 法线 / 粗糙度）**、**PMREM 环境反射**、**ACESFilmic 色调映射** 与 **柔和实时阴影**，清晰区分红砖墙、暖橡木、不锈钢厨具、玻璃门窗、陶瓷餐具、地铁瓷砖与牛皮纸袋质感。
   - **白天 / 夜晚双光照模式**：白天自然晴光斜洒入临街大窗；夜晚切换为暖色吊灯、出餐口金色保温灯、炉灶工作灯与纽约街灯，兼顾温馨晚市氛围与完整操作可读性。

2. **Blender 4.0.2 原创建模与人物动态演示**
   - 所有 7 名人物（1 名厨师、1 名服务员、1 名外卖员、4 名不同服饰街区顾客）与曲面家具/厨具（曲背橡木椅、胡桃木布艺椅、圆底铁炒锅、三层竹蒸笼、招财猫、吊灯、模块化菜品组件）均由可复现的 Blender Python 脚本（[`tools/blender/`](tools/blender/)）生成标准 `.glb` 资源。
   - 实现无穿墙、无穿桌、无悬空的连续营业循环：顾客沿人行道步行推开玻璃门进店入座用餐与结账离店、厨师在猛火灶前颠勺炒菜并检查蒸笼出餐、服务员端托盘在明厨与餐桌间送菜、外卖员进店取餐离开；炉灶带克制蓝橙火苗与柔和上升蒸汽。

3. **菜品组件化 3D 试制（6 道代表菜）**
   - 通过单一轻量组件包 `dish_parts.glb`（70 KB）+ [`DishComposer`](src/scene/dishes.ts) 实现**「容器 + 酱汁层 + 核心主料 + 创意配料 + 点缀」**程序化拼装，并合批降低 Draw Calls。
   - 完整验证 6 道代表菜：**宫保鸡丁、麻婆豆腐、蛋炒饭、手工水饺、芝士炸饺子、菠萝麻婆豆腐**，在餐厅餐桌与右侧 3D 近景转盘中双端复用，支持实时切换容器（陶瓷盘/瓷碗/岩板）与特色配料（融化芝士/金黄菠萝/重辣红油）。

4. **同类型标杆调研驱动的克制 HUD**
   - 参考《双点系列》《Minami Lane（南街）》《Chef RPG》的「场景 80%+ 留白 + 暖餐单轻磨砂玻璃 + 空间内气泡 + 厨房小票」视觉语言，日夜主题自动切换，默认收起抽屉不遮挡餐厅主体，并提供一键纯观景模式与高低画质切换。

---

## 二、多角度实机截图

| 白天全景 | 夜晚暖光氛围 |
|---|---|
| ![白天全景](screenshots/01-day-overview.jpg) | ![夜晚全景](screenshots/02-night-overview.jpg) |

| 半开放明厨近景 | 用餐区与人物餐具近景 |
|---|---|
| ![明厨近景](screenshots/03-kitchen-closeup.jpg) | ![用餐区近景](screenshots/04-dining-closeup.jpg) |

| 纽约临街外观与进店动态 | 菜品组件化 3D 转盘（芝士炸饺子 / 菠萝麻婆豆腐） |
|---|---|
| ![临街外观](screenshots/05-storefront-exterior.jpg) | ![菜品试制](screenshots/06b-dishes-pineapple-mapo.jpg) |

| 场景扩展与装修热替换（扩建 6 桌 / 换椅 / 换招牌 / 换材质） | 夜晚模拟经营侧边栏协调度试制 |
|---|---|
| ![场景扩展](screenshots/07-expansion-upgraded.jpg) | ![经营面板试制](screenshots/08-biz-ui-night.jpg) |

---

## 三、本地运行与重新构建

需要 Node.js 20+（如需重新生成 `.glb` 资产，需 Blender 4.0+）：

```bash
npm install
npm run dev
```

打开浏览器访问 `http://localhost:5173/`。生产构建：

```bash
npm run build
npm run preview
```

URL 快捷调试参数：`?time=night`（夜景）· `?q=low|high`（画质）· `?cam=overview|kitchen|dining|storefront`（初始机位）· `?tab=dishes|customize|biz`（打开侧栏）· `?clean=1`（纯观景）。

---

## 四、操作说明

- **桌面端**：左键拖动平移 · 右键（或 Shift+左键）微调微缩视角 · 滚轮缩放
- **触屏 / 移动端**：单指拖动平移 · 双指捏合缩放 · 左下角一键切换 4 个观察机位

---

## 五、配套验收文档

- [P0 场景验收、性能实测与优化建议报告](docs/P0-REPORT.md)
- [场景扩展能力与 P0 → P3 架构说明](docs/P0-EXTENSIBILITY.md)
- [第三方素材、工具、依赖与 Skills 许可证清单](THIRD_PARTY_LICENSES.md)
