# Third-party notices

本项目自写代码的 MIT 授权范围见 [LICENSE](LICENSE)。以下资源分别适用其原有许可或权利标识。

## SnowData 1.0.0 · GPL-3

作者为 Niamh Mimnagh，经 CRAN 于 2025-03-15 发布。本项目使用关于 1854 年伦敦 Soho 霍乱暴发的死亡地点、水泵与道路数据。仓库保留[官方源包](data/source/SnowData_1.0.0.tar.gz)、包内原始作者及许可声明，以及 [GPL-3 正文](data/COPYING)。

三个 GeoJSON 导出文件沿用 GPL-3。它们保留上游属性及 ID，从 OSGB36 英国国家格网转换为 WGS84 GeoJSON。道路 ID 425 的重合端点以空几何表示，原始记录保留。再分发时须保留原有版权、许可及相应来源，并注明修改。 [CRAN 官方页面](https://cran.r-project.org/web/packages/SnowData/index.html) · [数据来源与转换记录](data/README.md) · [转换脚本](scripts/convert.py)

## Leaflet 1.9.4 · BSD 2-Clause

随仓库分发的 JavaScript、CSS 与图片位于 `vendor/leaflet/`。原始版权声明为 Volodymyr Agafonkin（2010–2023）和 CloudMade（2010–2011）。源码分发时保留原声明、条款与免责声明；二进制分发时在随附文档或材料中保留这些文字。 [随附许可证](vendor/leaflet/LICENSE) · [上游版本许可](https://github.com/Leaflet/Leaflet/blob/v1.9.4/LICENSE)

## Wellcome Collection 历史地图 · Public Domain Mark 1.0

`data/wellcome-L0063431.jpg` 为 John Snow 1855 年著作附图 *On the mode of communication of cholera* 的馆藏扫描版本。馆藏条目 scxxxa5b、IIIF 图像 L0063431。保留 John Snow、Wellcome Collection 和原始图像链接。Public Domain Mark 1.0 是该扫描的公版状态标识。 [馆藏和权利说明](https://wellcomecollection.org/works/uqa27qrt/images?id=scxxxa5b) · [IIIF 原址](https://iiif.wellcomecollection.org/image/L0063431/full/1200,/0/default.jpg) · [Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/)

## 空间派生与时间转录

SnowData 的 KDE、距离、缓冲和 Voronoi 派生数据沿用 GPL-3。Leaflet 移除了指向未分发调试映射的注释，保留运行代码与许可。 [KDE](data/kde/README.md) · [供水](data/water/README.md)

时间数字由项目从 Snow 1855 年表 I 独立转录。公开数据及馆藏资源分别沿用各自权利依据；Gutenberg 电子书和 HistData 数据包未随站分发。 [时间来源](data/temporal/README.md)
