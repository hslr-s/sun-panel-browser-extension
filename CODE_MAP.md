# Sun-Panel 浏览器扩展 — CODE_MAP

> 用途：改功能前先在这里定位文件，避免全仓搜索。
> 维护约定：新增/移动入口、组件、API、storage 键后同步更新本文件。
> 最后核对：v0.1.7-beta（`v0.1.7` 分支，新增 OpenAPI V2 支持）

---

## 1. 项目速览

| 项 | 内容 |
| --- | --- |
| 技术栈 | WXT 0.18 + Vue 3 + TypeScript + naive-ui + Tailwind + Pinia + vue-i18n + cheerio |
| 构建工具 | WXT（`wxt.config.ts`），Vite 底层，`@wxt-dev/module-vue` |
| 目标 | Chrome/Edge（MV3）、Firefox（MV2） |
| 后台脚本 | **没有** background / service worker，也没有 content script。纯"三个页面"扩展 |
| 三个页面 | `newtab`（覆盖新标签页）、`popup`（工具栏弹窗）、`settings`（设置页） |
| 服务端 | Sun-Panel 自托管实例的 OpenAPI（用户自填 host + token） + 官方统计接口 |

```bash
pnpm dev            # 开发（Chrome）
pnpm dev:firefox
pnpm build          # 产物在 .output/chrome-mv3
pnpm build:firefox
pnpm zip
pnpm compile        # vue-tsc --noEmit
pnpm lint
```

**不要手工修改的目录**：`.output/`（构建产物）、`.wxt/`（WXT 自动生成，含自动导入类型）、`.history/`（VS Code 本地历史快照，全是旧副本）、`node_modules/`。改代码只在 `entrypoints/ components/ hooks/ util/ store/ api/ assets/ public/ typings/` 与根配置文件里进行。

---

## 2. 快速定位表

| 我想改… | 看这里 |
| --- | --- |
| 新标签页跳转/主备地址选择逻辑 | `entrypoints/newtab/App.vue`（`ping()`、`onMounted`） |
| 新标签页底部小工具条（展开/刷新/设置/状态提示） | `entrypoints/newtab/FloatToolBar.vue` |
| 新标签页 iframe 内嵌模式 | `entrypoints/newtab/App.vue:138-141` + 设置项 `homePageInIframe` |
| 弹窗"收藏当前站点"表单、抓 favicon、提交卡片 | `components/Home.vue`（**主要逻辑都在这**，V1/V2 两条提交链路） |
| 弹窗头部（版本号、文档/更新日志/设置按钮） | `entrypoints/popup/App.vue` |
| 设置页表单（语言、首页地址、OpenAPI 版本/V1·V2） | `entrypoints/settings/Home.vue` |
| 设置页外壳/背景 | `entrypoints/settings/App.vue` |
| 多语言文案 | `assets/locales/{en-US,zh-CN}.json`（页面文案）、`public/_locales/{en,zh}/messages.json`（扩展名/描述） |
| i18n 实例与类型 | `util/i18n.ts`；组件内取 `t` 用 `composables/useI18n.ts` |
| naive-ui 语言包同步 | `hooks/useLanguage.ts` |
| 深色主题 | `hooks/useTheme.ts` + `store/modules/app/` |
| Pinia store（语言/主题持久化） | `store/index.ts`、`store/modules/app/{index,helper}.ts` |
| 发 HTTP 请求 / 带 OpenAPI 全局配置 | `util/request.ts`（V1 `postRequest` + V2 `requestOpenApiV2`/`uploadOpenApiV2`） |
| Sun-Panel 接口封装 | `api/index.ts`（V1 版本探测）、`api/v2.ts`（V2 全部接口） |
| OpenAPI 版本判断、host 路径归一化、图标下载成 File | `util/openApi.ts` |
| 使用统计上报 | `util/statistics.ts` |
| 版本号比较（功能兼容判断） | `util/versionComparison.ts` |
| URL 校验 / 去尾斜杠 | `util/verifyRules.ts` / `util/cmn.ts` |
| manifest（名称、权限、版本、locale） | `wxt.config.ts` |
| 全局类型（配置结构体） | `typings/baseType.d.ts`、`typings/sunPanelVersion.d.ts` |
| 服务端地址（开发/生产） | `.env.development`、`.env.production` 的 `VITE_SERVER_HOST` |

---

## 3. 目录与文件职责

