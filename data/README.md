# SnowData 1.0.0 · 数据来源与许可

- **作者及发布渠道**：Niamh Mimnagh，经 CRAN 于 2025-03-15 发布 SnowData 1.0.0。数据描绘 1854 年 Soho 疫情及街道、水泵，所据 John Snow 地图刊于 1855 年。CRAN 源包 DESCRIPTION 标示 GPL-3。 [CRAN 数据包](https://cran.r-project.org/web/packages/SnowData/index.html) · [官方源包下载](https://cran.r-project.org/src/contrib/SnowData_1.0.0.tar.gz) · [对象说明](https://cran.r-project.org/web/packages/SnowData/refman/SnowData.html)
- **来源材料**：`source/SnowData_1.0.0.tar.gz` 保留官方分发包及其中的作者和来源声明，SHA-256 为 `c4a5b056393e4f3d665d7ee27ec60b483eb7954fdf6517b3412fce8503aa30aa`。本目录的 GeoJSON 导出版按 GPL-3 分发，全文见 [COPYING](COPYING)。源代码、字段转换和校验见 [convert.py](../scripts/convert.py)。GPL 正文取自 [SPDX GPL-3.0-only](https://spdx.org/licenses/GPL-3.0-only.html)。
- **转换声明**：2026-12-07 将英国国家格网 OSGB36 / EPSG:27700 转为 WGS84，经度在前、纬度在后，按 RFC 7946。pyproj 使用 `always_xy=True` 并禁止 ballpark；本次实际选用 `Inverse of British National Grid + OSGB36 to WGS 84 (6) + axis order change (2D)`。保留所有原表字段及 ID，经纬度保留 8 位小数。为获得字节相同的导出，使用相同版本 pyproj/PROJ 及网格配置。
- **街道异常**：原表 ID 425 的起止节点均为 314，两个端点均为 (529703, 181023)，原字段 dist = 49.201 米。保留原属性和记录，以 RFC 7946 的 `geometry: null` 表示无法绘制的线段。道路总数 436，实际绘制 435 条。
- **馆藏扫描**：`wellcome-L0063431.jpg` 为馆藏指定条目 scxxxa5b 的 IIIF 1200 像素版本，Credit 为 *On the mode of communication of cholera / by John Snow. Source: Wellcome Collection.* 权利标识 Public Domain Mark 1.0。扫描用于页面史料对读。 [馆藏权利与署名](https://wellcomecollection.org/works/uqa27qrt/images?id=scxxxa5b) · [IIIF 原址](https://iiif.wellcomecollection.org/image/L0063431/full/1200,/0/default.jpg)

| 导出 | 官方源对象 | 记录及字段 |
| --- | --- | --- |
| deaths.geojson | cholera_cases | 317 个 Point；id、Count、Angle、Easting、Northing；Count 合计 573，范围 1–18。 |
| pumps.geojson | pump_locations | 13 个 Point；id、Easting、Northing。 |
| streets.geojson | streets | 436 条；id、dist、start_point、end_point、两端的 Easting/Northing；435 条 LineString、1 条空几何。 |
