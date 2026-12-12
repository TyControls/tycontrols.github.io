# TyControls website

本仓库包含 [TyControls 官网](https://tycontrols.github.io/) 的页面、构建脚本和 GitHub Pages 配置。控件库源码和文档在 [TyControls/TyControls](https://github.com/TyControls/TyControls) 维护。

网站提供首页、主题展示、222 个控件的搜索目录和文档中心，支持简体中文和英文。首次访问根据浏览器语言选择，用户可切换并保存偏好。

## 本地预览

需要 Git、Python 3.9+ 和 Node.js 24+。Markdown 渲染依赖由 npm 安装并打包到本站，不使用前端 CDN。

```bash
git clone https://github.com/TyControls/TyControls.git upstream
git -C upstream checkout "$(python3 -c 'import json; print(json.load(open("upstream.json"))["ref"])')"
npm ci --ignore-scripts
python3 website/scripts/build.py
npm run build:reader
python3 website/scripts/check.py
npm test
python3 -m http.server 8000 --directory build
```

打开 http://localhost:8000/。构建输出到 `build/`；`upstream/` 和构建产物不会提交到官网仓库。如果已有 TyControls 源码，可用环境变量 `TYCONTROLS_SOURCE_DIR` 指向其绝对路径。

## 发布

本仓库的 Settings → Pages → Source 选择 **GitHub Actions**。向 `main` 推送后自动构建并发布，也可手动运行 **Deploy TyControls website**。

工作流仅以只读方式检出 `TyControls/TyControls`，从指定提交读取原始 Logo、截图和中英文控件说明，不修改控件库仓库。`upstream.json` 固定数据来源的提交，确保构建可复现；更新该提交并通过检查后，即可发布新版控件资料。

页面和交互的维护说明见 [website/README.md](website/README.md)。网站及引用资源沿用 TyControls 项目的许可证，见本仓库的 COPYING 文件与第三方声明。
