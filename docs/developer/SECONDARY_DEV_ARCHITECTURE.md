# Stirling-PDF 二次开发架构规范（模式 A：前后端联动热开发 + 完整版）

本文档作为本次二次开发落地的架构契约与配置基线，所有 Docker 构建文件、Compose 编排、前端开发代理与本地运行脚本均须与本规范保持 100% 同步。

---

## 1. 总体架构设计（模式 A）

采用 **“后端 Docker 全量容器 + 宿主机前端 Vite 热更新”** 分离架构：

```text
开发者浏览器
    │
    ▼ HTTP (http://<host>:5173)
宿主机 Vite Dev Server (Node v20, --mode proprietary, HMR 热更新)
    │
    ├── 静态资源 / React SPA 热模块替换 (frontend/src/**)
    │
    └── 反向代理 (/api, /oauth2, /saml2, /login/oauth2, /login/saml2, /swagger-ui, /v1/api-docs)
            │  BACKEND_URL=http://localhost:18082
            ▼
Docker 容器: stirling-pdf-dev-fat (0.0.0.0:18082 -> 8080)
    ├── Spring Boot 后端服务 (port 8080, STIRLING_FLAVOR=proprietary, -PbuildWithFrontend=false)
    ├── 核心 PDF 引擎: Apache PDFBox, JPDFium, ONNX Runtime (ffdetr.onnx)
    ├── 系统级二进制工具 (stirling-pdf-base:1.2.0):
    │     Ghostscript, QPDF, OCRmyPDF, Tesseract OCR, Poppler, unpaper, pngquant, 完整字体集
    └── 内置 Python AI Engine (127.0.0.1:5001, /opt/stirling-engine, Python 3.13 + uvicorn)
```

### 设计原则
1. **前端秒级热更新**：宿主机直接运行 Vite (`5173`)，修改 `frontend/src/**` 即时生效，无需重编 Docker 镜像。
2. **完整版（Fat）后端能力不打折**：后端容器基于官方 `stirling-pdf-base:1.2.0` 与 `engine-build`，完整包含 OCRmyPDF、Tesseract、Ghostscript、QPDF、FFDetr 表单检测模型及 Python 3.13 AI Engine。
3. **加速后端二次开发重编**：后端专用 Dockerfile（`docker/backend/Dockerfile.fat`）采用 `-PbuildWithFrontend=false` 与 BuildKit Gradle 缓存挂载，避免后端每次重编重复安装 Node 与打包前端静态产物。

---

## 2. 端口与资源规划

宿主机已有容器/进程占用端口：`8080`（`netops-bastion`）、`8088`、`8443`、`18080`、`18081`、`18443`。本项目严格避开上述端口：

| 组件 | 监听地址 | 映射关系 | 说明 |
| :--- | :--- | :--- | :--- |
| 前端 Vite Dev Server | `0.0.0.0:5173` | 宿主机直接监听 | 开发者浏览器访问入口，支持 HMR |
| 后端 Spring Boot 容器 | `0.0.0.0:18082` | 宿主机 `18082` -> 容器 `8080` | 供 Vite 代理及 API/Swagger 直连调试 |
| Python AI Engine | 容器内 `127.0.0.1:5001` | 仅容器内部回环访问 | `aiEngine.enabled=true` 时由启动脚本拉起 |

---

## 3. 前后端代理与 API 契约

### 3.1 Vite 开发代理契约（`frontend/vite.config.ts`）
通过环境变量 `BACKEND_URL=http://localhost:18082` 驱动 `vite.config.ts` 中的 `backendProxyConfig`：
- 代理前缀：`/api`、`/oauth2`、`/saml2`、`/login/oauth2`、`/login/saml2`、`/swagger-ui`、`/v1/api-docs`
- 代理选项：`changeOrigin: true`、`secure: false`、`xfwd: true`
- 运行模式：`--mode proprietary`（对应后端 `STIRLING_FLAVOR=proprietary` 与 `DISABLE_ADDITIONAL_FEATURES=false`）

### 3.2 核心健康检查与功能验证接口
| 方法 | 路径 | 代理后路径 | 预期契约 |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/info/status` | `http://localhost:5173/api/v1/info/status` | HTTP `200`，JSON 包含 `"status": "UP"` 与 `"version"` |
| `GET` | `/api/v1/info/health` | `http://localhost:5173/api/v1/info/health` | HTTP `200`，JSON 包含 `"status": "UP"` |
| `GET` | `/api/v1/config/app-config` | `http://localhost:5173/api/v1/config/app-config` | HTTP `200`，返回后端运行配置与功能开关 |
| `GET` | `/v1/api-docs` | `http://localhost:5173/v1/api-docs` | HTTP `200`，返回 OpenAPI 3 JSON 契约 |
| `POST` | `/api/v1/general/merge-pdfs` | `http://localhost:5173/api/v1/general/merge-pdfs` | `multipart/form-data`（`fileInput` 多文件），返回 HTTP `200` 及合法合并后 PDF 二进制流 |