```
wxt.config.ts            # manifest：名称走 __MSG_extName__、permissions=[storage]、
                         # host_permissions 全通配、version_name 是唯一版本号来源
entrypoints/
  newtab/                # 覆盖浏览器新标签页（chrome_url_overrides.newtab）
    main.ts              # createApp → setupStore → app.use(i18n) → appStore.initialize() → mount
    App.vue              # 读 local:homePageConfig，主/备地址 ping 选路，iframe 渲染
    FloatToolBar.vue     # 左下角浮动条：logo → 展开刷新/新窗口/设置，并提示"当前主/备地址"
    style.css            # tailwind 指令 + 全局样式
  popup/
    main.ts              # 同上三行引导（三个入口 main.ts 完全一致）
    App.vue              # 弹窗壳：标题栏 + 版本号 + 文档/日志/设置入口 + <Home />
  settings/
    main.ts
    App.vue              # NConfigProvider + 背景图 + <Home />
    Home.vue             # 设置页全部表单逻辑
components/
  Home.vue               # 弹窗"添加当前站点"核心组件（413 行）
  STip/index.vue         # 提示图标 + tooltip 的通用小组件
  index.ts               # 统一导出（只导出 STip）
  HelloWorld copy.vue    # 模板遗留文件，无人引用，可删
hooks/
  useLanguage.ts         # appStore.language → naive-ui 语言包，同时写回 i18n locale
  useTheme.ts            # appStore.theme + 系统主题 → isDark，切换 html.dark
composables/
  useI18n.ts             # 对 vue-i18n useI18n 的类型化包装，靠 WXT 自动导入为 useI18n()
store/
  index.ts               # 创建 pinia，setupStore(app)
  modules/app/helper.ts  # AppState{theme,language}、默认语言取 navigator.language、local:appSetting 读写
  modules/app/index.ts   # useAppStore：initialize / setLanguage / setTheme / recordState
util/
  request.ts             # postRequest / postOpenApiRequest（V1）；requestOpenApiV2 / uploadOpenApiV2 / OpenApiV2Error（V2）
  openApi.ts             # ApiVersion 类型、resolveApiVersion、normalizeOpenApiHost、downloadIconAsFile、guessImageExtension
  statistics.ts          # 匿名统计：uuid 生成 clientId，48h 节流上报
  i18n.ts                # createI18n，messages 由 @intlify/unplugin-vue-i18n 注入
  versionComparison.ts   # compareVersions / supportedSunPanelVersion(min, current)
  verifyRules.ts         # isValidHttpUrl
  cmn.ts                 # removeTrailingSlash
  storage.ts             # 仅定义 session:start-time，目前无人使用
api/index.ts             # getSunPanelVersion(host?, token?)（V1）
api/v2.ts                # V2：getV2Version / getV2ItemCardGroups / createV2ItemCard / uploadV2GalleryFile
assets/
  locales/{en-US,zh-CN}.json  # vue-i18n 文案（en-US.json 是 I18nSchema 类型源）
  defaultBackground.webp      # 新标签页/设置页背景
public/
  _locales/{en,zh}/messages.json  # manifest 的 __MSG_extName__ / __MSG_extDescription__
  images/logo.png                 # 浮动工具栏 logo
  icon/*.png、favicon.svg
typings/                 # global namespace 类型（BaseType / SunPanelVersion）
```

---

## 4. 功能索引

### 4.1 新标签页（newtab）

- 入口：浏览器新建标签页 → `newtab.html`（MV3 的 `chrome_url_overrides.newtab`）。
- `App.vue` 挂载流程：
  1. `statisticsPush()` 上报（`util/statistics.ts`）。
  2. 读 `local:homePageConfig`；为空 → `isSetHomePageUrl=false`，页面显示"去设置"按钮（跳 `settings.html`）。
  3. `spareUrl` 为空 → 直接用 `url`。
  4. `spareUrl` 有值 → `ping(url, 2, 200)`（HEAD + `no-cors`，2 次取成功均值，200ms 超时）→ 成功用主地址，失败降到备用地址。
  5. `homePageInIframe=true` 时不整页跳转，而是 `homePageUrl` 变化后渲染 `iframe#iframe-sun-panel`；否则 `location.href = url`。
- `FloatToolBar.vue`：`currentUrl` 变化时判断"当前是主地址还是备用地址"，tooltip 显示 3 秒；点击 logo 展开操作条（刷新当前页 / 新窗口打开 / 打开设置）。

