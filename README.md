# THE GHOST MAP

**John Snow’s 1854 Cholera Investigation in Soho, London**

1854 年，伦敦 Soho 暴发霍乱。John Snow 将死亡记录与公共水泵位置并置，并走访家属了解取水情况。这个交互式历史地图以 Niamh Mimnagh 整理的 SnowData 1.0.0 为依据，帮助读者观察死亡记录的空间分布及其与水泵的位置关系。地理邻近只提供调查线索，实际取水与传播条件须结合历史记录判断。

## 地图功能

- 缩放、平移和复位，独立切换死亡地点、水泵与道路。
- 用圆面积表示地点的记录死亡人数，提供悬停提示、扩大命中范围及点选详情。
- 按每个地点的记录死亡人数筛选，实时显示匹配地点与记录死亡人数；频数图可直接选值。
- 以 Wellcome 公版原图作史料对读，互动地图以 SnowData 道路为地理背景。

## 数据及许可

| 数据 | 口径 |
| --- | --- |
| 死亡地点 | 317 条地点记录，Count 合计 573 例记录死亡，单点 1–18 例 |
| 水泵 | 13 座，使用源数据 ID |
| 道路 | 436 条源记录，绘制 435 条。ID 425 的源端点重合，保留记录及属性，几何记为空 |

## Project Source Code License

项目自行编写的 HTML、CSS、JavaScript 和 Python 数据转换脚本采用 MIT，版权为 Copyright (c) 2026 Six。授权范围限这些原创代码。 [MIT 许可证](LICENSE)

## Third-party Data and Software Licenses

SnowData 1.0.0 及其 GeoJSON 派生数据采用 GPL-3。随站提供的 Leaflet 1.9.4 采用 BSD 2-Clause。Wellcome 馆藏扫描标有 Public Domain Mark 1.0。各资源沿用原有条款或权利标识。 [第三方声明](THIRD_PARTY_NOTICES.md) · [GPL-3 数据许可](data/COPYING) · [Leaflet 许可证](vendor/leaflet/LICENSE)

## Data Attribution

SnowData 1.0.0 由 Niamh Mimnagh 经 CRAN 发布（2025），根据 John Snow 1855 年出版的附图整理 1854 年事件。GeoJSON 从 OSGB36 英国国家格网转换为 WGS84。 [CRAN 数据页](https://cran.r-project.org/web/packages/SnowData/index.html) · [数据字典、出处与转换说明](data/README.md)

封面影像为 Wellcome Collection 的 John Snow 1855 年图像，馆藏条目 scxxxa5b。 [馆藏与权利](https://wellcomecollection.org/works/uqa27qrt/images?id=scxxxa5b)

## 技术与本地运行

静态 HTML、CSS、JavaScript、Leaflet。脚本、样式、影像和数据采用相对路径，频数图使用原生按钮和 CSS，地图运行无需 CDN 或后台服务。在本目录运行：

```powershell
python -B -m http.server 8765 --bind 127.0.0.1
```

本地入口为 `http://127.0.0.1:8765/`。可在其他空闲端口启动。GitHub Pages 发布方式见 [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md)。

## 重建 GeoJSON

```powershell
python -m pip install -r scripts/requirements.txt
python -B scripts/convert.py --archive data/source/SnowData_1.0.0.tar.gz
```

转换脚本核验官方源包 SHA-256、表结构、记录和几何。初始发布基准提交 `cfe10c9` 的校验记录见 [RELEASE_SHA256SUMS.txt](RELEASE_SHA256SUMS.txt)。

## 作者

作者、学号与 GitHub 账号由项目作者补充。