### 3.3 首次访问默认语言规范（`zh-CN`）
用户首次打开页面（`localStorage` 中无 `i18nextLng` / `i18nextLng-source`）时，无论浏览器 `navigator.language` 为何种语言，前后端均默认使用简体中文（`zh-CN`），并保留用户手动切换后的持久化能力：
- **前端初始化（`frontend/index.html`、`frontend/src/editor/core/i18n.ts`）**：
  - `<html lang="zh-CN">` 并预加载 `locales/zh-CN/translation.toml`；
  - `i18next` 通过自定义 `defaultZhCN` 检测器将检测顺序设为 `["localStorage", "defaultZhCN"]`（首访不采纳浏览器 `navigator`，避免英文浏览器首屏闪烁英文）；
  - `fallbackLng` 设为 `["zh-CN", "en-US"]`（优先中文，缺词条时回退英文），`updateSupportedLanguages` 在受限语言列表未显式指定 `defaultLocale` 时同样优先 `zh-CN`；
  - 首访初始化记录 `LanguageSource.Fallback`，仍允许服务端配置（`LanguageSource.ServerDefault`）与用户手动选择（`LanguageSource.User`）按优先级覆盖。
- **后端默认配置（`ApplicationProperties.java`、`LocaleConfiguration.java`、`settings.yml.template`、`docker-compose.dev-fat.yml`）**：
  - `system.defaultLocale` 默认为 `"zh-CN"`，`GET /api/v1/config/app-config` 返回 `"defaultLocale": "zh-CN"`；
  - `LocaleConfiguration` 未配置或配置无效时回退至 `Locale.SIMPLIFIED_CHINESE`（`zh-CN`）。

### 3.4 工具面板交互增强规范（最近使用 + 拖拽/按钮调序）
为解决默认工具按固定分组排列导致高频工具靠后的问题，前端工具列表实现以下交互增强与本地持久化契约：
- **持久化存储键（`localStorage`）**：
  - `stirlingpdf.recentTools` (`ToolId[]`)：自动记录用户最近点击选用的工具，去重置顶并最多保存 `8` 条；展示时自动排除已在收藏中的工具。
  - `stirlingpdf.recentExpanded` (`boolean`)：控制“最近使用”区域展开状态，默认 `false`（折叠为紧凑单行，避免遮挡置顶分组）。
  - `stirlingpdf.showRecentTools` (`boolean`)：控制是否显示“最近使用”区域，默认 `true`，可在排序模式控制区一键显示/隐藏。
  - `stirlingpdf.favoriteTools` (`ToolId[]`)：沿用现有收藏键，支持调整收藏顺序。
  - `stirlingpdf.subcategoryOrder` (`SubcategoryId[]`)：用户自定义的分组上下顺序。
  - `stirlingpdf.toolOrderBySubcategory` (`Partial<Record<SubcategoryId, ToolId[]>>`)：用户自定义的各分组内工具顺序。
- **核心模块与状态契约**：
  - `frontend/src/editor/core/utils/toolOrdering.ts`：提供纯函数 `reorderList`、`mergeSubcategoryOrder`、`sortToolsInSubcategory`、`buildRecentToolItems`。
  - `frontend/src/editor/core/hooks/tools/useUserToolActivity.ts`：`useToolHistory()` 维护并持久化 `recentTools`、`recentExpanded`、`showRecentTools`、`favoriteTools`、`subcategoryOrder`、`toolOrderBySubcategory` 与 `hasCustomOrdering`，提供 `recordRecentTool`、`toggleRecentExpanded`、`setShowRecentTools`、`reorderFavoriteTools`、`reorderSubcategory`、`reorderToolInSubcategory`、`resetToolOrdering`。
  - `ToolWorkflowContext`：在 `handleToolSelect` / `handleToolSelectForced` 选中有效工具时调用 `recordRecentTool`，并向 `useToolWorkflowData` / `useToolWorkflowActions` 暴露排序与最近使用状态与操作方法。
  - `useToolSections`：将原 `RECOMMENDED_TOOLS` 工具一并归位到各自 `subcategoryId` 所属的 `all` 分组中（确保不丢失任何工具且全部参与排序），并根据自定义 `subcategoryOrder` 与 `toolOrderBySubcategory` 对 `all` 分组及其工具排序（在无 Provider 的独立测试中安全回退默认顺序）。
