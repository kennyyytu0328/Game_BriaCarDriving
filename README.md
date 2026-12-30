# TAI-9 DRIFT：北宜九彎十八拐 3D 跑山遊戲

> 語言：**繁體中文** | [English](README.en.md)

一款使用 **Vite + TypeScript + Three.js** 打造的純原生 WebGL 3D 台灣公路競速與跑山遊戲（零重型框架依賴、目標 60 FPS）。穿梭於**台 9 線北宜公路（九彎十八拐）**、**台 2 線東北角陽光海岸**與**台灣懷舊客庄老街**三條經典路線，自由切換 **4 款全 3D 建模台灣街頭座駕**，搭配 AAA 賽車等級 3D 展間介面、曲面遙測儀表與零外部音檔的程序化分層引擎與 BGM 音效系統。

| 北宜公路・九彎十八拐（台9） | 陽光海岸單車道（台2） | 懷舊老街・客庄古巷 |
| :---: | :---: | :---: |
| ![北宜公路・九彎十八拐](public/ui/tai9.jpg) | ![陽光海岸單車道](public/ui/coastal.jpg) | ![懷舊老街・客庄古巷](public/ui/oldstreet.jpg) |
| **4.3 KM**・霧嵐山道與連續髮夾彎 | **4.1 KM**・太平洋浪潮與晴空／夕陽 | **3.6 KM**・紅磚亭仔腳與黃昏燈籠 |

---

## 核心特色

### 1. 三條經典台灣主題賽道與動態光影氛圍
- **台 9 線・北宜公路九彎十八拐（4.3 KM）**：`CatmullRomCurve3` 生成 12 公尺寬雙向山道，含彎道傾角（Banking）、雙黃線柏油貼圖、W 型金屬護欄、橘框凸面反光鏡、黃黑彎道警告牌、台 9 線里程碑、山林針葉樹／竹叢／蕨類（`InstancedMesh`）與 `THREE.FogExp2` 山霧。
- **台 2 線・陽光海岸單車道（4.1 KM）**：太平洋海崖公路、臨海木棧道、即時動態海浪著色器與海浪環境音效，按 `L` 可即時切換 **晴空藍天 ↔ 金色夕陽**。
- **懷舊老街・客庄古巷（3.6 KM）**：程序化生成紅磚巴洛克牌樓騎樓、古廟廣場、老街巷弄招牌、紅燈籠與在地街景細節，按 `L` 可切換 **午後晴天 ↔ 黃昏點燈**。
- **程序化天空與雲海散射**：動態太陽散射穹頂（`sky.ts`）搭配隨路線即時切換的霧效、日照角度與色調映射（ACES Filmic）。

### 2. 四款全 3D 建模座駕與專屬塗裝
按下 `V`（或在車庫中控台）可即時切換座駕，按下 `C` 切換每台車專屬雙色塗裝：

| 座駕 | 類型 | 極速 | 專屬塗裝（`C` 鍵切換） | 特色細節 |
| --- | --- | --- | --- | --- |
| **Foxtron Bria** | EV Sport Hatch | `126 km/h` | 鼠尾草薄荷綠 / 極光白 | 曲面放樣（Lofted Surface）車身、貫穿式尾燈、預留 `.glb` 替換介面 |
| **MG HS** | PHEV Turbo SUV | `133 km/h` | 電幻鐵灰 / 珍珠白 | 全 3D 曲面車身、分離式 3D LED 尾燈、雙出鍍鉻排氣尾管 |
| **GIANT 公路車** | Aero Carbon Road | `88 km/h` | 冰川藍灰金屬 / 消光碳纖膚邊 | 動態踩踏騎士與傾角物理；按 `P` 可切換 **7 種騎乘姿勢**（自動／坐姿／搖車／低趴／前臂／上管／水平飛行） |
| **YAMAHA 機車** | Touge Scooter | `112 km/h` | 銀灰 / 珍珠白 | 台味運動速克達、外送員騎士過彎壓車動態與獨立引擎聲浪 |

