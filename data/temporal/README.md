# 时间数据方法与来源

## 原表与转录

John Snow, *On the Mode of Communication of Cholera*, 第二版，伦敦 John Churchill，1855 年，第 49 页表 I。第 50–51 页说明资料来源及发病日期的推定方法。表 I 覆盖 1854-08-19 至 1854-09-30，共 43 个连续日期。 [原著表 I 与正文](https://www.gutenberg.org/files/72894/72894-h/72894-h.htm#Page_49)

| 字段 | 定义 |
| --- | --- |
| `date` | 原表日期，规范为 ISO 8601 |
| `fatal_attacks` | 最终死亡病例按发病日期汇总的当日数。部分发病日期由 Snow 依据病程倒推 |
| `deaths` | 最终死亡病例按死亡日期汇总的当日数 |
| `cumulative_fatal_attacks` | 自 8 月 19 日起至该日的已知日期致死性发病之和 |
| `cumulative_deaths` | 自 8 月 19 日起至该日的死亡记录之和 |

从原著表 I 分别录入 43 条日期行、未知发病日期一行和印刷总计一行，保留表中明列的零值。发病日期未知的 45 例单列为元数据。他们的死亡已计入 616 例，不分配到任何一天的发病序列。原著印刷总计的两列均为 616。HistData `Snow.dates` 和旧完整版仅用于交叉核验，正式构建只读取 Table I 转录。 [Phase 5E.1 核验](../../docs/temporal-data-audit.html) · [HistData 数据定义](https://cran.r-project.org/web/packages/HistData/refman/HistData.html#Snow)

## 累计与峰值

累计值为自首日至所查看日期（含当日）的逐日计数之和。峰值按两列分别在全部 43 个有日期的单日计数中取最大值，若并列则保留全部对应日期。已知发病日期的致死性病例累计 571 例，9 月 1 日达到唯一峰值 143 例。死亡记录累计 616 例，9 月 2 日达到唯一峰值 127 例。图表缩小日期范围时，累计曲线仍从 8 月 19 日起算。「区间新增」单独表示所选日期内两列每日数之和。

原表是逐日汇总，无法核实个案层的重复记录，也无法关联到地图上的 317 个 SnowData 地点和 573 例记录死亡。两条时间序列均无人口分母。致死性发病记录只涵盖最终死亡的病例。

## 下载与复现

- [原表数字转录 CSV](raw/snow_table1_transcription.csv)
- [逐日及累计 CSV](processed/daily_temporal.csv)
- [网页 JSON](processed/temporal.json)
- [汇总 JSON](processed/temporal_summary.json)

在公开版项目根目录运行：

```powershell
python -B scripts/build_temporal.py
python -B tests/verify_temporal.py
```

核验脚本用 Phase 5E.1 的原著比对结果验证 43 天的每个计数、两条逐日与累计序列、日期边界、未知日期行和峰值。原始转录 SHA-256 为 `cbbb277ffe5cfa060ab47b38510ef45e9a4c0f46de36f06084aee1153468d9b7`。

## 使用和分发

历史数字取自 1855 年出版的原表，由项目独立转录，可按其公版历史事实来源复用。导出文件包含日期、计数和项目派生值。引用时注明 Snow、1855 年第二版、表 I 第 49 页及转录来源。Project Gutenberg 的现代电子整理版本只供阅读与核验，电子书和版面不随数据分发。HistData 的 GPL 条款针对其包内材料，本数据构建不导入该包或旧版快照。 [英国版权期限](https://www.gov.uk/copyright/how-long-copyright-lasts) · [Gutenberg 条款](https://www.gutenberg.org/policy/license.html)

## 历史事件标记

事件日期与引用另存为 [historical_events.json](historical_events.json)。9 月 3 日是 Snow 明确记载的泵水查验日期；调查开始与形成判断的确切日期均未锁定到某一天。9 月 7 日的教区会面见原著第 40 页，9 月 8 日拆除手柄见第 40 页的相对日期及第 51 页的明确日期。 [Snow 的调查叙述](https://www.gutenberg.org/files/72894/72894-h/72894-h.htm#Page_39) · [教区会面](https://www.gutenberg.org/files/72894/72894-h/72894-h.htm#Page_40) · [拆除日期与逐日记录](https://www.gutenberg.org/files/72894/72894-h/72894-h.htm#Page_51)

逐日和累计模式共用历史事件。选择范围外事件时，日期范围只扩展至包含该日，累计序列始终从 8 月 19 日起算。手柄拆除时两条逐日序列均已过峰，这一先后关系无法单独估计干预效果。
