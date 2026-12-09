# SnowData KDE · 数据出处与复现

本目录由公开版的 [SnowData 1.0.0 数据](../README.md) 派生，沿用 [GPL-3](../COPYING)。保留原作者 Niamh Mimnagh、CRAN 官方源包及转换说明。每种权重都使用全部 317 地点，Count 合计 573。地图筛选只过滤点图层。

- `parameters.json` 记录原始数据 SHA-256（统一 LF）、投影操作、统一范围、网格、参数、峰值及区域比较。
- `grid_27700.npz` 包含六个 float64 强度数组。轴 `easting` 为西向东的格网中心，`northing` 为北向南中心，顺序为 `[northing, easting]`，单位 5 米一格。数值单位为地点／km²或例记录死亡／km²。包含积分用的外扩范围。
- 六张 WebP 采用 Web Mercator 像素格，使用米制坐标处的核强度直接着色，图上裁剪到分析范围。每种权重在不同带宽下共用色阶上限；透明度编码采用平方根函数。
- `sensitivity.csv` 提供六组峰值坐标、强度、半峰区域及复核量。高值范围为每个场自身峰值的 50% 以上（含等值）；连续分区采用格网 8 邻接。
- 运行 `python -B scripts/build_kde.py` 重新生成，再运行 `python -B tests/verify-kde.py` 独立验证。依赖见 `scripts/kde-requirements.txt`。

历史背景为 1854 年 Soho 疫情。KDE 是既有记录的空间强度估计，缺少人口和暴露分母。