### 3. AAA 賽車等級桌機與手機 UI/UX
- **實時 3D 展間主畫面（Live 3D Showroom）**：啟動後鏡頭以低角度 3/4 環繞展示真實 3D 賽道上的座駕，內建賽道縮圖卡、最佳單圈顯示、座駕性能條與色票切換；按下 `START RUN` 或 `Enter` 鏡頭平滑俯衝進入追尾駕駛。
- **車庫與賽事中控台（`ESC`）**：暫停計時並開啟碳纖毛玻璃四分頁中控台（路線／車庫／視角電台／操控），完整實作 WAI-ARIA `inert` / `aria-hidden` 焦點隔離與 `Tab` 焦點循環還原。
- **賽車遙測 HUD 與動態 FX**：
  - **240° 曲面發光 SVG 轉速儀表**：頂部 8 顆換檔 LED 燈條、換檔彈跳檔位、即時 **G-Force 重力圓球**、油門／煞車壓力條，以及滑移角／公路車騎姿傾角遙測。
  - **前方彎道預警牌（Rally / Touge Callout）**：即時掃描前方 25–125m 曲率，入彎前亮出台灣黃黑警示箭頭（中彎／急彎／紅閃髮夾彎）與距離倒數（`65m` → `APEX!`）。
  - **高 DPI 雙模式雷達小地圖**：依 `devicePixelRatio`（上限 2）動態調整實體緩衝區解析度，點擊可切換 **車頭朝上旋轉雷達（`RADAR`）** 與 **全賽道俯視圖（`MAP`）**。
  - **計時、區段差與甩尾連擊**：檢查點進度條、即時海拔（`ALT`）與坡度（`SLOPE`）、檢查點秒差（Split Delta）、單圈 `S / A / B` 評級結算橫幅、`localStorage` 各路線獨立最佳單圈紀錄、高速速度線、甩尾邊緣光暈與撞牆紅閃。
- **專業級行動端觸控操作（直式／橫式自適應）**：
  - **雙轉向模式自由切換**：**精準滑動按鍵（Slide-Across Pad）**（拇指左右滑移不斷觸＋轉向幅度光條）與 **擬真類比方向盤（Virtual Steering Wheel）**。
  - 擬真防滑紋路 `GAS` / `BRK` 踏板＋獨立 `DRIFT 甩尾` 觸發鍵，並支援 **自動油門（`AUTO-GAS`）** 單手輕鬆巡航與 **觸覺震動回饋（Haptics）**。
  - 保留瀏覽器正常縮放能力，並將 `touch-action: none` 精準限定於 3D 畫布與行動端操控區。

### 4. 四種駕駛視角與零音檔程序化音訊引擎
- **4 種駕駛視角（`K` 鍵切換）**：動態追尾（Chase）／低角競速（Close）／全景廣角（Wide）／車頭視角（Hood），具備動態 FOV、甩尾側傾與碰撞震動。
- **分層程序化車輛音效（Web Worker 取樣合成 + Web Audio API）**：依轉速交叉淡化的引擎聲浪、渦輪洩壓、輪胎尖叫與磨地、回火、碰撞、風切、海浪與山谷殘響，搭配程序化 AAA 介面提示音（懸停／點擊／發車渦輪／檢查點／甩尾結算／破紀錄號角）。
- **三首動態編曲 BGM（`M` 鍵切換）**：`Eurobeat`（154 BPM）／`Synthwave`（118 BPM）／`Coastal`（124 BPM）／`OFF`，混音能量與濾波會隨車速與甩尾即時變化。

---

## 操作方式

| 按鍵 / 操作 | 功能 |
| --- | --- |
| `W` / `↑` | 加速（油門） |
| `S` / `↓` | 煞車 / 倒車 |
| `A` `D` / `←` `→` | 左右轉向 |
| `Space` | 手煞車甩尾（高速搭配轉向觸發甩尾連擊） |
| `Enter` | 3D 展間主畫面快速發車 |
| `ESC` | 開啟／關閉車庫與賽事中控台（暫停計時） |
| `T` | 快速切換賽道（北宜台 9 ↔ 陽光海岸台 2 ↔ 懷舊老街） |
| `V` | 快速切換座駕（Foxtron Bria ↔ MG HS ↔ GIANT 公路車 ↔ YAMAHA 機車） |
| `C` | 切換當前座駕專屬塗裝 |
| `O` | 切換騎士服裝顏色（GIANT 公路車手與 YAMAHA 外送員各 6 色，會記住選擇） |
| `K` | 切換駕駛視角（動態追尾 / 低角競速 / 全景廣角 / 車頭視角） |
| `L` | 切換光影時段（陽光海岸：晴空／夕陽；懷舊老街：午後／黃昏點燈） |
| `P` | 切換 GIANT 公路車騎乘姿勢（7 種姿勢） |
| `M` | 切換 BGM 電台（Eurobeat / Synthwave / Coastal / OFF） |
| `R` | 重置車輛回起點並重新計時 |
| 點擊右上小地圖 | 切換旋轉雷達（`RADAR`）↔ 全賽道俯視圖（`MAP`） |

> 行動裝置與觸控螢幕會自動切換為低干擾精簡 HUD 與底部觸控套件，並可在中控台「操控」分頁自訂轉向模式、自動油門與震動回饋。

---

## 技術架構與專案結構