### 4.2 弹窗收藏当前站点（popup）

`entrypoints/popup/App.vue` 只是外壳，**业务在 `components/Home.vue`**。表单按 `local:openAPIConfig.apiVersion` 分成 V1 / V2 两条链路，V1 逻辑保持原样。

| 步骤 | 函数 | 说明 |
| --- | --- | --- |
| 读配置 | `onMounted` | 读 `local:openAPIConfig`，`resolveApiVersion()` 决定 V1/V2（无版本字段时按 host 路径推断） |
| 探版本（V1） | `getSunPanelVersion<SunPanelVersion.Info>()` | 不带参数 → 走 `postOpenApiRequest`（全局配置）；≥1.7.0 才启用分组/图标保存 |
| 探版本（V2） | `refreshV2Info()` | `GET /openapi/v2/version`；≥2.0.3 才启用表单，失败时 `v2CheckFailed=true` 显示顶部警告并禁用保存 |
| 取当前页 | `getUrl()` | `browser.tabs.query({active:true,currentWindow:true})` 取 url/title |
| 抓图标 | `fetchWebsiteSource` + `getIcoLinks` + `parseIconUrl` | 用 cheerio 解析 `link[rel="icon"|"shortcut icon"]`，相对路径转绝对；没有则回退 `{origin}/favicon.ico`。`fetchWebsiteSource` 只流式读取前 256KB（`MAX_HTML_BYTES`）即取消，非 http(s) 页直接跳过 |
| 取分组（V1） | `getItemGroupList()` | `POST {host}/itemGroup/getList`，`code===1000` 判定 token 失效 |
| 取分组（V2） | `getItemGroupListV2()` | `GET /openapi/v2/itemCardGroups`，返回数组；空数组时 `itemGroupID=0`（不传该字段，落默认分组） |
| 图标上传（V2） | `downloadIconAsFile()` + `uploadV2GalleryFile()` | 勾选"同时保存图标文件"时：先 fetch 图标成 `File` → `POST /openapi/v2/gallery/uploads`（`type=2`）→ 拿 `fileUrl` |
| 提交（V1） | `submitV1()` | `POST {host}/item/create`，body 为 `{title,url,lanUrl,iconUrl,description,itemGroupID,isSaveIcon}` |
| 提交（V2） | `submitV2()` | `POST /openapi/v2/itemCards`，body 为 `{title,url,lanUrl,description,icon:{type:2,src,text:'',svgShrink:false},cardSize,showTitle,showDescription,itemGroupID?}`；`icon.src` 用上传后的 `fileUrl`（未勾选保存图标时用在线地址） |

V2 的失败策略（已与用户确认）：图标**下载失败或上传失败都不创建卡片**，只提示错误；私有图库非 PRO 限流（30 分钟 10 次）单独提示。卡片尺寸下拉只在 V2 显示，按 Sun-Panel V2 前端普通图标卡片（`microAppId === '0'`）的支持范围只暴露三种：`1×1=1`、`1×2=2`、`2×2=4`（默认 1×1），尺寸选择占一行，「显示标题」和「是否显示描述」开关各自占一行、标签在左开关在右，避免挤在一行。OpenAPI 文档虽接受 `3`(2×1)、`5`(2×4)、`6`(4×4)、`20`(1×full)，但这些尺寸在 V2 UI 编辑时不支持，不要加回下拉。尺寸切换会重置展示选项（`handleChangeCardSize`：`1×2`(2) → `showTitle=false` 且显示「是否显示描述」开关，其他尺寸 → `showTitle=true` 并隐藏该开关；`showDescription` 切换时重置为 `false`），之后用户可用开关自行改。标题固定 20 字符上限（`TITLE_MAX_LENGTH`，比官方的 50 更严）：不做输入截断，靠表单 `max` 规则 + `handleSave` 里单独判断，超长时提示并拦截保存。V1 请求体会显式剔除 V2 字段。

未配置 OpenAPI 时整表单禁用，顶部红色 `NAlert` 引导去设置页。

标题右侧的 `STip` 提示气泡里有两段：功能说明（`popup.functionDescription`）+ 「该功能基于 OpenAPI 开发」（`popup.openApiPowered`，用 `<i18n-t>` 把 `OpenAPI` 渲染成超链接）。链接地址是 `openApiDocUrl`：V1 按语言指向 `https://doc.sun-panel.top/zh_cn/openapi/v1/` 或 `https://doc.sun-panel.top/openapi/v1/`；V2 统一指向中文 `https://doc.sun-panel.top/zh_cn/openapi/v2/`（文档仓库 `sun-panel-doc` 提交 `edaeb033` 已发布；**英文站暂无 V2 文档，不要切到 `/openapi/v2/`，会 404**）。