- **UI 交互与国际化（`ToolPanel.tsx`、`ToolPicker.tsx`、`FullscreenToolList.tsx`）**：
  - 正常模式下移除顶部固定的“推荐（Recommended）”区块，列表按 **收藏 →（可选且默认折叠的）最近使用 → 自定义顺序的全部分组** 展示，让用户置顶的分组直接位于列表最上方。
  - 列表头部提供“调整顺序”开关按钮（`arrow-up-down`）；进入排序模式后展示提示条、“显示/隐藏最近使用”、“恢复默认”与“完成”按钮：
    1. **默认折叠大分组**：进入排序模式时默认将所有分组折叠为紧凑单行（一屏可览全部分组），点击分组左侧展开箭头按需展开调整组内工具；
    2. **一键置顶**：`ReorderArrows` 在 `↑` / `↓` 旁提供图钉置顶按钮（`pin`），点击可将分组、收藏项或组内工具直接移至索引 `0`；
    3. **拖拽边缘自动滚动**：`frontend/src/editor/core/hooks/useDragAutoScroll.ts` 在拖拽经过容器上下 `56px` 边缘热区时通过 `requestAnimationFrame` 平滑滚动 `.tool-picker-scrollable`，并在释放/离开时自动停止。
  - 排序模式下点击工具条目不触发跳转；`en-US/translation.toml` 与 `zh-CN/translation.toml` 同步补充 `toolPanel.recent`、`toolPanel.reorder*`（含 `reorderPinTop`、`reorderExpandGroup`、`reorderCollapseGroup`、`showRecentTools`、`hideRecentTools`）词条。

### 3.5 页码输入严格校验与精确错误提示规范
取消针对中文全角标点的静默字符映射，改为“原样保留用户输入 + 严格格式校验 + 分场景明确提示”，避免受控组件改写干扰中文输入法（IME）光标及隐式字符转换造成的语义歧义：
- **禁止静默映射原则**：页码输入框（`SplitSettings.tsx`、`RemovePagesSettings.tsx`、`CropPageSelection.tsx`、`PageSelectionInput.tsx`）原样保存用户输入，请求参数映射（`useSplitOperation.ts`、`useRemovePagesOperation.ts`、`useCropOperation.ts`、`parseSelection.ts`）保持透传。
- **公共诊断与校验函数（`frontend/src/editor/core/utils/pageSelection.ts`）**：
  - `findFullwidthPageSelectionChars(input)`：检测输入中是否包含中文全角标点、全角数字或全角空白（如 `，、；－—–～`、`０-９` 等），返回去重后的字符列表；
  - `inspectPageNumbers(pageNumbers)`：返回结构化诊断 `{ valid, reason?: "empty" | "fullwidth" | "syntax", invalidChars? }`：
    1. 空白返回 `reason: "empty"`；
    2. 存在全角/中文标点或全角数字时直接拒绝，返回 `reason: "fullwidth"` 与 `invalidChars`；
    3. 仅移除半角空白后严格校验正整数、范围（`1-5` / `10-`）、`all` 或 `n` 数学表达式，不合法则返回 `reason: "syntax"`；
  - `validatePageNumbers(pageNumbers)`：返回 `inspectPageNumbers(pageNumbers).valid`，供 `validateSplitParameters`、`validateRemovePagesParameters`、`validateCropParameters` 统一阻塞非法提交（禁用执行按钮）；
  - `getPageNumbersError(value, t, syntaxFallback)`：统一生成分场景错误提示文案——检测到 `fullwidth` 时优先点出具体全角字符并提示切换英文半角 `,` 与 `-`，语法错误时提示对应工具的正确格式示例。
- **国际化词条**：`en-US/translation.toml` 与 `zh-CN/translation.toml` 新增 `pageSelection.error.fullwidth`、`pageSelection.error.fullwidthGeneric` 词条，用于给出精确且可操作的输入指引。

