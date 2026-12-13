# TyControls 官网

纯静态网站，面向 GitHub Pages；无后端、无外部字体或前端 CDN。

## 内容

- 中文 / 英文首页、主题截图切换、应用示例切换、截图放大、代码复制。
- 搜索与分类筛选的控件目录，数据在构建时从中英文 README 自动生成。
- 文档中心和控件 API 在 guide.html 内动态加载 Markdown；有英文版本的指南随语言切换，缺少翻译时明确标注。
- 适配桌面和手机，支持键盘焦点、跳至正文、减少动态效果偏好。
- 展示内容跟随 main 开发分支，页面明确提示其与稳定发布版的差异。

## 语言选择

支持简体中文和英文。首次访问按 navigator.languages 的优先顺序匹配支持的语言（zh-CN、zh-TW、zh-Hant 等中文地区设置均使用当前简体中文版），没有匹配项时回退英文。
导航提供「跟随浏览器 / 简体中文 / English」选择。只有手动选择才保存到本地存储；选择跟随浏览器会清除手动偏好。手动语言在刷新和页面跳转后保持一致，浏览器禁止存储时仍可通过页面链接中的 lang 参数延续。
明确的 ?lang=zh / ?lang=en 链接优先于已保存偏好，但访问链接本身不会改写偏好。语言检测模块在 assets/language.js，语言选择回归检查运行 node --test website/scripts/language.test.cjs。

## 本地构建与发布

本网站采用独立仓库，与 TyControls/TyControls 控件库分开维护。安装、构建和发布流程见根目录 README.md。

构建脚本从 upstream/ 读取控件库资料，从 advancechart/ 读取图表资料，从本仓库 website/ 读取页面模板，输出到 build/。
也可以用 TYCONTROLS_SOURCE_DIR 和 TYADVANCECHART_SOURCE_DIR 分别指定已有的两个源码目录。GitHub Actions 使用 upstream.json 固定的提交进行只读检出，不向控件库仓库写入任何文件。

## 维护

- 页面源文件：website/index.html、components.html、advancechart.html、docs.html、guide.html、404.html。
- TyAdvanceChart 专题的样式和交互在 `website/assets/advancechart.css` 和 `website/assets/advancechart.js`。示例来自图表仓库的 `docs/gallery/`，构建时检查对应 JSON 文件。更新时核对 `VERSION` 与发布标签。
- 控件目录按内置 TTyChart 的分类添加单独安装的 TTyAdvanceChart。主库的控件数仍来自主库 README。
- 共用导航和页脚：website/header.html、footer.html。
- 样式与交互：website/assets/style.css、app.js。
- 控件目录直接读取上游 README.md 和 README.en.md 表格中的分类、名称、说明和文档链接。共用文档的控件保留各自的章节锚点。
- 文档快照排除私有开发文档目录 docs/superpowers/。
- Logo 和 favicon 直接复用上游 examples/classic/demo/demo.ico；构建时原样提取其中的 256px PNG，没有重新绘制。品牌蓝色依据 tools/genappicon/genappicon.lpr 中的 #3B82F6。
- 原始图片来自上游 docs/images/ 和 docs/gallery/demo/，构建时复制，避免重复提交图片。
- 修改 data-en 属性维护英文文案，默认中文文本保留在 HTML 内。
- 本站不加载分析追踪脚本。只使用本地存储记住语言偏好。
- 图片是实际桌面程序截图，网页交互用于切换截图，不是浏览器运行的 Pascal 控件。

## 验证

自动检查覆盖页面资源、相对路径、锚点、API 目标、英文指南、控件数量与重复项。
已完成浏览器检查：主题/示例切换、放大/关闭、复制代码、中英文、搜索/分类/空状态、手机导航。
已在约 375px 内容宽度下检查三个主要页面，无整页横向溢出。

网站源码遵循项目既有许可；项目截图与文档沿用原项目许可。完整条款见仓库的 COPYING 文件。

## Markdown 文档阅读器

- `website/reader/` 通过 Marked 解析 Markdown、DOMPurify 清理 HTML、github-slugger 生成 GitHub 风格锚点。依赖锁定于 package-lock.json，随本站打包，无第三方运行时 CDN。
- 打开 `guide.html?doc=docs/getting-started.md&lang=en` 阅读文档。doc 必须位于构建生成的文档清单中，不能传入任意远程地址。
- 带 `advancechart/` 前缀的文档读取 TyControls/TyAdvanceChart，其余文档读取 TyControls/TyControls。优先读取各自 main 分支原文，连接失败或超时后使用 `doc-content/` 内固定上游提交的副本并提示。查看源文件始终指向当前显示版本。
- 相对 Markdown 链接转为站内阅读链接；相对图片按原文件目录解析，并在连接失败时使用本站图片副本。源码文件链接仍打开 GitHub。
- 目录、中文锚点、代码复制、移动端折叠导航、加载失败重试、前进后退和翻译缺失提示均由阅读器处理。
- 上游现有文档的修改不需要重新发布网站即可读取。新增文件、语言版本及发布副本清单需要更新 upstream.json 并重新构建。
- `npm test` 检查 Markdown 表格/代码、路径与语言、HTML 安全处理、重复标题、远程失败回退和取消加载。
