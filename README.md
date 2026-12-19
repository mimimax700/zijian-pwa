# zijian-pwa

字间：纯文字社交 PWA 体验版。

## 在线体验

https://mimimax700.github.io/zijian-pwa/

## 项目结构

- `index.html` — 主站页面（界面、样式和本地交互逻辑）
- `cloud.js` — 云端功能（Supabase 登录、发帖、点赞、转发、个人资料、搜索）
- `sw.js` — PWA 离线缓存（改动静态资源后记得提升 `CACHE_NAME` 版本号）
- `manifest.webmanifest` — PWA 清单
- `icons/` — 应用图标（SVG 源文件，PNG 由部署工作流生成）
- `assets/` — Logo 源文件

## 编辑与部署

直接编辑上面的源文件即可。推送到 `main` 分支后，GitHub Actions 工作流
（`.github/workflows/pages.yml`）会自动构建并部署到 GitHub Pages。

本地预览：在项目目录运行 `python3 -m http.server 8000`，
然后打开 http://127.0.0.1:8000/ （PNG 图标只在部署时生成，本地缺失不影响页面功能）。