### 3.6 工具列表“开发者工具”分组与无权限“处理器”入口隐藏规范
为简化面向终端用户的界面并移除本地无权限/外部文档链接入口，隐藏“开发者工具”工具分组及左侧栏置灰的“处理器”入口：
- **隐藏“开发者工具”分组（`toolsTaxonomy.ts`、`useToolManagement.tsx`、`useToolSections.ts`）**：
  - 在 `frontend/src/editor/core/data/toolsTaxonomy.ts` 定义 `HIDDEN_SUBCATEGORIES = new Set<SubcategoryId>([SubcategoryId.DEVELOPER_TOOLS])`；
  - `useToolManagement.tsx` 构建对外暴露的 `toolRegistry` 时跳过命中 `HIDDEN_SUBCATEGORIES` 的工具条目（覆盖 `showJS`、`devApi`、`devFolderScanning`、`devSsoGuide`、`devAirgapped` 全组 5 项），使侧栏工具列表、全屏工具面板、搜索结果与快捷键配置同步隐藏该分组，同时保留底层 `allTools` 类型完整；
  - `useToolSections.ts` 在聚合 `groupedTools` 与 `searchGroups` 时同样过滤 `HIDDEN_SUBCATEGORIES`，确保独立调用方亦不渲染该分组。
- **隐藏左侧栏置灰“处理器”入口（`QuickNavRailHost.tsx`）**：
  - 当 `!inPortal && !host?.portalAccess && !signInForProcessor`（即 `noProcessorAccess === true`）时，不再渲染置灰的 `processor` 按钮及其“向管理员请求处理器访问权限”提示，直接从 `surfaces` 数组中省略；仅当会话拥有 `portalAccess`（或处于未连后端的引导登录态）时才展示。

### 3.7 品牌定制（DocFlow）与蓝紫色系主题工程化规范
将前端分散硬编码的 `Stirling` / `Stirling PDF` 品牌名称、Logo 资产及红褐色强调色收口为工程化可配置体系：
- **单一品牌配置源（`frontend/src/editor/core/config/brand.ts`）**：
  - 统一定义 `DEFAULT_BRAND_NAME = "DocFlow"`、`DEFAULT_BRAND_SHORT_NAME = "DocFlow"`、`DEFAULT_BRAND_DESCRIPTION`、`resolveBrandName(appNameNavbar)` 与 `useBrandName()`；
  - 优先级规则：若后端 `config.appNameNavbar`（来自 `settings.yml` 或 Compose 环境变量 `UI_APPNAMENAVBAR`）有非空值则优先采用，未配置时回退 `DEFAULT_BRAND_NAME`；
  - 统一接入 `HomePage.tsx`（标签页标题）、`useDocumentMeta.ts`（`og:site_name`）、`useManifestUrl.ts`（PWA manifest 名称）、`QuickNavBrand.tsx`、`BrandMark.tsx`、`Logo.tsx`、`Wordmark.tsx`、`index.html`、`manifest.json` 及登录/移动端页面文案。
- **Scheme B 纯图形主图标与静态资产流水线**：
  - 基于源设计 `Untitled.svg` 的 `#3a3066`（深靛紫边框/折角）与 `#7fc8ff`（天蓝纸面）配色，去除内部易糊文字与偏置阴影，居中重绘为无字体依赖的纯图形文档流矢量 SVG（内部为白色圆角流线与方向符号）；
  - 替换 `stirling-mark.svg`、`modern-logo/` 全部 SVG/PNG/ICO 与 `frontend/public/` 图标，并解耦 `BrandMark.css` 中专用于旧版双平行四边形的仿射变换矩阵，改用通用悬停微缩过渡；
  - `Logo.tsx` 与 `Wordmark.tsx` 的文字徽标改为读取 `useBrandName()` 动态渲染系统字体文本，天然适配浅色/深色主题并与 `ui.appNameNavbar` 实时联动。
- **蓝紫色系主强调色与品牌色系统一（`primitives.css`、`colors.css`、`ui/accents.css`、`styles/theme.css`）**：
  - 将 `--c-primary`、`--c-primary-hover`、`--c-accent-text`、`--c-brand`、`--c-brand-hover`、`--c-brand-mark`、`--c-brand-mark-soft`、`--text-brand-accent`、`.sui-acc-brand` 以及工具栏/高亮色由原先的红褐色/纯亮蓝调整为呼应图标配色的蓝紫色系（Light 模式以 `#4f46e5` / `#3a3066` 为主，Dark 模式以 `#818cf8` / `#6366f1` 为主，保障浅/深色背景对比度）。

---

## 4. 完整版后端构建与 Compose 规范

