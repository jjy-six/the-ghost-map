# THE GHOST MAP

1854 年 Soho 霍乱调查留下了死亡记录、地图及取水访谈。本项目用 SnowData 复查空间关系，并转录 Snow 1855 年原著表 I 观察疫情随时间的变化。 [GitHub Pages 网站](https://jjy-six.github.io/the-ghost-map/)

| 章节 | 内容 |
| --- | --- |
| [Opening](index.html#opening) | 调查背景、馆藏地图、数据覆盖 |
| [Interactive Map](index.html#map-section) | 点选、图层切换、比例圆、等大小点、矩形及多边形选择、Count 筛选与频数联动 |
| [Spatial Distribution](index.html#distribution) | 等权与 Count 加权 KDE，20／40／80 米带宽，默认 40 米，可调整透明度 |
| [Water Infrastructure](index.html#water) | 13 泵直线距离、75／100／125／150 米缓冲与 Voronoi 分区 |
| [Temporal Patterns](index.html#temporal) | 43 天逐日与累计序列、日期筛选和三项历史事件 |
| [Evidence & Conclusion](index.html#evidence) | 对读历史询访、GIS 计算与时间变化 |

## 来源与局限

SnowData 1.0.0 含 317 个死亡地点、573 例记录死亡、13 座泵和 436 条道路记录，435 条可绘；道路 ID 425 保持空几何。距离使用平面直线，几何归属无法确定实际取水，KDE 缺少风险分母。 [SnowData 来源](docs/snowdata-sources.html) · [KDE 方法](docs/kde-methods.html) · [供水方法](docs/water-methods.html)

表 I 独立转录记录 571 例已知日期的致死性发病、616 例死亡；另有 45 例发病日期未知，死亡已计入 616。时间记录无法与空间点逐案联结，汇总曲线无法估计拆除手柄的独立效果。 [时间方法](docs/temporal-methods.html)

## 本地运行与复现

运行网站仅需静态 HTTP。用 Python 3.12 在项目根目录运行 `python -B -m http.server 8765 --bind 127.0.0.1)，打开 [本地预览](http://127.0.0.1:8765/index.html)。

复现环境执行 `python -m pip install -r scripts/rc-requirements.txt`。下面的生成命令会写入派生文件；核对发布候选时运行独立验证列。

| 流程 | 生成 | 验证 |
| --- | --- | --- |
| SnowData | `python -B scripts/convert.py --archive data/source/SnowData_1.0.0.tar.gz` | `python -B tests/verify_snowdata.py` |
| KDE | `python -B scripts/build_kde.py` | `python -B tests/verify-kde.py` |
| 供水 | `python -B scripts/build_water.py` | `python -X utf8 -B tests/verify-water.py` |
| 时间 | `python -B scripts/build_temporal.py` | `python -B tests/verify_temporal.py` |
| 阅读页 | `python -B scripts/render_reading_pages.py` | 检查页面与返回锚点 |

坐标转换的字节级复现受 pyproj／PROJ 版本与操作选择影响。 [发布文件清单](RELEASE_FILES.txt) · [候选 SHA-256](RC_SHA256SUMS.txt) · [发布核对](DEPLOYMENT_CHECKLIST.md)

## 许可

原创代码采用 MIT，版权为 Six（2026）。SnowData 及空间派生、Leaflet、Wellcome 扫描和时间转录各有对应出处与权利说明。 [MIT](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES.md)