### 4.3 设置页（settings）

`entrypoints/settings/Home.vue` 三块卡片：

1. **界面**：语言下拉（`en-US` / `zh-CN`）→ `handleChangeLanuage` 同时改 `locale.value` 与 `appStore.setLanguage()`（持久化到 `local:appSetting`）。主题选择代码已注释。
2. **新标签页**：`url` / `spareUrl` / `homePageInIframe`，校验用 `isValidHttpUrl`，保存直接 `storage.setItem('local:homePageConfig', ...)`（**不经过 store**）。
3. **OpenAPI**：`apiVersion`（V2 默认 / V1）+ `host` + `token`。切换版本时 `handleChangeApiVersion` 用 `normalizeOpenApiHost` 把 host 结尾的 `/openapi/v1`、`/openapi/v2` 互换（裸地址会补 `/openapi/{version}`）；保存时同样归一化并回写输入框。连接测试 `handleConnectionTest()`：V2 走 `GET /openapi/v2/version`（Bearer），V1 走 `getSunPanelVersion(host, token)`。测试结果不用 toast，而是存在 `connectionTestResult` 里显示在 Token 输入框下方（成功绿 / 失败红，不自动消失），未点击测试前不渲染；`apiVersion` / `host` / `token` 任一改动会清空上一条结果。结果存到 `local:openAPIConfig`。

### 4.4 国际化

- 页面文案：`assets/locales/*.json` → `wxt.config.ts` 的 `vueI18n({ include: 'assets/locales/*.json' })` 编译 → `util/i18n.ts` 的 `messages`。
- `util/i18n.ts` 创建实例时**没有**指定 `locale`，实际语言由 `hooks/useLanguage.ts` 里的 `computed` 副作用写 `locale.value` 决定（默认来自 `appStore.language`，初值取 `navigator.language` 是否含 `zh`）。
- 组件里取 `t`：直接 `const { t } = useI18n()`，无需 import —— 这是 WXT 对 `composables/` 的自动导入，指向 `composables/useI18n.ts` 的 default export。
- `I18nSchema = typeof en-US.json`，**新增 key 先加 en-US.json**，否则 `t()` 报类型错；zh-CN 同步补齐（只缺中文不会报错，但会回退显示英文 key）。
- `public/_locales/{en,zh}/messages.json` 是 **manifest 名称/描述**（`__MSG_extName__`），与 vue-i18n 完全独立，改扩展名要改这里；目录名必须与 `default_locale: 'en'` 对齐（`en`/`zh`，不是 `en-US`/`zh-CN`）。

### 4.5 主题

`store` 存 `theme: 'light' | 'dark' | 'auto'`；`hooks/useTheme.ts` 用 `useOsTheme()` 计算 `isDark`，`watch` 里给 `<html>` 加/去 `dark` class，并返回 `theme`/`themeOverrides` 给 `NConfigProvider`。设置页的主题下拉目前被注释掉，只有默认 `auto` 生效。

### 4.6 存储（WXT Storage）

全部用 `storage.getItem('local:xxx')`，无需 import（WXT 自动导入）。

| 键 | 结构 | 写入方 | 读取方 |
| --- | --- | --- | --- |
| `local:homePageConfig` | `{url, spareUrl, homePageInIframe}`（`BaseType.HomePageConfig`） | settings/Home.vue | newtab/App.vue |
| `local:openAPIConfig` | `{host, token, apiVersion?: 'v1'\|'v2'}`（`BaseType.OpenAPIConfig`） | settings/Home.vue | components/Home.vue、util/request.ts |
| `local:appSetting` | `{theme, language}`（`AppState`） | store/modules/app/helper.ts | 同上 |
| `local:clientId` | uuid 字符串 | util/statistics.ts | 同上 |
| `local:pushTime` | 秒级时间戳 | util/statistics.ts | 同上 |
| `session:start-time` | number | 仅声明（util/storage.ts），**未使用** | — |

### 4.7 请求与 OpenAPI 封装