### 4.1 后端 Fat Dockerfile（`docker/backend/Dockerfile.fat`）
- **Stage 1 (`app-build`)**：`gradle:9.9.2-jdk25`，下载并校验 `ffdetr.onnx`，使用 `--mount=type=cache,id=stirling-pdf-gradle-cache,target=/home/gradle/.gradle,sharing=locked` 执行：
  ```bash
  gradle clean build \
    -PbuildWithFrontend=false \
    -PjpdfiumPlatforms="$JPDFIUM_PLATFORM" \
    -PbundleOnnxRuntime=true \
    -x spotlessApply -x spotlessCheck -x test -x sonarqube \
    --no-daemon
  ```
- **Stage 2 (`jar-extract`)**：`eclipse-temurin:25-jre-noble` 解包 Spring Boot 分层并执行 `scripts/slim-onnxruntime.sh`。
- **Stage 2b (`engine-build`)**：`python:3.15-slim-bookworm` + `uv:0.13.7` 安装 Python 3.13 托管环境及 `engine/` 依赖至 `/opt/stirling-engine`。
- **Stage 3 (Runtime)**：基于 `stirlingtools/stirling-pdf-base:1.2.0`，注入应用分层、`/scripts/`、`/opt/stirling-engine`、`/opt/stirling/preinstalled-models/`、字体文件，并配置 `FAT_DOCKER=true`、`STIRLING_ENGINE_HOME=/opt/stirling-engine`、`STIRLING_ENGINE_PORT=5001`。

### 4.2 Compose 编排（`docker/compose/docker-compose.dev-fat.yml`）
- 服务名：`stirling-pdf-backend`；容器名：`stirling-pdf-dev-fat`
- 端口映射：`"18082:8080"`
- 核心环境变量：
  - `FAT_DOCKER: "true"`
  - `DISABLE_ADDITIONAL_FEATURES: "false"`
  - `SECURITY_ENABLELOGIN: "false"`（本地二次开发默认免登录直调）
  - `SYSTEM_DEFAULTLOCALE: "zh-CN"`（首次打开默认简体中文）
  - `UI_APPNAME: "DocFlow"`、`UI_HOMEDESCRIPTION: "DocFlow — 私有部署、安全高效的 PDF 文档处理工作台"`、`UI_APPNAMENAVBAR: "DocFlow"`
  - `SYSTEM_MAXFILESIZE: "200"`
  - `METRICS_ENABLED: "true"`
- 持久化目录（均位于根目录 `/stirling/` 下，已被 `.gitignore` 忽略，不污染 Git）：
  - `../../stirling/dev-fat/data:/usr/share/tessdata:rw`
  - `../../stirling/dev-fat/config:/configs:rw`
  - `../../stirling/dev-fat/logs:/logs:rw`
  - `../../stirling/dev-fat/customFiles:/customFiles:rw`
  - `../../stirling/dev-fat/pipeline:/pipeline:rw`

---

## 5. 宿主机前端开发环境与日常启动命令

1. 安装依赖与初始化本地环境变量（在 `frontend/` 目录）：
   ```bash
   npm install
   npx tsx scripts/setup-env.mts
   node scripts/generate-og-metadata.mjs
   ```
2. 启动/重建完整版后端容器（项目根目录）：
   ```bash
   docker compose -f docker/compose/docker-compose.dev-fat.yml up -d --build
   ```
3. 启动前端 Vite 热开发服务（在 `frontend/` 目录）：
   ```bash
   BACKEND_URL=http://localhost:18082 npx vite --mode proprietary --port 5173
   ```
4. 辅助脚本：`scripts/dev-mode-a.sh` 提供一键启动后端容器、等待健康检查、后台/前台启动 Vite dev server 的统一入口。

---

## 6. 独立仓库与版本管控约束

- **独立仓库解耦与基线重塑（方式 2）**：
  - 断开原上游仓库 `Stirling-Tools/Stirling-PDF.git` 的 `origin` 与分支追踪关联；
  - 将原浅克隆基线 `396ae1a` 重建为无 `.git/shallow` 标记的非浅层根提交，并将全量本地二开提交（`636edd4 .. 6a2f3d7`）按原时间戳与提交信息顺序重放至该独立基线之上；
  - 本地 `origin` 指向独立仓库地址 `https://github.com/windtobeone/docflowpdf.git`（不包含明文令牌），本地身份配置为 `windtobeone <windtobeone@gmail.com>`；
  - 用户草稿源文件 `Untitled.svg` 通过 `.git/info/exclude` 仅保留在本地工作区，不提交亦不推送至远程仓库。
- **版本管控红线**：
  - 仅允许本地语义化 `git commit` 记录架构文档、Dockerfile、Compose 与前后端变更；
  - 严禁代理自动执行 `git push` 或任何远程推送操作（由用户在本地终端按需凭凭证手动推送）。