- **核心技術**：Vanilla TypeScript + Three.js（零重型物理或前端框架依賴）
- **建置工具**：Vite 6 + TypeScript 5.7
- **音訊引擎**：Web Audio API + Web Worker 離線樣本合成（免外部音檔）
- **效能最佳化**：`InstancedMesh` 批次繪製植被、街道物件與胎痕、物理與渲染迴圈零 GC 向量重用、高 DPI 畫布上限 2× 控制

```text
├── index.html                   # 3D 展間、車庫中控台、遙測 HUD 與行動觸控 DOM
├── public/
│   └── ui/                      # 三條台灣賽道預覽卡美術（tai9 / coastal / oldstreet）
├── src/
│   ├── main.ts                  # 主迴圈、動態世界切換、氛圍光影與 UI 狀態串接
│   ├── core/
│   │   ├── input.ts             # 鍵盤、滑動轉向板、類比方向盤、自動油門與震動回饋
│   │   ├── cameraRig.ts         # 3D 展間環繞運鏡與 4 種駕駛視角攝影機
│   │   ├── audio.ts             # 音訊總管（混音、車輛音效、海岸浪聲、BGM）
│   │   ├── bgm.ts               # 動態能量響應 BGM 播放器
│   │   ├── audio/               # Web Worker 取樣合成、DSP、殘響與車輛聲學引擎
│   │   └── music/               # 三首完整編曲資料與音序器
│   ├── track/
│   │   ├── routeConfig.ts       # 三條賽道設定與動態光影／霧效預設集
│   │   ├── trackData.ts         # Spline 路徑、曲率、空間雜湊查詢與檢查點
│   │   ├── trackBuilder.ts      # 道路、標線、護欄與起終點龍門幾何生成
│   │   └── terrain.ts           # 貼合賽道高程的低多邊形地形與路基切削
│   ├── vehicle/
│   │   ├── carPhysics.ts        # 四車種專屬物理參數、甩尾側滑角與傾角貼地
│   │   ├── carEffects.ts        # 四車統一視覺控制、塗裝切換、白煙胎痕與 GLB 介面
│   │   ├── carModel.ts / bria/  # Foxtron Bria 曲面放樣 3D 車模
│   │   ├── mgHsModel.ts / mghs/ # MG HS 曲面放樣 3D SUV 車模
│   │   ├── loft/                # 通用參數化曲面放樣與車身細節幾何工具
│   │   ├── bikeModel.ts         # GIANT 公路車與 7 種騎姿動態騎士模型
│   │   └── scooterModel.ts      # YAMAHA 速克達組裝與動態（部件在 scooter/）
│   ├── environment/
│   │   ├── sky.ts               # 程序化雲層與太陽散射天空穹頂
│   │   ├── ocean.ts             # 台 2 線即時動態海浪著色器與海岸造景
│   │   ├── oldStreet/           # 懷舊老街牌樓騎樓、古廟廣場、燈籠與街景物件
│   │   ├── props.ts             # 台灣凸面反光鏡、彎道警告牌、里程碑與電線桿
│   │   └── vegetation.ts        # InstancedMesh 台灣山林樹叢、竹叢與蕨類
│   └── ui/
│       ├── styles.css           # 賽車碳纖玻璃設計系統與全斷點響應式樣式
│       ├── catalog.ts           # 賽道視覺資訊、車輛規格色票與電台清單
│       ├── hud.ts               # 曲面轉速表、彎道預警、高 DPI 雷達與速度線 FX
│       ├── menuController.ts    # 3D 展間、車庫中控台與 inert 焦點隔離控制
│       └── uiSounds.ts          # 程序化 Web Audio 介面與賽事提示音
├── .github/workflows/deploy.yml # GitHub Pages 自動建置部署流程
├── vite.config.ts
├── tsconfig.json
└── package.json
```

---

## 本機開發與建置

需求環境：Node.js 18+（CI 使用 Node.js 22）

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

專案保留 `loadBriaGlbOverride(url, options?)` 介面，將 `.glb` 放入 `public/models/` 後即可直接替換 Foxtron Bria 模型：

```ts
// 在瀏覽器開發者工具 Console 或 src/main.ts 中呼叫：
await window.loadBriaGlbOverride?.('./models/bria.glb', {
  targetLength: 4.25, // 自動正規化車長（公尺）
  rotateY: 0,         // 若模型車頭非朝 -Z，可填入 Math.PI 等旋轉修正
});
```

## GitHub Pages 自動部署

專案已內建 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) 並於 `vite.config.ts` 設定 `base: './'`：

1. 前往 Repository 的 **Settings → Pages → Build and deployment → Source**，選擇 **GitHub Actions**。
2. 每次推送至 `main` 分支（或手動觸發 Workflow）皆會自動執行 `npm ci && npm run build` 並發布 `dist/` 至 GitHub Pages。
