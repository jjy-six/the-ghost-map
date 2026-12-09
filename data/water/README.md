# SnowData 供水设施空间分析

来源为公开版的 [SnowData 1.0.0](../README.md)，作者 Niamh Mimnagh，CRAN 2025-03-15 发布，描绘 1854 年 Soho。上游 [CRAN](https://cran.r-project.org/web/packages/SnowData/index.html) 与对应源包保留，派生数据沿用 [GPL-3](../COPYING)。生成脚本为项目原创代码。新产物由 `python -B scripts/build_water.py` 生成，以 `python -X utf8 -B tests/verify-water.py` 独立校验。本次使用 NumPy 1.26.4、SciPy 1.13.1、pyproj 3.7.1 与 Shapely 2.1.1。

| 文件 | 内容 |
| --- | --- |
| pump_audit.csv | 13 泵原 ID、格网和经纬度、名称状态与位置说明、最近道路和死亡地点距离 |
| distance_matrix.csv | 317 个地点各对 13 泵的米制距离，共 4,121 个值 |
| nearest_and_second.csv | 最近与次近泵、距离差、等距候选数及 Broad Street 距离 |
| pump_statistics.csv | 按泵的全量平均、中位、Count 加权值、最近邻双口径占比、裁剪后面积 |
| buffer_statistics.csv | 四档半径，每泵、联合、至少两泵、全部范围外的地点及死亡数和占比 |
| buffers-*.geojson | 每档 13 个单泵圆和一个联合区域；圆每象限 32 段，统计以解析距离的闭区间为准 |
| voronoi.geojson | 13 个裁剪后区域与归属统计，按 WGS84 经度、纬度输出 |
| water.json | 供网页加载的紧凑数据，行依次为 ID、Count、最近泵 ID、次近泵 ID、距离差、按 pump_ids 顺序排列的距离。距离显示用小数，CSV 保留计算精度 |

## 方法和核验

从源要素保留的 OSGB36 / EPSG:27700 东北坐标计算欧氏距离。分位数 66.70、95.06、122.75 和 155.71 米向最近 25 米取整，得到 75、100、125、150 米。Count 加权中位采用按 Count 展开后的中位数。距离差在数值容差 10⁻⁸ 米内时按较小源 ID 归属。缓冲 d≤r（含数值容差）。覆盖任一泵的地点去重计入联合，覆盖两泵及以上才计入重叠。所有统计以 317 个地点和 573 例记录死亡为分母。

Voronoi 区域采用包含全部死亡地点与水泵的外包框，外扩 50 米并向外对齐 25 米格网。裁剪范围为 [529100, 180600, 529800, 181450]、面积 595000 m²。共享边界处使用与距离矩阵相同的低 ID 决胜。此范围为展示与分析窗口。距离为直线，分区表示几何邻近。

唯一赋予历史名称的为 SnowData ID 9。1855 年出版图中 Broad Street／Cambridge Street 的标记与现址坐标交叉核验，纪念泵位置约为北纬 51.5133184°、西经 0.136682°，与 SnowData ID 9 相距约 3.8 米。后来的地图版本修正了历史泵标注，现代纪念位置仅用于对照辨认。其余水泵以 SnowData 原编号及相对方向记录。 [Wellcome 原图](https://wellcomecollection.org/works/uqa27qrt/images?id=scxxxa5b) · [IIIF 原图备选](https://iiif.wellcomecollection.org/image/L0063431/full/1200,/0/default.jpg) · [UCLA 原图版本对照](https://epi-snow.ph.ucla.edu/Stream2_BSPoutbreak_f.html) · [纪念泵坐标交叉核验](https://www.openstreetmap.org/node/5718464949)
