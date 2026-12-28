# Tai-9 Drift: 北宜九彎十八拐 3D 跑山遊戲

> 語言：**繁體中文** | [English](README.en.md)

一款使用 **Vite + TypeScript + Three.js** 打造的輕量級瀏覽器 3D 山道甩尾遊戲原型。駕駛 **Foxtron Bria** 馳騁在台灣台 9 線北宜公路（九彎十八拐）的迷霧髮夾彎中，體驗順暢的 60 FPS 街機甩尾手感與經典台灣山道風景。

## 特色功能

- **北宜九彎十八拐程序化賽道**：以 `CatmullRomCurve3` 生成 8.5 公尺寬山道，包含彎道傾角（Banking）、雙黃線與白邊線柏油貼圖、W 型金屬護欄、起終點龍門及貼合高程的低多邊形山谷地形。
- **Foxtron Bria 主角車與塗裝切換**：
  - 預設極光白車身，按下 `C` 鍵可即時切換深綠塗裝。
  - 前輪轉向、四輪滾動、車身側傾／點頭、煞車與甩尾尾燈高亮、後輪甩尾白煙與路面胎痕。
  - 預留 `loadBriaGlbOverride(url)` 介面，日後可直接替換為外部 `.glb` / `.gltf` 精細車模。
- **街機甩尾物理引擎**：支援車速感應轉向、手煞車（`Space`）甩尾與側滑角（Slip Angle）、反打修正、路面法線貼合與護欄擦撞反饋。
- **台灣山道造景與山霧氛圍**：橘框凸面反光鏡、黃黑彎道警告牌、台 9 線里程碑、護欄反光片、山路電線桿、`InstancedMesh` 山林樹叢／竹叢／蕨類，以及 `THREE.FogExp2` 北宜山霧。
- **HUD、小地圖與程式化音效**：
  - 即時時速表、檔位、轉速條、甩尾連擊分數與倍率、單圈計時、檢查點提示、`localStorage` 最佳單圈紀錄與右上角 2D 賽道小地圖。
  - 程式化合成的分層音效：依轉速交叉淡化的引擎聲浪、渦輪洩壓、輪胎尖叫與磨地、回火、碰撞、風切與山谷回音。
  - 三首完整編曲的 BGM（Eurobeat／Synthwave／Coastal Breeze），會隨車速與甩尾改變音色。
- **行動裝置支援**：內建虛擬觸控方向鍵、油門、煞車與甩尾按鈕。

## 操作方式

| 按鍵 / 控制 | 功能 |
| --- | --- |
| `W` / `↑` | 加速（油門） |
| `S` / `↓` | 煞車 / 倒車 |
| `A` `D` / `←` `→` | 左右轉向 |
| `Space` | 手煞車甩尾（車速 > 43 km/h 搭配大角度轉向觸發） |
| `C` | 切換 Foxtron Bria 車身塗裝（極光白 ↔ 深綠） |
| `R` | 重置車輛回起點並重新計時 |

> 手機或平板瀏覽器會自動顯示畫面底部的虛擬觸控按鈕。

## 技術架構

- **核心框架**：Vanilla TypeScript + Three.js（零重型物理引擎依賴）
- **建置工具**：Vite 6
- **音效**：Web Audio API（免外部音檔）
- **效能最佳化**：`InstancedMesh` 批次繪製植被與胎痕、物理與渲染迴圈向量重用（Zero-GC）

```text
├── index.html                   # 全螢幕 Canvas、HUD 與行動版觸控介面
├── src/
│   ├── main.ts                  # 遊戲主迴圈、場景燈光與山霧初始化
│   ├── core/
│   │   ├── input.ts             # 鍵盤與觸控輸入管理
│   │   ├── cameraRig.ts         # 動態 FOV、甩尾微傾角與碰撞震動追尾攝影機
│   │   ├── audio.ts             # 音訊總管（混音、音效、BGM）
│   │   ├── bgm.ts               # BGM 播放器
│   │   ├── audio/               # 取樣合成（Web Worker）、引擎聲與車輛音效
│   │   └── music/               # 三首歌的編曲資料與播放
│   ├── track/
│   │   ├── trackData.ts         # 台 9 線九彎十八拐 Spline 與貼地空間查詢
│   │   ├── trackBuilder.ts      # 道路、雙黃線、護欄與起終點龍門生成
│   │   └── terrain.ts           # 貼合賽道高程的北宜山谷地形
│   ├── vehicle/
│   │   ├── carPhysics.ts        # 街機山道駕駛與甩尾物理
│   │   ├── carModel.ts          # Foxtron Bria 3D 車輛模型（createFoxtronBriaRig）
│   │   └── carEffects.ts        # 車輪動畫、塗裝切換、白煙胎痕與 GLB 替換介面
│   ├── environment/
│   │   ├── props.ts             # 台灣反光鏡、彎道警告牌、台 9 線里程碑、電線桿
│   │   └── vegetation.ts        # InstancedMesh 針葉樹、竹叢與蕨類
│   └── ui/
│       └── hud.ts               # 時速表、甩尾計分、最佳單圈與 2D 小地圖
├── vite.config.ts
├── tsconfig.json
└── package.json
```

## 本機開發與建置

需求環境：Node.js 18+

```bash
# 安裝相依套件
npm install

# 啟動本機開發伺服器
npm run dev

# 型別檢查並建置正式靜態檔案（輸出至 dist/）
npm run build

# 預覽建置結果
npm run preview
```

## 替換自訂 `.glb` 車輛模型

本專案已預留 `loadBriaGlbOverride(url, options?)` 介面，將 `.glb` 放進 `public/models/` 後即可載入：

```ts
// 在瀏覽器開發者工具 Console 或 src/main.ts 中呼叫：
await window.loadBriaGlbOverride?.('./models/bria.glb', {
  targetLength: 4.25, // 自動正規化車長（公尺）
  rotateY: 0,         // 若模型車頭非朝 -Z，可填入 Math.PI 等旋轉修正
});
```

## 部署至 GitHub Pages

本專案已於 `vite.config.ts` 設定 `base: './'`，可直接作為純靜態網站部署於 GitHub Pages：

1. 將專案推送至 GitHub Repository（例如 `main` 分支）。
2. 前往 Repository 的 **Settings → Pages → Build and deployment → Source**，選擇 **GitHub Actions**。
3. 新增 `.github/workflows/deploy.yml` 執行 `npm ci && npm run build` 並發布 `dist/` 目錄即可自動上線。
