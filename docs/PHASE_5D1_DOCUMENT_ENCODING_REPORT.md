# Phase 5D.1 · 文档编码修复与阅读页验收

核验日期为 2026 年 12 月 8 日。范围为公开版主网页及从空间分布和供水设施章节进入的方法、来源和报告。

## 根本原因

原「方法、数据来源与复现」指向 `./data/water/README.md`。该文件为无 BOM 的 UTF-8，严格解码得到正常的「SnowData 供水设施空间分析」，没有替换字符。原始响应为 HTTP 200，`Content-Type: text/markdown`，未声明 `charset`。在中文环境中，Edge 158 实测以 GBK 解码，显示「渚涙按璁炬柦…」等乱码，同时直接显示 Markdown 标记。乱码发生在浏览器解码阶段，原文无需恢复或转码。

换为 HTTP 200、`Content-Type: text/html` 的阅读页后，即使服务端仍未附加 `charset`，头部的 `<meta charset="UTF-8">` 也使 Edge 实际采用 UTF-8。阅读页复用站点的纸色、字体和边框。原 Markdown、分析结果、数据及地图 JavaScript 保持原样。

## 修改与链接检查

| 路径 | 变动和检查 |
| --- | --- |
| [index.html](../index.html) | Water Infrastructure 和 Spatial Distribution 的两个 Markdown 入口均改为相对 HTML 链接 |
| [water-methods.html](water-methods.html) | 供水数据文件索引、水泵名称证据、13 泵距离、四档缓冲、Voronoi、数据许可、统计口径和复现 |
| [water-analysis-report.html](water-analysis-report.html) | 完整 Phase 5D 分析及测试报告，保留四个本地截图链接 |
| [snowdata-sources.html](snowdata-sources.html) | 数据来源、许可、坐标系及馆藏出处 |
| [kde-methods.html](kde-methods.html) | KDE 来源与复现 |
| [reading.css](../css/reading.css) | 阅读版样式，超宽表格可在表格容器内滚动 |
| [render_reading_pages.py](../scripts/render_reading_pages.py) | 由原 Markdown 生成静态 HTML，并转换阅读页之间的相对链接；依赖 Python Markdown 和 Beautiful Soup |
| [document-encoding-report.html](document-encoding-report.html) | 本报告的浏览器阅读页 |

四个内容页中的内部链接逐一请求均为 HTTP 200，包括 CSV、GPL-3 全文、转换脚本、Phase 5D 截图及主站返回链接。主站审计找到两个直达 Markdown 的方法入口，现均已替换。历史报告中的本地绝对网址只在 HTML 副本中转换为相对路径。报告截图目前由本地服务器提供，今后若单独发布报告 HTML，仍需一并提供其引用的截图。

外链检查中 CRAN 页面、手册和源包、UCLA、John Snow Society PDF 和 SPDX 返回 200。OpenStreetMap 的 HEAD 超时，Edge 实际打开节点页面返回 200。Wellcome IIIF 的 HEAD 返回 403，实际打开图像返回 200。Wellcome 馆藏页面在本次 Edge 导航返回 202 且正文为空，独立网页检索确认条目仍存在并显示馆藏署名和 Public Domain Mark。保留原馆藏链接；这是本环境未通过的外部导航项。 [Wellcome 馆藏条目](https://wellcomecollection.org/works/uqa27qrt/images?id=scxxxa5b)

## Edge 验收

| 范围 | 视口 | 结果 |
| --- | --- | --- |
| 四个内容阅读页 | 1440、390、360 px | 实际编码 UTF-8；中文标题、段落、表格可读；供水表格 8 行、`d≤r`、`595000 m²` 和复现脚本名核对通过；无页面级横向溢出 |
| 供水章节入口及返回 | 1440、390、360 px | 点击后打开新标签页；关闭后原页仍在 `#water`，原地图控件状态保留。阅读页另有返回主站章节的相对链接 |
| Phase 5B | 1440×900、1366×768、390×844、360×800 | 筛选、矩形及多边形、点型切换、频数联动、空结果及恢复通过 |
| Phase 5C | 1440×900、390×844、360×800 | 六种 KDE 叠加、可见性、透明度、平移缩放和筛选保留通过，脚本报告无失败请求及控制台错误 |
| Phase 5D | 1440×900、1366×768、390×844、360×800 | 13 泵定位、距离详情与色阶、四档缓冲、联合覆盖、Voronoi、高亮、图表、KDE 叠加和平移缩放通过 |

窄屏使用 Edge 模拟。沿用本地 8765 服务。