- `util/request.ts`
  - `postRequest<T>({url,headers,data})`：`fetch` POST JSON，HTTP 非 2xx 抛 `Error`；业务 `code !== 0` 时 `Promise.reject(jsonResponse)`（注意 reject 的是**整个响应体**，所以 `.catch(res => res.code === 1000)` 的判断成立）。
  - `postOpenApiRequest<T>`：拼 `openApiConfig.host`（去尾斜杠）并注入 `token` 头。
  - `openApiConfig` 是**模块级变量**，在模块加载时调一次 `getOpenApiConfig()` 且未 await → 冷启动早期可能还是空值。
  - `requestOpenApiV2<T>(config, path, {method, body})`：显式传 `{host, token}`，`host` 先按 V2 归一化，头用 `Authorization: Bearer`；GET 无 body，POST 走 JSON。
  - `uploadOpenApiV2(config, file, type=2)`：`multipart/form-data`，字段 `type` + `file`，不手写 Content-Type（交给浏览器带 boundary）。
  - `OpenApiV2Error`：V2 的 `application/problem+json` 映射为 `{reason, status, detail, retryAfter, violations}`（`retryAfter` 取 body 字段，缺失时回退 `Retry-After` 头）。
- `api/index.ts`：`getSunPanelVersion(host?, token?)` —— 传 host+token 时走 `postRequest` 直连（设置页测试连接），不传时走 `postOpenApiRequest`（弹窗读当前实例版本）。

### 4.8 使用统计

`util/statistics.ts` 的 `push()`：
- `local:clientId` 缺失则 `uuidv4()` 生成并保存；
- 头部带 `lang` / `timeZone` / `lts` / `ts`，body 为 `{version: version_name, clientId}`；
- 目标：`${VITE_SERVER_HOST}/statistics/push`（开发指向内网 IP，生产 `https://auth.sun-panel.top/beApi/v1`）；
- 节流条件 `currentTimestamp - lastTimestamp > 3600 * 1000 * 48`（见 §7 坑 4）。

### 4.9 版本兼容判断

`util/versionComparison.ts`：`supportedSunPanelVersion(supportLowVersion, currentSunPanelVersion)` 逐段转数字比较，忽略字母后缀（`1.7.0-beta` ≡ `1.7.0`）。调用示例：`supportedSunPanelVersion('1.7.0', data.version)`。

---

## 5. 关键链路

**页面引导（三个入口完全一致）**
`entrypoints/*/main.ts` → `setupStore(app)` → `app.use(i18n)` → `useAppStore().initialize()`（读 `local:appSetting`）→ `app.mount('#app')`。注意 `initialize()` 未 await，首帧仍用默认语言，读取完成后由 `useLanguage` 的 computed 切回。

**新标签页**
`newtab.html` → `App.vue:onMounted` → `statistics.push()` → 读 `homePageConfig` → 主备 ping → `location.href` 或渲染 `iframe` → `FloatToolBar` 据 `currentUrl` 显示主/备地址提示。

**弹窗收藏**
`popup.html` → `popup/App.vue` → `components/Home.vue:onMounted` → 读 `openAPIConfig` 并判定 V1/V2 → 探版本（V1 `POST /version` / V2 `GET /openapi/v2/version`）→ `browser.tabs.query` 取当前页 → `fetch` 页面 HTML → cheerio 抽 icon → 取分组 → 用户点保存 →
- V1：`POST /item/create`
- V2：勾选保存图标时先 `GET 图标` → `POST /openapi/v2/gallery/uploads` → `POST /openapi/v2/itemCards`；未勾选直接 `POST /openapi/v2/itemCards`

**保存设置**
`settings.html` → `settings/Home.vue` → 表单校验 → `storage.setItem('local:homePageConfig' | 'local:openAPIConfig')` → 对应页面下次打开时读取生效（**无实时跨页同步**，除语言走 store）。

---

## 6. 外部接口与依赖

