# TyControls website

本仓库包含 [TyControls 官网](https://tycontrols.github.io/) 的页面、构建脚本和 GitHub Pages 配置。控件库源码和文档在 [TyControls/TyControls](https://github.com/TyControls/TyControls) 维护。

网站提供首页、主题展示、控件搜索和文档中心，支持简体中文和英文。主库的 222 个控件与单独安装的 [TyAdvanceChart](https://github.com/TyControls/TyAdvanceChart) 都可搜索。首次访问根据浏览器语言选择，用户可切换并保存偏好。

## 本地预览

需要 Git、Python 3.9+ 和 Node.js 24+。Markdown 渲染依赖由 npm 安装并打包到本站，不使用前端 CDN。

```bash
git clone https://github.com/TyControls/TyControls.git upstream
git -C upstream checkout "$(python3 -c 'import json; print(json.load(open("upstream.json"))["ref"])')"
git clone https://github.com/TyControls/TyAdvanceChart.git advancechart
git -C advancechart checkout "$(python3 -c 'import json; print(json.load(open("upstream.json"))["advanceChart"]["ref"])')"
npm ci --ignore-scripts
python3 website/scripts/build.py
npm run build:reader
python3 website/scripts/check.py
npm test
python3 -m http.server 8000 --directory build
```

打开 http://localhost:8000/，图表专题页在 http://localhost:8000/advancechart.html。`upstream/`、`advancechart/` 和构建产物 `build/` 均由 Git 忽略。

已有源码时，用 `TYCONTROLS_SOURCE_DIR` 和 `TYADVANCECHART_SOURCE_DIR` 分别指定两个源码目录的绝对路径。发布前请核对本地资料与 `upstream.json` 中的两个提交一致。

## 发布

本仓库的 Settings → Pages → Source 选择 **GitHub Actions**。向 `main` 推送后自动构建并发布，也可手动运行 **Deploy TyControls website**。

工作流只读检出两个项目。`upstream.json` 中的 `ref` 固定主库资料，`advanceChart.ref` 固定图表包的版本、截图、示例配置链接和文档副本。更新图表资料时，选择已发布版本对应的提交，核对下载链接后重新构建。

页面和交互的维护说明见 [website/README.md](website/README.md)。网站及引用资源沿用 TyControls 项目的许可证，见本仓库的 COPYING 文件与第三方声明。
