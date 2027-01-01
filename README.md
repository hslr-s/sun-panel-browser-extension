# Sun-Panel 浏览器扩展

## 选择版本

两个版本均支持通过 OpenAPI 将网页保存到 Sun-Panel。请只启用其中一个版本。

| 版本 | 新标签页行为 | Chrome / Edge 构建 | Firefox 构建 |
| --- | --- | --- | --- |
| 精简版（Lite） | 保留浏览器或其他扩展提供的新标签页，无需填写首页地址 | `pnpm build:lite` | `pnpm build:lite -b firefox` |
| 完整版 | 打开指定首页，支持备用地址和内嵌模式 | `pnpm build` | `pnpm build:firefox` |

切换到精简版时请先停用完整版，否则完整版仍会接管新标签页。两个版本作为不同扩展安装时，需分别配置 OpenAPI 地址和 Token。

完整版的“新标签页”卡片右上角有“自动打开首页”开关，切换后立即生效。重新开启后沿用上次保存的地址和内嵌设置。编辑地址或内嵌设置后仍需点击“保存”。

关闭开关后，完整版按浏览器选择新标签页。

- Chrome 打开内置页面 `chrome://new-tab-page/`。
- Edge 打开微软在线新标签页 `https://ntp.msn.com/edge/ntp`，使用浏览器语言，需要联网。加载速度和页面内容可能与 Edge 默认新标签页有差异。
- Firefox 保留空白页。

这些地址可能随浏览器版本变化。完整版仍然注册了新标签页，如果想让浏览器或其他扩展完全控制新标签页，请使用精简版。

## 本地构建

1. 使用 `pnpm install --frozen-lockfile` 安装依赖，然后运行上表中的构建命令。
2. Chrome / Edge 在扩展管理页开启开发者模式，点击“加载已解压的扩展程序”，选择精简版的 `.output/lite/chrome-mv3` 或完整版的 `.output/chrome-mv3`。
3. Firefox 在 `about:debugging#/runtime/this-firefox` 临时加载对应的 `.output/lite/firefox-mv2/manifest.json` 或 `.output/firefox-mv2/manifest.json`。

将构建命令中的 `build` 换成 `zip` 即可打包。精简版输出到 `.output/lite/`，完整版输出到 `.output/`。

构建完表中的四个版本后，运行 `node --test tests/variants.test.mjs`，检查新标签页注册、扩展权限及弹窗和设置入口。

## WXT + Vue 3

This template should help get you started developing with Vue 3 in WXT.

## Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/) + [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur) + [TypeScript Vue Plugin (Volar)](https://marketplace.visualstudio.com/items?itemName=Vue.vscode-typescript-vue-plugin).

## [WXT官网](https://wxt.dev/)的 wxt 命令需要使用 pnpm 替换