| 接口 | 方法 | 位置 | 说明 |
| --- | --- | --- | --- |
| `{host}/version` | POST，头 `token` | `api/index.ts` | V1：返回 `{version, versionCode}`，用于连接测试与功能兼容判断 |
| `{host}/itemGroup/getList` | POST，头 `token` | `components/Home.vue` | V1 分组列表：`{list:[{onlyName,title,itemGroupID}], count}` |
| `{host}/item/create` | POST，头 `token` | `components/Home.vue` | V1 新增图标卡片 |
| `/openapi/v2/version` | GET，`Authorization: Bearer` | `api/v2.ts` | V2 版本探测（可能返回带 `v` 前缀的 `v2.0.3`） |
| `/openapi/v2/itemCardGroups` | GET，Bearer | `api/v2.ts` | V2 分组列表，直接返回数组 |
| `/openapi/v2/gallery/uploads` | POST multipart，Bearer | `api/v2.ts` | 上传图标到私有图库（`type=2`），返回 `{fileUrl}`；非 PRO 30 分钟 10 次 |
| `/openapi/v2/itemCards` | POST JSON，Bearer | `api/v2.ts` | V2 创建卡片，201 返回资源本身 |
| `${VITE_SERVER_HOST}/statistics/push` | POST | `util/statistics.ts` | 匿名使用统计 |

外链：`http://links.sun-panel.top/browser_plugin_doc_{zh_cn|en}`、`.../browser_plugin_update_log_{zh_cn|en}`（`entrypoints/popup/App.vue`）。

---

## 7. 约定与踩坑点

1. **WXT 自动导入**：`ref`/`computed`/`onMounted`/`browser`/`storage`/`useI18n` 都不写 import。`useI18n` 来自 `composables/useI18n.ts` 的 default export；把该文件改名或改成具名导出会导致所有页面的 `useI18n()` 失效。
2. **版本号只有一个来源**：`wxt.config.ts` 的 `version_name`（当前 `0.1.6-beta`）。构建时 `version` 自动取为 `0.1.6`；`package.json` 里的 `0.0.0` 不参与。
3. **`util/request.ts` 的 `openApiConfig` 是模块级快照**：只在模块首次加载时异步读一次 `local:openAPIConfig`，之后不刷新。页面内先保存配置再立即发请求、或首帧早于 storage 读取完成时，会出现"token 为空/token 失效"类误判。需要可靠请求时传 host+token 走 `postRequest`。
4. **统计节流的时间单位不一致（疑似 bug）**：当前时间戳是**秒**，阈值写成 `3600 * 1000 * 48` = 1.728e8 秒 ≈ 5.5 年，实际等于几乎只上报一次。若想让 48 小时生效应写 `3600 * 48`。
5. **Tailwind 深色模式**：`tailwind.config.js` 未设 `darkMode: 'class'`，默认按 `prefers-color-scheme` 走 media；因此 `useTheme` 给 `<html>` 加的 `dark` class 对 `dark:` 前缀类（如 `settings/App.vue` 的 `dark:bg-[#18181B]`）不生效。需要手动切主题时先补 `darkMode: 'class'`。
6. **iframe 模式的灰屏风险**：目标站点若返回 `X-Frame-Options`/CSP 禁止嵌入，内嵌 `iframe` 会空白（历史上修过一次"chrome 灰屏"）。默认关闭，开启前在设置页有弹窗警告。
7. **多语言要改两处**：页面文案改 `assets/locales/*.json`；扩展名称/商店描述改 `public/_locales/*/messages.json`。`_locales` 目录名必须是 `en`/`zh` 以匹配 `default_locale: 'en'`。
8. **设置保存不经过 store**：`homePageConfig` / `openAPIConfig` 直写 storage，新标签页与弹窗只在自身 `onMounted` 时读取，改完设置需要重开页面才生效。
9. **弹窗的 `components/Home.vue` 与设置页的 `Home.vue` 是两个不同文件**：前者是收藏表单，后者是设置表单；搜索 `Home.vue` 时注意区分。
10. **遗留/无用代码**：`components/HelloWorld copy.vue`（无引用，可删）、`util/storage.ts`（仅声明未使用）、`components/Home.vue` 中注释掉的刷新按钮、设置页注释掉的主题选择。
11. **`store/modules/app/index.ts` 的 `getTheme()`** 在 action 里调用 `useTheme()`（依赖 `useOsTheme`/`document` 的 composable），脱离组件上下文调用有风险；目前无人调用，建议直接用 `hooks/useTheme`。
12. **`ping()` 用 `mode: 'no-cors'` + HEAD**：只能判断"有没有响应"，无法区分状态码；跨域/证书错误的站点会被当作不可用而降级到备用地址。
13. **依赖 `host_permissions: ['*://*/*']`** 才能 `fetch` 任意站点抓 favicon 与 ping 首页；收窄权限会直接破坏这两个功能。
14. **V1 与 V2 是两套 API，不能混用**：V1 是 `POST` + 头 `token` + `{code,msg,data}` 包装（`code!==0` 即失败）；V2 是 `GET/POST` + `Authorization: Bearer` + 裸 JSON + `application/problem+json` 错误体。动接口前先确认 `resolveApiVersion()` 的结果。
15. **老配置必须按 host 推断版本**：`local:openAPIConfig` 没有 `apiVersion` 时走 `inferApiVersion()`（含 `/openapi/v1` → V1），不要直接默认 V2，否则已配好 V1 的用户升级后全部 401/404。
16. **host 由 `normalizeOpenApiHost()` 归一化**：只替换结尾的 `/openapi/v1|v2` 版本段；以 `/openapi` 结尾会补版本段；纯域名/端口会补 `/openapi/{version}`；其他自定义前缀原样保留。
17. **V2 版本号带 `v` 前缀**（`v2.0.3`）：`compareVersions()` 已去掉每段开头非数字，拼提示文案时不要再加 `v`。V2 最低支持 `2.0.3`，低于此版本弹窗会顶部警告 + 禁用保存。
18. **V2 图标上传限流**：私有图库非 PRO 每账号每 30 分钟 10 次（`GALLERY_UPLOAD_RATE_LIMIT_NON_PRO`）。下载或上传失败都**不创建卡片**（已与用户确认的策略），只提示错误。
19. **V2 分组字段新旧兼容**：新文档创建卡片用 `itemCardGroupId`、分组响应主键是 `id`；旧服务端用 `itemGroupID`。`submitV2()` 两个字段都带，`applyItemGroupList()` 用 `item.id ?? item.itemGroupID` 归一；分组 ID 为 0 时不传（0 会被当作不存在的分组返回 404），交给服务端放默认分组。
20. **V2 的 `isSaveIcon` 不使用**：客户端自己下载图标再上传图库，最终写 `icon: {type:2, src: fileUrl, text:'', svgShrink:false}`；勾选"保存图标文件"走的是 `/openapi/v2/gallery/uploads`，不是服务端下载。
21. **分支命名**：Git 不允许同时存在 `refs/heads/dev` 与 `refs/heads/dev/0.1.7`，所以本版本分支叫 `v0.1.7`，不要尝试创建 `dev/0.1.7`。
22. **非 PRO 限流文案的额度是配置项**：数字集中在 `util/openApi.ts` 的 `NON_PRO_RATE_LIMITS`（key 为错误 `reason`，值为 `{limit, windowMinutes}`），服务端调整频率时只改数字，提示逻辑不用动。新文档 `error_code.md` 已公布全部 7 个 reason 与额度：`GALLERY_UPLOAD`(10)、`ITEM_CARD_READ`(100)、`ITEM_CARD_CREATE`(50)、`ITEM_CARD_UPDATE`(50)、`ITEM_CARD_BATCH`(20)、`SITE_INFO_RESOLVE`(20)、`ITEM_CARD_GROUP_ITEMS`(10)，均为 30 分钟窗口，已全部配置。判断限流用 `status === 429 || isRateLimitReason(reason)`（后者匹配 `_RATE_LIMIT_NON_PRO` 后缀，抗服务端改名）；`NON_PRO_RATE_LIMITS` 里找不到对应 key 时降级为不带次数的通用文案。等待时间来自服务端 `retryAfter`（秒），由 `buildRetryTip()` 向上取整后按量级换文案：`<60s` 显示秒、`<60min` 显示分钟、再往上显示「X 小时 Y 分钟」；没有 `retryAfter` 时显示「请稍后再试」。
23. **V2 错误映射在 `components/Home.vue: showV2Error()`**：`UNAUTHENTICATED` → token 失效；限流 → 带额度/`retryAfter` 的提示（通过 `renderRateLimitMessage()` 渲染，附「购买 PRO」链接 `https://pro.sun-panel.top`，toast 延长到 10s 且可手动关闭）；`UNSUPPORTED_FILE_FORMAT` → 换图标提示；`PRO_LICENSE_REQUIRED`/`PERMISSION_DENIED` → PRO/管理员权限提示；`VALIDATION_FAILED` 优先展示 `violations[0]`；其余兜底拼 `reason`。新增 reason 时加一条分支即可。
24. **未配置 OpenAPI 时不发探测请求**：弹窗 `onMounted` 里 `isOpenApiConfigured` 为 false 时跳过版本探测（V1/V2 都一样），避免空 host 的相对请求失败刷错误日志。
